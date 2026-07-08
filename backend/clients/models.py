from django.core.exceptions import ValidationError
from django.db import models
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

CONTACT_ROLES = [
    ("owner", "Dueño / responsable"),
    ("purchasing", "Compras"),
    ("administration", "Administración"),
    ("billing", "Facturación"),
    ("technical", "Técnico / diseño"),
    ("production", "Producción"),
    ("other", "Otro"),
]


def clean_document(value):
    return (value or "").replace("-", "").replace(".", "").replace(" ", "")


class Client(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="clients",
    )

    entity_type = models.CharField(
        max_length=20,
        choices=ENTITY_TYPES,
        default="person",
    )

    document_type = models.CharField(
        max_length=10,
        choices=DOCUMENT_TYPES,
        default="dni",
    )

    first_name = models.CharField(max_length=100, blank=True)
    last_name = models.CharField(max_length=100, blank=True)
    business_name = models.CharField(
        max_length=150,
        blank=True,
        help_text="Nombre comercial o razón social",
    )

    dni_cuit = models.CharField(max_length=30, blank=True)

    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=30, blank=True)
    instagram = models.CharField(max_length=100, blank=True)

    address = models.CharField(max_length=200, blank=True)
    city = models.CharField(max_length=100, blank=True)
    province = models.CharField(max_length=100, blank=True)

    client_type = models.CharField(
        max_length=30,
        choices=CLIENT_TYPES,
        default="final_consumer",
    )

    default_sale_type = models.CharField(
        max_length=20,
        choices=SALE_TYPES,
        default="cash",
    )

    price_list_type = models.CharField(
        max_length=20,
        choices=PRICE_LIST_TYPES,
        default="general",
    )

    notes = models.TextField(blank=True)
    active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["company", "active"]),
            models.Index(fields=["company", "entity_type"]),
            models.Index(fields=["company", "client_type"]),
            models.Index(fields=["company", "price_list_type"]),
            models.Index(fields=["company", "created_at"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["company", "document_type", "dni_cuit"],
                condition=~Q(dni_cuit=""),
                name="unique_client_document_per_company",
            )
        ]
        verbose_name = "Cliente"
        verbose_name_plural = "Clientes"

    def clean(self):
        document = clean_document(self.dni_cuit)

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
            self.dni_cuit = clean_document(self.dni_cuit)

        self.full_clean()
        super().save(*args, **kwargs)

    def full_name(self):
        if self.entity_type == "company":
            return self.business_name

        return f"{self.first_name} {self.last_name}".strip()

    @property
    def display_name(self):
        return self.full_name() or self.business_name or "Cliente sin nombre"

    def __str__(self):
        return self.display_name


class ClientContact(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="client_contacts",
    )

    client = models.ForeignKey(
        Client,
        on_delete=models.CASCADE,
        related_name="contacts",
    )

    name = models.CharField(max_length=150)

    role = models.CharField(
        max_length=30,
        choices=CONTACT_ROLES,
        default="other",
    )

    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=30, blank=True)
    whatsapp = models.CharField(max_length=30, blank=True)

    is_primary = models.BooleanField(default=False)
    notes = models.TextField(blank=True)
    active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-is_primary", "name"]
        indexes = [
            models.Index(fields=["company", "client"]),
            models.Index(fields=["company", "active"]),
            models.Index(fields=["company", "role"]),
        ]
        verbose_name = "Contacto de cliente"
        verbose_name_plural = "Contactos de clientes"

    def clean(self):
        if self.client and self.company_id != self.client.company_id:
            raise ValidationError({"client": "El contacto pertenece a otra empresa."})

        if not self.email and not self.phone and not self.whatsapp:
            raise ValidationError("El contacto necesita al menos email, teléfono o WhatsApp.")

    def save(self, *args, **kwargs):
        if self.client_id and not self.company_id:
            self.company = self.client.company

        self.full_clean()

        super().save(*args, **kwargs)

        if self.is_primary:
            ClientContact.objects.filter(
                company=self.company,
                client=self.client,
                is_primary=True,
            ).exclude(pk=self.pk).update(is_primary=False)

    def __str__(self):
        return f"{self.name} - {self.client}"
