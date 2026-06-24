from django.db import models
from django.core.exceptions import ValidationError
from django.db.models import Q

from orders.models import SALE_TYPES


ENTITY_TYPES = [
    ("person", "Persona"),
    ("company", "Empresa"),
]

DOCUMENT_TYPES = [
    ("dni", "DNI"),
    ("cuit", "CUIT"),
]

CLIENT_TYPES = [
    ("final_consumer", "Consumidor final"),
    ("reseller", "Revendedor"),
    ("business", "Empresa"),
]

PRICE_LIST_TYPES = [
    ("general", "Lista general"),
    ("reseller", "Revendedor"),
    ("wholesale", "Mayorista"),
]


class Client(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="clients"
    )

    entity_type = models.CharField(
        max_length=20,
        choices=ENTITY_TYPES,
        default="person"
    )

    document_type = models.CharField(
        max_length=10,
        choices=DOCUMENT_TYPES,
        default="dni"
    )

    first_name = models.CharField(
        max_length=100,
        blank=True
    )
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
    phone = models.CharField(max_length=30, blank=True)
    instagram = models.CharField(max_length=100, blank=True)

    address = models.CharField(max_length=200, blank=True)
    city = models.CharField(max_length=100, blank=True)
    province = models.CharField(max_length=100, blank=True)

    client_type = models.CharField(
        max_length=30,
        choices=CLIENT_TYPES,
        default="final_consumer"
    )

    default_sale_type = models.CharField(
        max_length=20,
        choices=SALE_TYPES,
        default="cash"
    )

    price_list_type = models.CharField(
        max_length=20,
        choices=PRICE_LIST_TYPES,
        default="general"
    )

    notes = models.TextField(blank=True)
    active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["company", "document_type", "dni_cuit"],
                condition=~Q(dni_cuit=""),
                name="unique_client_document_per_company"
            )
        ]

    def clean(self):
        document = (self.dni_cuit or "").replace("-", "").replace(".", "").replace(" ", "")

        if self.entity_type == "company":
            if not self.business_name:
                raise ValidationError({"business_name": "La empresa necesita razón social."})

            if self.document_type != "cuit":
                raise ValidationError({"document_type": "Una empresa debe usar CUIT."})

        if self.entity_type == "person":
            if not self.first_name:
                raise ValidationError({"first_name": "La persona necesita nombre."})

        if self.dni_cuit:
            if self.document_type == "dni" and not (7 <= len(document) <= 8 and document.isdigit()):
                raise ValidationError({"dni_cuit": "El DNI debe tener 7 u 8 números."})

            if self.document_type == "cuit" and not (len(document) == 11 and document.isdigit()):
                raise ValidationError({"dni_cuit": "El CUIT debe tener 11 números."})

    def save(self, *args, **kwargs):
        if self.dni_cuit:
            self.dni_cuit = (
                self.dni_cuit
                .replace("-", "")
                .replace(".", "")
                .replace(" ", "")
            )

        self.full_clean()
        super().save(*args, **kwargs)

    def full_name(self):
        if self.entity_type == "company":
            return self.business_name

        return f"{self.first_name} {self.last_name}".strip()

    def __str__(self):
        return self.full_name() or "Cliente sin nombre"