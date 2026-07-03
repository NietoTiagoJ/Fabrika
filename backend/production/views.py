from decimal import Decimal

from django.apps import apps
from django.db import transaction
from django.utils import timezone

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from inventory.models import InventoryMovement

from .models import (
    ProductionQueue,
    ProductionJob,
    ProductionEvent,
    ProductionFailure,
    ProductionMaterialReservation,
    ProductionConsumption,
    QualityCheck,
)

from .serializers import (
    ProductionQueueSerializer,
    ProductionJobSerializer,
    ProductionEventSerializer,
    ProductionFailureSerializer,
    ProductionMaterialReservationSerializer,
    ProductionConsumptionSerializer,
    QualityCheckSerializer,
)


def decimal_from_request(value, default="0"):
    return Decimal(str(value if value not in [None, ""] else default))


def get_bom_item_line_type(item):
    return getattr(item, "line_type", None) or (
        "material" if getattr(item, "inventory_id", None) else "service"
    )


def get_bom_item_quantity(item):
    return Decimal(str(getattr(item, "quantity", 0) or 0))


def get_bom_item_waste_percent(item):
    return Decimal(str(getattr(item, "waste_percent", 0) or 0))


def get_service_job_type(item):
    service = getattr(item, "service", None)
    category = getattr(service, "category", "") or getattr(item, "service_category", "")

    mapping = {
        "design": "design",
        "modeling": "design",
        "slicing": "slicing",
        "painting": "painting",
        "postprocess": "post_process",
        "post_process": "post_process",
        "assembly": "assembly",
        "quality": "quality_control",
        "packaging": "packaging",
    }

    return mapping.get(category, "service")


def get_bom_item_display_name(item):
    inventory = getattr(item, "inventory", None)
    service = getattr(item, "service", None)

    if inventory:
        return getattr(inventory, "name", "Material")

    if service:
        return getattr(service, "name", "Servicio")

    return (
        getattr(item, "custom_name", None)
        or getattr(item, "name", None)
        or "Ítem de receta"
    )


class ProductionQueueViewSet(viewsets.ModelViewSet):
    serializer_class = ProductionQueueSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return (
            ProductionQueue.objects
            .select_related(
                "company",
                "parent_queue",
                "order",
                "order__client",
                "order_item",
                "product",
                "product_variant",
                "bom",
                "created_by",
            )
            .prefetch_related(
                "jobs",
                "jobs__events",
                "jobs__failures",
                "jobs__material_reservations",
                "material_reservations",
                "events",
                "failures",
                "consumptions",
                "quality_checks",
            )
            .all()
        )

    def perform_create(self, serializer):
        serializer.save(
            created_by=self.request.user
        )

    @action(detail=True, methods=["post"], url_path="apply-bom")
    def apply_bom(self, request, pk=None):
        queue = self.get_object()

        bom_id = request.data.get("bom") or request.data.get("bom_id")
        quantity = decimal_from_request(
            request.data.get("quantity", queue.quantity_planned),
            default=queue.quantity_planned,
        )

        if quantity <= 0:
            return Response(
                {"detail": "La cantidad debe ser mayor a cero."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if bom_id:
            ProductBOM = apps.get_model("inventory", "ProductBOM")
            bom = ProductBOM.objects.filter(id=bom_id).first()
        else:
            bom = queue.bom

        if not bom:
            return Response(
                {"detail": "La producción no tiene BOM asociada."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            queue.bom = bom
            queue.quantity_planned = quantity
            queue.status = "planned"
            queue.save(update_fields=[
                "bom",
                "quantity_planned",
                "status",
                "updated_at",
            ])

            main_print_job = queue.jobs.filter(
                job_type="print",
                job_origin__in=["bom", "order_item", "manual"],
            ).first()

            if not main_print_job:
                main_print_job = ProductionJob.objects.create(
                    queue=queue,
                    order_item=queue.order_item,
                    job_origin="bom",
                    job_type="print",
                    status="pending",
                    priority=queue.priority,
                    name=f"Impresión {queue.product or bom}",
                    estimated_minutes=getattr(bom, "estimated_print_time_minutes", 0) or 0,
                    created_by=request.user,
                    idempotency_key=f"queue-{queue.id}-main-print",
                )

            created_jobs = 0
            created_reservations = 0

            bom_items = getattr(bom, "items", None)

            if bom_items is None:
                return Response(
                    {"detail": "El BOM no tiene relación items."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            for item in bom_items.all():
                line_type = get_bom_item_line_type(item)

                base_quantity = get_bom_item_quantity(item) * quantity
                waste_percent = get_bom_item_waste_percent(item)
                estimated_quantity = base_quantity + (
                    base_quantity * waste_percent / Decimal("100")
                )

                if line_type == "material" and getattr(item, "inventory_id", None):
                    reservation, created = ProductionMaterialReservation.objects.get_or_create(
                        job=main_print_job,
                        inventory=item.inventory,
                        bom_item=item,
                        idempotency_key=f"queue-{queue.id}-bom-item-{item.id}",
                        defaults={
                            "queue": queue,
                            "source": "bom",
                            "estimated_quantity": estimated_quantity,
                            "reserved_quantity": estimated_quantity,
                            "notes": getattr(item, "notes", "") or "",
                            "created_by": request.user,
                        },
                    )

                    if created:
                        created_reservations += 1

                else:
                    job_type = get_service_job_type(item)

                    _, created = ProductionJob.objects.get_or_create(
                        queue=queue,
                        bom_item=item,
                        idempotency_key=f"queue-{queue.id}-service-bom-item-{item.id}",
                        defaults={
                            "order_item": queue.order_item,
                            "job_origin": "bom",
                            "job_type": job_type,
                            "status": "pending",
                            "priority": queue.priority,
                            "name": get_bom_item_display_name(item),
                            "estimated_minutes": int(estimated_quantity),
                            "description": getattr(item, "notes", "") or "",
                            "created_by": request.user,
                        },
                    )

                    if created:
                        created_jobs += 1

            ProductionEvent.objects.create(
                queue=queue,
                event_type="bom_applied",
                description=(
                    f"BOM aplicada: {bom}. Cantidad planificada: {quantity}. "
                    f"Reservas creadas: {created_reservations}. "
                    f"Trabajos creados: {created_jobs}."
                ),
                created_by=request.user,
                idempotency_key=f"queue-{queue.id}-bom-{bom.id}-applied",
            )

        serializer = self.get_serializer(queue)

        return Response({
            "success": True,
            "created_jobs": created_jobs,
            "created_reservations": created_reservations,
            "queue": serializer.data,
        })

    @action(detail=True, methods=["post"], url_path="mark-planned")
    def mark_planned(self, request, pk=None):
        queue = self.get_object()
        previous = queue.status

        main_job = queue.jobs.order_by("id").first()
        if not main_job:
            return Response(
                {"detail": "Asigná impresora, material y tiempo estimado antes de confirmar la planificación."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        printer_assigned = getattr(main_job, "printer", None) is not None
        estimated_minutes = (getattr(main_job, "estimated_minutes", 0) or 0) or (getattr(main_job, "estimated_print_minutes", 0) or 0)
        has_material = queue.material_reservations.filter(status__in=["active", "partially_consumed"]).exists()

        if not printer_assigned or estimated_minutes <= 0 or not has_material:
            return Response(
                {"detail": "Asigná impresora, material y tiempo estimado antes de confirmar la planificación."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        queue.status = "planned"
        queue.save(update_fields=["status", "updated_at"])

        ProductionEvent.objects.create(
            queue=queue,
            event_type="planned",
            previous_value=previous,
            new_value=queue.status,
            description="Planificación confirmada.",
            created_by=request.user,
        )

        return Response({"success": True, "status": queue.status})

    @action(detail=True, methods=["post"], url_path="confirm-materials")
    def confirm_materials(self, request, pk=None):
        queue = self.get_object()
        previous = queue.status

        if queue.status not in ["planned", "materials_reserved"]:
            return Response(
                {"detail": "La cola debe estar planificada para confirmar materiales."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not queue.material_reservations.filter(status__in=["active", "partially_consumed"]).exists():
            return Response(
                {"detail": "Asigná al menos un material o reserva antes de confirmar materiales."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        queue.status = "materials_reserved"
        queue.save(update_fields=["status", "updated_at"])

        ProductionEvent.objects.create(
            queue=queue,
            event_type="material_reserved",
            previous_value=previous,
            new_value=queue.status,
            description="Materiales confirmados para producción.",
            created_by=request.user,
        )

        return Response({"success": True, "status": queue.status})

    @action(detail=True, methods=["post"], url_path="finish-print")
    def finish_print(self, request, pk=None):
        queue = self.get_object()
        previous = queue.status

        if queue.status not in ["in_progress", "postprocess"]:
            return Response(
                {"detail": "La cola debe estar en producción para finalizar la impresión."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        now = timezone.now()
        actual_work_minutes = request.data.get("actual_work_minutes")

        with transaction.atomic():
            print_jobs = queue.jobs.filter(
                job_type__in=["print", "printing"],
            ).exclude(
                status__in=["finished", "cancelled", "failed"],
            )

            for job in print_jobs:
                job_previous = job.status
                job.status = "finished"
                job.finished_at = job.finished_at or now

                update_fields = ["status", "finished_at", "updated_at"]

                if actual_work_minutes not in [None, ""]:
                    job.actual_work_minutes = int(actual_work_minutes)
                    update_fields.append("actual_work_minutes")

                job.save(update_fields=update_fields)

                ProductionEvent.objects.create(
                    queue=queue,
                    job=job,
                    event_type="finished",
                    previous_value=job_previous,
                    new_value=job.status,
                    created_by=request.user,
                )

            has_postprocess_job = queue.jobs.filter(
                job_type__in=["post_process", "postprocess", "sanding", "painting", "assembly"],
            ).exclude(
                status__in=["finished", "cancelled", "failed"],
            ).exists()

            queue.status = "postprocess" if has_postprocess_job else "quality_check"
            queue.save(update_fields=["status", "updated_at"])

            ProductionEvent.objects.create(
                queue=queue,
                event_type="finished",
                previous_value=previous,
                new_value=queue.status,
                description="Impresión finalizada. Se avanza al siguiente paso del flujo.",
                created_by=request.user,
            )

        return Response({"success": True, "status": queue.status})

    @action(detail=True, methods=["post"], url_path="start")
    def start(self, request, pk=None):
        queue = self.get_object()
        previous = queue.status

        main_job = queue.jobs.order_by("id").first()
        if not main_job or getattr(main_job, "printer", None) is None:
            return Response(
                {"detail": "Asigná una impresora antes de iniciar la producción."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        now = timezone.now()

        with transaction.atomic():
            queue.status = "in_progress"
            queue.production_started_at = queue.production_started_at or now
            queue.save(update_fields=[
                "status",
                "production_started_at",
                "updated_at",
            ])

            if main_job.status not in ["finished", "cancelled", "failed"]:
                job_previous = main_job.status
                main_job.status = "in_progress"
                main_job.started_at = main_job.started_at or now
                main_job.save(update_fields=[
                    "status",
                    "started_at",
                    "updated_at",
                ])

                ProductionEvent.objects.create(
                    queue=queue,
                    job=main_job,
                    event_type="started",
                    previous_value=job_previous,
                    new_value=main_job.status,
                    created_by=request.user,
                )

            ProductionEvent.objects.create(
                queue=queue,
                event_type="started",
                previous_value=previous,
                new_value=queue.status,
                created_by=request.user,
            )

        return Response({"success": True, "status": queue.status})

    @action(detail=True, methods=["post"], url_path="send-to-quality")
    def send_to_quality(self, request, pk=None):
        queue = self.get_object()
        previous = queue.status

        queue.status = "quality_check"
        queue.save(update_fields=["status", "updated_at"])

        ProductionEvent.objects.create(
            queue=queue,
            event_type="note",
            description="Producción enviada a control de calidad.",
            previous_value=previous,
            new_value=queue.status,
            created_by=request.user,
        )

        return Response({"success": True, "status": queue.status})

    @action(detail=True, methods=["post"], url_path="approve-quality")
    def approve_quality(self, request, pk=None):
        queue = self.get_object()

        if queue.status not in ["quality_check", "postprocess", "partially_finished"]:
            return Response(
                {"detail": "La cola debe estar en control de calidad para aprobarla."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if queue.quality_checks.filter(result="approved").exists():
            return Response({"success": True, "status": queue.status, "quality_approved": True})

        with transaction.atomic():
            quality_check = QualityCheck.objects.create(
                queue=queue,
                job=None,
                result="approved",
                checked_by=request.user,
                notes="Aprobado desde el flujo de producción.",
            )

            queue.status = "quality_check"
            queue.save(update_fields=["status", "updated_at"])

            ProductionEvent.objects.create(
                queue=queue,
                event_type="quality_approved",
                description="Control de calidad aprobado.",
                previous_value=queue.status,
                new_value=queue.status,
                created_by=request.user,
            )

        return Response({
            "success": True,
            "status": queue.status,
            "quality_check_id": quality_check.id,
            "quality_approved": True,
        })

    @action(detail=True, methods=["post"], url_path="close")
    def close(self, request, pk=None):
        queue = self.get_object()

        quantity_completed = decimal_from_request(
            request.data.get("quantity_completed", queue.quantity_completed),
            default=queue.quantity_planned,
        )
        quantity_failed = decimal_from_request(
            request.data.get("quantity_failed", queue.quantity_failed),
            default="0",
        )
        force_close = bool(request.data.get("force_close", False))

        if quantity_completed < 0 or quantity_failed < 0:
            return Response(
                {"detail": "Las cantidades no pueden ser negativas."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if quantity_completed + quantity_failed > queue.quantity_planned:
            return Response(
                {"detail": "Completadas + falladas no puede superar la cantidad planificada."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        has_approved_quality = queue.quality_checks.filter(result="approved").exists()

        if not has_approved_quality:
            return Response(
                {"detail": "La calidad aprobada es obligatoria para cerrar la producción."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        open_jobs = queue.jobs.filter(
            status__in=["pending", "scheduled", "assigned", "ready", "in_progress", "paused", "blocked", "waiting_material", "waiting_approval"],
        )

        if open_jobs.exists() and not force_close:
            return Response(
                {
                    "detail": "Hay trabajos abiertos. Finalizá o bloqueá los trabajos antes de cerrar.",
                    "open_jobs": open_jobs.count(),
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        open_reservations = queue.material_reservations.filter(
            status__in=["active", "partially_consumed"],
        )

        if open_reservations.exists() and not force_close:
            return Response(
                {
                    "detail": "Hay reservas abiertas. Consumilas o liberalas antes de cerrar.",
                    "open_reservations": open_reservations.count(),
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            now = timezone.now()

            if force_close:
                open_jobs.update(
                    status="finished",
                    finished_at=now,
                    updated_at=now,
                )

                for reservation in open_reservations:
                    reserved_quantity = reservation.reserved_quantity or Decimal("0")
                    consumed_quantity = reservation.consumed_quantity or Decimal("0")
                    remaining_quantity = reserved_quantity - consumed_quantity

                    if remaining_quantity > 0:
                        reservation.released_quantity = remaining_quantity
                        reservation.save(update_fields=[
                            "released_quantity",
                            "updated_at",
                        ])

            queue.quantity_completed = quantity_completed
            queue.quantity_failed = quantity_failed
            queue.status = "finished"
            queue.finished_at = now
            queue.save(update_fields=[
                "quantity_completed",
                "quantity_failed",
                "status",
                "finished_at",
                "updated_at",
            ])

            ProductionEvent.objects.create(
                queue=queue,
                event_type="finished",
                description=(
                    f"Producción cerrada. Completadas: {quantity_completed}. "
                    f"Falladas: {quantity_failed}."
                ),
                created_by=request.user,
            )

            if queue.order_id:
                order = queue.order

                if order is not None:
                    open_queues = order.production_queues.exclude(id=queue.id).exclude(
                        status__in=["finished", "cancelled"],
                    )

                    if not open_queues.exists():
                        order.status = "ready"
                        order.save(update_fields=["status", "updated_at"])
                        order.items.filter(active=True).exclude(
                            status__in=["cancelled", "delivered"],
                        ).update(status="ready")

        return Response({
            "success": True,
            "status": queue.status,
            "quantity_completed": str(queue.quantity_completed),
            "quantity_failed": str(queue.quantity_failed),
        })


class ProductionJobViewSet(viewsets.ModelViewSet):
    serializer_class = ProductionJobSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return (
            ProductionJob.objects
            .select_related(
                "queue",
                "queue__order",
                "queue__company",
                "order_item",
                "bom_item",
                "printer",
                "assigned_to",
                "file",
                "inventory_item",
                "parent_job",
                "created_by",
            )
            .prefetch_related(
                "depends_on",
                "events",
                "failures",
                "material_reservations",
                "consumptions",
            )
            .all()
        )

    def perform_create(self, serializer):
        serializer.save(
            created_by=self.request.user
        )

    @action(detail=True, methods=["post"], url_path="start")
    def start(self, request, pk=None):
        job = self.get_object()
        previous = job.status

        if not job.can_start:
            return Response(
                {"detail": "El trabajo tiene dependencias pendientes."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        job.status = "in_progress"
        job.save(update_fields=[
            "status",
            "started_at",
            "updated_at",
        ])

        if job.queue.status not in ["in_progress"]:
            job.queue.status = "in_progress"
            job.queue.save(update_fields=[
                "status",
                "production_started_at",
                "updated_at",
            ])

        ProductionEvent.objects.create(
            queue=job.queue,
            job=job,
            event_type="started",
            previous_value=previous,
            new_value=job.status,
            created_by=request.user,
        )

        return Response({"success": True, "status": job.status})

    @action(detail=True, methods=["post"], url_path="pause")
    def pause(self, request, pk=None):
        job = self.get_object()
        previous = job.status

        job.status = "paused"
        job.save(update_fields=[
            "status",
            "paused_at",
            "updated_at",
        ])

        ProductionEvent.objects.create(
            queue=job.queue,
            job=job,
            event_type="paused",
            previous_value=previous,
            new_value=job.status,
            created_by=request.user,
        )

        return Response({"success": True, "status": job.status})

    @action(detail=True, methods=["post"], url_path="resume")
    def resume(self, request, pk=None):
        job = self.get_object()
        previous = job.status

        job.status = "in_progress"
        job.save(update_fields=[
            "status",
            "paused_minutes",
            "paused_at",
            "updated_at",
        ])

        ProductionEvent.objects.create(
            queue=job.queue,
            job=job,
            event_type="resumed",
            previous_value=previous,
            new_value=job.status,
            created_by=request.user,
        )

        return Response({"success": True, "status": job.status})

    @action(detail=True, methods=["post"], url_path="finish")
    def finish(self, request, pk=None):
        job = self.get_object()
        previous = job.status

        actual_work_minutes = request.data.get("actual_work_minutes")

        if actual_work_minutes not in [None, ""]:
            job.actual_work_minutes = int(actual_work_minutes)

        job.status = "finished"
        job.save(update_fields=[
            "status",
            "actual_work_minutes",
            "finished_at",
            "updated_at",
        ])

        ProductionEvent.objects.create(
            queue=job.queue,
            job=job,
            event_type="finished",
            previous_value=previous,
            new_value=job.status,
            created_by=request.user,
        )

        return Response({"success": True, "status": job.status})

    @action(detail=True, methods=["post"], url_path="block")
    def block(self, request, pk=None):
        job = self.get_object()
        previous = job.status

        job.status = "blocked"
        job.blocked_category = request.data.get("blocked_category", "other")
        job.blocked_reason = request.data.get("blocked_reason", "")
        job.save(update_fields=[
            "status",
            "blocked_category",
            "blocked_reason",
            "blocked_at",
            "updated_at",
        ])

        ProductionEvent.objects.create(
            queue=job.queue,
            job=job,
            event_type="blocked",
            previous_value=previous,
            new_value=job.status,
            description=job.blocked_reason,
            created_by=request.user,
        )

        return Response({"success": True, "status": job.status})

    @action(detail=True, methods=["post"], url_path="close-materials")
    def close_materials(self, request, pk=None):
        job = self.get_object()

        reservation_id = request.data.get("reservation_id")
        consumed_quantity = decimal_from_request(
            request.data.get("consumed_quantity", "0")
        )
        released_quantity = decimal_from_request(
            request.data.get("released_quantity", "0")
        )
        waste_quantity = decimal_from_request(
            request.data.get("waste_quantity", "0")
        )
        notes = request.data.get("notes", "")

        if not reservation_id:
            return Response(
                {"detail": "reservation_id es obligatorio."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if consumed_quantity < 0 or released_quantity < 0 or waste_quantity < 0:
            return Response(
                {"detail": "Las cantidades no pueden ser negativas."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if consumed_quantity <= 0:
            return Response(
                {"detail": "consumed_quantity debe ser mayor a cero."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            reservation = (
                job.material_reservations
                .select_for_update()
                .filter(id=reservation_id)
                .first()
            )

            if not reservation:
                return Response(
                    {"detail": "Reserva no encontrada para este job."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            if reservation.inventory_movement_id:
                return Response(
                    {"detail": "Esta reserva ya tiene un movimiento de inventario asociado."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            total_closed = consumed_quantity + released_quantity

            if total_closed > reservation.reserved_quantity:
                return Response(
                    {
                        "detail": (
                            "La suma de consumido y liberado no puede "
                            "superar lo reservado."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            movement = InventoryMovement.objects.create(
                inventory=reservation.inventory,
                order=job.queue.order,
                movement_type="consumption",
                quantity=consumed_quantity,
                unit_cost_snapshot=reservation.inventory.cost_per_unit,
                reason=f"Production Job #{job.id} material close",
                notes=notes,
                idempotency_key=(
                    f"job-{job.id}-reservation-{reservation.id}-close"
                ),
                created_by=request.user,
            )

            reservation.consumed_quantity = consumed_quantity
            reservation.released_quantity = released_quantity
            reservation.inventory_movement = movement
            reservation.save()

            consumption = ProductionConsumption.objects.create(
                queue=job.queue,
                job=job,
                reservation=reservation,
                inventory=reservation.inventory,
                quantity=consumed_quantity,
                waste_quantity=waste_quantity,
                unit_cost_snapshot=reservation.inventory.cost_per_unit,
                reason="production",
                inventory_movement=movement,
                notes=notes,
                created_by=request.user,
            )

            job.actual_material_quantity = consumed_quantity
            job.save(update_fields=[
                "actual_material_quantity",
                "updated_at",
            ])

            ProductionEvent.objects.create(
                queue=job.queue,
                job=job,
                event_type="material_consumed",
                description=(
                    f"Material cerrado. Consumido: {consumed_quantity}. "
                    f"Liberado: {released_quantity}."
                ),
                created_by=request.user,
                idempotency_key=(
                    f"job-{job.id}-reservation-{reservation.id}-close-event"
                ),
            )

        return Response({
            "success": True,
            "job_id": job.id,
            "reservation_id": reservation.id,
            "inventory_movement_id": movement.id,
            "consumption_id": consumption.id,
            "consumed_quantity": str(consumed_quantity),
            "released_quantity": str(released_quantity),
            "reservation_status": reservation.status,
        })


class ProductionEventViewSet(viewsets.ModelViewSet):
    serializer_class = ProductionEventSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return (
            ProductionEvent.objects
            .select_related(
                "queue",
                "job",
                "created_by",
            )
            .all()
        )

    def perform_create(self, serializer):
        serializer.save(
            created_by=self.request.user
        )


class ProductionFailureViewSet(viewsets.ModelViewSet):
    serializer_class = ProductionFailureSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return (
            ProductionFailure.objects
            .select_related(
                "queue",
                "job",
                "inventory_movement",
                "reported_by",
                "reprint_queue",
            )
            .all()
        )

    def perform_create(self, serializer):
        failure = serializer.save(
            reported_by=self.request.user
        )

        ProductionEvent.objects.create(
            queue=failure.queue,
            job=failure.job,
            event_type="failed",
            description=failure.failure_reason,
            created_by=self.request.user,
        )


class ProductionMaterialReservationViewSet(viewsets.ModelViewSet):
    serializer_class = ProductionMaterialReservationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return (
            ProductionMaterialReservation.objects
            .select_related(
                "queue",
                "job",
                "job__queue",
                "inventory",
                "bom_item",
                "inventory_movement",
                "created_by",
            )
            .all()
        )

    def perform_create(self, serializer):
        serializer.save(
            created_by=self.request.user
        )


class ProductionConsumptionViewSet(viewsets.ModelViewSet):
    serializer_class = ProductionConsumptionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return (
            ProductionConsumption.objects
            .select_related(
                "queue",
                "job",
                "reservation",
                "inventory",
                "inventory_movement",
                "created_by",
            )
            .all()
        )

    def perform_create(self, serializer):
        serializer.save(
            created_by=self.request.user
        )


class QualityCheckViewSet(viewsets.ModelViewSet):
    serializer_class = QualityCheckSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return (
            QualityCheck.objects
            .select_related(
                "queue",
                "job",
                "checked_by",
            )
            .all()
        )

    def perform_create(self, serializer):
        quality_check = serializer.save(
            checked_by=self.request.user
        )

        if quality_check.result == "approved":
            event_type = "quality_approved"
            description = "Control de calidad aprobado."
        elif quality_check.result in ["rejected", "rework_required"]:
            event_type = "quality_rejected"
            description = "Control de calidad rechazado o requiere retrabajo."
        else:
            event_type = "note"
            description = "Control de calidad registrado."

        ProductionEvent.objects.create(
            queue=quality_check.queue,
            job=quality_check.job,
            event_type=event_type,
            description=description,
            created_by=self.request.user,
        )