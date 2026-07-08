from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone


class CalendarEvent(models.Model):
    class EventType(models.TextChoices):
        ORDER_DELIVERY = "order_delivery", "Entrega de pedido"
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

    class Source(models.TextChoices):
        MANUAL = "manual", "Manual"
        ORDER = "order", "Pedido"
        COST = "cost", "Costo"
        COLLECTION = "collection", "Cobro"
        PRODUCTION = "production", "Producción"
        SYSTEM = "system", "Sistema"

    class Area(models.TextChoices):
        COMMERCIAL = "commercial", "Comercial"
        FINANCE = "finance", "Finanzas"
        PRODUCTION = "production", "Producción"
        LOGISTICS = "logistics", "Logística"
        MAINTENANCE = "maintenance", "Mantenimiento"
        ADMIN = "admin", "Administración"
        GENERAL = "general", "General"

    class RecurrenceType(models.TextChoices):
        NONE = "none", "No se repite"
        DAILY = "daily", "Diario"
        WEEKLY = "weekly", "Semanal"
        MONTHLY = "monthly", "Mensual"
        YEARLY = "yearly", "Anual"

    class Priority(models.TextChoices):
        LOW = "low", "Baja"
        NORMAL = "normal", "Normal"
        HIGH = "high", "Alta"
        URGENT = "urgent", "Urgente"

    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="calendar_events",
    )

    title = models.CharField(max_length=180)
    subtitle = models.CharField(max_length=220, blank=True)
    description = models.TextField(blank=True)

    event_type = models.CharField(
        max_length=30,
        choices=EventType.choices,
        default=EventType.INTERNAL_TASK,
    )

    status = models.CharField(
        max_length=30,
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
    target_path = models.CharField(max_length=220, blank=True)

    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True)
    start_time = models.TimeField(null=True, blank=True)
    end_time = models.TimeField(null=True, blank=True)

    amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=Decimal("0.00"),
    )

    priority = models.CharField(
        max_length=20,
        choices=Priority.choices,
        default=Priority.NORMAL,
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

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["start_date", "start_time", "-created_at"]
        indexes = [
            models.Index(fields=["company", "start_date"]),
            models.Index(fields=["company", "event_type"]),
            models.Index(fields=["company", "status"]),
            models.Index(fields=["company", "area"]),
            models.Index(fields=["company", "source"]),
            models.Index(fields=["company", "active"]),
        ]

    def __str__(self):
        return f"{self.start_date} · {self.title}"

    def clean(self):
        if self.end_date and self.end_date < self.start_date:
            raise ValidationError({
                "end_date": "La fecha de fin no puede ser anterior a la fecha de inicio."
            })

        if self.recurrence_interval < 1:
            raise ValidationError({
                "recurrence_interval": "El intervalo de repetición debe ser mayor a cero."
            })

        if self.recurrence_type == self.RecurrenceType.NONE:
            self.recurrence_until = None
            self.recurrence_interval = 1

        if self.recurrence_until and self.recurrence_until < self.start_date:
            raise ValidationError({
                "recurrence_until": "La fecha final de repetición no puede ser anterior al inicio."
            })

        if (
            self.start_time
            and self.end_time
            and (not self.end_date or self.end_date == self.start_date)
            and self.end_time <= self.start_time
        ):
            raise ValidationError({
                "end_time": "La hora de fin debe ser posterior a la hora de inicio."
            })

    def save(self, *args, **kwargs):
        if self.status == self.Status.CANCELLED:
            self.active = False

        self.full_clean()
        super().save(*args, **kwargs)

    @property
    def is_recurring(self):
        return self.recurrence_type != self.RecurrenceType.NONE

    @property
    def is_overdue(self):
        if not self.active:
            return False

        if self.status in [self.Status.COMPLETED, self.Status.CANCELLED]:
            return False

        return self.start_date < timezone.localdate()

    @property
    def effective_status(self):
        if self.status in [self.Status.COMPLETED, self.Status.CANCELLED]:
            return self.status

        if self.is_overdue:
            return self.Status.OVERDUE

        return self.status
