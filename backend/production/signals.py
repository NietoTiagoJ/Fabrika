from decimal import Decimal

from django.db.models.signals import post_save
from django.dispatch import receiver

from inventory.models import InventoryMovement

from .models import (
    ProductionQueue,
    ProductionEvent,
    ProductionFailure,
    ProductionMaterialReservation,
    ProductionConsumption,
)


@receiver(post_save, sender=ProductionQueue)
def create_production_queue_event(sender, instance, created, **kwargs):
    if not created:
        return

    ProductionEvent.objects.get_or_create(
        queue=instance,
        event_type="created",
        idempotency_key=f"queue-{instance.id}-created",
        defaults={
            "description": f"Producción creada: {instance.code or instance.id}.",
            "created_by": instance.created_by,
        },
    )


@receiver(post_save, sender=ProductionMaterialReservation)
def create_material_reservation_event(sender, instance, created, **kwargs):
    if not created:
        return

    ProductionEvent.objects.get_or_create(
        queue=instance.queue or instance.job.queue,
        job=instance.job,
        event_type="material_reserved",
        idempotency_key=f"reservation-{instance.id}-created",
        defaults={
            "description": (
                f"Material reservado: {instance.inventory}. "
                f"Cantidad: {instance.reserved_quantity}."
            ),
            "created_by": instance.created_by,
        },
    )


@receiver(post_save, sender=ProductionFailure)
def create_inventory_loss_from_failure(
    sender,
    instance,
    created,
    **kwargs,
):
    if not created:
        return

    if instance.inventory_movement:
        return

    reservation = (
        ProductionMaterialReservation.objects
        .filter(
            job=instance.job,
            status__in=[
                "active",
                "partially_consumed",
            ],
        )
        .first()
    )

    if not reservation:
        return

    wasted_quantity = (
        instance.wasted_main_material_quantity
        or Decimal("0")
    )

    if wasted_quantity <= 0:
        return

    movement = InventoryMovement.objects.create(
        inventory=reservation.inventory,
        order=instance.queue.order,
        movement_type="loss",
        quantity=wasted_quantity,
        reason=f"Production Failure #{instance.id}",
        notes=instance.failure_reason,
        unit_cost_snapshot=reservation.inventory.cost_per_unit,
        idempotency_key=f"failure-{instance.id}",
        created_by=instance.reported_by,
    )

    try:
        ProductionConsumption.objects.create(
            queue=instance.queue,
            job=instance.job,
            reservation=reservation,
            inventory=reservation.inventory,
            quantity=wasted_quantity,
            waste_quantity=wasted_quantity,
            unit_cost_snapshot=reservation.inventory.cost_per_unit,
            reason="failure",
            inventory_movement=movement,
            notes=instance.failure_reason,
            created_by=instance.reported_by,
        )
    except Exception:
        # Si ProductionConsumption todavía no existe por una migración anterior,
        # no bloqueamos el registro de falla ni el movimiento de inventario.
        pass

    ProductionFailure.objects.filter(
        pk=instance.pk,
    ).update(
        inventory_movement=movement,
    )
