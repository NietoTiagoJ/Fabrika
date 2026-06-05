from django.db import models


ORDER_STATUS = [
    ("pending", "Pendiente"),
    ("queued", "En cola"),
    ("printing", "Imprimiendo"),
    ("postprocessing", "Postprocesado"),
    ("ready", "Listo"),
    ("delivered", "Entregado"),
    ("cancelled", "Cancelado"),
]

SALE_TYPES = [
    ("cash", "Contado"),
    ("deposit", "Seña + saldo"),
    ("account", "Cuenta corriente"),
    ("consignment", "Consignación"),
]


class Order(models.Model):

    order_number = models.CharField(
        max_length=20,
        unique=True,
        blank=True
    )

    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="orders"
    )

    client = models.ForeignKey(
        "clients.Client",
        on_delete=models.CASCADE,
        related_name="orders"
    )

    quote = models.ForeignKey(
        "quotes.Quote",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="orders"
    )

    file = models.ForeignKey(
        "filesmanager.FileLibrary",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="orders"
    )

    inventory = models.ForeignKey(
        "inventory.Inventory",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="orders"
    )

    printer = models.ForeignKey(
        "printers.Printer",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="orders"
    )

    status = models.CharField(
        max_length=30,
        choices=ORDER_STATUS,
        default="pending"
    )

    sale_type = models.CharField(
        max_length=30,
        choices=SALE_TYPES,
        default="cash"
    )

    quantity = models.PositiveIntegerField(default=1)

    estimated_weight_g = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0
    )

    real_weight_g = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0
    )

    estimated_time_h = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0
    )

    real_time_h = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0
    )

    final_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    paid_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    pending_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    real_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    real_profit = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    due_date = models.DateField(
        null=True,
        blank=True
    )

    delivered_at = models.DateField(
        null=True,
        blank=True
    )

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    def save(self, *args, **kwargs):
        self.pending_amount = self.final_price - self.paid_amount
        self.real_profit = self.final_price - self.real_cost

        is_new = self.pk is None

        super().save(*args, **kwargs)

        if is_new and not self.order_number:
            self.order_number = f"OT-{self.id:06d}"
            super().save(update_fields=["order_number"])

    def __str__(self):
        return f"{self.order_number or f'Pedido #{self.id}'} - {self.client}"