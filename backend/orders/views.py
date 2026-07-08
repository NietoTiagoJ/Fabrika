from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from finance.services import (
    sync_financial_movement_for_order_payment,
    cancel_financial_movement_for_order_payment,
)

from .models import (
    Order,
    OrderItem,
    OrderExtra,
    OrderPayment,
    OrderStatusHistory,
    OrderAttachment,
)

from .serializers import (
    OrderSerializer,
    OrderItemSerializer,
    OrderExtraSerializer,
    OrderPaymentSerializer,
    OrderStatusHistorySerializer,
    OrderAttachmentSerializer,
)


class CompanyQuerysetMixin:
    permission_classes = [IsAuthenticated]

    def get_company(self):
        return self.request.user.company

    def perform_create(self, serializer):
        serializer.save(
            company=self.get_company(),
            created_by=self.request.user,
        )


class OrderViewSet(
    CompanyQuerysetMixin,
    viewsets.ModelViewSet,
):
    serializer_class = OrderSerializer

    def get_queryset(self):
        return (
            Order.objects
            .filter(company=self.get_company())
            .select_related(
                "company",
                "client",
                "quote",
                "created_by",
            )
            .prefetch_related(
                "items",
                "items__product",
                "items__product_variant",
                "items__bom",
                "items__inventory",
                "payments",
                "extras",
                "status_history",
                "attachments",
                "production_queues",
                "production_queues__product",
                "production_queues__bom",
                "production_queues__jobs",
                "production_queues__failures",
            )
        )

    def change_status(
        self,
        order,
        new_status,
        allowed_statuses=None,
        notes="",
    ):
        if order.status == new_status:
            return Response({
                "success": True,
                "detail": "El pedido ya se encuentra en ese estado.",
                "order_id": order.id,
                "order_number": order.order_number,
                "status": order.status,
            })

        if order.status == "cancelled":
            return Response(
                {
                    "success": False,
                    "detail": "No se puede modificar un pedido cancelado.",
                    "current_status": order.status,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if order.status == "delivered":
            return Response(
                {
                    "success": False,
                    "detail": "No se puede modificar un pedido ya entregado.",
                    "current_status": order.status,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if allowed_statuses and order.status not in allowed_statuses:
            return Response(
                {
                    "success": False,
                    "detail": "Transición de estado no permitida.",
                    "current_status": order.status,
                    "target_status": new_status,
                    "allowed_from": allowed_statuses,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        previous_status = order.status
        order.status = new_status
        order.save()

        history = order.status_history.filter(
            previous_status=previous_status,
            new_status=new_status,
        ).first()

        if history:
            history.created_by = self.request.user
            history.notes = notes or history.notes
            history.save(update_fields=["created_by", "notes"])

        serializer = self.get_serializer(order)

        return Response({
            "success": True,
            "order_id": order.id,
            "order_number": order.order_number,
            "status": order.status,
            "progress_percent": order.progress_percent,
            "order": serializer.data,
        })

    @action(detail=True, methods=["post"], url_path="approve")
    def approve(self, request, pk=None):
        order = self.get_object()

        with transaction.atomic():
            response = self.change_status(
                order=order,
                new_status="approved",
                allowed_statuses=["draft", "pending"],
                notes=request.data.get("notes", ""),
            )

            if response.status_code >= 400:
                return response

            order.items.filter(status="pending", active=True).update(
                status="approved",
            )

        return response

    @action(detail=True, methods=["post"], url_path="send-to-production")
    def send_to_production(self, request, pk=None):
        order = self.get_object()

        if order.status not in ["approved", "in_production"]:
            return Response(
                {
                    "success": False,
                    "detail": "Solo se puede enviar a producción un pedido aprobado.",
                    "current_status": order.status,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        items = order.items.filter(
            active=True,
            requires_production=True,
        ).exclude(
            status__in=["cancelled", "delivered"],
        )

        if not items.exists():
            return Response(
                {
                    "success": False,
                    "detail": "El pedido no tiene ítems que requieran producción.",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            from production.models import ProductionQueue, ProductionJob, ProductionEvent
        except Exception as exc:
            return Response(
                {
                    "success": False,
                    "detail": "No se pudo importar el módulo de producción.",
                    "error": str(exc),
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        created_queues = []
        existing_queues = []
        created_jobs = []

        with transaction.atomic():
            for item in items:
                queue, created = ProductionQueue.objects.get_or_create(
                    order=order,
                    order_item=item,
                    defaults={
                        "company": order.company,
                        "origin_type": "order",
                        "product": item.product,
                        "product_variant": item.product_variant,
                        "bom": item.bom,
                        "status": "pending",
                        "priority": item.priority or order.priority,
                        "quantity_planned": item.quantity,
                        "promised_date": item.due_date or order.due_date,
                        "notes": item.notes,
                        "internal_notes": item.internal_notes,
                        "created_by": request.user,
                        "idempotency_key": f"order-{order.id}-item-{item.id}",
                    },
                )

                if created:
                    created_queues.append(queue.id)
                else:
                    existing_queues.append(queue.id)

                estimated_minutes = int(
                    Decimal(str(item.estimated_time_h or 0)) * Decimal("60")
                )

                main_job, job_created = ProductionJob.objects.get_or_create(
                    queue=queue,
                    order_item=item,
                    idempotency_key=f"order-item-{item.id}-main-job",
                    defaults={
                        "job_origin": "order_item",
                        "job_type": "print",
                        "status": "pending",
                        "priority": item.priority or order.priority,
                        "name": item.name,
                        "description": item.description,
                        "file": item.file,
                        "inventory_item": item.inventory,
                        "quantity": item.quantity,
                        "estimated_material_quantity": item.estimated_weight_g,
                        "estimated_minutes": estimated_minutes,
                        "estimated_print_minutes": estimated_minutes,
                        "notes": item.notes,
                        "internal_notes": item.internal_notes,
                        "created_by": request.user,
                    },
                )

                if job_created:
                    created_jobs.append(main_job.id)

                previous_item_status = item.status
                item.status = "production_pending"
                item.save(update_fields=["status", "updated_at"])

                ProductionEvent.objects.get_or_create(
                    queue=queue,
                    event_type="created",
                    idempotency_key=f"order-{order.id}-item-{item.id}-production-created",
                    defaults={
                        "job": main_job,
                        "description": (
                            f"Producción creada desde pedido {order.order_number}. "
                            f"Ítem: {item.name}."
                        ),
                        "previous_value": previous_item_status,
                        "new_value": item.status,
                        "created_by": request.user,
                    },
                )

            order.status = "in_production"
            order.save(update_fields=["status", "updated_at"])

        serializer = self.get_serializer(order)

        return Response({
            "success": True,
            "detail": "Pedido enviado a producción.",
            "order_id": order.id,
            "order_number": order.order_number,
            "created_queues": created_queues,
            "existing_queues": existing_queues,
            "created_jobs": created_jobs,
            "order": serializer.data,
        })

    @action(detail=True, methods=["post"], url_path="mark-ready")
    def mark_ready(self, request, pk=None):
        order = self.get_object()
        force = bool(request.data.get("force", False))

        if order.status not in ["approved", "in_production"]:
            return Response(
                {
                    "success": False,
                    "detail": "Solo se puede marcar listo un pedido aprobado o en producción.",
                    "current_status": order.status,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        production_queues = list(order.production_queues.all())

        unfinished = [
            queue for queue in production_queues
            if queue.status not in ["finished", "cancelled"]
        ]

        if unfinished and not force:
            return Response(
                {
                    "success": False,
                    "detail": "Hay producciones abiertas. Cerrá las colas de producción antes de marcar el pedido como listo.",
                    "unfinished_productions": len(unfinished),
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            order.items.filter(
                active=True,
            ).exclude(
                status__in=["cancelled", "delivered"],
            ).update(
                status="ready",
            )

            response = self.change_status(
                order=order,
                new_status="ready",
                allowed_statuses=["approved", "in_production"],
                notes=request.data.get("notes", ""),
            )

        return response

    @action(detail=True, methods=["post"], url_path="mark-delivered")
    def mark_delivered(self, request, pk=None):
        order = self.get_object()

        with transaction.atomic():
            order.items.filter(
                active=True,
            ).exclude(
                status="cancelled",
            ).update(
                status="delivered",
            )

            response = self.change_status(
                order=order,
                new_status="delivered",
                allowed_statuses=["ready"],
                notes=request.data.get("notes", ""),
            )

        return response

    @action(detail=True, methods=["post"], url_path="cancel")
    def cancel(self, request, pk=None):
        order = self.get_object()

        if order.status == "cancelled":
            return Response({
                "success": True,
                "detail": "El pedido ya estaba cancelado.",
                "order_id": order.id,
                "order_number": order.order_number,
                "status": order.status,
            })

        if order.status == "delivered":
            return Response(
                {
                    "success": False,
                    "detail": "No se puede cancelar un pedido entregado.",
                    "current_status": order.status,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            order.items.exclude(status="delivered").update(
                status="cancelled",
            )

            order.status = "cancelled"
            order.cancelled_at = timezone.now()
            order.save(update_fields=["status", "cancelled_at", "updated_at"])

        serializer = self.get_serializer(order)

        return Response({
            "success": True,
            "order_id": order.id,
            "order_number": order.order_number,
            "status": order.status,
            "order": serializer.data,
        })

    @action(detail=True, methods=["post"], url_path="register-payment")
    @transaction.atomic
    def register_payment(self, request, pk=None):
        order = self.get_object()

        payload = request.data.copy()
        payload["order"] = order.id

        serializer = OrderPaymentSerializer(
            data=payload,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)

        payment = serializer.save(
            created_by=request.user,
        )

        movement, movement_created = sync_financial_movement_for_order_payment(
            payment,
            user=request.user,
        )

        response_serializer = OrderPaymentSerializer(
            payment,
            context={"request": request},
        )

        order.refresh_from_db()
        order_serializer = self.get_serializer(order)

        return Response({
            "success": True,
            "payment": response_serializer.data,
            "financial_movement": {
                "id": movement.id,
                "created": movement_created,
            },
            "order": order_serializer.data,
        }, status=201)

    # Alias viejos para no romper Angular/código anterior.
    @action(detail=True, methods=["post"], url_path="mark-queued")
    def mark_queued(self, request, pk=None):
        return self.send_to_production(request, pk=pk)

    @action(detail=True, methods=["post"], url_path="start-printing")
    def start_printing(self, request, pk=None):
        return self.send_to_production(request, pk=pk)


class OrderItemViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = OrderItemSerializer

    def get_queryset(self):
        return (
            OrderItem.objects
            .filter(order__company=self.request.user.company)
            .select_related(
                "order",
                "product",
                "product_variant",
                "bom",
                "inventory",
                "file",
            )
            .prefetch_related(
                "production_queues",
            )
        )


class OrderExtraViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = OrderExtraSerializer

    def get_queryset(self):
        return (
            OrderExtra.objects
            .filter(order__company=self.request.user.company)
            .select_related("order", "created_by")
        )

    def perform_create(self, serializer):
        serializer.save(
            created_by=self.request.user,
        )

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        order_id = request.data.get("order")
        idempotency_key = request.data.get("idempotency_key")

        if idempotency_key and order_id:
            existing_extra = OrderExtra.objects.filter(
                order_id=order_id,
                order__company=request.user.company,
                idempotency_key=idempotency_key,
            ).first()

            if existing_extra:
                serializer = self.get_serializer(existing_extra)

                return Response({
                    "success": True,
                    "idempotent": True,
                    "detail": "Este extra ya había sido registrado.",
                    "extra": serializer.data,
                })

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)

        response_serializer = self.get_serializer(serializer.instance)
        order = serializer.instance.order
        order_serializer = OrderSerializer(order, context={"request": request})

        return Response({
            "success": True,
            "idempotent": False,
            "extra": response_serializer.data,
            "order": order_serializer.data,
        }, status=201)

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        response = super().update(request, *args, **kwargs)
        instance = self.get_object()
        order_serializer = OrderSerializer(instance.order, context={"request": request})
        response.data = {
            "success": True,
            "extra": response.data,
            "order": order_serializer.data,
        }
        return response

    @transaction.atomic
    def partial_update(self, request, *args, **kwargs):
        response = super().partial_update(request, *args, **kwargs)
        instance = self.get_object()
        order_serializer = OrderSerializer(instance.order, context={"request": request})
        response.data = {
            "success": True,
            "extra": response.data,
            "order": order_serializer.data,
        }
        return response

    @transaction.atomic
    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        order = instance.order
        instance.delete()
        order_serializer = OrderSerializer(order, context={"request": request})

        return Response({
            "success": True,
            "order": order_serializer.data,
        }, status=status.HTTP_200_OK)


class OrderPaymentViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = OrderPaymentSerializer

    def get_queryset(self):
        return (
            OrderPayment.objects
            .filter(order__company=self.request.user.company)
            .select_related("order", "created_by")
        )

    def perform_create(self, serializer):
        serializer.save(
            created_by=self.request.user,
        )

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        order_id = request.data.get("order")
        idempotency_key = request.data.get("idempotency_key")

        if idempotency_key and order_id:
            existing_payment = OrderPayment.objects.filter(
                order_id=order_id,
                order__company=request.user.company,
                idempotency_key=idempotency_key,
            ).first()

            if existing_payment:
                movement, movement_created = sync_financial_movement_for_order_payment(
                    existing_payment,
                    user=request.user,
                )

                serializer = self.get_serializer(existing_payment)

                return Response({
                    "success": True,
                    "idempotent": True,
                    "detail": "Este pago ya había sido registrado.",
                    "payment": serializer.data,
                    "financial_movement": {
                        "id": movement.id,
                        "created": movement_created,
                    },
                })

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        self.perform_create(serializer)

        payment = serializer.instance

        movement, movement_created = sync_financial_movement_for_order_payment(
            payment,
            user=request.user,
        )

        response_serializer = self.get_serializer(payment)

        return Response({
            "success": True,
            "idempotent": False,
            "payment": response_serializer.data,
            "financial_movement": {
                "id": movement.id,
                "created": movement_created,
            },
        }, status=201)

    @transaction.atomic
    def perform_update(self, serializer):
        payment = serializer.save()

        sync_financial_movement_for_order_payment(
            payment,
            user=self.request.user,
        )

    @transaction.atomic
    def perform_destroy(self, instance):
        cancel_financial_movement_for_order_payment(
            instance,
            reason="Pago de pedido eliminado desde API.",
        )

        instance.delete()


class OrderStatusHistoryViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = OrderStatusHistorySerializer

    def get_queryset(self):
        return (
            OrderStatusHistory.objects
            .filter(order__company=self.request.user.company)
            .select_related("order", "created_by")
        )


class OrderAttachmentViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = OrderAttachmentSerializer

    def get_queryset(self):
        return (
            OrderAttachment.objects
            .filter(order__company=self.request.user.company)
            .select_related("order", "uploaded_by")
        )

    def perform_create(self, serializer):
        serializer.save(
            uploaded_by=self.request.user,
        )
