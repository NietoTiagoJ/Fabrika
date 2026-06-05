from django.db import models


ITEM_CATEGORIES = [
    ("filament", "Filamento"),
    ("resin", "Resina"),
    ("packaging", "Packaging"),
    ("accessory", "Accesorio"),
    ("tool", "Herramienta"),
    ("spare_part", "Repuesto"),
    ("consumable", "Consumible"),
    ("other", "Otro"),
]

UNITS = [
    ("g", "Gramos"),
    ("kg", "Kilogramos"),
    ("unit", "Unidad"),
    ("ml", "Mililitros"),
    ("l", "Litros"),
    ("m", "Metros"),
]

CONDITION_STATUS = [
    ("available", "Disponible"),
    ("in_use", "En uso"),
    ("loaned", "Prestado"),
    ("damaged", "Dañado"),
    ("lost", "Perdido"),
    ("repair", "En reparación"),
    ("out_of_service", "Fuera de servicio"),
    ("discarded", "Descartado"),
]

CLAIM_STATUS = [
    ("none", "Sin reclamo"),
    ("requested", "Reclamo solicitado"),
    ("approved", "Reclamo aprobado"),
    ("rejected", "Reclamo rechazado"),
    ("refunded", "Reembolsado"),
    ("replaced", "Reemplazado"),
]

MOVEMENT_TYPES = [
    ("entry", "Ingreso"),
    ("consumption", "Consumo"),
    ("adjustment", "Ajuste"),
    ("loss", "Merma"),
    ("damage", "Daño"),
    ("loan", "Préstamo"),
    ("return", "Devolución"),
    ("claim", "Reclamo"),
    ("refund", "Reembolso"),
]


class Inventory(models.Model):

    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="inventory_items"
    )

    name = models.CharField(max_length=150)

    category = models.CharField(
        max_length=30,
        choices=ITEM_CATEGORIES,
        default="filament"
    )

    unit = models.CharField(
        max_length=20,
        choices=UNITS,
        default="g"
    )

    brand = models.CharField(max_length=100, blank=True)
    color = models.CharField(max_length=80, blank=True)

    initial_quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=1000
    )

    current_quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=1000
    )

    purchase_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    cost_per_unit = models.DecimalField(
        max_digits=12,
        decimal_places=4,
        default=0
    )

    low_stock_alert = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=100
    )

    condition_status = models.CharField(
        max_length=30,
        choices=CONDITION_STATUS,
        default="available"
    )

    claim_status = models.CharField(
        max_length=30,
        choices=CLAIM_STATUS,
        default="none"
    )

    supplier = models.CharField(max_length=150, blank=True)
    notes = models.TextField(blank=True)

    active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def save(self, *args, **kwargs):
        if self.initial_quantity and self.purchase_cost:
            self.cost_per_unit = self.purchase_cost / self.initial_quantity

        super().save(*args, **kwargs)

    def __str__(self):
        extra = self.color or self.brand
        return f"{self.name} - {extra}" if extra else self.name


class InventoryMovement(models.Model):

    inventory = models.ForeignKey(
        Inventory,
        on_delete=models.CASCADE,
        related_name="movements"
    )

    order = models.ForeignKey(
        "orders.Order",
        on_delete=models.SET_NULL,
        null=True,
        blank=True
    )

    movement_type = models.CharField(
        max_length=30,
        choices=MOVEMENT_TYPES
    )

    quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.inventory} - {self.movement_type}"