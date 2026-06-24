from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone


QUEUE_STATUS = [
    ("pending", "Pendiente"),
    ("planned", "Planificada"),
    ("in_progress", "En producción"),
    ("on_hold", "En espera"),
    ("partially_finished", "Parcialmente finalizada"),
    ("finished", "Finalizada"),
    ("cancelled", "Cancelada"),
]

JOB_STATUS = [
    ("pending", "Pendiente"),
    ("scheduled", "Programado"),
    ("assigned", "Asignado"),
    ("in_progress", "En progreso"),
    ("paused", "Pausado"),
    ("blocked", "Bloqueado"),
    ("waiting_material", "Esperando material"),
    ("waiting_approval", "Esperando aprobación"),
    ("failed", "Fallido"),
    ("finished", "Finalizado"),
    ("cancelled", "Cancelado"),
]

JOB_TYPES = [
    ("print", "Impresión"),
    ("design", "Diseño"),
    ("post_process", "Postproceso"),
    ("sanding", "Lijado"),
    ("painting", "Pintura"),
    ("assembly", "Ensamble"),
    ("quality_control", "Control de calidad"),
    ("packaging", "Embalaje"),
    ("other", "Otro"),
]

JOB_ORIGINS = [
    ("order_item", "Ítem de pedido"),
    ("manual", "Manual"),
    ("reprint", "Reimpresión"),
    ("rework", "Retrabajo"),
]

PRIORITIES = [
    ("low", "Baja"),
    ("normal", "Normal"),
    ("high", "Alta"),
    ("urgent", "Urgente"),
]

BLOCK_CATEGORIES = [
    ("waiting_material", "Esperando material"),
    ("waiting_printer", "Esperando impresora"),
    ("waiting_operator", "Esperando operario"),
    ("waiting_client_approval", "Esperando aprobación del cliente"),
    ("waiting_previous_job", "Esperando trabajo anterior"),
    ("machine_maintenance", "Mantenimiento de máquina"),
    ("quality_review", "Revisión de calidad"),
    ("other", "Otro"),
]

EVENT_TYPES = [
    ("created", "Creado"),
    ("planned", "Planificado"),
    ("assigned", "Asignado"),
    ("started", "Iniciado"),
    ("paused", "Pausado"),
    ("resumed", "Reanudado"),
    ("blocked", "Bloqueado"),
    ("unblocked", "Desbloqueado"),
    ("failed", "Falló"),
    ("finished", "Finalizado"),
    ("cancelled", "Cancelado"),
    ("priority_changed", "Prioridad cambiada"),
    ("printer_changed", "Impresora cambiada"),
    ("material_reserved", "Material reservado"),
    ("material_consumed", "Material consumido"),
    ("material_released", "Material liberado"),
    ("note", "Nota"),
]

FAILURE_CATEGORIES = [
    ("machine", "Máquina"),
    ("material", "Material"),
    ("configuration", "Configuración"),
    ("operator", "Operario"),
    ("power", "Energía"),
    ("postprocess", "Postproceso"),
    ("quality", "Calidad"),
    ("unknown", "Desconocido"),
]

RESERVATION_STATUS = [
    ("active", "Activa"),
    ("partially_consumed", "Parcialmente consumida"),
    ("consumed", "Consumida"),
    ("released", "Liberada"),
    ("cancelled", "Cancelada"),
]


class ProductionQueue(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="production_queues",
    )

    order = models.OneToOneField(
        "orders.Order",
        on_delete=models.CASCADE,
        related_name="production_queue",
    )

    status = models.CharField(
        max_length=30,
        choices=QUEUE_STATUS,
        default="pending",
    )

    priority = models.CharField(
        max_length=20,
        choices=PRIORITIES,
        default="normal",
    )

    promised_date = models.DateField(
        null=True,
        blank=True,
    )

    planned_start_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    production_started_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    finished_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    estimated_total_minutes = models.PositiveIntegerField(default=0)

    actual_work_minutes = models.PositiveIntegerField(default=0)

    waiting_minutes = models.PositiveIntegerField(default=0)

    paused_minutes = models.PositiveIntegerField(default=0)

    blocked_minutes = models.PositiveIntegerField(default=0)

    notes = models.TextField(blank=True)

    internal_notes = models.TextField(blank=True)

    idempotency_key = models.CharField(
        max_length=120,
        blank=True,
        null=True,
    )

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_production_queues",
    )

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-priority", "promised_date", "created_at"]
        verbose_name = "Cola de producción"
        verbose_name_plural = "Colas de producción"
        constraints = [
            models.UniqueConstraint(
                fields=["company", "idempotency_key"],
                condition=models.Q(idempotency_key__isnull=False),
                name="unique_production_queue_idempotency_key_per_company",
            ),
        ]

    @property
    def is_overdue(self):
        if not self.promised_date:
            return False

        if self.status in ["finished", "cancelled"]:
            return False

        return self.promised_date < timezone.now().date()

    @property
    def progress_percent(self):
        jobs = self.jobs.exclude(status="cancelled")
        total = jobs.count()

        if total == 0:
            return 0

        finished = jobs.filter(status="finished").count()
        return round((finished / total) * 100, 2)

    def recalculate_totals(self, save=True):
        jobs = self.jobs.exclude(status="cancelled")

        self.estimated_total_minutes = sum(
            job.estimated_minutes for job in jobs
        )

        self.actual_work_minutes = sum(
            job.actual_work_minutes for job in jobs
        )

        self.waiting_minutes = sum(
            job.waiting_minutes for job in jobs
        )

        self.paused_minutes = sum(
            job.paused_minutes for job in jobs
        )

        self.blocked_minutes = sum(
            job.blocked_minutes for job in jobs
        )

        if save:
            self.save(update_fields=[
                "estimated_total_minutes",
                "actual_work_minutes",
                "waiting_minutes",
                "paused_minutes",
                "blocked_minutes",
                "updated_at",
            ])

        return self

    def save(self, *args, **kwargs):
        now = timezone.now()

        if self.status == "in_progress" and not self.production_started_at:
            self.production_started_at = now

        if self.status == "finished" and not self.finished_at:
            self.finished_at = now

        super().save(*args, **kwargs)

    def __str__(self):
        return f"Producción {self.order}"


class ProductionJob(models.Model):
    queue = models.ForeignKey(
        ProductionQueue,
        on_delete=models.CASCADE,
        related_name="jobs",
    )

    order_item = models.ForeignKey(
        "orders.OrderItem",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="production_jobs",
    )

    parent_job = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="child_jobs",
        help_text="Trabajo original si este job es reimpresión o retrabajo.",
    )

    depends_on = models.ManyToManyField(
        "self",
        symmetrical=False,
        blank=True,
        related_name="dependent_jobs",
        help_text="Trabajos que deben finalizar antes de iniciar este.",
    )

    job_origin = models.CharField(
        max_length=30,
        choices=JOB_ORIGINS,
        default="order_item",
    )

    job_type = models.CharField(
        max_length=30,
        choices=JOB_TYPES,
        default="print",
    )

    status = models.CharField(
        max_length=30,
        choices=JOB_STATUS,
        default="pending",
    )

    priority = models.CharField(
        max_length=20,
        choices=PRIORITIES,
        default="normal",
    )

    name = models.CharField(max_length=180)

    description = models.TextField(blank=True)

    printer = models.ForeignKey(
        "printers.Printer",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="production_jobs",
    )

    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_production_jobs",
    )

    file = models.ForeignKey(
        "filesmanager.FileLibrary",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="production_jobs",
    )

    inventory_item = models.ForeignKey(
        "inventory.Inventory",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="production_jobs",
    )

    quantity = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=1,
    )

    estimated_material_quantity = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
        help_text="Material estimado para reservar. Ej: gramos de filamento.",
    )

    actual_material_quantity = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
        help_text="Material realmente consumido si el trabajo terminó bien.",
    )

    wasted_material_quantity = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
        help_text="Material desperdiciado por falla o retrabajo.",
    )

    estimated_minutes = models.PositiveIntegerField(default=0)

    actual_work_minutes = models.PositiveIntegerField(default=0)

    estimated_print_minutes = models.PositiveIntegerField(default=0)

    actual_print_minutes = models.PositiveIntegerField(default=0)

    estimated_labor_minutes = models.PositiveIntegerField(default=0)

    actual_labor_minutes = models.PositiveIntegerField(default=0)

    waiting_minutes = models.PositiveIntegerField(default=0)

    paused_minutes = models.PositiveIntegerField(default=0)

    blocked_minutes = models.PositiveIntegerField(default=0)

    scheduled_start_at = models.DateTimeField(null=True, blank=True)

    started_at = models.DateTimeField(null=True, blank=True)

    finished_at = models.DateTimeField(null=True, blank=True)

    paused_at = models.DateTimeField(null=True, blank=True)

    blocked_at = models.DateTimeField(null=True, blank=True)

    blocked_category = models.CharField(
        max_length=40,
        choices=BLOCK_CATEGORIES,
        blank=True,
    )

    blocked_reason = models.TextField(blank=True)

    is_reprint = models.BooleanField(default=False)

    requires_rework = models.BooleanField(default=False)

    notes = models.TextField(blank=True)

    internal_notes = models.TextField(blank=True)

    idempotency_key = models.CharField(
        max_length=120,
        blank=True,
        null=True,
    )

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_production_jobs",
    )

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = [
            "-priority",
            "scheduled_start_at",
            "created_at",
        ]
        verbose_name = "Trabajo de producción"
        verbose_name_plural = "Trabajos de producción"
        constraints = [
            models.UniqueConstraint(
                fields=["queue", "idempotency_key"],
                condition=models.Q(idempotency_key__isnull=False),
                name="unique_production_job_idempotency_key",
            ),
        ]

    @property
    def can_start(self):
        return not self.depends_on.exclude(status="finished").exists()

    @property
    def is_overdue(self):
        promised_date = self.queue.promised_date

        if not promised_date:
            return False

        if self.status in ["finished", "cancelled"]:
            return False

        return promised_date < timezone.now().date()

    def clean(self):
        if self.quantity <= 0:
            raise ValidationError({
                "quantity": "La cantidad debe ser mayor a cero."
            })

        if self.job_type == "print" and not self.printer:
            raise ValidationError({
                "printer": "Un trabajo de impresión debe tener impresora asignada."
            })

        if self.status == "in_progress" and not self.can_start:
            raise ValidationError(
                "No se puede iniciar este trabajo porque tiene dependencias pendientes."
            )

        if self.parent_job_id and self.parent_job_id == self.id:
            raise ValidationError({
                "parent_job": "Un trabajo no puede ser padre de sí mismo."
            })

    def save(self, *args, **kwargs):
        self.full_clean()

        now = timezone.now()

        if self.status == "in_progress" and not self.started_at:
            self.started_at = now

        if self.status == "finished" and not self.finished_at:
            self.finished_at = now

        if self.status == "paused" and not self.paused_at:
            self.paused_at = now

        if self.status == "blocked" and not self.blocked_at:
            self.blocked_at = now

        if self.status not in ["paused"] and self.paused_at:
            delta = now - self.paused_at
            self.paused_minutes += int(delta.total_seconds() // 60)
            self.paused_at = None

        if self.status not in ["blocked"] and self.blocked_at:
            delta = now - self.blocked_at
            self.blocked_minutes += int(delta.total_seconds() // 60)
            self.blocked_at = None
            self.blocked_category = ""
            self.blocked_reason = ""

        super().save(*args, **kwargs)

        self.queue.recalculate_totals(save=True)

    def __str__(self):
        return f"{self.queue.order} - {self.name}"


class ProductionEvent(models.Model):
    queue = models.ForeignKey(
        ProductionQueue,
        on_delete=models.CASCADE,
        related_name="events",
    )

    job = models.ForeignKey(
        ProductionJob,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="events",
    )

    event_type = models.CharField(
        max_length=40,
        choices=EVENT_TYPES,
    )

    description = models.TextField(blank=True)

    previous_value = models.CharField(max_length=255, blank=True)

    new_value = models.CharField(max_length=255, blank=True)

    idempotency_key = models.CharField(
        max_length=120,
        blank=True,
        null=True,
    )

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="production_events",
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Evento de producción"
        verbose_name_plural = "Eventos de producción"
        constraints = [
            models.UniqueConstraint(
                fields=["queue", "idempotency_key"],
                condition=models.Q(idempotency_key__isnull=False),
                name="unique_production_event_idempotency_key",
            ),
        ]

    def __str__(self):
        return f"{self.queue} - {self.event_type}"


class ProductionFailure(models.Model):
    queue = models.ForeignKey(
        ProductionQueue,
        on_delete=models.CASCADE,
        related_name="failures",
    )

    job = models.ForeignKey(
        ProductionJob,
        on_delete=models.CASCADE,
        related_name="failures",
    )

    failure_category = models.CharField(
        max_length=40,
        choices=FAILURE_CATEGORIES,
        default="unknown",
    )

    failure_reason = models.CharField(max_length=180)

    description = models.TextField(blank=True)

    progress_percent = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=0,
        help_text="Porcentaje aproximado de avance cuando ocurrió la falla.",
    )

    wasted_main_material_quantity = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    wasted_extra_material_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    lost_print_minutes = models.PositiveIntegerField(default=0)

    lost_labor_minutes = models.PositiveIntegerField(default=0)

    lost_opportunity_minutes = models.PositiveIntegerField(default=0)

    lost_machine_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    lost_labor_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    lost_energy_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    lost_material_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    lost_extra_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    total_loss_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    requires_reprint = models.BooleanField(default=False)

    requires_rework = models.BooleanField(default=False)

    scrap_quantity = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    recoverable_quantity = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    inventory_movement = models.ForeignKey(
        "inventory.InventoryMovement",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="production_failures",
    )

    idempotency_key = models.CharField(
        max_length=120,
        blank=True,
        null=True,
    )

    reported_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reported_production_failures",
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Falla de producción"
        verbose_name_plural = "Fallas de producción"
        constraints = [
            models.UniqueConstraint(
                fields=["job", "idempotency_key"],
                condition=models.Q(idempotency_key__isnull=False),
                name="unique_production_failure_idempotency_key",
            ),
        ]

    def clean(self):
        if self.progress_percent < 0 or self.progress_percent > 100:
            raise ValidationError({
                "progress_percent": "El progreso debe estar entre 0 y 100."
            })

    def save(self, *args, **kwargs):
        self.full_clean()

        self.total_loss_cost = (
            self.lost_machine_cost
            + self.lost_labor_cost
            + self.lost_energy_cost
            + self.lost_material_cost
            + self.lost_extra_cost
            + self.wasted_extra_material_cost
        )

        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.job} - {self.failure_reason}"


class ProductionMaterialReservation(models.Model):
    job = models.ForeignKey(
        ProductionJob,
        on_delete=models.CASCADE,
        related_name="material_reservations",
    )

    inventory = models.ForeignKey(
        "inventory.Inventory",
        on_delete=models.CASCADE,
        related_name="production_reservations",
    )

    reserved_quantity = models.DecimalField(
        max_digits=12,
        decimal_places=2,
    )

    consumed_quantity = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    released_quantity = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    status = models.CharField(
        max_length=30,
        choices=RESERVATION_STATUS,
        default="active",
    )

    inventory_movement = models.ForeignKey(
        "inventory.InventoryMovement",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="production_reservations",
    )

    idempotency_key = models.CharField(
        max_length=120,
        blank=True,
        null=True,
    )

    notes = models.TextField(blank=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_material_reservations",
    )

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Reserva de material de producción"
        verbose_name_plural = "Reservas de material de producción"
        constraints = [
            models.UniqueConstraint(
                fields=["job", "inventory", "idempotency_key"],
                condition=models.Q(idempotency_key__isnull=False),
                name="unique_material_reservation_idempotency_key",
            ),
        ]

    @property
    def remaining_reserved_quantity(self):
        return (
            self.reserved_quantity
            - self.consumed_quantity
            - self.released_quantity
        )

    def clean(self):
        if self.reserved_quantity <= 0:
            raise ValidationError({
                "reserved_quantity": "La cantidad reservada debe ser mayor a cero."
            })

        if self.consumed_quantity < 0:
            raise ValidationError({
                "consumed_quantity": "La cantidad consumida no puede ser negativa."
            })

        if self.released_quantity < 0:
            raise ValidationError({
                "released_quantity": "La cantidad liberada no puede ser negativa."
            })

        if self.consumed_quantity + self.released_quantity > self.reserved_quantity:
            raise ValidationError(
                "La suma de consumido y liberado no puede superar lo reservado."
            )

    def save(self, *args, **kwargs):
        self.full_clean()

        total_closed = (
            self.consumed_quantity
            + self.released_quantity
        )

        if total_closed == self.reserved_quantity:
            if self.consumed_quantity > 0:
                self.status = "consumed"
            else:
                self.status = "released"

        elif self.consumed_quantity > 0:
            self.status = "partially_consumed"

        else:
            self.status = "active"

        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.job} - {self.inventory} - {self.reserved_quantity}"