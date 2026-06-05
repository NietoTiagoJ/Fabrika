from django.db import models


CLIENT_TYPES = [
    ("cash", "Contado"),
    ("account", "Cuenta Corriente"),
    ("consignment", "Consignación"),
    ("reseller", "Revendedor"),
]


class Client(models.Model):

    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="clients"
    )

    first_name = models.CharField(max_length=100)

    last_name = models.CharField(
        max_length=100,
        blank=True
    )

    business_name = models.CharField(
        max_length=150,
        blank=True,
        help_text="Nombre comercial o razón social"
    )

    dni_cuit = models.CharField(
        max_length=30,
        blank=True
    )

    email = models.EmailField(blank=True)

    phone = models.CharField(
        max_length=30,
        blank=True
    )

    instagram = models.CharField(
        max_length=100,
        blank=True
    )

    address = models.CharField(
        max_length=200,
        blank=True
    )

    city = models.CharField(
        max_length=100,
        blank=True
    )

    province = models.CharField(
        max_length=100,
        blank=True
    )

    client_type = models.CharField(
        max_length=20,
        choices=CLIENT_TYPES,
        default="cash"
    )

    notes = models.TextField(blank=True)

    active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    def full_name(self):
        return f"{self.first_name} {self.last_name}".strip()

    def __str__(self):
        if self.business_name:
            return self.business_name

        return self.full_name()