from decimal import Decimal

from django.db import transaction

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
)

from .serializers import (
    ProductionQueueSerializer,
    ProductionJobSerializer,
    ProductionEventSerializer,
    ProductionFailureSerializer,
    ProductionMaterialReservationSerializer,
)


class ProductionQueueViewSet(viewsets.ModelViewSet):
    serializer_class = ProductionQueueSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return (
            ProductionQueue.objects
            .select_related(
                "company",
                "order",
                "order__client",
                "created_by",
            )
            .prefetch_related(
                "jobs",
                "events",
                "failures",
            )
            .all()
        )

    def perform_create(self, serializer):
        serializer.save(
            created_by=self.request.user
        )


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
            )
            .all()
        )

    def perform_create(self, serializer):
        serializer.save(
            created_by=self.request.user
        )

    @action(
        detail=True,
        methods=["post"],
        url_path="close-materials",
    )
    def close_materials(self, request, pk=None):
        job = self.get_object()

        reservation_id = request.data.get("reservation_id")
        consumed_quantity = Decimal(
            str(request.data.get("consumed_quantity", "0"))
        )
        released_quantity = Decimal(
            str(request.data.get("released_quantity", "0"))
        )
        notes = request.data.get("notes", "")

        if not reservation_id:
            return Response(
                {"detail": "reservation_id es obligatorio."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if consumed_quantity < 0 or released_quantity < 0:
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
                    {
                        "detail": (
                            "Esta reserva ya tiene un movimiento de inventario asociado."
                        )
                    },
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
            )
            .all()
        )

    def perform_create(self, serializer):
        serializer.save(
            reported_by=self.request.user
        )


class ProductionMaterialReservationViewSet(viewsets.ModelViewSet):
    serializer_class = ProductionMaterialReservationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return (
            ProductionMaterialReservation.objects
            .select_related(
                "job",
                "job__queue",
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