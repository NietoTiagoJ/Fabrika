from django.db import models


class Packaging(models.Model):

    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="packaging_options"
    )

    name = models.CharField(max_length=150)

    description = models.TextField(blank=True)

    unit_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.name