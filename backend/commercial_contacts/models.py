from django.db import models


class CommercialContact(models.Model):
    class PersonType(models.TextChoices):
        PERSON = "person", "Persona"
        COMPANY = "company", "Empresa"

    class PrimaryType(models.TextChoices):
        SUPPLIER = "supplier", "Proveedor"
        SERVICE_PROVIDER = "service_provider", "Prestador de servicio"
        CONTRACTOR = "contractor", "Contratista / tercerizado"
        TAX_ENTITY = "tax_entity", "Ente fiscal / impuesto"
        PUBLIC_UTILITY = "public_utility", "Servicio público"
        LANDLORD = "landlord", "Alquiler / propietario"
        EMPLOYEE_RELATED = "employee_related", "Empleado / colaborador"
        FINANCIAL_ENTITY = "financial_entity", "Banco / financiera"
        LOGISTICS = "logistics", "Transporte / logística"
        CUSTOMER_COMPANY = "customer_company", "Cliente empresa"
        PROFESSIONAL = "professional", "Profesional externo"
        OTHER = "other", "Otro"

    class Status(models.TextChoices):
        ACTIVE = "active", "Activo"
        INACTIVE = "inactive", "Inactivo"
        BLOCKED = "blocked", "Bloqueado"

    class Priority(models.TextChoices):
        LOW = "low", "Baja"
        NORMAL = "normal", "Normal"
        HIGH = "high", "Alta"
        CRITICAL = "critical", "Crítica"

    class TaxIdType(models.TextChoices):
        DNI = "dni", "DNI"
        CUIT = "cuit", "CUIT"
        CUIL = "cuil", "CUIL"
        OTHER = "other", "Otro"

    class TaxCondition(models.TextChoices):
        RESPONSABLE_INSCRIPTO = "responsable_inscripto", "Responsable Inscripto"
        MONOTRIBUTO = "monotributo", "Monotributo"
        CONSUMIDOR_FINAL = "consumidor_final", "Consumidor Final"
        EXENTO = "exento", "Exento"
        NO_INFORMADO = "no_informado", "No informado"

    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="commercial_contacts",
    )

    name = models.CharField(max_length=200)

    trade_name = models.CharField(
        max_length=200,
        blank=True,
        help_text="Nombre comercial o fantasía"
    )

    person_type = models.CharField(
        max_length=20,
        choices=PersonType.choices,
        default=PersonType.COMPANY
    )

    primary_type = models.CharField(
        max_length=40,
        choices=PrimaryType.choices,
        default=PrimaryType.SUPPLIER
    )

    is_supplier = models.BooleanField(default=False)
    is_customer = models.BooleanField(default=False)
    is_service_provider = models.BooleanField(default=False)
    is_employee_related = models.BooleanField(default=False)

    tax_id_type = models.CharField(
        max_length=20,
        choices=TaxIdType.choices,
        blank=True
    )

    tax_id_number = models.CharField(
        max_length=30,
        blank=True
    )

    tax_condition = models.CharField(
        max_length=40,
        choices=TaxCondition.choices,
        blank=True
    )

    contact_person = models.CharField(
        max_length=150,
        blank=True,
        help_text="Persona principal de contacto"
    )

    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=40, blank=True)
    whatsapp = models.CharField(max_length=40, blank=True)

    address = models.CharField(max_length=255, blank=True)
    city = models.CharField(max_length=120, blank=True)
    province = models.CharField(max_length=120, blank=True)
    country = models.CharField(max_length=120, default="Argentina", blank=True)

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ACTIVE
    )

    priority = models.CharField(
        max_length=20,
        choices=Priority.choices,
        default=Priority.NORMAL
    )

    notes = models.TextField(blank=True)

    active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        verbose_name = "Contacto comercial"
        verbose_name_plural = "Contactos comerciales"
        unique_together = ("company", "name")
        indexes = [
            models.Index(fields=["company", "name"]),
            models.Index(fields=["company", "primary_type"]),
            models.Index(fields=["company", "status"]),
            models.Index(fields=["tax_id_number"]),
        ]

    def __str__(self):
        return self.trade_name or self.name


class CommercialContactPerson(models.Model):
    class Role(models.TextChoices):
        ADMINISTRATION = "administration", "Administración"
        SALES = "sales", "Ventas"
        TECHNICAL = "technical", "Técnico"
        BILLING = "billing", "Facturación"
        OWNER = "owner", "Dueño / responsable"
        OTHER = "other", "Otro"

    commercial_contact = models.ForeignKey(
        CommercialContact,
        on_delete=models.CASCADE,
        related_name="people"
    )

    full_name = models.CharField(max_length=150)

    role = models.CharField(
        max_length=30,
        choices=Role.choices,
        default=Role.OTHER
    )

    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=40, blank=True)
    whatsapp = models.CharField(max_length=40, blank=True)

    notes = models.TextField(blank=True)

    active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["full_name"]
        verbose_name = "Persona de contacto comercial"
        verbose_name_plural = "Personas de contactos comerciales"

    def __str__(self):
        return f"{self.full_name} - {self.commercial_contact.name}"