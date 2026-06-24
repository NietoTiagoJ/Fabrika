from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models
from django.utils import timezone


# ============================================================
# CHOICES
# ============================================================

PERIODICITY = [
    ("weekly", "Semanal"),
    ("monthly", "Mensual"),
    ("yearly", "Anual"),
    ("one_time", "Única vez"),
    ("variable", "Variable"),
]


COST_TYPES = [
    ("expense", "Gasto"),
    ("investment", "Inversión"),
]


COST_BEHAVIOR = [
    ("fixed", "Fijo"),
    ("variable", "Variable"),
    ("semi_variable", "Semi-variable"),
]


PAYMENT_STATUS = [
    ("pending", "Pendiente"),
    ("partial", "Pago parcial"),
    ("paid", "Pagado"),
    ("overdue", "Vencido"),
    ("cancelled", "Cancelado"),
]


EMPLOYEE_COST_TYPES = [
    ("salary", "Sueldo"),
    ("advance", "Adelanto"),
    ("bonus", "Bono"),
    ("commission", "Comisión"),
    ("social_charge", "Carga social"),
    ("overtime", "Hora extra"),
    ("vacation", "Vacaciones"),
    ("severance", "Indemnización"),
    ("other", "Otro"),
]


COST_PAYMENT_METHODS = [
    ("cash", "Efectivo"),
    ("bank_transfer", "Transferencia"),
    ("mercadopago", "Mercado Pago"),
    ("debit_card", "Tarjeta de débito"),
    ("credit_card", "Tarjeta de crédito"),
    ("check", "Cheque"),
    ("account_credit", "Cuenta corriente"),
    ("other", "Otro"),
]


# ============================================================
# HELPERS
# ============================================================

def decimal_or_zero(value):
    return value or Decimal("0")


# ============================================================
# COST CATEGORY
# Categorías de costos:
# Alquiler, Servicios, Sueldos, Marketing, Materiales, etc.
# ============================================================

class CostCategory(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="cost_categories",
    )

    parent = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="children",
    )

    name = models.CharField(max_length=120)

    description = models.TextField(blank=True)

    active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        unique_together = ("company", "name")
        verbose_name = "Categoría de costo"
        verbose_name_plural = "Categorías de costos"
        indexes = [
            models.Index(fields=["company", "active"]),
            models.Index(fields=["company", "name"]),
        ]

    def clean(self):
        if self.parent and self.parent.company_id != self.company_id:
            raise ValidationError("La categoría padre pertenece a otra empresa.")

        if self.parent_id == self.id:
            raise ValidationError("Una categoría no puede ser padre de sí misma.")

    def __str__(self):
        return self.name


# ============================================================
# COST
# Representa una obligación/costo/gasto del negocio.
# No representa necesariamente salida real de dinero.
#
# Ej:
# - Alquiler junio pendiente
# - Internet pagado
# - Compra de filamento pendiente
# - Mantenimiento impresora
# ============================================================

class Cost(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="costs",
    )

    category = models.ForeignKey(
        CostCategory,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="costs",
    )

    name = models.CharField(max_length=150)

    description = models.TextField(blank=True)

    cost_type = models.CharField(
        max_length=20,
        choices=COST_TYPES,
        default="expense",
        help_text="Gasto operativo o inversión.",
    )

    behavior = models.CharField(
        max_length=20,
        choices=COST_BEHAVIOR,
        default="fixed",
        help_text="Indica si el costo es fijo, variable o semi-variable.",
    )

    amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    paid_amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    periodicity = models.CharField(
        max_length=20,
        choices=PERIODICITY,
        default="monthly",
    )

    period_start = models.DateField(
        null=True,
        blank=True,
        help_text="Inicio del período que cubre este costo.",
    )

    period_end = models.DateField(
        null=True,
        blank=True,
        help_text="Fin del período que cubre este costo.",
    )

    due_date = models.DateField(
        null=True,
        blank=True,
        help_text="Fecha de vencimiento.",
    )

    paid_date = models.DateField(
        null=True,
        blank=True,
        help_text="Fecha en la que se pagó completamente.",
    )

    payment_status = models.CharField(
        max_length=20,
        choices=PAYMENT_STATUS,
        default="pending",
    )

    payment_method = models.CharField(
        max_length=30,
        choices=COST_PAYMENT_METHODS,
        blank=True,
        help_text="Método de pago usado o esperado. El movimiento real vive en finance.",
    )

    supplier = models.CharField(
        max_length=150,
        blank=True,
    )

    supplier_tax_id = models.CharField(
        max_length=30,
        blank=True,
        help_text="CUIT/DNI del proveedor, si corresponde.",
    )

    invoice_number = models.CharField(
        max_length=120,
        blank=True,
        help_text="Número de factura, ticket o comprobante.",
    )

    reference_number = models.CharField(
        max_length=120,
        blank=True,
        help_text="Número de transferencia, operación o referencia externa.",
    )

    affects_break_even = models.BooleanField(
        default=True,
        help_text="Si está activo, entra en el cálculo de punto de equilibrio.",
    )

    affects_profit = models.BooleanField(
        default=True,
        help_text="Si está activo, se considera en reportes de resultado.",
    )

    notes = models.TextField(blank=True)

    active = models.BooleanField(default=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_costs",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    cancelled_at = models.DateTimeField(null=True, blank=True)
    cancellation_reason = models.TextField(blank=True)

    class Meta:
        ordering = ["-due_date", "-created_at"]
        verbose_name = "Costo"
        verbose_name_plural = "Costos"
        indexes = [
            models.Index(fields=["company", "payment_status"]),
            models.Index(fields=["company", "due_date"]),
            models.Index(fields=["company", "cost_type"]),
            models.Index(fields=["company", "behavior"]),
            models.Index(fields=["company", "active"]),
        ]

    def clean(self):
        if self.category and self.category.company_id != self.company_id:
            raise ValidationError("La categoría pertenece a otra empresa.")

        if self.period_start and self.period_end:
            if self.period_end < self.period_start:
                raise ValidationError("La fecha de fin no puede ser anterior a la fecha de inicio.")

        if self.paid_date and self.due_date:
            # Permitimos pagar después del vencimiento.
            pass

        if self.paid_amount > self.amount:
            raise ValidationError("El monto pagado no puede superar el monto total del costo.")

        if self.payment_status == "paid" and self.amount <= 0:
            raise ValidationError("No se puede marcar como pagado un costo con monto cero.")

    def normalize_payment_status(self):
        if self.payment_status == "cancelled":
            if not self.cancelled_at:
                self.cancelled_at = timezone.now()
            return

        today = timezone.localdate()

        if self.payment_status == "paid":
            if self.paid_amount == Decimal("0") and self.amount > 0:
                self.paid_amount = self.amount

            if not self.paid_date:
                self.paid_date = today

            return

        if self.amount <= 0:
            self.payment_status = "pending"
            self.paid_amount = Decimal("0")
            self.paid_date = None
            return

        if self.paid_amount >= self.amount:
            self.payment_status = "paid"

            if not self.paid_date:
                self.paid_date = today

            return

        if Decimal("0") < self.paid_amount < self.amount:
            self.payment_status = "partial"
            self.paid_date = None
            return

        if self.due_date and self.due_date < today:
            self.payment_status = "overdue"
            self.paid_date = None
            return

        self.payment_status = "pending"
        self.paid_date = None

    def save(self, *args, **kwargs):
        self.normalize_payment_status()
        super().save(*args, **kwargs)

    @property
    def remaining_amount(self):
        remaining = self.amount - self.paid_amount
        return remaining if remaining > 0 else Decimal("0")

    @property
    def monthly_equivalent(self):
        amount = decimal_or_zero(self.amount)

        if self.periodicity == "weekly":
            return round(amount * Decimal("4.345"), 2)

        if self.periodicity == "monthly":
            return amount

        if self.periodicity == "yearly":
            return round(amount / Decimal("12"), 2)

        if self.periodicity == "one_time":
            return amount

        if self.periodicity == "variable":
            return amount

        return amount

    @property
    def is_paid(self):
        return self.payment_status == "paid"

    @property
    def is_pending(self):
        return self.payment_status in ["pending", "partial", "overdue"]

    @property
    def is_overdue(self):
        if self.payment_status == "paid":
            return False

        if not self.due_date:
            return False

        return self.due_date < timezone.localdate()

    @property
    def days_overdue(self):
        if not self.is_overdue:
            return 0

        return (timezone.localdate() - self.due_date).days

    def mark_paid(self, paid_amount=None, paid_date=None):
        self.paid_amount = paid_amount if paid_amount is not None else self.amount
        self.payment_status = "paid"
        self.paid_date = paid_date or timezone.localdate()
        self.save(update_fields=[
            "paid_amount",
            "payment_status",
            "paid_date",
            "updated_at",
        ])

    def cancel(self, reason=""):
        self.payment_status = "cancelled"
        self.cancelled_at = timezone.now()
        self.cancellation_reason = reason
        self.active = False
        self.save(update_fields=[
            "payment_status",
            "cancelled_at",
            "cancellation_reason",
            "active",
            "updated_at",
        ])

    def __str__(self):
        return f"{self.name} - {self.amount}"


# ============================================================
# EMPLOYEE COST
# Representa costos asociados a empleados/personas:
# sueldo, adelantos, comisiones, bonos, cargas sociales, etc.
# ============================================================

class EmployeeCost(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="employee_costs",
    )

    employee_name = models.CharField(max_length=150)

    employee_role = models.CharField(
        max_length=120,
        blank=True,
        help_text="Rol o puesto. Ej: operador, vendedor, diseñador.",
    )

    cost_type = models.CharField(
        max_length=30,
        choices=EMPLOYEE_COST_TYPES,
        default="salary",
    )

    amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    paid_amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    period_start = models.DateField(
        null=True,
        blank=True,
    )

    period_end = models.DateField(
        null=True,
        blank=True,
    )

    due_date = models.DateField(
        null=True,
        blank=True,
    )

    paid_date = models.DateField(
        null=True,
        blank=True,
    )

    payment_status = models.CharField(
        max_length=20,
        choices=PAYMENT_STATUS,
        default="pending",
    )

    payment_method = models.CharField(
        max_length=30,
        choices=COST_PAYMENT_METHODS,
        blank=True,
    )

    reference_number = models.CharField(
        max_length=120,
        blank=True,
        help_text="Transferencia, recibo o referencia del pago.",
    )

    order = models.ForeignKey(
        "orders.Order",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="employee_costs",
        help_text="Pedido asociado, útil para comisiones o pagos por trabajo.",
    )

    affects_break_even = models.BooleanField(
        default=True,
    )

    affects_profit = models.BooleanField(
        default=True,
    )

    notes = models.TextField(blank=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_employee_costs",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    cancelled_at = models.DateTimeField(null=True, blank=True)
    cancellation_reason = models.TextField(blank=True)

    class Meta:
        ordering = ["-due_date", "-paid_date", "-created_at"]
        verbose_name = "Costo de empleado"
        verbose_name_plural = "Costos de empleados"
        indexes = [
            models.Index(fields=["company", "employee_name"]),
            models.Index(fields=["company", "cost_type"]),
            models.Index(fields=["company", "payment_status"]),
            models.Index(fields=["company", "due_date"]),
            models.Index(fields=["company", "paid_date"]),
        ]

    def clean(self):
        if self.period_start and self.period_end:
            if self.period_end < self.period_start:
                raise ValidationError("La fecha de fin no puede ser anterior a la fecha de inicio.")

        if self.paid_amount > self.amount:
            raise ValidationError("El monto pagado no puede superar el monto total.")

        if self.order and self.order.company_id != self.company_id:
            raise ValidationError("El pedido pertenece a otra empresa.")

    def normalize_payment_status(self):
        if self.payment_status == "cancelled":
            if not self.cancelled_at:
                self.cancelled_at = timezone.now()
            return

        today = timezone.localdate()

        if self.payment_status == "paid":
            if self.paid_amount == Decimal("0") and self.amount > 0:
                self.paid_amount = self.amount

            if not self.paid_date:
                self.paid_date = today

            return

        if self.amount <= 0:
            self.payment_status = "pending"
            self.paid_amount = Decimal("0")
            self.paid_date = None
            return

        if self.paid_amount >= self.amount:
            self.payment_status = "paid"

            if not self.paid_date:
                self.paid_date = today

            return

        if Decimal("0") < self.paid_amount < self.amount:
            self.payment_status = "partial"
            self.paid_date = None
            return

        if self.due_date and self.due_date < today:
            self.payment_status = "overdue"
            self.paid_date = None
            return

        self.payment_status = "pending"
        self.paid_date = None

    def save(self, *args, **kwargs):
        self.normalize_payment_status()
        super().save(*args, **kwargs)

    @property
    def remaining_amount(self):
        remaining = self.amount - self.paid_amount
        return remaining if remaining > 0 else Decimal("0")

    @property
    def is_paid(self):
        return self.payment_status == "paid"

    @property
    def is_pending(self):
        return self.payment_status in ["pending", "partial", "overdue"]

    @property
    def is_overdue(self):
        if self.payment_status == "paid":
            return False

        if not self.due_date:
            return False

        return self.due_date < timezone.localdate()

    @property
    def days_overdue(self):
        if not self.is_overdue:
            return 0

        return (timezone.localdate() - self.due_date).days

    def mark_paid(self, paid_amount=None, paid_date=None):
        self.paid_amount = paid_amount if paid_amount is not None else self.amount
        self.payment_status = "paid"
        self.paid_date = paid_date or timezone.localdate()
        self.save(update_fields=[
            "paid_amount",
            "payment_status",
            "paid_date",
            "updated_at",
        ])

    def cancel(self, reason=""):
        self.payment_status = "cancelled"
        self.cancelled_at = timezone.now()
        self.cancellation_reason = reason
        self.save(update_fields=[
            "payment_status",
            "cancelled_at",
            "cancellation_reason",
            "updated_at",
        ])

    def __str__(self):
        return f"{self.employee_name} - {self.get_cost_type_display()} - {self.amount}"


# ============================================================
# COST SETTING
# Configuración de costeo general.
# Se usa para presupuestos, punto de equilibrio y defaults.
# ============================================================

class CostSetting(models.Model):
    company = models.OneToOneField(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="cost_setting",
    )

    currency = models.CharField(
        max_length=10,
        default="ARS",
    )

    electricity_cost_per_kwh = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
        help_text="Costo por kWh.",
    )

    electricity_cost_per_hour = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
        help_text="Costo estimado por hora. Útil si no se calcula por kWh.",
    )

    labor_cost_per_hour = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    machine_depreciation_per_hour = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    maintenance_cost_per_hour = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    default_profit_margin = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
        help_text="Porcentaje. Ej: 40 para 40%.",
    )

    default_cost_multiplier = models.DecimalField(
        max_digits=8,
        decimal_places=2,
        default=1,
        validators=[MinValueValidator(Decimal("0.01"))],
        help_text="Multiplicador por defecto. Ej: 5 para x5.",
    )

    waste_factor = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        default=1,
        validators=[MinValueValidator(Decimal("1.00"))],
        help_text="Factor multiplicador. Ej: 1.10 para 10% extra.",
    )

    payment_fee_percent = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    marketplace_fee_percent = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    reserve_percent = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
        help_text="Porcentaje sugerido para fondo de reserva.",
    )

    tax_percent = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
        help_text="Porcentaje impositivo estimado si se quiere incluir en costos.",
    )

    active = models.BooleanField(default=True)

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Configuración de costos"
        verbose_name_plural = "Configuraciones de costos"

    def calculate_payment_fee(self, amount):
        amount = decimal_or_zero(amount)
        return round(amount * (self.payment_fee_percent / Decimal("100")), 2)

    def calculate_marketplace_fee(self, amount):
        amount = decimal_or_zero(amount)
        return round(amount * (self.marketplace_fee_percent / Decimal("100")), 2)

    def calculate_tax_amount(self, amount):
        amount = decimal_or_zero(amount)
        return round(amount * (self.tax_percent / Decimal("100")), 2)

    def calculate_reserve_amount(self, profit):
        profit = decimal_or_zero(profit)
        return round(profit * (self.reserve_percent / Decimal("100")), 2)

    def __str__(self):
        return f"Configuración de costos - {self.company}"