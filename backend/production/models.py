from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone


PRODUCTION_ORIGINS = [
    ("order", "Pedido"),
    ("stock", "Para stock"),
    ("manual", "Manual / personalizada"),
    ("internal", "Interna"),
    ("reprint", "Reimpresión"),
]

QUEUE_STATUS = [
    ("draft", "Borrador"),
    ("pending", "Pendiente"),
    ("planned", "Planificada"),
    ("materials_reserved", "Material reservado"),
    ("in_progress", "En producción"),
    ("on_hold", "En espera"),
    ("postprocess", "Postproceso"),
    ("quality_check", "Control de calidad"),
    ("partially_finished", "Parcialmente finalizada"),
    ("finished", "Finalizada"),
    ("failed", "Fallida"),
    ("cancelled", "Cancelada"),
]

JOB_STATUS = [
    ("pending", "Pendiente"),
    ("scheduled", "Programado"),
    ("assigned", "Asignado"),
    ("ready", "Listo para iniciar"),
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
    ("design", "Diseño"),
    ("slicing", "Laminado / preparación"),
    ("print", "Impresión"),
    ("post_process", "Postproceso"),
    ("sanding", "Lijado"),
    ("painting", "Pintura"),
    ("assembly", "Ensamble"),
    ("quality_control", "Control de calidad"),
    ("packaging", "Embalaje"),
    ("service", "Servicio"),
    ("other", "Otro"),
]

JOB_ORIGINS = [
    ("order_item", "Ítem de pedido"),
    ("bom", "BOM / Receta"),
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
    ("bom_applied", "BOM aplicada"),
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
    ("quality_approved", "Calidad aprobada"),
    ("quality_rejected", "Calidad rechazada"),
    ("stock_created", "Stock terminado creado"),
    ("note", "Nota"),
]

FAILURE_CATEGORIES = [
    ("adhesion", "Adherencia"),
    ("warping", "Warping"),
    ("layer_shift", "Layer shift"),
    ("clog", "Obstrucción"),
    ("machine", "Máquina"),
    ("material", "Material"),
    ("configuration", "Configuración / slicing"),
    ("file_error", "Error de archivo"),
    ("operator", "Operario"),
    ("power", "Energía"),
    ("postprocess", "Postproceso"),
    ("quality", "Calidad"),
    ("unknown", "Desconocido"),
]

FAILURE_STATUS = [
    ("open", "Abierta"),
    ("resolved", "Resuelta"),
    ("reprint_created", "Reimpresión creada"),
    ("discarded", "Descartada"),
]

RESERVATION_STATUS = [
    ("active", "Activa"),
    ("partially_consumed", "Parcialmente consumida"),
    ("consumed", "Consumida"),
    ("released", "Liberada"),
    ("cancelled", "Cancelada"),
]

RESERVATION_SOURCES = [
    ("bom", "BOM / Receta"),
    ("manual", "Manual"),
    ("adjustment", "Ajuste"),
    ("failure_reprint", "Reimpresión por falla"),
]

CONSUMPTION_REASONS = [
    ("production", "Producción"),
    ("test", "Prueba"),
    ("failure", "Falla"),
    ("reprint", "Reimpresión"),
    ("adjustment", "Ajuste"),
    ("other", "Otro"),
]

QUALITY_RESULTS = [
    ("pending", "Pendiente"),
    ("approved", "Aprobado"),
    ("rejected", "Rechazado"),
    ("rework_required", "Requiere retrabajo"),
]


class ProductionQueue(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="production_queues",
    )

    code = models.CharField(
        max_length=30,
        blank=True,
        default="",
    )

    origin_type = models.CharField(
        max_length=30,
        choices=PRODUCTION_ORIGINS,
        default="order",
    )

    parent_queue = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="child_queues",
        help_text="Producción original si esta producción es una reimpresión.",
    )

    order = models.ForeignKey(
        "orders.Order",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="production_queues",
    )

    order_item = models.ForeignKey(
        "orders.OrderItem",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="production_queues",
    )

    product = models.ForeignKey(
        "inventory.Product",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="production_queues",
    )

    product_variant = models.ForeignKey(
        "inventory.ProductVariant",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="production_queues",
    )

    bom = models.ForeignKey(
        "inventory.ProductBOM",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="production_queues",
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

    quantity_planned = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=1,
    )

    quantity_completed = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    quantity_failed = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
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

    destination_stock_location = models.CharField(
        max_length=120,
        blank=True,
        help_text="Ubicación destino si la producción genera stock terminado.",
    )

    estimated_total_minutes = models.PositiveIntegerField(default=0)

    actual_work_minutes = models.PositiveIntegerField(default=0)

    waiting_minutes = models.PositiveIntegerField(default=0)

    paused_minutes = models.PositiveIntegerField(default=0)

    blocked_minutes = models.PositiveIntegerField(default=0)

    estimated_material_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    real_material_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    estimated_labor_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    real_labor_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    estimated_machine_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    real_machine_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    failure_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    total_estimated_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    total_real_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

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
        ordering = ["-created_at"]
        verbose_name = "Producción"
        verbose_name_plural = "Producciones"
        constraints = [
            models.UniqueConstraint(
                fields=["company", "code"],
                condition=~models.Q(code=""),
                name="unique_production_code_per_company",
            ),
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
    def quantity_pending(self):
        pending = self.quantity_planned - self.quantity_completed - self.quantity_failed
        return pending if pending > 0 else Decimal("0")

    @property
    def progress_percent(self):
        if self.quantity_planned and self.quantity_planned > 0:
            return round((self.quantity_completed / self.quantity_planned) * 100, 2)

        jobs = self.jobs.exclude(status="cancelled")
        total = jobs.count()

        if total == 0:
            return 0

        finished = jobs.filter(status="finished").count()
        return round((finished / total) * 100, 2)

    def recalculate_totals(self, save=True):
        jobs = self.jobs.exclude(status="cancelled")

        self.estimated_total_minutes = sum(
            job.estimated_minutes or 0 for job in jobs
        )

        self.actual_work_minutes = sum(
            job.actual_work_minutes or 0 for job in jobs
        )

        self.waiting_minutes = sum(
            job.waiting_minutes or 0 for job in jobs
        )

        self.paused_minutes = sum(
            job.paused_minutes or 0 for job in jobs
        )

        self.blocked_minutes = sum(
            job.blocked_minutes or 0 for job in jobs
        )

        self.failure_cost = sum(
            failure.total_loss_cost or Decimal("0")
            for failure in self.failures.all()
        )

        self.real_material_cost = sum(
            consumption.total_cost or Decimal("0")
            for consumption in self.consumptions.all()
        )

        self.total_estimated_cost = (
            self.estimated_material_cost
            + self.estimated_labor_cost
            + self.estimated_machine_cost
        )

        self.total_real_cost = (
            self.real_material_cost
            + self.real_labor_cost
            + self.real_machine_cost
            + self.failure_cost
        )

        if save:
            self.save(update_fields=[
                "estimated_total_minutes",
                "actual_work_minutes",
                "waiting_minutes",
                "paused_minutes",
                "blocked_minutes",
                "failure_cost",
                "real_material_cost",
                "total_estimated_cost",
                "total_real_cost",
                "updated_at",
            ])

        return self

    def clean(self):
        if self.quantity_planned <= 0:
            raise ValidationError({
                "quantity_planned": "La cantidad planificada debe ser mayor a cero."
            })

        if self.quantity_completed < 0:
            raise ValidationError({
                "quantity_completed": "La cantidad completada no puede ser negativa."
            })

        if self.quantity_failed < 0:
            raise ValidationError({
                "quantity_failed": "La cantidad fallada no puede ser negativa."
            })

        if self.quantity_completed + self.quantity_failed > self.quantity_planned:
            raise ValidationError(
                "La suma de cantidad completada y fallada no puede superar lo planificado."
            )

        if self.origin_type == "order" and not self.order:
            raise ValidationError({
                "order": "Una producción de pedido debe tener un pedido asociado."
            })

        if self.origin_type == "stock" and not self.product:
            raise ValidationError({
                "product": "Una producción para stock debe tener producto asociado."
            })

        if self.origin_type == "reprint" and not self.parent_queue:
            raise ValidationError({
                "parent_queue": "Una reimpresión debe tener una producción original asociada."
            })

    def save(self, *args, **kwargs):
        self.full_clean()

        now = timezone.now()

        if self.status == "in_progress" and not self.production_started_at:
            self.production_started_at = now

        if self.status == "finished" and not self.finished_at:
            self.finished_at = now

        is_new = self.pk is None

        super().save(*args, **kwargs)

        if is_new and not self.code:
            self.code = f"PR-{self.pk:06d}"
            super().save(update_fields=["code", "updated_at"])

    def __str__(self):
        return self.code or f"Producción #{self.pk}"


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

    bom_item = models.ForeignKey(
        "inventory.ProductBOMItem",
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
    )

    actual_material_quantity = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    wasted_material_quantity = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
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
        if not self.pk:
            return True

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

        if (
            self.job_type == "print"
            and self.status in ["scheduled", "assigned", "ready", "in_progress"]
            and not self.printer
        ):
            raise ValidationError({
                "printer": "Un trabajo de impresión debe tener impresora antes de iniciarse."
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

        if self.status != "paused" and self.paused_at:
            delta = now - self.paused_at
            self.paused_minutes += int(delta.total_seconds() // 60)
            self.paused_at = None

        if self.status != "blocked" and self.blocked_at:
            delta = now - self.blocked_at
            self.blocked_minutes += int(delta.total_seconds() // 60)
            self.blocked_at = None
            self.blocked_category = ""
            self.blocked_reason = ""

        super().save(*args, **kwargs)

        self.queue.recalculate_totals(save=True)

    def __str__(self):
        return f"{self.queue} - {self.name}"


class ProductionMaterialReservation(models.Model):
    queue = models.ForeignKey(
        ProductionQueue,
        on_delete=models.CASCADE,
        related_name="material_reservations",
        null=True,
        blank=True,
    )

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

    bom_item = models.ForeignKey(
        "inventory.ProductBOMItem",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="production_reservations",
    )

    source = models.CharField(
        max_length=30,
        choices=RESERVATION_SOURCES,
        default="manual",
    )

    estimated_quantity = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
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

        if not self.queue_id and self.job_id:
            self.queue = self.job.queue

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


class ProductionConsumption(models.Model):
    queue = models.ForeignKey(
        ProductionQueue,
        on_delete=models.CASCADE,
        related_name="consumptions",
    )

    job = models.ForeignKey(
        ProductionJob,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="consumptions",
    )

    reservation = models.ForeignKey(
        ProductionMaterialReservation,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="consumptions",
    )

    inventory = models.ForeignKey(
        "inventory.Inventory",
        on_delete=models.CASCADE,
        related_name="production_consumptions",
    )

    quantity = models.DecimalField(
        max_digits=12,
        decimal_places=2,
    )

    waste_quantity = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    unit_cost_snapshot = models.DecimalField(
        max_digits=12,
        decimal_places=4,
        default=0,
    )

    total_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    reason = models.CharField(
        max_length=30,
        choices=CONSUMPTION_REASONS,
        default="production",
    )

    inventory_movement = models.ForeignKey(
        "inventory.InventoryMovement",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="production_consumptions",
    )

    notes = models.TextField(blank=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_production_consumptions",
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Consumo real de producción"
        verbose_name_plural = "Consumos reales de producción"

    def clean(self):
        if self.quantity <= 0:
            raise ValidationError({
                "quantity": "La cantidad consumida debe ser mayor a cero."
            })

        if self.waste_quantity < 0:
            raise ValidationError({
                "waste_quantity": "La merma no puede ser negativa."
            })

    def save(self, *args, **kwargs):
        self.full_clean()

        if not self.unit_cost_snapshot and self.inventory_id:
            self.unit_cost_snapshot = self.inventory.cost_per_unit or Decimal("0")

        self.total_cost = self.quantity * self.unit_cost_snapshot

        super().save(*args, **kwargs)

        self.queue.recalculate_totals(save=True)

    def __str__(self):
        return f"{self.queue} - {self.inventory} - {self.quantity}"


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

    reprint_queue = models.ForeignKey(
        ProductionQueue,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="source_failures",
    )

    status = models.CharField(
        max_length=30,
        choices=FAILURE_STATUS,
        default="open",
    )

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

    resolved_at = models.DateTimeField(
        null=True,
        blank=True,
    )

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

        if self.status == "resolved" and not self.resolved_at:
            self.resolved_at = timezone.now()

        self.total_loss_cost = (
            self.lost_machine_cost
            + self.lost_labor_cost
            + self.lost_energy_cost
            + self.lost_material_cost
            + self.lost_extra_cost
            + self.wasted_extra_material_cost
        )

        super().save(*args, **kwargs)

        self.queue.recalculate_totals(save=True)

    def __str__(self):
        return f"{self.job} - {self.failure_reason}"


class QualityCheck(models.Model):
    queue = models.ForeignKey(
        ProductionQueue,
        on_delete=models.CASCADE,
        related_name="quality_checks",
    )

    job = models.ForeignKey(
        ProductionJob,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="quality_checks",
    )

    result = models.CharField(
        max_length=30,
        choices=QUALITY_RESULTS,
        default="pending",
    )

    checked_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="production_quality_checks",
    )

    checked_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    requires_rework = models.BooleanField(default=False)

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Control de calidad"
        verbose_name_plural = "Controles de calidad"

    def save(self, *args, **kwargs):
        if self.result != "pending" and not self.checked_at:
            self.checked_at = timezone.now()

        if self.result == "rework_required":
            self.requires_rework = True

        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.queue} - {self.result}"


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