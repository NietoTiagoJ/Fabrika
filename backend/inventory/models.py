from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models


ITEM_KINDS = [
    ("consumable", "Consumible"),
    ("asset", "Activo físico"),
]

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
        related_name="inventory_items",
    )

    sku = models.CharField(
        max_length=80,
        blank=True,
        help_text="Código interno opcional del ítem.",
    )

    serial_number = models.CharField(
        max_length=100,
        blank=True,
        help_text="Número de serie opcional para activos físicos.",
    )

    name = models.CharField(max_length=150)

    description = models.TextField(blank=True)

    image = models.ImageField(
        upload_to="inventory/",
        null=True,
        blank=True,
    )

    item_kind = models.CharField(
        max_length=20,
        choices=ITEM_KINDS,
        default="consumable",
    )

    category = models.CharField(
        max_length=30,
        choices=ITEM_CATEGORIES,
        default="filament",
    )

    unit = models.CharField(
        max_length=20,
        choices=UNITS,
        default="unit",
    )

    brand = models.CharField(max_length=100, blank=True)
    color = models.CharField(max_length=80, blank=True)
    supplier = models.CharField(max_length=150, blank=True)

    purchase_date = models.DateField(
        null=True,
        blank=True,
    )

    location = models.CharField(
        max_length=120,
        blank=True,
        help_text="Ubicación física: estante, caja, depósito, etc.",
    )

    initial_quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
    )

    current_quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
    )

    low_stock_alert = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
    )

    minimum_purchase_quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        help_text="Cantidad mínima que normalmente se compra.",
    )

    reorder_quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        help_text="Cantidad sugerida para reponer stock.",
    )

    purchase_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    cost_per_unit = models.DecimalField(
        max_digits=12,
        decimal_places=4,
        default=0,
    )

    condition_status = models.CharField(
        max_length=30,
        choices=CONDITION_STATUS,
        default="available",
    )

    claim_status = models.CharField(
        max_length=30,
        choices=CLAIM_STATUS,
        default="none",
    )

    notes = models.TextField(blank=True)

    active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["company", "sku"],
                condition=~models.Q(sku=""),
                name="unique_inventory_sku_per_company",
            ),
        ]

    @property
    def stock_status(self):
        if self.current_quantity <= 0:
            return "out_of_stock"

        if self.low_stock_alert and self.current_quantity <= self.low_stock_alert:
            return "low_stock"

        return "available_stock"

    @property
    def stock_status_label(self):
        labels = {
            "out_of_stock": "Agotado",
            "low_stock": "Bajo stock",
            "available_stock": "Stock disponible",
        }
        return labels.get(self.stock_status, "Sin estado")

    @property
    def inventory_value(self):
        return self.current_quantity * self.cost_per_unit

    @property
    def total_movements(self):
        return self.movements.count()

    @property
    def last_movement_date(self):
        movement = self.movements.order_by("-created_at").first()
        return movement.created_at if movement else None

    def calculate_stock_from_movements(self):
        stock = self.initial_quantity or Decimal("0")

        for movement in self.movements.all().order_by("created_at", "id"):
            quantity = movement.quantity or Decimal("0")

            if movement.movement_type in ["entry", "return", "refund"]:
                stock += quantity

            elif movement.movement_type in ["consumption", "loss", "damage", "loan"]:
                stock -= quantity

            elif movement.movement_type == "adjustment":
                stock = quantity

            elif movement.movement_type == "claim":
                pass

        return stock

    def recalculate_stock(self, save=True):
        new_stock = self.calculate_stock_from_movements()

        if new_stock < 0:
            raise ValidationError(
                "El movimiento deja el stock en negativo. Revisá la cantidad."
            )

        self.current_quantity = new_stock

        if save:
            self.save(update_fields=["current_quantity", "updated_at"])

        return self.current_quantity

    def save(self, *args, **kwargs):
        if self.initial_quantity and self.purchase_cost:
            self.cost_per_unit = self.purchase_cost / self.initial_quantity

        super().save(*args, **kwargs)

    def __str__(self):
        extra = self.color or self.brand or self.sku
        return f"{self.name} - {extra}" if extra else self.name


class InventoryMovement(models.Model):

    inventory = models.ForeignKey(
        Inventory,
        on_delete=models.CASCADE,
        related_name="movements",
    )

    order = models.ForeignKey(
        "orders.Order",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="inventory_movements",
    )

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="inventory_movements",
    )

    movement_type = models.CharField(
        max_length=30,
        choices=MOVEMENT_TYPES,
    )

    quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
    )

    unit_cost_snapshot = models.DecimalField(
        max_digits=12,
        decimal_places=4,
        default=0,
    )

    idempotency_key = models.CharField(
        max_length=120,
        blank=True,
        null=True,
        help_text="Clave opcional para evitar movimientos duplicados.",
    )

    reason = models.CharField(
        max_length=150,
        blank=True,
    )

    production_job = models.ForeignKey(
        "production.ProductionJob",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="inventory_movements",
    )

    production_failure = models.ForeignKey(
        "production.ProductionFailure",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="inventory_movements",
    )

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["inventory", "idempotency_key"],
                condition=models.Q(idempotency_key__isnull=False),
                name="unique_inventory_movement_idempotency_key",
            ),
        ]

    def clean(self):
        if self.quantity <= 0:
            raise ValidationError(
                {"quantity": "La cantidad debe ser mayor a cero."}
            )

    def save(self, *args, **kwargs):
        self.full_clean()

        if not self.unit_cost_snapshot and self.inventory_id:
            self.unit_cost_snapshot = self.inventory.cost_per_unit

        super().save(*args, **kwargs)

        self.inventory.recalculate_stock(save=True)

    def delete(self, *args, **kwargs):
        inventory = self.inventory
        result = super().delete(*args, **kwargs)
        inventory.recalculate_stock(save=True)
        return result

    def __str__(self):
        return f"{self.inventory} - {self.movement_type} - {self.quantity}"