from django.conf import settings
from django.db import models
from django.utils import timezone


class CalendarEvent(models.Model):
    class EventType(models.TextChoices):
        ORDER_DELIVERY = "order_delivery", "Entrega"
        PRODUCTION = "production", "Producción"
        PAYMENT = "payment", "Pago"
        COLLECTION = "collection", "Cobro"
        MAINTENANCE = "maintenance", "Mantenimiento"
        BUSINESS_EVENT = "business_event", "Evento comercial"
        INTERNAL_TASK = "internal_task", "Tarea interna"
        OTHER = "other", "Otro"

    class Status(models.TextChoices):
        SCHEDULED = "scheduled", "Programado"
        PENDING = "pending", "Pendiente"
        COMPLETED = "completed", "Completado"
        OVERDUE = "overdue", "Vencido"
        CANCELLED = "cancelled", "Cancelado"

    class Area(models.TextChoices):
        COMMERCIAL = "commercial", "Comercial"
        FINANCE = "finance", "Finanzas"
        PRODUCTION = "production", "Producción"
        LOGISTICS = "logistics", "Logística"
        MAINTENANCE = "maintenance", "Mantenimiento"
        ADMIN = "admin", "Administración"
        GENERAL = "general", "General"

    class Source(models.TextChoices):
        MANUAL = "manual", "Manual"
        ORDER = "order", "Pedido"
        COST = "cost", "Costo"
        COLLECTION = "collection", "Cobro"
        PRODUCTION = "production", "Producción"
        SYSTEM = "system", "Sistema"

    class RecurrenceType(models.TextChoices):
        NONE = "none", "No se repite"
        DAILY = "daily", "Diario"
        WEEKLY = "weekly", "Semanal"
        MONTHLY = "monthly", "Mensual"
        YEARLY = "yearly", "Anual"

    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="calendar_events",
    )

    title = models.CharField(max_length=180)
    subtitle = models.CharField(max_length=180, blank=True)
    description = models.TextField(blank=True)

    event_type = models.CharField(
        max_length=30,
        choices=EventType.choices,
        default=EventType.INTERNAL_TASK,
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.SCHEDULED,
    )

    area = models.CharField(
        max_length=30,
        choices=Area.choices,
        default=Area.GENERAL,
    )

    source = models.CharField(
        max_length=30,
        choices=Source.choices,
        default=Source.MANUAL,
    )

    source_id = models.PositiveIntegerField(null=True, blank=True)

    # Ruta frontend para abrir el recurso relacionado
    # Ej: /orders/1, /finance, /production
    target_path = models.CharField(max_length=255, blank=True)

    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True)

    start_time = models.TimeField(null=True, blank=True)
    end_time = models.TimeField(null=True, blank=True)

    amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)

    priority = models.CharField(
        max_length=20,
        choices=[
            ("low", "Baja"),
            ("normal", "Normal"),
            ("high", "Alta"),
            ("urgent", "Urgente"),
        ],
        default="normal",
    )

    recurrence_type = models.CharField(
        max_length=20,
        choices=RecurrenceType.choices,
        default=RecurrenceType.NONE,
    )

    recurrence_interval = models.PositiveIntegerField(default=1)

    recurrence_until = models.DateField(null=True, blank=True)

    active = models.BooleanField(default=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_calendar_events",
    )

    completed_at = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["start_date", "start_time", "title"]
        indexes = [
            models.Index(fields=["company", "start_date"]),
            models.Index(fields=["company", "event_type"]),
            models.Index(fields=["company", "status"]),
            models.Index(fields=["company", "area"]),
            models.Index(fields=["company", "source"]),
        ]

    def __str__(self):
        return f"{self.title} - {self.start_date}"

    @property
    def is_recurring(self):
        return self.recurrence_type != self.RecurrenceType.NONE

    @property
    def is_overdue(self):
        if self.status in [
            self.Status.COMPLETED,
            self.Status.CANCELLED,
        ]:
            return False

        return self.start_date < timezone.localdate()

    def mark_completed(self):
        self.status = self.Status.COMPLETED
        self.completed_at = timezone.now()
        self.save(update_fields=["status", "completed_at", "updated_at"])

    def cancel(self):
        self.status = self.Status.CANCELLED
        self.cancelled_at = timezone.now()
        self.active = False
        self.save(update_fields=["status", "cancelled_at", "active", "updated_at"])