from decimal import Decimal

from django.db.models.signals import post_save
from django.dispatch import receiver

from orders.models import Order
from inventory.models import InventoryMovement

from .models import (
    ProductionQueue,
    ProductionFailure,
    ProductionMaterialReservation,
)


@receiver(post_save, sender=Order)
def create_production_queue(sender, instance, created, **kwargs):
    if instance.status != "approved":
        return

    ProductionQueue.objects.get_or_create(
        order=instance,
        defaults={
            "company": instance.company,
            "priority": instance.priority,
            "promised_date": instance.due_date,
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

    ProductionFailure.objects.filter(
        pk=instance.pk,
    ).update(
        inventory_movement=movement,
    )