from decimal import Decimal
import queue

from django.apps import apps
from django.db import transaction
from django.utils import timezone

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from inventory.models import Inventory, InventoryMovement
from django.db.models import Q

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


PRODUCTION_OPEN_MATERIAL_RESERVATION_STATUSES = [
    "active",
    "partially_consumed",
]

PRODUCTION_CLOSED_QUEUE_STATUSES = [
    "finished",
    "cancelled",
    "failed",
]

PRODUCTION_OPEN_JOB_STATUSES = [
    "pending",
    "scheduled",
    "assigned",
    "ready",
    "in_progress",
    "paused",
    "blocked",
    "waiting_material",
    "waiting_approval",
]


def get_queue_open_material_reservations(queue, lock=False):
    qs = (
        ProductionMaterialReservation.objects
        .select_related("queue", "job", "job__queue", "inventory")
        .filter(
            Q(queue_id=queue.id) | Q(job__queue_id=queue.id),
            status__in=PRODUCTION_OPEN_MATERIAL_RESERVATION_STATUSES,
        )
    )

    if lock:
        qs = qs.select_for_update()

    return qs


def relink_material_reservations_for_queue(queue):
    if not queue or not queue.id:
        return 0

    return (
        ProductionMaterialReservation.objects
        .filter(job__queue_id=queue.id)
        .filter(Q(queue__isnull=True) | ~Q(queue_id=queue.id))
        .update(queue_id=queue.id)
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
    category = (
        getattr(service, "category", "")
        or getattr(item, "service_category", "")
    )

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


def get_main_print_job(queue):
    main_job = (
        queue.jobs
        .filter(job_type__in=["print", "printing"])
        .order_by("id")
        .first()
    )

    if main_job:
        return main_job

    return queue.jobs.order_by("id").first()


def get_production_reservation_open_quantity(reservation):
    if not reservation:
        return Decimal("0")

    reserved_quantity = Decimal(
        str(getattr(reservation, "reserved_quantity", 0) or 0)
    )
    consumed_quantity = Decimal(
        str(getattr(reservation, "consumed_quantity", 0) or 0)
    )
    released_quantity = Decimal(
        str(getattr(reservation, "released_quantity", 0) or 0)
    )

    open_quantity = reserved_quantity - consumed_quantity - released_quantity

    if open_quantity < 0:
        return Decimal("0")

    return open_quantity

def relink_material_reservations_for_queue(queue):
    """
    Corrige reservas creadas desde frontend que quedaron asociadas al job
    pero no a la ProductionQueue.

    Esto evita que mark-planned diga que falta material cuando el job sí tiene reserva.
    """
    if not queue or not queue.id:
        return 0

    return (
        ProductionMaterialReservation.objects
        .filter(job__queue_id=queue.id)
        .exclude(queue_id=queue.id)
        .update(queue_id=queue.id)
    )
def update_production_material_reservation_status(reservation):
    open_quantity = get_production_reservation_open_quantity(reservation)

    consumed_quantity = Decimal(
        str(getattr(reservation, "consumed_quantity", 0) or 0)
    )
    released_quantity = Decimal(
        str(getattr(reservation, "released_quantity", 0) or 0)
    )

    if open_quantity <= 0:
        if consumed_quantity > 0:
            reservation.status = "consumed"
        elif released_quantity > 0:
            reservation.status = "released"
        else:
            reservation.status = "cancelled"

        return reservation

    if consumed_quantity > 0:
        reservation.status = "partially_consumed"
        return reservation

    reservation.status = "active"
    return reservation


def get_queue_material_availability(queue, lock_inventory=False):
    relink_material_reservations_for_queue(queue)

    reservations = list(
        get_queue_open_material_reservations(
            queue=queue,
            lock=False,
        )
    )

    if not reservations:
        return {
            "has_materials": False,
            "can_confirm": False,
            "materials": [],
            "missing_materials": [],
            "detail": "No hay materiales asignados a esta producción.",
        }

    required_by_inventory = {}

    for reservation in reservations:
        if not reservation.inventory_id:
            continue

        open_quantity = get_production_reservation_open_quantity(reservation)

        if open_quantity <= 0:
            continue

        inventory_id = reservation.inventory_id

        if inventory_id not in required_by_inventory:
            required_by_inventory[inventory_id] = {
                "inventory_id": inventory_id,
                "required_quantity": Decimal("0"),
                "reservation_ids": [],
            }

        required_by_inventory[inventory_id]["required_quantity"] += open_quantity
        required_by_inventory[inventory_id]["reservation_ids"].append(reservation.id)

    inventory_ids = list(required_by_inventory.keys())

    if not inventory_ids:
        return {
            "has_materials": False,
            "can_confirm": False,
            "materials": [],
            "missing_materials": [],
            "detail": "No hay cantidades abiertas para reservar.",
        }

    inventory_queryset = Inventory.objects.filter(id__in=inventory_ids)

    if lock_inventory:
        inventory_queryset = inventory_queryset.select_for_update()

    inventories = {
        inventory.id: inventory
        for inventory in inventory_queryset
    }

    other_open_reservations = (
        ProductionMaterialReservation.objects
        .select_related("inventory", "queue", "job", "job__queue")
        .filter(
            inventory_id__in=inventory_ids,
            status__in=PRODUCTION_OPEN_MATERIAL_RESERVATION_STATUSES,
        )
        .exclude(
            Q(queue_id=queue.id) | Q(job__queue_id=queue.id)
        )
        .exclude(queue__status__in=PRODUCTION_CLOSED_QUEUE_STATUSES)
    )

    reserved_by_other_queues = {
        inventory_id: Decimal("0")
        for inventory_id in inventory_ids
    }

    for reservation in other_open_reservations:
        reserved_by_other_queues[reservation.inventory_id] += (
            get_production_reservation_open_quantity(reservation)
        )

    materials = []
    missing_materials = []

    for inventory_id, requirement in required_by_inventory.items():
        inventory = inventories.get(inventory_id)
        required_quantity = requirement["required_quantity"]

        if not inventory:
            row = {
                "inventory": inventory_id,
                "name": "Material no encontrado",
                "sku": None,
                "unit": None,
                "required_quantity": str(required_quantity),
                "available_quantity": "0",
                "stock_available_quantity": "0",
                "reserved_by_other_productions": "0",
                "missing_quantity": str(required_quantity),
                "enough": False,
                "reservation_ids": requirement["reservation_ids"],
            }

            materials.append(row)
            missing_materials.append(row)
            continue

        available_quantity = Decimal(
            str(getattr(inventory, "available_quantity", 0) or 0)
        )

        reserved_by_other = reserved_by_other_queues.get(
            inventory_id,
            Decimal("0"),
        )

        effective_available = available_quantity - reserved_by_other

        if effective_available < 0:
            effective_available = Decimal("0")

        missing_quantity = required_quantity - effective_available

        if missing_quantity < 0:
            missing_quantity = Decimal("0")

        enough = missing_quantity <= 0

        row = {
            "inventory": inventory.id,
            "name": inventory.name,
            "sku": inventory.sku,
            "unit": inventory.unit,
            "item_kind": inventory.item_kind,
            "category": inventory.category,
            "color": inventory.color,
            "brand": inventory.brand,
            "required_quantity": str(required_quantity),
            "available_quantity": str(effective_available),
            "stock_available_quantity": str(available_quantity),
            "reserved_by_other_productions": str(reserved_by_other),
            "missing_quantity": str(missing_quantity),
            "enough": enough,
            "reservation_ids": requirement["reservation_ids"],
        }

        materials.append(row)

        if not enough:
            missing_materials.append(row)

    return {
        "has_materials": len(materials) > 0,
        "can_confirm": len(materials) > 0 and len(missing_materials) == 0,
        "materials": materials,
        "missing_materials": missing_materials,
        "detail": (
            "Material suficiente."
            if len(missing_materials) == 0
            else "Material insuficiente."
        ),
    }


class CompanyScopedViewSetMixin:
    permission_classes = [IsAuthenticated]

    def get_company(self):
        return self.request.user.company


class ProductionQueueViewSet(
    CompanyScopedViewSetMixin,
    viewsets.ModelViewSet,
):
    serializer_class = ProductionQueueSerializer

    def get_queryset(self):
        return (
            ProductionQueue.objects
            .filter(company=self.get_company())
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
                "material_reservations__inventory",
                "events",
                "failures",
                "consumptions",
                "quality_checks",
            )
            .order_by("-created_at", "-id")
        )

    def perform_create(self, serializer):
        serializer.save(
            company=self.get_company(),
            created_by=self.request.user,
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
            bom = ProductBOM.objects.filter(
                id=bom_id,
            ).first()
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

            main_print_job = (
                queue.jobs
                .filter(
                    job_type="print",
                    job_origin__in=["bom", "order_item", "manual"],
                )
                .order_by("id")
                .first()
            )

            if not main_print_job:
                main_print_job = ProductionJob.objects.create(
                    queue=queue,
                    order_item=queue.order_item,
                    job_origin="bom",
                    job_type="print",
                    status="pending",
                    priority=queue.priority,
                    name=f"Impresión {queue.product or bom}",
                    estimated_minutes=getattr(
                        bom,
                        "estimated_print_time_minutes",
                        0,
                    ) or 0,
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
                    _, created = ProductionMaterialReservation.objects.get_or_create(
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

            ProductionEvent.objects.get_or_create(
                queue=queue,
                event_type="bom_applied",
                idempotency_key=f"queue-{queue.id}-bom-{bom.id}-applied",
                defaults={
                    "description": (
                        f"BOM aplicada: {bom}. Cantidad planificada: {quantity}. "
                        f"Reservas creadas: {created_reservations}. "
                        f"Trabajos creados: {created_jobs}."
                    ),
                    "created_by": request.user,
                },
            )

        serializer = self.get_serializer(queue)

        return Response({
            "success": True,
            "created_jobs": created_jobs,
            "created_reservations": created_reservations,
            "queue": serializer.data,
        })

    @action(detail=True, methods=["post"], url_path="save-planning")
    def save_planning(self, request, pk=None):
        queue = self.get_object()

        with transaction.atomic():
            queue = (
                ProductionQueue.objects
                .select_for_update()
                .get(id=queue.id, company=self.get_company())
            )

            if queue.status != "pending":
                return Response(
                    {
                        "detail": "Solo se puede guardar planificación desde una producción pendiente.",
                        "current_status": queue.status,
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            job_id = request.data.get("job_id")
            printer_id = request.data.get("printer")
            inventory_id = request.data.get("inventory")
            estimated_minutes = decimal_from_request(
                request.data.get("estimated_minutes"),
                default="0",
            )
            reserved_quantity = decimal_from_request(
                request.data.get("reserved_quantity"),
                default="0",
            )
            notes = request.data.get("notes", "") or ""
            confirm = bool(request.data.get("confirm", False))

            if job_id:
                main_job = (
                    ProductionJob.objects
                    .select_for_update()
                    .filter(id=job_id, queue=queue)
                    .first()
                )
            else:
                main_job = get_main_print_job(queue)

            if not main_job:
                return Response(
                    {"detail": "No se encontró el trabajo principal de producción."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            blockers = []

            if not printer_id:
                blockers.append("printer")

            if not inventory_id:
                blockers.append("material")

            if estimated_minutes <= 0:
                blockers.append("estimated_time")

            if reserved_quantity <= 0:
                blockers.append("reserved_quantity")

            if blockers:
                return Response(
                    {
                        "detail": "Faltan datos para guardar la planificación.",
                        "blockers": blockers,
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            main_job.printer_id = printer_id
            main_job.estimated_minutes = int(estimated_minutes)
            main_job.estimated_print_minutes = int(estimated_minutes)
            main_job.notes = notes
            main_job.save(update_fields=[
                "printer",
                "estimated_minutes",
                "estimated_print_minutes",
                "notes",
                "updated_at",
            ])

            reservation, created = ProductionMaterialReservation.objects.update_or_create(
                job=main_job,
                idempotency_key=f"queue-{queue.id}-job-{main_job.id}-manual-planning",
                defaults={
                    "queue": queue,
                    "inventory_id": inventory_id,
                    "source": "manual",
                    "estimated_quantity": reserved_quantity,
                    "reserved_quantity": reserved_quantity,
                    "consumed_quantity": Decimal("0"),
                    "released_quantity": Decimal("0"),
                    "status": "active",
                    "notes": notes,
                    "created_by": request.user,
                },
            )

            relink_material_reservations_for_queue(queue)

            material_availability = get_queue_material_availability(
                queue=queue,
                lock_inventory=confirm,
            )

            if confirm:
                if not material_availability["has_materials"]:
                    return Response(
                        {
                            "detail": "Faltan datos para confirmar la planificación.",
                            "blockers": ["material"],
                            "material_availability": material_availability,
                        },
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                previous = queue.status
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

            queue.refresh_from_db()

            serializer = self.get_serializer(queue)

            return Response({
                "success": True,
                "status": queue.status,
                "reservation_id": reservation.id,
                "reservation_created": created,
                "material_availability": material_availability,
                "queue": serializer.data,
            })

    @action(detail=True, methods=["post"], url_path="mark-planned")
    @action(detail=True, methods=["post"], url_path="mark-planned")
    def mark_planned(self, request, pk=None):
        queue = self.get_object()

        with transaction.atomic():
            queue = (
                ProductionQueue.objects
                .select_for_update()
                .get(id=queue.id, company=self.get_company())
            )

            previous = queue.status

            if queue.status == "planned":
                return Response({
                    "success": True,
                    "status": queue.status,
                    "detail": "La producción ya está planificada.",
                })

            if queue.status != "pending":
                return Response(
                    {
                        "detail": "Solo se puede confirmar planificación desde una producción pendiente.",
                        "current_status": queue.status,
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            relink_material_reservations_for_queue(queue)

            main_job = get_main_print_job(queue)
            blockers = []

            if not main_job:
                blockers.append("main_job")
            else:
                if not main_job.printer_id:
                    blockers.append("printer")

                estimated_minutes = (
                    (getattr(main_job, "estimated_minutes", 0) or 0)
                    or (getattr(main_job, "estimated_print_minutes", 0) or 0)
                )

                if estimated_minutes <= 0:
                    blockers.append("estimated_time")

            has_material = get_queue_open_material_reservations(queue).exists()

            if not has_material:
                blockers.append("material")

            if blockers:
                return Response(
                    {
                        "detail": "Faltan datos para confirmar la planificación.",
                        "blockers": blockers,
                    },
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

        return Response({
            "success": True,
            "status": queue.status,
        })

    @action(detail=True, methods=["get"], url_path="material-availability")
    def material_availability(self, request, pk=None):
        queue = self.get_object()

        availability = get_queue_material_availability(
            queue=queue,
            lock_inventory=False,
        )

        return Response(availability)

    @action(detail=True, methods=["post"], url_path="confirm-materials")
    def confirm_materials(self, request, pk=None):
        queue = self.get_object()

        with transaction.atomic():
            queue = (
                ProductionQueue.objects
                .select_for_update()
                .get(id=queue.id, company=self.get_company())
            )

            relink_material_reservations_for_queue(queue)
            queue.refresh_from_db()

            previous = queue.status

            if queue.status not in ["planned", "materials_reserved"]:
                return Response(
                    {
                        "detail": (
                            "La cola debe estar planificada para confirmar materiales."
                        ),
                        "current_status": queue.status,
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if not queue.material_reservations.filter(
                status__in=PRODUCTION_OPEN_MATERIAL_RESERVATION_STATUSES
            ).exists():
                return Response(
                    {
                        "detail": (
                            "Asigná al menos un material o reserva antes de "
                            "confirmar materiales."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            availability = get_queue_material_availability(
                queue=queue,
                lock_inventory=True,
            )

            if not availability["can_confirm"]:
                return Response(
                    {
                        "detail": "Material insuficiente para confirmar producción.",
                        "material_availability": availability,
                        "missing_materials": availability["missing_materials"],
                    },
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

        return Response({
            "success": True,
            "status": queue.status,
            "material_availability": availability,
        })

    @action(detail=True, methods=["post"], url_path="start")
    def start(self, request, pk=None):
        queue = self.get_object()

        with transaction.atomic():
            queue = (
                ProductionQueue.objects
                .select_for_update()
                .get(id=queue.id, company=self.get_company())
            )
            relink_material_reservations_for_queue(queue)
            queue.refresh_from_db()

            previous = queue.status

            if queue.status != "materials_reserved":
                return Response(
                    {
                        "detail": (
                            "Confirmá materiales antes de iniciar la producción. "
                            "La cola debe estar en estado materials_reserved."
                        ),
                        "current_status": queue.status,
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            main_job = get_main_print_job(queue)

            if not main_job or getattr(main_job, "printer", None) is None:
                return Response(
                    {
                        "detail": "Asigná una impresora antes de iniciar la producción."
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            availability = get_queue_material_availability(
                queue=queue,
                lock_inventory=True,
            )

            if not availability["can_confirm"]:
                return Response(
                    {
                        "detail": "Material insuficiente para iniciar producción.",
                        "material_availability": availability,
                        "missing_materials": availability["missing_materials"],
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            now = timezone.now()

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

        return Response({
            "success": True,
            "status": queue.status,
            "material_availability": availability,
        })

    @action(detail=True, methods=["post"], url_path="finish-print")
    def finish_print(self, request, pk=None):
        queue = self.get_object()
        previous = queue.status

        if queue.status not in ["in_progress", "postprocess"]:
            return Response(
                {
                    "detail": (
                        "La cola debe estar en producción para finalizar la impresión."
                    ),
                    "current_status": queue.status,
                },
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

                update_fields = [
                    "status",
                    "finished_at",
                    "updated_at",
                ]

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
                job_type__in=[
                    "post_process",
                    "postprocess",
                    "sanding",
                    "painting",
                    "assembly",
                ],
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

        return Response({
            "success": True,
            "status": queue.status,
        })

    @action(detail=True, methods=["post"], url_path="send-to-quality")
    def send_to_quality(self, request, pk=None):
        queue = self.get_object()
        previous = queue.status

        if queue.status == "quality_check":
            return Response({
                "success": True,
                "status": queue.status,
                "detail": "La producción ya está en control de calidad.",
            })

        if queue.status not in ["in_progress", "postprocess", "partially_finished"]:
            return Response(
                {
                    "detail": "La producción debe estar en curso o postproceso para enviarse a calidad.",
                    "current_status": queue.status,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        open_print_jobs = queue.jobs.filter(
            job_type__in=["print", "printing"],
        ).exclude(
            status__in=["finished", "cancelled", "failed"],
        )

        if open_print_jobs.exists():
            return Response(
                {
                    "detail": "Hay trabajos de impresión abiertos. Finalizalos antes de enviar a calidad.",
                    "open_print_jobs": open_print_jobs.count(),
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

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

        return Response({
            "success": True,
            "status": queue.status,
        })

    @action(detail=True, methods=["post"], url_path="approve-quality")
    def approve_quality(self, request, pk=None):
        queue = self.get_object()

        if queue.status not in ["quality_check", "postprocess", "partially_finished"]:
            return Response(
                {
                    "detail": "La cola debe estar en control de calidad para aprobarla.",
                    "current_status": queue.status,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if queue.quality_checks.filter(result="approved").exists():
            return Response({
                "success": True,
                "status": queue.status,
                "quality_approved": True,
            })

        with transaction.atomic():
            quality_check = QualityCheck.objects.create(
                queue=queue,
                job=None,
                result="approved",
                checked_by=request.user,
                notes="Aprobado desde el flujo de producción.",
            )

            previous = queue.status
            queue.status = "quality_check"
            queue.save(update_fields=["status", "updated_at"])

            ProductionEvent.objects.create(
                queue=queue,
                event_type="quality_approved",
                description="Control de calidad aprobado.",
                previous_value=previous,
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
                {
                    "detail": (
                        "Completadas + falladas no puede superar la cantidad planificada."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        has_approved_quality = queue.quality_checks.filter(
            result="approved",
        ).exists()

        if not has_approved_quality:
            return Response(
                {
                    "detail": "La calidad aprobada es obligatoria para cerrar la producción."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        open_jobs = queue.jobs.filter(status__in=PRODUCTION_OPEN_JOB_STATUSES)

        if open_jobs.exists() and not force_close:
            return Response(
                {
                    "detail": "Hay trabajos abiertos. Finalizá o bloqueá los trabajos antes de cerrar.",
                    "open_jobs": open_jobs.count(),
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        for reservation in queue.material_reservations.select_related("inventory_movement").all():
            if reservation.inventory_movement_id:
                movement_quantity = Decimal(
                    str(getattr(reservation.inventory_movement, "quantity", 0) or 0)
                )

                if Decimal(str(reservation.consumed_quantity or 0)) <= 0 and movement_quantity > 0:
                    reservation.consumed_quantity = movement_quantity

                update_production_material_reservation_status(reservation)

                reservation.save(update_fields=[
                    "consumed_quantity",
                    "status",
                    "updated_at",
                ])

        open_reservations = queue.material_reservations.filter(
            status__in=PRODUCTION_OPEN_MATERIAL_RESERVATION_STATUSES,
            inventory_movement__isnull=True,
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
                    remaining_quantity = get_production_reservation_open_quantity(
                        reservation
                    )

                    if remaining_quantity > 0:
                        reservation.released_quantity = Decimal(
                            str(reservation.released_quantity or 0)
                        ) + remaining_quantity

                    update_production_material_reservation_status(reservation)

                    reservation.save(update_fields=[
                        "released_quantity",
                        "status",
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
                    open_queues = (
                        order.production_queues
                        .exclude(id=queue.id)
                        .exclude(status__in=["finished", "cancelled"])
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


class ProductionJobViewSet(
    CompanyScopedViewSetMixin,
    viewsets.ModelViewSet,
):
    serializer_class = ProductionJobSerializer

    def get_queryset(self):
        return (
            ProductionJob.objects
            .filter(queue__company=self.get_company())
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
            .order_by("-created_at", "-id")
        )

    def perform_create(self, serializer):
        serializer.save(
            created_by=self.request.user,
        )

    @action(detail=True, methods=["post"], url_path="start")
    def start(self, request, pk=None):
        job = self.get_object()

        with transaction.atomic():
            job = (
                ProductionJob.objects
                .select_related("queue")
                .select_for_update()
                .get(id=job.id, queue__company=self.get_company())
            )

            queue = (
                ProductionQueue.objects
                .select_for_update()
                .get(id=job.queue_id, company=self.get_company())
            )

            previous = job.status

            if queue.status not in ["materials_reserved", "in_progress"]:
                return Response(
                    {
                        "detail": "Confirmá materiales antes de iniciar trabajos de producción.",
                        "queue_status": queue.status,
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if job.job_type in ["print", "printing"] and not job.printer_id:
                return Response(
                    {
                        "detail": "Asigná una impresora antes de iniciar este trabajo."
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if not job.can_start:
                return Response(
                    {"detail": "El trabajo tiene dependencias pendientes."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if queue.status == "materials_reserved":
                availability = get_queue_material_availability(
                    queue=queue,
                    lock_inventory=True,
                )

                if not availability["can_confirm"]:
                    return Response(
                        {
                            "detail": "Material insuficiente para iniciar el trabajo.",
                            "material_availability": availability,
                            "missing_materials": availability["missing_materials"],
                        },
                        status=status.HTTP_400_BAD_REQUEST,
                    )
            else:
                availability = None

            job.status = "in_progress"
            job.started_at = job.started_at or timezone.now()
            job.save(update_fields=[
                "status",
                "started_at",
                "updated_at",
            ])

            if queue.status != "in_progress":
                queue.status = "in_progress"
                queue.production_started_at = (
                    queue.production_started_at
                    or timezone.now()
                )
                queue.save(update_fields=[
                    "status",
                    "production_started_at",
                    "updated_at",
                ])

            ProductionEvent.objects.create(
                queue=queue,
                job=job,
                event_type="started",
                previous_value=previous,
                new_value=job.status,
                created_by=request.user,
            )

        response = {
            "success": True,
            "status": job.status,
        }

        if availability is not None:
            response["material_availability"] = availability

        return Response(response)

    @action(detail=True, methods=["post"], url_path="pause")
    def pause(self, request, pk=None):
        job = self.get_object()
        previous = job.status

        if job.status != "in_progress":
            return Response(
                {
                    "detail": "Solo se puede pausar un trabajo en curso.",
                    "current_status": job.status,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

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

        return Response({
            "success": True,
            "status": job.status,
        })

    @action(detail=True, methods=["post"], url_path="resume")
    def resume(self, request, pk=None):
        job = self.get_object()
        previous = job.status

        if job.status != "paused":
            return Response(
                {
                    "detail": "Solo se puede reanudar un trabajo pausado.",
                    "current_status": job.status,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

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

        return Response({
            "success": True,
            "status": job.status,
        })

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

        return Response({
            "success": True,
            "status": job.status,
        })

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

        return Response({
            "success": True,
            "status": job.status,
        })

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
                .select_related("inventory")
                .filter(id=reservation_id)
                .first()
            )

            if not reservation:
                return Response(
                    {"detail": "Reserva no encontrada para este job."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            if reservation.inventory_movement_id:
                movement_quantity = Decimal(
                    str(getattr(reservation.inventory_movement, "quantity", 0) or 0)
                )

                if Decimal(str(reservation.consumed_quantity or 0)) <= 0 and movement_quantity > 0:
                    reservation.consumed_quantity = movement_quantity

                update_production_material_reservation_status(reservation)

                reservation.save(update_fields=[
                    "consumed_quantity",
                    "status",
                    "updated_at",
                ])

                ProductionEvent.objects.get_or_create(
                    queue=job.queue,
                    job=job,
                    event_type="material_consumed",
                    idempotency_key=(
                        f"job-{job.id}-reservation-{reservation.id}-already-closed-event"
                    ),
                    defaults={
                        "description": (
                            "La reserva ya tenía un movimiento de inventario asociado. "
                            "Se normalizó como material consumido."
                        ),
                        "created_by": request.user,
                    },
                )

                return Response({
                    "success": True,
                    "already_closed": True,
                    "job_id": job.id,
                    "reservation_id": reservation.id,
                    "inventory_movement_id": reservation.inventory_movement_id,
                    "consumed_quantity": str(reservation.consumed_quantity),
                    "released_quantity": str(reservation.released_quantity),
                    "reservation_status": reservation.status,
                    "detail": "La reserva ya estaba cerrada por un movimiento de inventario.",
                })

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

            if consumed_quantity > Decimal(str(reservation.inventory.current_quantity or 0)):
                return Response(
                    {
                        "detail": "No hay stock físico suficiente para registrar el consumo.",
                        "current_quantity": str(reservation.inventory.current_quantity),
                        "requested_consumption": str(consumed_quantity),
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

            update_production_material_reservation_status(reservation)

            reservation.save(update_fields=[
                "consumed_quantity",
                "released_quantity",
                "inventory_movement",
                "status",
                "updated_at",
            ])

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


class ProductionEventViewSet(
    CompanyScopedViewSetMixin,
    viewsets.ModelViewSet,
):
    serializer_class = ProductionEventSerializer

    def get_queryset(self):
        return (
            ProductionEvent.objects
            .filter(queue__company=self.get_company())
            .select_related(
                "queue",
                "job",
                "created_by",
            )
            .order_by("-created_at", "-id")
        )

    def perform_create(self, serializer):
        serializer.save(
            created_by=self.request.user,
        )


class ProductionFailureViewSet(
    CompanyScopedViewSetMixin,
    viewsets.ModelViewSet,
):
    serializer_class = ProductionFailureSerializer

    def get_queryset(self):
        return (
            ProductionFailure.objects
            .filter(queue__company=self.get_company())
            .select_related(
                "queue",
                "job",
                "inventory_movement",
                "reported_by",
                "reprint_queue",
            )
            .order_by("-created_at", "-id")
        )

    def perform_create(self, serializer):
        failure = serializer.save(
            reported_by=self.request.user,
        )

        ProductionEvent.objects.create(
            queue=failure.queue,
            job=failure.job,
            event_type="failed",
            description=failure.failure_reason,
            created_by=self.request.user,
        )


class ProductionMaterialReservationViewSet(
    CompanyScopedViewSetMixin,
    viewsets.ModelViewSet,
):
    serializer_class = ProductionMaterialReservationSerializer

    def get_queryset(self):
        company = self.get_company()

        return (
            ProductionMaterialReservation.objects
            .filter(
                Q(queue__company=company) |
                Q(job__queue__company=company)
            )
            .select_related(
                "queue",
                "job",
                "job__queue",
                "inventory",
                "bom_item",
                "inventory_movement",
                "created_by",
            )
            .order_by("-created_at", "-id")
        )

    def perform_create(self, serializer):
        job = serializer.validated_data.get("job")

        serializer.save(
            queue=job.queue if job else None,
            created_by=self.request.user,
        )

    def perform_update(self, serializer):
        job = serializer.validated_data.get("job") or serializer.instance.job

        serializer.save(
            queue=job.queue if job else serializer.instance.queue,
        )

    def destroy(self, request, *args, **kwargs):
        return Response(
            {
                "detail": (
                    "No se puede eliminar una reserva de producción. "
                    "Consumila, liberala o cancelala mediante una acción trazable."
                )
            },
            status=status.HTTP_405_METHOD_NOT_ALLOWED,
        )


class ProductionConsumptionViewSet(
    CompanyScopedViewSetMixin,
    viewsets.ModelViewSet,
):
    serializer_class = ProductionConsumptionSerializer

    def get_queryset(self):
        return (
            ProductionConsumption.objects
            .filter(queue__company=self.get_company())
            .select_related(
                "queue",
                "job",
                "reservation",
                "inventory",
                "inventory_movement",
                "created_by",
            )
            .order_by("-created_at", "-id")
        )

    def perform_create(self, serializer):
        serializer.save(
            created_by=self.request.user,
        )


class QualityCheckViewSet(
    CompanyScopedViewSetMixin,
    viewsets.ModelViewSet,
):
    serializer_class = QualityCheckSerializer

    def get_queryset(self):
        return (
            QualityCheck.objects
            .filter(queue__company=self.get_company())
            .select_related(
                "queue",
                "job",
                "checked_by",
            )
            .order_by("-created_at", "-id")
        )

    def perform_create(self, serializer):
        quality_check = serializer.save(
            checked_by=self.request.user,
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