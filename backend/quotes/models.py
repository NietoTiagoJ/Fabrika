import re
from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import IntegrityError, models, transaction
from django.utils import timezone

from sequencing.services import generate_code
from documents.models import generate_document_number

QUOTE_STATUS = [
    ("draft", "Borrador"),
    ("sent", "Enviado"),
    ("viewed", "Visto"),
    ("approved", "Aprobado"),
    ("rejected", "Rechazado"),
    ("expired", "Vencido"),
    ("converted", "Convertido a pedido"),
    ("cancelled", "Cancelado"),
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

MULTIPLIER_PRESETS = [
    ("normal", "Venta normal x5"),
    ("wholesale", "Mayorista x3"),
    ("keychain", "Llavero x2"),
    ("custom", "Personalizado"),
]

QUOTE_EXTRA_TYPES = [
    ("shipping", "Envío"),
    ("tax", "Impuesto"),
    ("fee", "Recargo"),
    ("discount", "Descuento"),
    ("other", "Otro"),
]

QUOTE_EXTRA_CALCULATION_TYPES = [
    ("fixed", "Monto fijo"),
    ("percentage", "Porcentaje"),
]


def generate_unique_quote_number(existing_numbers=None, prefix="Q", max_retries=25):
    existing = set(existing_numbers or [])

    for _ in range(max_retries):
        try:
            candidate = generate_document_number(prefix)
        except Exception:
            continue

        if candidate and candidate not in existing:
            return candidate

        if candidate:
            existing.add(candidate)

    last_number = 0
    for candidate in existing:
        match = re.search(r"(\d+)$", candidate)
        if match:
            last_number = max(last_number, int(match.group(1)))

    for offset in range(1, max_retries + 1):
        candidate = f"{prefix}-{(last_number + offset):06d}"
        if candidate not in existing:
            return candidate

    raise RuntimeError("No se pudo generar un quote_number único.")


class Quote(models.Model):

    quote_number = models.CharField(
        max_length=20,
        unique=True,
        blank=True,
        null=True,
        editable=False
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

    multiplier_preset = models.CharField(
        max_length=30,
        choices=MULTIPLIER_PRESETS,
        default="normal"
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

    sent_at = models.DateTimeField(
        null=True,
        blank=True
    )

    approved_at = models.DateTimeField(
        null=True,
        blank=True
    )

    rejected_at = models.DateTimeField(
        null=True,
        blank=True
    )

    converted_at = models.DateTimeField(
        null=True,
        blank=True
    )

    notes = models.TextField(blank=True)

    internal_notes = models.TextField(blank=True)

    active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Presupuesto"
        verbose_name_plural = "Presupuestos"

    @property
    def is_expired(self):
        if not self.valid_until:
            return False

        return self.valid_until < timezone.now().date()

    def get_base_final_price(self):
        if self.pricing_method == "margin":
            return (
                self.total_cost *
                (Decimal("1") + (self.margin_percent / Decimal("100")))
            )

        if self.pricing_method == "multiplier":
            preset_multipliers = {
                "normal": Decimal("5"),
                "wholesale": Decimal("3"),
                "keychain": Decimal("2"),
            }

            if self.multiplier_preset != "custom":
                self.cost_multiplier = preset_multipliers.get(
                    self.multiplier_preset,
                    Decimal("2")
                )

            return self.total_cost * self.cost_multiplier

        if self.pricing_method == "manual":
            return self.manual_price

        return Decimal("0")

    def get_subtotal_amount(self):
        return self.get_base_final_price()

    def get_extras_total(self):
        if not self.pk:
            return Decimal("0")

        return sum(
            (extra.get_computed_amount() for extra in self.extras.filter(active=True)),
            Decimal("0"),
        )

    def get_extra_type_total(self, extra_type):
        if not self.pk:
            return Decimal("0")

        return sum(
            (
                extra.get_computed_amount()
                for extra in self.extras.filter(active=True, type=extra_type)
            ),
            Decimal("0"),
        )

    def recalculate_totals(self, save=True):
        self.save()
        return self

    def save(self, *args, **kwargs):

        quantity = Decimal(self.quantity or 1)

        self.weight_g = self.weight_g or Decimal("0")
        self.print_time_h = self.print_time_h or Decimal("0")
        self.labor_time_h = self.labor_time_h or Decimal("0")
        self.material_cost = self.material_cost or Decimal("0")
        self.electricity_cost = self.electricity_cost or Decimal("0")
        self.machine_cost = self.machine_cost or Decimal("0")
        self.maintenance_cost = self.maintenance_cost or Decimal("0")
        self.labor_cost = self.labor_cost or Decimal("0")
        self.packaging_cost = self.packaging_cost or Decimal("0")
        self.extra_cost = self.extra_cost or Decimal("0")
        self.margin_percent = self.margin_percent or Decimal("0")
        self.cost_multiplier = self.cost_multiplier or Decimal("1")
        self.manual_price = self.manual_price or Decimal("0")

        if self.material:
            material_unit_cost = getattr(
                self.material,
                "cost_per_unit",
                Decimal("0")
            ) or Decimal("0")

            self.material_cost = (
                self.weight_g *
                material_unit_cost *
                quantity
            )

        if self.company and self.printer:
            watts = getattr(
                self.printer,
                "power_consumption_w",
                Decimal("0")
            ) or Decimal("0")

            kwh_price = getattr(
                self.company,
                "electricity_price_kwh",
                Decimal("0")
            ) or Decimal("0")

            kwh = (watts * self.print_time_h) / Decimal("1000")

            self.electricity_cost = kwh * kwh_price * quantity

            machine_cost_per_hour = getattr(
                self.printer,
                "machine_cost_per_hour",
                Decimal("0")
            ) or Decimal("0")

            maintenance_cost_per_hour = getattr(
                self.printer,
                "maintenance_cost_per_hour",
                Decimal("0")
            ) or Decimal("0")

            self.machine_cost = (
                self.print_time_h *
                machine_cost_per_hour *
                quantity
            )

            self.maintenance_cost = (
                self.print_time_h *
                maintenance_cost_per_hour *
                quantity
            )

        if self.labor_mode == "automatic" and self.company:
            labor_cost_per_hour = getattr(
                self.company,
                "labor_cost_per_hour",
                Decimal("0")
            ) or Decimal("0")

            self.labor_cost = (
                self.labor_time_h *
                labor_cost_per_hour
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

        base_final_price = self.get_base_final_price()
        extras_total = self.get_extras_total() if self.pk else Decimal("0")

        self.final_price = max(
            Decimal("0"),
            base_final_price + extras_total,
        )

        self.expected_profit = self.final_price - self.total_cost

        if not self.valid_until and self.company:
            quote_validity_days = getattr(
                self.company,
                "quote_validity_days",
                15
            ) or 15

            self.valid_until = (
                timezone.now().date() +
                timezone.timedelta(days=quote_validity_days)
            )

        is_new = self.pk is None

        super().save(*args, **kwargs)

        if is_new and not self.quote_number:
            for _ in range(5):
                try:
                    self.quote_number = generate_unique_quote_number()
                    with transaction.atomic():
                        super().save(update_fields=["quote_number"])
                    break
                except IntegrityError:
                    continue
            else:
                self.quote_number = generate_unique_quote_number(prefix="Q", max_retries=50)
                with transaction.atomic():
                    super().save(update_fields=["quote_number"])

    def __str__(self):
        return self.quote_number or f"Presupuesto #{self.id}"


class QuoteExtra(models.Model):

    quote = models.ForeignKey(
        Quote,
        on_delete=models.CASCADE,
        related_name="extras"
    )

    type = models.CharField(
        max_length=30,
        choices=QUOTE_EXTRA_TYPES,
        default="other"
    )

    name = models.CharField(
        max_length=120,
        default="Extra"
    )

    calculation_type = models.CharField(
        max_length=20,
        choices=QUOTE_EXTRA_CALCULATION_TYPES,
        default="fixed"
    )

    percentage = models.DecimalField(
        max_digits=7,
        decimal_places=3,
        default=0,
        help_text="Porcentaje aplicado sobre el subtotal del presupuesto cuando calculation_type=percentage."
    )

    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
        help_text="Monto fijo o monto manual. Para porcentajes, el monto calculado se expone por serializer."
    )

    active = models.BooleanField(default=True)

    notes = models.TextField(blank=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_quote_extras"
    )

    idempotency_key = models.CharField(
        max_length=120,
        blank=True,
        null=True
    )

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["type", "name", "id"]
        verbose_name = "Extra de presupuesto"
        verbose_name_plural = "Extras de presupuestos"
        constraints = [
            models.UniqueConstraint(
                fields=["quote", "idempotency_key"],
                condition=models.Q(idempotency_key__isnull=False),
                name="unique_quote_extra_idempotency_key"
            ),
        ]

    def clean(self):
        if self.percentage < 0:
            raise ValidationError({
                "percentage": "El porcentaje no puede ser negativo."
            })

        if self.amount < 0:
            raise ValidationError({
                "amount": "El monto no puede ser negativo. Usá tipo descuento para restar."
            })

        if self.calculation_type == "percentage" and self.percentage <= 0:
            raise ValidationError({
                "percentage": "El porcentaje debe ser mayor a cero."
            })

    def get_base_amount(self):
        if not self.quote_id:
            return Decimal("0")

        return self.quote.get_subtotal_amount()

    def get_computed_amount(self):
        if not self.active:
            return Decimal("0")

        if self.calculation_type == "percentage":
            value = (
                self.get_base_amount() *
                Decimal(str(self.percentage or 0)) /
                Decimal("100")
            )
        else:
            value = Decimal(str(self.amount or 0))

        if self.type == "discount":
            return -abs(value)

        return value

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)
        self.quote.recalculate_totals(save=True)

    def delete(self, *args, **kwargs):
        quote = self.quote
        result = super().delete(*args, **kwargs)
        quote.recalculate_totals(save=True)
        return result

    def __str__(self):
        return f"{self.quote} - {self.name}"


class QuoteVersion(models.Model):

    quote = models.ForeignKey(
        Quote,
        on_delete=models.CASCADE,
        related_name="versions"
    )

    version_number = models.PositiveIntegerField(default=1)

    final_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    total_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    expected_profit = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-version_number"]
        unique_together = ("quote", "version_number")
        verbose_name = "Versión de presupuesto"
        verbose_name_plural = "Versiones de presupuestos"

    def __str__(self):
        return f"{self.quote} - v{self.version_number}"


class QuoteAttachment(models.Model):

    quote = models.ForeignKey(
        Quote,
        on_delete=models.CASCADE,
        related_name="attachments"
    )

    file = models.FileField(
        upload_to="quotes/attachments/"
    )

    description = models.TextField(blank=True)

    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="quote_attachments"
    )

    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-uploaded_at"]
        verbose_name = "Adjunto de presupuesto"
        verbose_name_plural = "Adjuntos de presupuestos"

    def __str__(self):
        return f"Adjunto presupuesto #{self.quote_id}"