from django.db import models


class Company(models.Model):

    name = models.CharField(max_length=200)

    email = models.EmailField(blank=True)

    phone = models.CharField(
        max_length=30,
        blank=True
    )

    electricity_price_kwh = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        help_text="Costo de electricidad por kWh"
    )

    labor_cost_per_hour = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        help_text="Costo de mano de obra por hora"
    )

    default_margin_percent = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        default=100,
        help_text="Margen porcentual por defecto para presupuestos"
    )

    default_cost_multiplier = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        default=2,
        help_text="Multiplicador de costo por defecto"
    )

    quote_validity_days = models.PositiveIntegerField(
        default=15,
        help_text="Días de validez por defecto para presupuestos"
    )

    active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.name