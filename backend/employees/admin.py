from django.contrib import admin

from .models import Employee


@admin.register(Employee)
class EmployeeAdmin(admin.ModelAdmin):
    list_display = (
        "employee_number",
        "display_name",
        "company",
        "position",
        "area",
        "status",
        "contract_type",
        "base_salary",
        "hourly_cost",
        "active",
    )

    list_filter = (
        "area",
        "status",
        "contract_type",
        "active",
        "hire_date",
    )

    search_fields = (
        "employee_number",
        "first_name",
        "last_name",
        "document_number",
        "phone",
        "email",
        "position",
    )

    readonly_fields = (
        "employee_number",
        "created_at",
        "updated_at",
    )

    fieldsets = (
        (
            "Empresa",
            {
                "fields": (
                    "company",
                    "employee_number",
                    "created_by",
                    "active",
                )
            },
        ),
        (
            "Datos personales",
            {
                "fields": (
                    "first_name",
                    "last_name",
                    "document_number",
                    "phone",
                    "email",
                )
            },
        ),
        (
            "Trabajo",
            {
                "fields": (
                    "position",
                    "area",
                    "status",
                    "contract_type",
                    "hire_date",
                    "termination_date",
                )
            },
        ),
        (
            "Costos",
            {
                "fields": (
                    "base_salary",
                    "hourly_cost",
                )
            },
        ),
        (
            "Emergencia",
            {
                "fields": (
                    "emergency_contact_name",
                    "emergency_contact_phone",
                )
            },
        ),
        (
            "Notas",
            {
                "fields": (
                    "notes",
                )
            },
        ),
        (
            "Auditoría",
            {
                "fields": (
                    "created_at",
                    "updated_at",
                )
            },
        ),
    )