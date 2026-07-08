from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models
from django.utils import timezone


# ============================================================
# CHOICES
# ============================================================

PRINTER_TECHNOLOGIES = [
    ("fdm", "FDM / Filamento"),
    ("sla", "SLA / Resina"),
    ("sls", "SLS"),
    ("cnc", "CNC"),
    ("laser", "Láser"),
    ("other", "Otra"),
]


PRINTER_STATUS = [
    ("available", "Disponible"),
    ("reserved", "Reservada"),
    ("printing", "Imprimiendo"),
    ("maintenance", "Mantenimiento"),
    ("offline", "Fuera de servicio"),
]


MAINTENANCE_TYPES = [
    ("cleaning", "Limpieza"),
    ("calibration", "Calibración"),
    ("repair", "Reparación"),
    ("part_replacement", "Cambio de pieza"),
    ("preventive", "Preventivo"),
    ("corrective", "Correctivo"),
    ("other", "Otro"),
]


MAINTENANCE_STATUS = [
    ("scheduled", "Programado"),
    ("completed", "Completado"),
    ("cancelled", "Cancelado"),
]


# ============================================================
# PRINTER MODEL
# Perfil técnico/económico de una familia de máquina.
# Se usa para presupuestos, BOM y estimaciones.
# Ej: Bambu P1S, Bambu A1, Ender 3, Elegoo Mars.
# ============================================================

class PrinterModel(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="printer_models",
    )

    brand = models.CharField(
        max_length=120,
        blank=True,
        help_text="Marca comercial. Ej: Bambu Lab, Creality, Elegoo.",
    )

    name = models.CharField(
        max_length=150,
        help_text="Modelo comercial/técnico. Ej: P1S, A1, Ender 3 S1.",
    )

    technology = models.CharField(
        max_length=20,
        choices=PRINTER_TECHNOLOGIES,
        default="fdm",
    )

    # Capacidad técnica básica.
    build_volume_x_mm = models.DecimalField(
        max_digits=8,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )
    build_volume_y_mm = models.DecimalField(
        max_digits=8,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )
    build_volume_z_mm = models.DecimalField(
        max_digits=8,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    nozzle_diameter_mm = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=Decimal("0.40"),
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    filament_diameter_mm = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=Decimal("1.75"),
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    max_nozzle_temp_c = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    max_bed_temp_c = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    closed_chamber = models.BooleanField(default=False)
    multi_material = models.BooleanField(default=False)

    # Valores por defecto para presupuesto / alta rápida de máquinas físicas.
    default_power_consumption_w = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    default_machine_cost_per_hour = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    default_maintenance_cost_per_hour = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    default_daily_capacity_hours = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        default=24,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    default_maintenance_interval_hours = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=500,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    notes = models.TextField(blank=True)
    active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["brand", "name"]
        unique_together = ("company", "brand", "name")
        verbose_name = "Modelo de impresora"
        verbose_name_plural = "Modelos de impresora"

    @property
    def display_name(self):
        if self.brand:
            return f"{self.brand} {self.name}".strip()
        return self.name

    @property
    def default_total_cost_per_hour(self):
        return self.default_machine_cost_per_hour + self.default_maintenance_cost_per_hour

    @property
    def volume_display(self):
        if not self.build_volume_x_mm or not self.build_volume_y_mm or not self.build_volume_z_mm:
            return "Sin volumen cargado"

        return (
            f"{self.build_volume_x_mm} × "
            f"{self.build_volume_y_mm} × "
            f"{self.build_volume_z_mm} mm"
        )

    def __str__(self):
        return self.display_name


# ============================================================
# PRINTER
# Máquina física concreta.
# Se usa para producción y operación diaria.
# Ej: Bambu P1S #1, Bambu P1S #2.
# ============================================================

class Printer(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="printers",
    )

    printer_model = models.ForeignKey(
        PrinterModel,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="printers",
        help_text="Perfil/modelo técnico de la máquina. Para presupuestos se usa el modelo; para producción esta máquina física.",
    )

    # Campo legacy para no romper datos existentes.
    # Si existe printer_model, este texto funciona como fallback/display histórico.
    model = models.CharField(
        max_length=150,
        blank=True,
        help_text="Campo legado/fallback. Preferir printer_model.",
    )

    internal_code = models.CharField(
        max_length=60,
        blank=True,
        help_text="Código interno. Ej: P1S-01, A1-02.",
    )

    name = models.CharField(max_length=150)

    serial_number = models.CharField(
        max_length=150,
        blank=True,
    )

    status = models.CharField(
        max_length=20,
        choices=PRINTER_STATUS,
        default="available",
    )

    location = models.CharField(
        max_length=150,
        blank=True,
        help_text="Ubicación física dentro del taller.",
    )

    daily_capacity_hours = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        default=24,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    maintenance_interval_hours = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=500,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    power_consumption_w = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    machine_cost_per_hour = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    maintenance_cost_per_hour = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    total_print_hours = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    last_maintenance_hours = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
        help_text="Horas acumuladas de la impresora en el último mantenimiento completado.",
    )

    notes = models.TextField(blank=True)
    active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        unique_together = ("company", "name")
        verbose_name = "Impresora"
        verbose_name_plural = "Impresoras"

    def clean(self):
        if self.printer_model and self.company_id != self.printer_model.company_id:
            raise ValidationError("El modelo de impresora pertenece a otra empresa.")

        if self.last_maintenance_hours > self.total_print_hours:
            raise ValidationError("Las horas del último mantenimiento no pueden superar las horas totales.")

    def save(self, *args, **kwargs):
        if self.printer_model and not self.model:
            self.model = self.printer_model.display_name

        super().save(*args, **kwargs)

    @property
    def model_display(self):
        if self.printer_model:
            return self.printer_model.display_name
        return self.model or "Sin modelo"

    @property
    def total_cost_per_hour(self):
        return self.machine_cost_per_hour + self.maintenance_cost_per_hour

    @property
    def hours_since_last_maintenance(self):
        value = self.total_print_hours - self.last_maintenance_hours
        return value if value > 0 else Decimal("0")

    @property
    def hours_until_maintenance(self):
        if self.maintenance_interval_hours <= 0:
            return Decimal("0")

        value = self.maintenance_interval_hours - self.hours_since_last_maintenance
        return value if value > 0 else Decimal("0")

    @property
    def maintenance_progress_percent(self):
        if self.maintenance_interval_hours <= 0:
            return Decimal("0")

        progress = (self.hours_since_last_maintenance / self.maintenance_interval_hours) * Decimal("100")
        if progress > 100:
            return Decimal("100")
        return round(progress, 2)

    @property
    def needs_maintenance(self):
        if not self.active:
            return False
        if self.maintenance_interval_hours <= 0:
            return False
        return self.hours_since_last_maintenance >= self.maintenance_interval_hours

    @property
    def is_available_for_production(self):
        return self.active and self.status == "available" and not self.needs_maintenance

    def register_print_hours(self, hours):
        hours = Decimal(str(hours or 0))
        if hours <= 0:
            raise ValidationError("Las horas deben ser mayores a cero.")

        self.total_print_hours += hours
        self.save(update_fields=["total_print_hours", "updated_at"])
        return self.total_print_hours

    def __str__(self):
        code = f" [{self.internal_code}]" if self.internal_code else ""
        return f"{self.name}{code} - {self.model_display}"


# ============================================================
# PRINTER MAINTENANCE
# Historial simple de mantenimiento.
# ============================================================

class PrinterMaintenance(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="printer_maintenances",
    )

    printer = models.ForeignKey(
        Printer,
        on_delete=models.CASCADE,
        related_name="maintenances",
    )

    maintenance_type = models.CharField(
        max_length=30,
        choices=MAINTENANCE_TYPES,
        default="preventive",
    )

    status = models.CharField(
        max_length=20,
        choices=MAINTENANCE_STATUS,
        default="completed",
    )

    date = models.DateField(default=timezone.localdate)

    print_hours_at_maintenance = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    performed_by = models.CharField(
        max_length=150,
        blank=True,
    )

    description = models.TextField(blank=True)
    parts_replaced = models.TextField(blank=True)

    next_maintenance_hours = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    next_maintenance_date = models.DateField(null=True, blank=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_printer_maintenances",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-date", "-created_at"]
        verbose_name = "Mantenimiento de impresora"
        verbose_name_plural = "Mantenimientos de impresora"

    def clean(self):
        if self.printer and self.company_id != self.printer.company_id:
            raise ValidationError("La impresora pertenece a otra empresa.")

    def save(self, *args, **kwargs):
        if self.printer and not self.print_hours_at_maintenance:
            self.print_hours_at_maintenance = self.printer.total_print_hours

        if self.printer and not self.next_maintenance_hours:
            self.next_maintenance_hours = (
                self.print_hours_at_maintenance + self.printer.maintenance_interval_hours
            )

        super().save(*args, **kwargs)

    def apply_to_printer(self):
        if self.status != "completed":
            return

        printer = self.printer
        printer.last_maintenance_hours = self.print_hours_at_maintenance

        if printer.status == "maintenance":
            printer.status = "available"

        printer.save(update_fields=["last_maintenance_hours", "status", "updated_at"])

    def __str__(self):
        return f"{self.printer} - {self.get_maintenance_type_display()} - {self.date}"


# ============================================================
# PRINTER USAGE LOG
# Registro básico de uso real.
# Puede vincular producción si está disponible.
# ============================================================

class PrinterUsageLog(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="printer_usage_logs",
    )

    printer = models.ForeignKey(
        Printer,
        on_delete=models.CASCADE,
        related_name="usage_logs",
    )

    production_queue = models.ForeignKey(
        "production.ProductionQueue",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="printer_usage_logs",
    )

    production_job = models.ForeignKey(
        "production.ProductionJob",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="printer_usage_logs",
    )

    started_at = models.DateTimeField(null=True, blank=True)
    ended_at = models.DateTimeField(null=True, blank=True)

    hours = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
    )

    material_used = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(Decimal("0.00"))],
        help_text="Cantidad de material usada. Unidad definida por producción/inventario.",
    )

    notes = models.TextField(blank=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_printer_usage_logs",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-started_at", "-created_at"]
        verbose_name = "Uso de impresora"
        verbose_name_plural = "Usos de impresora"

    def clean(self):
        if self.printer and self.company_id != self.printer.company_id:
            raise ValidationError("La impresora pertenece a otra empresa.")

        if self.started_at and self.ended_at and self.ended_at < self.started_at:
            raise ValidationError("La fecha/hora de fin no puede ser anterior al inicio.")

    def save(self, *args, **kwargs):
        if self.started_at and self.ended_at and not self.hours:
            delta = self.ended_at - self.started_at
            self.hours = round(Decimal(delta.total_seconds()) / Decimal("3600"), 2)

        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.printer} - {self.hours} h"


# ============================================================
# PRINTER STATUS LOG
# Trazabilidad de cambios de estado.
# ============================================================

class PrinterStatusLog(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="printer_status_logs",
    )

    printer = models.ForeignKey(
        Printer,
        on_delete=models.CASCADE,
        related_name="status_logs",
    )

    previous_status = models.CharField(
        max_length=20,
        choices=PRINTER_STATUS,
        blank=True,
    )

    new_status = models.CharField(
        max_length=20,
        choices=PRINTER_STATUS,
    )

    reason = models.TextField(blank=True)

    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="printer_status_changes",
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Cambio de estado de impresora"
        verbose_name_plural = "Cambios de estado de impresora"

    def clean(self):
        if self.printer and self.company_id != self.printer.company_id:
            raise ValidationError("La impresora pertenece a otra empresa.")

    def __str__(self):
        return f"{self.printer}: {self.previous_status} → {self.new_status}"
