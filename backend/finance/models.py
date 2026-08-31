from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import Sum
from django.utils import timezone


# ============================================================
# CHOICES
# ============================================================

ACCOUNT_TYPES = [
    ("cash", "Efectivo"),
    ("bank", "Banco"),
    ("wallet", "Billetera virtual"),
    ("mercadopago", "Mercado Pago"),
    ("savings", "Ahorro / Reserva"),
    ("credit", "Crédito"),
    ("other", "Otro"),
]


PAYMENT_METHOD_TYPES = [
    ("cash", "Efectivo"),
    ("bank_transfer", "Transferencia bancaria"),
    ("mercadopago", "Mercado Pago"),
    ("debit_card", "Tarjeta de débito"),
    ("credit_card", "Tarjeta de crédito"),
    ("qr", "QR"),
    ("check", "Cheque"),
    ("account_credit", "Cuenta corriente"),
    ("other", "Otro"),
]


FINANCIAL_CATEGORY_TYPES = [
    ("income", "Ingreso"),
    ("expense", "Egreso"),
    ("transfer", "Transferencia"),
    ("adjustment", "Ajuste"),
    ("mixed", "Mixta"),
]


MOVEMENT_TYPES = [
    ("income", "Ingreso"),
    ("expense", "Egreso"),
    ("transfer", "Transferencia"),
    ("adjustment", "Ajuste"),
]


MOVEMENT_STATUS = [
    ("pending", "Pendiente"),
    ("completed", "Completado"),
    ("cancelled", "Cancelado"),
    ("failed", "Fallido"),
]


MOVEMENT_ORIGINS = [
    ("manual", "Manual"),
    ("order_payment", "Cobro de pedido"),
    ("cost", "Costo"),
    ("employee_cost", "Costo de empleado"),
    ("inventory_purchase", "Compra de inventario"),
    ("reserve_fund", "Fondo de reserva"),
    ("profit_distribution", "Distribución de ganancia"),
    ("opening_balance", "Saldo inicial"),
    ("adjustment", "Ajuste"),
    ("other", "Otro"),
]


ADJUSTMENT_DIRECTIONS = [
    ("increase", "Aumenta caja"),
    ("decrease", "Disminuye caja"),
]


FINANCIAL_PERIOD_TYPES = [
    ("monthly", "Mensual"),
    ("quarterly", "Trimestral"),
    ("yearly", "Anual"),
    ("custom", "Personalizado"),
]


FINANCIAL_PERIOD_STATUS = [
    ("open", "Abierto"),
    ("closed", "Cerrado"),
]


RESERVE_TRANSACTION_TYPES = [
    ("contribution", "Aporte"),
    ("withdrawal", "Retiro"),
    ("adjustment", "Ajuste"),
]


GOAL_TYPES = [
    ("sales", "Ventas"),
    ("profit", "Ganancia"),
    ("orders", "Pedidos"),
    ("savings", "Ahorro"),
    ("cashflow", "Flujo de caja"),
    ("collections", "Cobranzas"),
    ("break_even", "Punto de equilibrio"),
    ("other", "Otro"),
]


GOAL_STATUS = [
    ("active", "Activo"),
    ("completed", "Completado"),
    ("failed", "No cumplido"),
    ("cancelled", "Cancelado"),
]


PROFIT_DISTRIBUTION_TYPES = [
    ("employee", "Empleado"),
    ("company", "Empresa"),
    ("partner", "Socio"),
    ("reserve", "Fondo de reserva"),
    ("other", "Otro"),
]


PROFIT_DISTRIBUTION_STATUS = [
    ("pending", "Pendiente"),
    ("paid", "Pagado"),
    ("cancelled", "Cancelado"),
]


# ============================================================
# FINANCIAL PERIOD
# Sirve para agrupar movimientos por mes/año y, más adelante,
# cerrar períodos financieros sin recalcular todo cada vez.
# ============================================================

class FinancialPeriod(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="finance_periods",
    )

    name = models.CharField(max_length=120)

    period_type = models.CharField(
        max_length=20,
        choices=FINANCIAL_PERIOD_TYPES,
        default="monthly",
    )

    start_date = models.DateField()
    end_date = models.DateField()

    status = models.CharField(
        max_length=20,
        choices=FINANCIAL_PERIOD_STATUS,
        default="open",
    )

    notes = models.TextField(blank=True)

    closed_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-start_date"]
        unique_together = ("company", "start_date", "end_date")
        verbose_name = "Período financiero"
        verbose_name_plural = "Períodos financieros"

    def clean(self):
        if self.end_date < self.start_date:
            raise ValidationError("La fecha de fin no puede ser anterior a la fecha de inicio.")

    def close(self):
        self.status = "closed"
        self.closed_at = timezone.now()
        self.save(update_fields=["status", "closed_at", "updated_at"])

    def __str__(self):
        return f"{self.name} - {self.company}"


# ============================================================
# FINANCIAL ACCOUNT
# Representa cajas/cuentas donde hay dinero.
# Ej: Efectivo, Banco, Mercado Pago, Fondo de reserva.
# ============================================================

class FinancialAccount(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="financial_accounts",
    )

    name = models.CharField(max_length=120)

    account_type = models.CharField(
        max_length=30,
        choices=ACCOUNT_TYPES,
        default="cash",
    )

    currency = models.CharField(
        max_length=10,
        default="ARS",
    )

    initial_balance = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    current_balance = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
    )

    include_in_cashflow = models.BooleanField(
        default=True,
        help_text="Si está activo, esta cuenta participa en caja actual y caja proyectada.",
    )

    is_default = models.BooleanField(default=False)

    description = models.TextField(blank=True)

    active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        unique_together = ("company", "name")
        verbose_name = "Cuenta financiera"
        verbose_name_plural = "Cuentas financieras"

    def save(self, *args, **kwargs):
        if self._state.adding and self.current_balance == Decimal("0"):
            self.current_balance = self.initial_balance

        if self.is_default:
            FinancialAccount.objects.filter(
                company=self.company,
                is_default=True,
            ).exclude(pk=self.pk).update(is_default=False)

        super().save(*args, **kwargs)

    def recalculate_balance(self, save=True):
        """
        Recalcula el saldo desde movimientos completed.
        Útil para corregir caja si hubo migraciones o ajustes.
        """

        income = (
            self.movements.filter(
                status="completed",
                movement_type="income",
                affects_balance=True,
            ).aggregate(total=Sum("amount"))["total"]
            or Decimal("0")
        )

        expenses = (
            self.movements.filter(
                status="completed",
                movement_type="expense",
                affects_balance=True,
            ).aggregate(total=Sum("amount"))["total"]
            or Decimal("0")
        )

        outgoing_transfers = (
            self.movements.filter(
                status="completed",
                movement_type="transfer",
                affects_balance=True,
            ).aggregate(total=Sum("amount"))["total"]
            or Decimal("0")
        )

        incoming_transfers = (
            self.incoming_transfers.filter(
                status="completed",
                movement_type="transfer",
                affects_balance=True,
            ).aggregate(total=Sum("amount"))["total"]
            or Decimal("0")
        )

        adjustment_increases = (
            self.movements.filter(
                status="completed",
                movement_type="adjustment",
                adjustment_direction="increase",
                affects_balance=True,
            ).aggregate(total=Sum("amount"))["total"]
            or Decimal("0")
        )

        adjustment_decreases = (
            self.movements.filter(
                status="completed",
                movement_type="adjustment",
                adjustment_direction="decrease",
                affects_balance=True,
            ).aggregate(total=Sum("amount"))["total"]
            or Decimal("0")
        )

        self.current_balance = (
            self.initial_balance
            + income
            - expenses
            - outgoing_transfers
            + incoming_transfers
            + adjustment_increases
            - adjustment_decreases
        )

        if save:
            self.save(update_fields=["current_balance", "updated_at"])

        return self.current_balance

    def __str__(self):
        return f"{self.name} - {self.current_balance} {self.currency}"


# ============================================================
# PAYMENT METHOD
# Cómo se cobra o paga.
# ============================================================

class PaymentMethod(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="payment_methods",
    )

    name = models.CharField(max_length=120)

    method_type = models.CharField(
        max_length=30,
        choices=PAYMENT_METHOD_TYPES,
        default="cash",
    )

    fee_percent = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        default=0,
        help_text="Porcentaje de comisión. Ej: 6.50 para 6,5%.",
    )

    fixed_fee = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
        help_text="Comisión fija por operación.",
    )

    active = models.BooleanField(default=True)

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        unique_together = ("company", "name")
        verbose_name = "Método de pago"
        verbose_name_plural = "Métodos de pago"

    def calculate_fee(self, amount):
        amount = amount or Decimal("0")
        percent_fee = amount * (self.fee_percent / Decimal("100"))
        return percent_fee + self.fixed_fee

    def __str__(self):
        return self.name


# ============================================================
# FINANCIAL CATEGORY
# Categorías para movimientos.
# Ej: Venta, Alquiler, Sueldos, Marketing, Materiales.
# ============================================================

class FinancialCategory(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="financial_categories",
    )

    parent = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="children",
    )

    name = models.CharField(max_length=120)

    category_type = models.CharField(
        max_length=20,
        choices=FINANCIAL_CATEGORY_TYPES,
        default="mixed",
    )

    description = models.TextField(blank=True)

    active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["category_type", "name"]
        unique_together = ("company", "name")
        verbose_name = "Categoría financiera"
        verbose_name_plural = "Categorías financieras"

    def __str__(self):
        return self.name


# ============================================================
# RESERVE FUND
# Fondo de reserva.
# Ej: comprar impresora, emergencia, mantenimiento grande.
# ============================================================

class ReserveFund(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="finance_reserve_funds",
    )

    account = models.ForeignKey(
        FinancialAccount,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reserve_funds",
        help_text="Cuenta asociada al fondo, si se quiere separar la caja.",
    )

    name = models.CharField(max_length=150)

    target_amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    current_amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    monthly_contribution = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    purpose = models.TextField(blank=True)

    active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        verbose_name = "Fondo de reserva"
        verbose_name_plural = "Fondos de reserva"

    @property
    def progress_percent(self):
        if not self.target_amount:
            return 0

        return round((self.current_amount / self.target_amount) * 100, 2)

    @property
    def remaining_amount(self):
        remaining = self.target_amount - self.current_amount
        return remaining if remaining > 0 else Decimal("0")

    def __str__(self):
        return self.name


class ReserveFundTransaction(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="reserve_fund_transactions",
    )

    reserve_fund = models.ForeignKey(
        ReserveFund,
        on_delete=models.CASCADE,
        related_name="transactions",
    )

    movement = models.OneToOneField(
        "finance.FinancialMovement",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reserve_transaction",
    )

    transaction_type = models.CharField(
        max_length=20,
        choices=RESERVE_TRANSACTION_TYPES,
        default="contribution",
    )

    amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
    )

    date = models.DateField(default=timezone.localdate)

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-date", "-created_at"]
        verbose_name = "Movimiento de fondo de reserva"
        verbose_name_plural = "Movimientos de fondos de reserva"

    def clean(self):
        if self.reserve_fund and self.company_id != self.reserve_fund.company_id:
            raise ValidationError("El fondo de reserva pertenece a otra empresa.")

    def __str__(self):
        return f"{self.reserve_fund} - {self.amount}"


# ============================================================
# FINANCIAL MOVEMENT
# Modelo central.
# Todo ingreso, egreso, transferencia o ajuste pasa por acá.
# ============================================================

class FinancialMovement(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="financial_movements",
    )

    period = models.ForeignKey(
        FinancialPeriod,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="movements",
    )

    account = models.ForeignKey(
        FinancialAccount,
        on_delete=models.PROTECT,
        related_name="movements",
    )

    destination_account = models.ForeignKey(
        FinancialAccount,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="incoming_transfers",
        help_text="Solo se usa en transferencias.",
    )

    movement_type = models.CharField(
        max_length=20,
        choices=MOVEMENT_TYPES,
    )

    status = models.CharField(
        max_length=20,
        choices=MOVEMENT_STATUS,
        default="completed",
    )

    origin = models.CharField(
        max_length=30,
        choices=MOVEMENT_ORIGINS,
        default="manual",
    )

    category = models.ForeignKey(
        FinancialCategory,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="movements",
    )

    payment_method = models.ForeignKey(
        PaymentMethod,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="movements",
    )

    amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
    )

    fee_amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
        help_text="Comisión asociada al movimiento.",
    )

    currency = models.CharField(
        max_length=10,
        default="ARS",
    )

    transaction_date = models.DateField(
        default=timezone.localdate,
        help_text="Fecha en que ocurrió o debería ocurrir el movimiento.",
    )

    due_date = models.DateField(
        null=True,
        blank=True,
        help_text="Fecha de vencimiento si el movimiento está pendiente.",
    )

    paid_date = models.DateField(
        null=True,
        blank=True,
        help_text="Fecha efectiva de pago/cobro.",
    )

    adjustment_direction = models.CharField(
        max_length=20,
        choices=ADJUSTMENT_DIRECTIONS,
        null=True,
        blank=True,
        help_text="Solo se usa si movement_type=adjustment.",
    )

    affects_balance = models.BooleanField(
        default=True,
        help_text="Si está apagado, el movimiento queda registrado pero no afecta caja.",
    )

    is_reconciled = models.BooleanField(
        default=False,
        help_text="Indica si fue conciliado contra banco/cuenta real.",
    )

    reconciled_at = models.DateTimeField(null=True, blank=True)

    description = models.CharField(max_length=255)

    notes = models.TextField(blank=True)

    reference_number = models.CharField(
        max_length=120,
        blank=True,
        help_text="Número externo: operación bancaria, comprobante, transferencia, etc.",
    )

    receipt_number = models.CharField(
        max_length=120,
        blank=True,
        help_text="Número de recibo/factura/comprobante interno.",
    )

    # ----------------------------
    # Relaciones con módulos del sistema
    # ----------------------------

    commercial_contact = models.ForeignKey(
        "commercial_contacts.CommercialContact",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="financial_movements",
        help_text="Contacto comercial asociado al movimiento: proveedor, servicio, acreedor, profesional, etc.",
    )

    client = models.ForeignKey(
        "clients.Client",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="financial_movements",
    )

    order = models.ForeignKey(
        "orders.Order",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="financial_movements",
    )

    order_payment = models.OneToOneField(
        "orders.OrderPayment",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="financial_movement",
        help_text="Si el movimiento nace de un pago de pedido.",
    )

    cost = models.ForeignKey(
        "costs.Cost",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="financial_movements",
    )

    employee_cost = models.ForeignKey(
        "costs.EmployeeCost",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="financial_movements",
    )

    inventory_item = models.ForeignKey(
        "inventory.Inventory",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="financial_movements",
        help_text="Producto/material comprado, si corresponde.",
    )

    inventory_movement = models.ForeignKey(
        "inventory.InventoryMovement",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="financial_movements",
    )

    reserve_fund = models.ForeignKey(
        ReserveFund,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="financial_movements",
    )

    profit_distribution = models.ForeignKey(
        "finance.ProfitDistribution",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="financial_movements",
    )

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_financial_movements",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    cancelled_at = models.DateTimeField(null=True, blank=True)
    cancellation_reason = models.TextField(blank=True)

    class Meta:
        ordering = ["-transaction_date", "-created_at"]
        indexes = [
            models.Index(fields=["company", "transaction_date"]),
            models.Index(fields=["company", "status"]),
            models.Index(fields=["company", "movement_type"]),
            models.Index(fields=["company", "origin"]),
        ]
        verbose_name = "Movimiento financiero"
        verbose_name_plural = "Movimientos financieros"

    def clean(self):
        if self.account and self.company_id != self.account.company_id:
            raise ValidationError("La cuenta pertenece a otra empresa.")

        if self.destination_account:
            if self.company_id != self.destination_account.company_id:
                raise ValidationError("La cuenta destino pertenece a otra empresa.")

        if self.movement_type == "transfer":
            if not self.destination_account:
                raise ValidationError("Una transferencia necesita una cuenta destino.")

            if self.account_id == self.destination_account_id:
                raise ValidationError("La cuenta origen y destino no pueden ser la misma.")

        if self.movement_type != "transfer" and self.destination_account:
            raise ValidationError("Solo las transferencias pueden tener cuenta destino.")

        if self.movement_type == "adjustment" and not self.adjustment_direction:
            raise ValidationError("Un ajuste necesita indicar si aumenta o disminuye caja.")

        if self.movement_type != "adjustment" and self.adjustment_direction:
            raise ValidationError("Solo los ajustes pueden tener dirección de ajuste.")

        if self.category and self.category.company_id != self.company_id:
            raise ValidationError("La categoría financiera pertenece a otra empresa.")

        if self.payment_method and self.payment_method.company_id != self.company_id:
            raise ValidationError("El método de pago pertenece a otra empresa.")

        if self.client and self.client.company_id != self.company_id:
            raise ValidationError("El cliente pertenece a otra empresa.")

        if self.order and self.order.company_id != self.company_id:
            raise ValidationError("El pedido pertenece a otra empresa.")

        if self.cost and self.cost.company_id != self.company_id:
            raise ValidationError("El costo pertenece a otra empresa.")

        if self.employee_cost and self.employee_cost.company_id != self.company_id:
            raise ValidationError("El costo de empleado pertenece a otra empresa.")

        if self.reserve_fund and self.reserve_fund.company_id != self.company_id:
            raise ValidationError("El fondo de reserva pertenece a otra empresa.")

    def save(self, *args, **kwargs):
        if self.status == "completed" and not self.paid_date:
            self.paid_date = self.transaction_date

        if self.status == "cancelled" and not self.cancelled_at:
            self.cancelled_at = timezone.now()

        super().save(*args, **kwargs)

    @property
    def net_amount(self):
        """
        Monto neto útil para cobros con comisión.
        En ingresos: amount - fee.
        En egresos: amount + fee.
        """
        if self.movement_type == "income":
            return self.amount - self.fee_amount

        if self.movement_type == "expense":
            return self.amount + self.fee_amount

        return self.amount

    @property
    def signed_amount(self):
        """
        Impacto global simple:
        ingreso positivo, egreso negativo.
        Transferencia da 0 porque mueve plata entre cuentas propias.
        """
        if self.movement_type == "income":
            return self.amount

        if self.movement_type == "expense":
            return -self.amount

        if self.movement_type == "transfer":
            return Decimal("0")

        if self.movement_type == "adjustment":
            if self.adjustment_direction == "increase":
                return self.amount
            if self.adjustment_direction == "decrease":
                return -self.amount

        return Decimal("0")

    @property
    def is_pending(self):
        return self.status == "pending"

    @property
    def is_completed(self):
        return self.status == "completed"

    @property
    def is_overdue(self):
        if self.status != "pending" or not self.due_date:
            return False

        return self.due_date < timezone.localdate()

    def mark_completed(self, paid_date=None):
        self.status = "completed"
        self.paid_date = paid_date or timezone.localdate()
        self.save(update_fields=["status", "paid_date", "updated_at"])

    def cancel(self, reason=""):
        self.status = "cancelled"
        self.cancelled_at = timezone.now()
        self.cancellation_reason = reason
        self.save(update_fields=[
            "status",
            "cancelled_at",
            "cancellation_reason",
            "updated_at",
        ])

    def __str__(self):
        return f"{self.get_movement_type_display()} - {self.amount} - {self.description}"


# ============================================================
# FINANCIAL GOAL
# Objetivos: ventas, ganancia, ahorro, cobranza, etc.
# ============================================================

class FinancialGoal(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="finance_goals",
    )

    goal_type = models.CharField(
        max_length=30,
        choices=GOAL_TYPES,
        default="sales",
    )

    name = models.CharField(max_length=150)

    target_amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    current_amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    target_quantity = models.PositiveIntegerField(default=0)
    current_quantity = models.PositiveIntegerField(default=0)

    period_start = models.DateField()
    period_end = models.DateField()

    status = models.CharField(
        max_length=20,
        choices=GOAL_STATUS,
        default="active",
    )

    active = models.BooleanField(default=True)

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-period_start"]
        verbose_name = "Objetivo financiero"
        verbose_name_plural = "Objetivos financieros"

    def clean(self):
        if self.period_end < self.period_start:
            raise ValidationError("La fecha de fin no puede ser anterior a la fecha de inicio.")

    @property
    def progress_percent(self):
        if self.target_amount and self.target_amount > 0:
            return round((self.current_amount / self.target_amount) * 100, 2)

        if self.target_quantity and self.target_quantity > 0:
            return round((self.current_quantity / self.target_quantity) * 100, 2)

        return 0

    @property
    def days_left(self):
        today = timezone.localdate()
        if self.period_end < today:
            return 0

        return (self.period_end - today).days

    def __str__(self):
        return self.name


# ============================================================
# PROFIT DISTRIBUTION
# Distribución de ganancia: empleado, socio, empresa, reserva.
# ============================================================

class ProfitDistribution(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="finance_profit_distributions",
    )

    order = models.ForeignKey(
        "orders.Order",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="finance_profit_distributions",
    )

    reserve_fund = models.ForeignKey(
        ReserveFund,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="profit_distributions",
    )

    recipient_type = models.CharField(
        max_length=30,
        choices=PROFIT_DISTRIBUTION_TYPES,
        default="employee",
    )

    recipient_name = models.CharField(max_length=150)

    amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    percentage = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        default=0,
        help_text="Porcentaje aplicado sobre la ganancia. Ej: 15 para 15%.",
    )

    period_start = models.DateField(null=True, blank=True)
    period_end = models.DateField(null=True, blank=True)

    due_date = models.DateField(null=True, blank=True)
    paid_date = models.DateField(null=True, blank=True)

    payment_status = models.CharField(
        max_length=20,
        choices=PROFIT_DISTRIBUTION_STATUS,
        default="pending",
    )

    notes = models.TextField(blank=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_profit_distributions",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Distribución de ganancia"
        verbose_name_plural = "Distribuciones de ganancias"

    def clean(self):
        if self.order and self.order.company_id != self.company_id:
            raise ValidationError("El pedido pertenece a otra empresa.")

        if self.reserve_fund and self.reserve_fund.company_id != self.company_id:
            raise ValidationError("El fondo de reserva pertenece a otra empresa.")

        if self.period_start and self.period_end:
            if self.period_end < self.period_start:
                raise ValidationError("La fecha de fin no puede ser anterior a la fecha de inicio.")

    @property
    def is_paid(self):
        return self.payment_status == "paid"

    def mark_paid(self, paid_date=None):
        self.payment_status = "paid"
        self.paid_date = paid_date or timezone.localdate()
        self.save(update_fields=["payment_status", "paid_date", "updated_at"])

    def __str__(self):
        return f"{self.recipient_name} - {self.amount}"


# ============================================================
# FINANCIAL ATTACHMENT
# Comprobantes: facturas, tickets, transferencias, recibos.
# Puede vincularse a movimiento, costo, sueldo, pedido, reserva, etc.
# ============================================================

class FinancialAttachment(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="finance_attachments",
    )

    movement = models.ForeignKey(
        FinancialMovement,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="attachments",
    )

    cost = models.ForeignKey(
        "costs.Cost",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="finance_attachments",
    )

    employee_cost = models.ForeignKey(
        "costs.EmployeeCost",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="finance_attachments",
    )

    order = models.ForeignKey(
        "orders.Order",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="finance_attachments",
    )

    reserve_fund = models.ForeignKey(
        ReserveFund,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="attachments",
    )

    financial_goal = models.ForeignKey(
        FinancialGoal,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="attachments",
    )

    profit_distribution = models.ForeignKey(
        ProfitDistribution,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="attachments",
    )

    file = models.FileField(
        upload_to="finance/attachments/",
    )

    original_filename = models.CharField(
        max_length=255,
        blank=True,
    )

    mime_type = models.CharField(
        max_length=120,
        blank=True,
    )

    size_bytes = models.PositiveIntegerField(
        default=0,
    )

    description = models.TextField(blank=True)

    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="uploaded_financial_attachments",
    )

    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-uploaded_at"]
        verbose_name = "Comprobante financiero"
        verbose_name_plural = "Comprobantes financieros"

    def clean(self):
        linked_objects = [
            self.movement,
            self.cost,
            self.employee_cost,
            self.order,
            self.reserve_fund,
            self.financial_goal,
            self.profit_distribution,
        ]

        if not any(linked_objects):
            raise ValidationError("El comprobante debe estar asociado a algún registro financiero.")

        if self.movement and self.movement.company_id != self.company_id:
            raise ValidationError("El movimiento pertenece a otra empresa.")

        if self.cost and self.cost.company_id != self.company_id:
            raise ValidationError("El costo pertenece a otra empresa.")

        if self.employee_cost and self.employee_cost.company_id != self.company_id:
            raise ValidationError("El costo de empleado pertenece a otra empresa.")

        if self.order and self.order.company_id != self.company_id:
            raise ValidationError("El pedido pertenece a otra empresa.")

        if self.reserve_fund and self.reserve_fund.company_id != self.company_id:
            raise ValidationError("El fondo de reserva pertenece a otra empresa.")

        if self.financial_goal and self.financial_goal.company_id != self.company_id:
            raise ValidationError("El objetivo financiero pertenece a otra empresa.")

        if self.profit_distribution and self.profit_distribution.company_id != self.company_id:
            raise ValidationError("La distribución de ganancia pertenece a otra empresa.")

    def save(self, *args, **kwargs):
        if self.file:
            if not self.original_filename:
                self.original_filename = self.file.name

            if not self.size_bytes and hasattr(self.file, "size"):
                self.size_bytes = self.file.size

        super().save(*args, **kwargs)

    def __str__(self):
        return f"Comprobante financiero #{self.id}"