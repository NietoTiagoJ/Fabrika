from django.db import models


COST_TYPES = [
    ("rent", "Alquiler"),
    ("electricity", "Electricidad"),
    ("internet", "Internet"),
    ("taxes", "Impuestos"),
    ("salary", "Sueldos"),
    ("marketing", "Marketing"),
    ("hosting", "Hosting"),
    ("maintenance", "Mantenimiento"),
    ("software", "Software"),
    ("other", "Otro"),
]


class MonthlyCost(models.Model):

    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="monthly_costs"
    )

    name = models.CharField(
        max_length=150
    )

    cost_type = models.CharField(
        max_length=30,
        choices=COST_TYPES
    )

    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2
    )

    active = models.BooleanField(
        default=True
    )

    notes = models.TextField(
        blank=True
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    def __str__(self):
        return self.name