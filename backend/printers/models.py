from django.db import models


PRINTER_STATUS = [
    ("available", "Disponible"),
    ("printing", "Imprimiendo"),
    ("maintenance", "Mantenimiento"),
    ("offline", "Fuera de servicio"),
]


class Printer(models.Model):

    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="printers"
    )

    name = models.CharField(max_length=150)

    model = models.CharField(max_length=150)

    status = models.CharField(
        max_length=20,
        choices=PRINTER_STATUS,
        default="available"
    )

    power_consumption_w = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        help_text="Consumo eléctrico estimado de la impresora en watts"
    )

    machine_cost_per_hour = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        help_text="Costo por hora de uso/amortización de la impresora"
    )

    maintenance_cost_per_hour = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        help_text="Costo estimado por hora para mantenimiento y repuestos"
    )

    print_cost_per_hour = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        help_text="Campo legacy. Preferir machine_cost_per_hour"
    )

    total_print_hours = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    notes = models.TextField(blank=True)

    active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.name