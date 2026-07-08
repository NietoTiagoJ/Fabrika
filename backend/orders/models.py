from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone

from documents.models import generate_document_number


ORDER_STATUS = [
    ("draft", "Borrador"),
    ("pending", "Pendiente"),
    ("approved", "Aprobado"),
    ("in_production", "En producción"),
    ("ready", "Listo"),
    ("delivered", "Entregado"),
    ("cancelled", "Cancelado"),
]

ORDER_ITEM_STATUS = [
    ("pending", "Pendiente"),
    ("approved", "Aprobado"),
    ("production_pending", "Producción pendiente"),
    ("in_production", "En producción"),
    ("ready", "Listo"),
    ("delivered", "Entregado"),
    ("cancelled", "Cancelado"),
]

ORDER_ITEM_TYPES = [
    ("printed_product", "Producto impreso"),
    ("custom_product", "Producto personalizado"),
    ("design_service", "Servicio de diseño"),
    ("training", "Capacitación"),
    ("machine_sale", "Venta de máquina"),
    ("technical_service", "Servicio técnico"),
    ("repair", "Reparación"),
    ("material_sale", "Venta de material"),
    ("accessory_sale", "Venta de accesorio"),
    ("other", "Otro"),
]

SALE_TYPES = [
    ("cash", "Contado"),
    ("deposit", "Seña + saldo"),
    ("account", "Cuenta corriente"),
    ("consignment", "Consignación"),
]

PAYMENT_STATUS = [
    ("pending", "Pendiente"),
    ("partial", "Pago parcial"),
    ("paid", "Pagado"),
    ("overdue", "Vencido"),
    ("cancelled", "Cancelado"),
]

ORDER_EXTRA_TYPES = [
    ("shipping", "Envío"),
    ("tax", "Impuesto"),
    ("fee", "Recargo"),
    ("discount", "Descuento"),
    ("other", "Otro"),
]

ORDER_EXTRA_CALCULATION_TYPES = [
    ("fixed", "Monto fijo"),
    ("percentage", "Porcentaje"),
]

ORDER_PRIORITY = [
    ("low", "Baja"),
    ("normal", "Normal"),
    ("high", "Alta"),
    ("urgent", "Urgente"),
]

SERVICE_CATEGORIES = [
    ("design", "Diseño"),
    ("modeling", "Modelado"),
    ("slicing", "Laminado"),
    ("painting", "Pintura"),
    ("postprocess", "Postproceso"),
    ("assembly", "Armado"),
    ("quality", "Control de calidad"),
    ("packaging", "Embalaje"),
    ("training", "Capacitación"),
    ("technical", "Técnico"),
    ("other", "Otro"),
]


class Order(models.Model):
    order_number = models.CharField(
        max_length=20,
        unique=True,
        blank=True,
        editable=False,
    )

    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="orders",
    )

    client = models.ForeignKey(
        "clients.Client",
        on_delete=models.CASCADE,
        related_name="orders",
    )

    quote = models.OneToOneField(
        "quotes.Quote",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="order",
    )

    status = models.CharField(
        max_length=30,
        choices=ORDER_STATUS,
        default="pending",
    )

    priority = models.CharField(
        max_length=20,
        choices=ORDER_PRIORITY,
        default="normal",
    )

    sale_type = models.CharField(
        max_length=30,
        choices=SALE_TYPES,
        default="cash",
    )

    payment_status = models.CharField(
        max_length=20,
        choices=PAYMENT_STATUS,
        default="pending",
    )

    estimated_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    real_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    final_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    paid_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    pending_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    estimated_profit = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    real_profit = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    due_date = models.DateField(
        null=True,
        blank=True,
    )

    approved_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    ready_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    delivered_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    cancelled_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    notes = models.TextField(blank=True)

    internal_notes = models.TextField(blank=True)

    active = models.BooleanField(default=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_orders",
    )

    idempotency_key = models.CharField(
        max_length=120,
        blank=True,
        null=True,
        help_text="Clave opcional para evitar pedidos duplicados.",
    )

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Pedido"
        verbose_name_plural = "Pedidos"
        constraints = [
            models.UniqueConstraint(
                fields=["company", "idempotency_key"],
                condition=models.Q(idempotency_key__isnull=False),
                name="unique_order_idempotency_key_per_company",
            ),
        ]

    @property
    def is_overdue(self):
        if not self.due_date:
            return False

        if self.status in ["delivered", "cancelled"]:
            return False

        return self.due_date < timezone.now().date()

    @property
    def progress_percent(self):
        progress_map = {
            "draft": 0,
            "pending": 0,
            "approved": 15,
            "in_production": 55,
            "ready": 90,
            "delivered": 100,
            "cancelled": 0,
        }
        return progress_map.get(self.status, 0)

    def update_payment_status(self):
        if self.status == "cancelled":
            self.payment_status = "cancelled"
        elif self.final_price <= 0:
            self.payment_status = "pending"
        elif self.paid_amount <= 0:
            self.payment_status = "pending"
        elif self.paid_amount < self.final_price:
            self.payment_status = "partial"
        else:
            self.payment_status = "paid"

    def get_items_subtotal(self):
        return sum(
            (item.total_price for item in self.items.filter(active=True)),
            Decimal("0"),
        )

    def get_extras_total(self):
        return sum(
            (extra.get_computed_amount() for extra in self.extras.filter(active=True)),
            Decimal("0"),
        )

    def recalculate_totals(self, save=True):
        items = self.items.filter(active=True)

        subtotal = self.get_items_subtotal()
        extras_total = self.get_extras_total()

        self.final_price = max(Decimal("0"), subtotal + extras_total)

        self.estimated_cost = sum(
            (item.estimated_cost for item in items),
            Decimal("0"),
        )

        self.real_cost = sum(
            (item.real_cost for item in items),
            Decimal("0"),
        )

        self.paid_amount = sum(
            (payment.amount for payment in self.payments.all()),
            Decimal("0"),
        )

        self.pending_amount = self.final_price - self.paid_amount
        self.estimated_profit = self.final_price - self.estimated_cost
        self.real_profit = self.final_price - self.real_cost

        self.update_payment_status()

        if save:
            self.save(update_fields=[
                "final_price",
                "estimated_cost",
                "real_cost",
                "paid_amount",
                "pending_amount",
                "payment_status",
                "estimated_profit",
                "real_profit",
                "updated_at",
            ])

        return self

    def save(self, *args, **kwargs):
        is_new = self.pk is None
        old_status = None

        if not is_new:
            old_status = (
                Order.objects
                .filter(pk=self.pk)
                .values_list("status", flat=True)
                .first()
            )

        self.pending_amount = self.final_price - self.paid_amount
        self.estimated_profit = self.final_price - self.estimated_cost
        self.real_profit = self.final_price - self.real_cost
        self.update_payment_status()

        now = timezone.now()

        if self.status == "approved" and not self.approved_at:
            self.approved_at = now

        if self.status == "ready" and not self.ready_at:
            self.ready_at = now

        if self.status == "delivered" and not self.delivered_at:
            self.delivered_at = now

        if self.status == "cancelled" and not self.cancelled_at:
            self.cancelled_at = now

        super().save(*args, **kwargs)

        if is_new and not self.order_number:
            self.order_number = generate_document_number("OT")
            super().save(update_fields=["order_number", "updated_at"])

        if old_status and old_status != self.status:
            OrderStatusHistory.objects.create(
                order=self,
                previous_status=old_status,
                new_status=self.status,
            )

    def __str__(self):
        return f"{self.order_number or f'Pedido #{self.id}'} - {self.client}"


class OrderItem(models.Model):
    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name="items",
    )

    item_type = models.CharField(
        max_length=40,
        choices=ORDER_ITEM_TYPES,
        default="printed_product",
    )

    status = models.CharField(
        max_length=30,
        choices=ORDER_ITEM_STATUS,
        default="pending",
    )

    priority = models.CharField(
        max_length=20,
        choices=ORDER_PRIORITY,
        default="normal",
    )

    name = models.CharField(max_length=180)

    description = models.TextField(blank=True)

    product = models.ForeignKey(
        "inventory.Product",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="order_items",
        help_text="Producto de catálogo vendido, si corresponde.",
    )

    product_variant = models.ForeignKey(
        "inventory.ProductVariant",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="order_items",
        help_text="Variante del producto vendida, si corresponde.",
    )

    bom = models.ForeignKey(
        "inventory.ProductBOM",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="order_items",
        help_text="Receta/BOM sugerida para producción.",
    )

    service_name = models.CharField(
        max_length=180,
        blank=True,
        help_text="Servicio vendido si no hay modelo FK de servicio confirmado.",
    )

    service_category = models.CharField(
        max_length=40,
        choices=SERVICE_CATEGORIES,
        blank=True,
    )

    file = models.ForeignKey(
        "filesmanager.FileLibrary",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="order_items",
    )

    inventory = models.ForeignKey(
        "inventory.Inventory",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="order_items",
        help_text="Ítem de inventario relacionado si corresponde: material, accesorio, repuesto.",
    )

    quantity = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=1,
    )

    unit_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    total_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    estimated_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    real_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    estimated_profit = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    real_profit = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    estimated_weight_g = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        help_text="Peso estimado si aplica a fabricación.",
    )

    estimated_time_h = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        help_text="Tiempo estimado si aplica a fabricación.",
    )

    requires_production = models.BooleanField(default=True)

    requires_design = models.BooleanField(default=False)

    requires_postprocess = models.BooleanField(default=False)

    due_date = models.DateField(
        null=True,
        blank=True,
    )

    notes = models.TextField(blank=True)

    internal_notes = models.TextField(blank=True)

    active = models.BooleanField(default=True)

    idempotency_key = models.CharField(
        max_length=120,
        blank=True,
        null=True,
        help_text="Clave opcional para evitar ítems duplicados.",
    )

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["id"]
        verbose_name = "Ítem de pedido"
        verbose_name_plural = "Ítems de pedido"
        constraints = [
            models.UniqueConstraint(
                fields=["order", "idempotency_key"],
                condition=models.Q(idempotency_key__isnull=False),
                name="unique_order_item_idempotency_key",
            ),
        ]

    @property
    def is_overdue(self):
        if not self.due_date:
            return False

        if self.status in ["delivered", "cancelled"]:
            return False

        return self.due_date < timezone.now().date()

    @property
    def production_progress_percent(self):
        queues = getattr(self, "production_queues", None)

        if not queues:
            return 0

        queue_list = list(queues.all())

        if not queue_list:
            return 0

        total = sum(
            Decimal(str(getattr(queue, "progress_percent", 0) or 0))
            for queue in queue_list
        )

        return round(total / len(queue_list), 2)

    def clean(self):
        if self.quantity <= 0:
            raise ValidationError({
                "quantity": "La cantidad debe ser mayor a cero."
            })

        if not self.requires_production and self.requires_postprocess:
            raise ValidationError({
                "requires_postprocess": (
                    "No puede requerir postproceso si no requiere producción."
                )
            })

        if self.item_type in ["material_sale", "accessory_sale"] and self.requires_production:
            raise ValidationError({
                "requires_production": (
                    "Una venta directa de material/accesorio no debería requerir producción."
                )
            })

    def save(self, *args, **kwargs):
        self.full_clean()

        self.total_price = self.quantity * self.unit_price
        self.estimated_profit = self.total_price - self.estimated_cost
        self.real_profit = self.total_price - self.real_cost

        super().save(*args, **kwargs)

        self.order.recalculate_totals(save=True)

    def delete(self, *args, **kwargs):
        order = self.order
        result = super().delete(*args, **kwargs)
        order.recalculate_totals(save=True)
        return result

    def __str__(self):
        return f"{self.order} - {self.name}"


class OrderExtra(models.Model):
    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name="extras",
    )

    type = models.CharField(
        max_length=30,
        choices=ORDER_EXTRA_TYPES,
        default="other",
    )

    name = models.CharField(
        max_length=120,
        default="Extra",
    )

    calculation_type = models.CharField(
        max_length=20,
        choices=ORDER_EXTRA_CALCULATION_TYPES,
        default="fixed",
    )

    percentage = models.DecimalField(
        max_digits=7,
        decimal_places=3,
        default=0,
        help_text="Porcentaje aplicado sobre el subtotal de ítems cuando calculation_type=percentage.",
    )

    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
        help_text="Monto fijo o monto manual. Para porcentajes, el monto calculado se expone por serializer.",
    )

    active = models.BooleanField(default=True)

    notes = models.TextField(blank=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_order_extras",
    )

    idempotency_key = models.CharField(
        max_length=120,
        blank=True,
        null=True,
    )

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["type", "name", "id"]
        verbose_name = "Extra de pedido"
        verbose_name_plural = "Extras de pedidos"
        constraints = [
            models.UniqueConstraint(
                fields=["order", "idempotency_key"],
                condition=models.Q(idempotency_key__isnull=False),
                name="unique_order_extra_idempotency_key",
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
        if not self.order_id:
            return Decimal("0")

        return self.order.get_items_subtotal()

    def get_computed_amount(self):
        if not self.active:
            return Decimal("0")

        if self.calculation_type == "percentage":
            value = self.get_base_amount() * Decimal(str(self.percentage or 0)) / Decimal("100")
        else:
            value = Decimal(str(self.amount or 0))

        if self.type == "discount":
            return -abs(value)

        return value

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)
        self.order.recalculate_totals(save=True)

    def delete(self, *args, **kwargs):
        order = self.order
        result = super().delete(*args, **kwargs)
        order.recalculate_totals(save=True)
        return result

    def __str__(self):
        return f"{self.order} - {self.name}"


class OrderPayment(models.Model):
    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name="payments",
    )

    idempotency_key = models.CharField(
        max_length=120,
        blank=True,
        null=True,
        help_text="Clave opcional para evitar pagos duplicados.",
    )

    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    payment_date = models.DateField(
        default=timezone.now,
    )

    payment_method = models.CharField(
        max_length=80,
        blank=True,
    )

    notes = models.TextField(blank=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="order_payments",
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-payment_date", "-created_at"]
        verbose_name = "Pago de pedido"
        verbose_name_plural = "Pagos de pedidos"
        constraints = [
            models.UniqueConstraint(
                fields=["order", "idempotency_key"],
                condition=models.Q(idempotency_key__isnull=False),
                name="unique_order_payment_idempotency_key",
            ),
        ]

    def clean(self):
        if self.amount <= 0:
            raise ValidationError({
                "amount": "El monto debe ser mayor a cero."
            })

        if not self.order_id:
            return

        order = self.order

        already_paid = (
            order.payments
            .exclude(pk=self.pk)
            .aggregate(total=models.Sum("amount"))
            .get("total")
            or Decimal("0")
        )

        new_total_paid = already_paid + self.amount

        if order.final_price <= 0:
            raise ValidationError({
                "amount": "No se puede registrar un pago en un pedido sin importe final."
            })

        available_balance = order.final_price - already_paid

        if available_balance <= 0:
            raise ValidationError({
                "amount": (
                    "No se puede registrar este pago. "
                    "El pedido ya está pagado o tiene saldo a favor."
                )
            })

        if new_total_paid > order.final_price:
            raise ValidationError({
                "amount": (
                    f"No se puede registrar este pago. "
                    f"Saldo pendiente disponible: {available_balance}."
                )
            })

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)
        self.order.recalculate_totals(save=True)

    def delete(self, *args, **kwargs):
        order = self.order
        result = super().delete(*args, **kwargs)
        order.recalculate_totals(save=True)
        return result

    def __str__(self):
        return f"{self.order} - {self.amount}"


class OrderStatusHistory(models.Model):
    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name="status_history",
    )

    previous_status = models.CharField(
        max_length=30,
        choices=ORDER_STATUS,
        blank=True,
    )

    new_status = models.CharField(
        max_length=30,
        choices=ORDER_STATUS,
    )

    notes = models.TextField(blank=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="order_status_changes",
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Historial de estado de pedido"
        verbose_name_plural = "Historiales de estados de pedidos"

    def __str__(self):
        return f"{self.order} - {self.previous_status} → {self.new_status}"


class OrderAttachment(models.Model):
    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name="attachments",
    )

    file = models.FileField(
        upload_to="orders/attachments/",
    )

    description = models.TextField(blank=True)

    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="order_attachments",
    )

    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-uploaded_at"]
        verbose_name = "Adjunto de pedido"
        verbose_name_plural = "Adjuntos de pedidos"

    def __str__(self):
        return f"Adjunto pedido #{self.order_id}"
