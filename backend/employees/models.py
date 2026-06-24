from decimal import Decimal

from django.conf import settings
from django.db import models


class Employee(models.Model):
    class Status(models.TextChoices):
        ACTIVE = "active", "Activo"
        INACTIVE = "inactive", "Inactivo"
        ON_LEAVE = "on_leave", "Licencia"
        FIRED = "fired", "Despedido"
        RESIGNED = "resigned", "Renunció"

    class Area(models.TextChoices):
        PRODUCTION = "production", "Producción"
        ADMIN = "admin", "Administración"
        COMMERCIAL = "commercial", "Comercial"
        FINANCE = "finance", "Finanzas"
        LOGISTICS = "logistics", "Logística"
        MAINTENANCE = "maintenance", "Mantenimiento"
        GENERAL = "general", "General"

    class ContractType(models.TextChoices):
        FULL_TIME = "full_time", "Tiempo completo"
        PART_TIME = "part_time", "Medio tiempo"
        HOURLY = "hourly", "Por hora"
        TEMPORARY = "temporary", "Temporal"
        CONTRACTOR = "contractor", "Contratista"
        OTHER = "other", "Otro"

    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="employees",
    )

    employee_number = models.CharField(
        max_length=20,
        blank=True,
        db_index=True,
    )

    first_name = models.CharField(max_length=120)
    last_name = models.CharField(max_length=120, blank=True)

    document_number = models.CharField(max_length=40, blank=True)
    phone = models.CharField(max_length=60, blank=True)
    email = models.EmailField(blank=True)

    position = models.CharField(max_length=120, blank=True)

    area = models.CharField(
        max_length=30,
        choices=Area.choices,
        default=Area.GENERAL,
    )

    status = models.CharField(
        max_length=30,
        choices=Status.choices,
        default=Status.ACTIVE,
    )

    contract_type = models.CharField(
        max_length=30,
        choices=ContractType.choices,
        default=ContractType.FULL_TIME,
    )

    hire_date = models.DateField(null=True, blank=True)
    termination_date = models.DateField(null=True, blank=True)

    base_salary = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=Decimal("0.00"),
    )

    hourly_cost = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=Decimal("0.00"),
    )

    emergency_contact_name = models.CharField(max_length=160, blank=True)
    emergency_contact_phone = models.CharField(max_length=60, blank=True)

    notes = models.TextField(blank=True)

    active = models.BooleanField(default=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_employees",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["first_name", "last_name", "employee_number"]
        indexes = [
            models.Index(fields=["company", "employee_number"]),
            models.Index(fields=["company", "status"]),
            models.Index(fields=["company", "area"]),
            models.Index(fields=["company", "active"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["company", "employee_number"],
                name="unique_employee_number_per_company",
            ),
        ]

    def __str__(self):
        return self.display_name

    def save(self, *args, **kwargs):
        if not self.employee_number and self.company_id:
            self.employee_number = self.generate_employee_number()

        super().save(*args, **kwargs)

    def generate_employee_number(self):
        last_employee = (
            Employee.objects
            .filter(company_id=self.company_id)
            .exclude(employee_number="")
            .order_by("-id")
            .first()
        )

        if not last_employee or not last_employee.employee_number:
            next_number = 1
        else:
            try:
                next_number = int(last_employee.employee_number.replace("EMP-", "")) + 1
            except ValueError:
                next_number = self.company.employees.count() + 1

        return f"EMP-{next_number:06d}"

    @property
    def display_name(self):
        full_name = f"{self.first_name} {self.last_name}".strip()
        return full_name or self.employee_number

    @property
    def is_active_employee(self):
        return self.active and self.status == self.Status.ACTIVE

    @property
    def monthly_cost(self):
        return self.base_salary or Decimal("0.00")