from django.db import models
from django.conf import settings

NOTIFICATION_TYPES = [
    ("info", "Información"),
    ("success", "Éxito"),
    ("warning", "Advertencia"),
    ("danger", "Crítica"),
]

NOTIFICATION_STATUS = [
    ("unread", "No leída"),
    ("read", "Leída"),
    ("archived", "Archivada"),
]

NOTIFICATION_SOURCE = [
    ("inventory", "Inventario"),
    ("finance", "Finanzas"),
    ("clients", "Clientes"),
    ("orders", "Pedidos"),
    ("quotes", "Presupuestos"),
    ("system", "Sistema"),
    ("other", "Otro"),
]

RULE_TRIGGER_TYPES = [
    ("low_stock", "Stock bajo"),
    ("out_of_stock", "Sin stock"),
    ("cost_due", "Costo por vencer"),
    ("cost_overdue", "Costo vencido"),
    ("goal_reached", "Meta alcanzada"),
    ("goal_due", "Meta por vencer"),
    ("client_inactive", "Cliente inactivo"),
    ("order_delayed", "Pedido retrasado"),
    ("quote_pending", "Presupuesto pendiente"),
    ("custom", "Personalizada"),
]


class Notification(models.Model):

    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="notifications",
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="notifications",
    )
    
    title = models.CharField(max_length=180)

    message = models.TextField()

    notification_type = models.CharField(
        max_length=20,
        choices=NOTIFICATION_TYPES,
        default="info",
    )

    status = models.CharField(
        max_length=20,
        choices=NOTIFICATION_STATUS,
        default="unread",
    )

    source = models.CharField(
        max_length=30,
        choices=NOTIFICATION_SOURCE,
        default="system",
    )

    object_type = models.CharField(
        max_length=80,
        blank=True,
        help_text="Ej: Cost, Inventory, Client, Order, Quote",
    )

    object_id = models.PositiveIntegerField(
        null=True,
        blank=True,
    )

    event_key = models.CharField(
        max_length=180,
        blank=True,
        null=True,
        help_text="Clave única del evento para evitar notificaciones duplicadas.",
    )

    action_url = models.CharField(
        max_length=255,
        blank=True,
        help_text="URL interna del frontend para abrir el recurso relacionado.",
    )

    read_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    archived_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Notificación"
        verbose_name_plural = "Notificaciones"
        constraints = [
            models.UniqueConstraint(
                fields=["company", "event_key"],
                condition=models.Q(event_key__isnull=False),
                name="unique_notification_event_per_company",
            )
        ]

    def __str__(self):
        return self.title


class NotificationRule(models.Model):

    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="notification_rules",
    )

    name = models.CharField(max_length=150)

    trigger_type = models.CharField(
        max_length=40,
        choices=RULE_TRIGGER_TYPES,
    )

    notification_type = models.CharField(
        max_length=20,
        choices=NOTIFICATION_TYPES,
        default="warning",
    )

    source = models.CharField(
        max_length=30,
        choices=NOTIFICATION_SOURCE,
        default="system",
    )

    threshold_value = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Valor límite. Ej: stock mínimo, días vencidos, monto objetivo.",
    )

    days_before = models.PositiveIntegerField(
        default=0,
        help_text="Días antes del evento para avisar. Ej: 3 días antes de vencer.",
    )

    message_template = models.TextField(
        blank=True,
        help_text="Mensaje opcional. Puede usarse para personalizar la alerta.",
    )

    active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        verbose_name = "Regla de notificación"
        verbose_name_plural = "Reglas de notificaciones"

    def __str__(self):
        return self.name


class NotificationRecipient(models.Model):

    rule = models.ForeignKey(
        NotificationRule,
        on_delete=models.CASCADE,
        related_name="recipients",
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notification_rule_recipients",
    )

    receive_in_app = models.BooleanField(default=True)

    receive_email = models.BooleanField(default=False)

    receive_whatsapp = models.BooleanField(default=False)

    active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("rule", "user")
        verbose_name = "Destinatario de notificación"
        verbose_name_plural = "Destinatarios de notificaciones"

    def __str__(self):
        return f"{self.rule} - {self.user}"