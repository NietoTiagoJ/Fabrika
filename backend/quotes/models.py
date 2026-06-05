from decimal import Decimal

from django.db import models
from django.utils import timezone


QUOTE_STATUS = [
    ("draft", "Borrador"),
    ("sent", "Enviado"),
    ("approved", "Aprobado"),
    ("rejected", "Rechazado"),
]

PRICING_METHODS = [
    ("margin", "Margen porcentual"),
    ("multiplier", "Multiplicador de costo"),
    ("manual", "Precio manual"),
]

LABOR_MODES = [
    ("automatic", "Automática"),
    ("manual", "Manual"),
]


class Quote(models.Model):

    quote_number = models.CharField(
        max_length=20,
        unique=True,
        blank=True
    )

    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="quotes"
    )

    client = models.ForeignKey(
        "clients.Client",
        on_delete=models.CASCADE,
        related_name="quotes"
    )

    file = models.ForeignKey(
        "filesmanager.FileLibrary",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="quotes"
    )

    material = models.ForeignKey(
        "inventory.Inventory",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="quotes"
    )

    printer = models.ForeignKey(
        "printers.Printer",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="quotes"
    )

    packaging = models.ForeignKey(
        "packaging.Packaging",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="quotes"
    )

    status = models.CharField(
        max_length=20,
        choices=QUOTE_STATUS,
        default="draft"
    )

    quantity = models.PositiveIntegerField(default=1)

    weight_g = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0
    )

    print_time_h = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0
    )

    labor_mode = models.CharField(
        max_length=20,
        choices=LABOR_MODES,
        default="automatic"
    )

    labor_time_h = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0
    )

    material_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    electricity_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    machine_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    maintenance_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    labor_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    packaging_quantity = models.PositiveIntegerField(default=1)

    packaging_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    extra_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    total_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    pricing_method = models.CharField(
        max_length=20,
        choices=PRICING_METHODS,
        default="margin"
    )

    margin_percent = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        default=100
    )

    cost_multiplier = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        default=2
    )

    manual_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    final_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    expected_profit = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    deposit_required = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    valid_until = models.DateField(
        null=True,
        blank=True
    )

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    def save(self, *args, **kwargs):

        quantity = Decimal(self.quantity or 1)

        if self.inventory:
            self.inventory_cost = (
                self.weight_g *
                self.inventory.cost_per_unit *
                quantity
            )

        if self.company and self.printer:
            watts = self.printer.power_consumption_w or Decimal("0")
            kwh_price = self.company.electricity_price_kwh or Decimal("0")

            kwh = (watts * self.print_time_h) / Decimal("1000")

            self.electricity_cost = kwh * kwh_price * quantity

            self.machine_cost = (
                self.print_time_h *
                self.printer.machine_cost_per_hour *
                quantity
            )

            self.maintenance_cost = (
                self.print_time_h *
                self.printer.maintenance_cost_per_hour *
                quantity
            )

        if self.labor_mode == "automatic" and self.company:
            self.labor_cost = (
                self.labor_time_h *
                self.company.labor_cost_per_hour
            )

        if self.packaging:
            self.packaging_cost = (
                self.packaging.unit_cost *
                Decimal(self.packaging_quantity or 1)
            )

        self.total_cost = (
            self.material_cost +
            self.electricity_cost +
            self.machine_cost +
            self.maintenance_cost +
            self.labor_cost +
            self.packaging_cost +
            self.extra_cost
        )

        if self.pricing_method == "margin":
            self.final_price = (
                self.total_cost *
                (Decimal("1") + (self.margin_percent / Decimal("100")))
            )

        elif self.pricing_method == "multiplier":
            self.final_price = (
                self.total_cost *
                self.cost_multiplier
            )

        elif self.pricing_method == "manual":
            self.final_price = self.manual_price

        self.expected_profit = self.final_price - self.total_cost

        if not self.valid_until and self.company:
            self.valid_until = (
                timezone.now().date() +
                timezone.timedelta(days=self.company.quote_validity_days)
            )

        is_new = self.pk is None

        super().save(*args, **kwargs)

        if is_new and not self.quote_number:
            self.quote_number = f"P-{self.id:06d}"
            super().save(update_fields=["quote_number"])

    def __str__(self):
        return self.quote_number or f"Presupuesto #{self.id}"