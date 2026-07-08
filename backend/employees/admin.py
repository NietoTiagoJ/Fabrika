from django.contrib import admin

from .models import Employee, EmployeeEvent


class EmployeeEventInline(admin.TabularInline):
    model = EmployeeEvent
    extra = 0
    fields = (
        "event_type",
        "title",
        "event_date",
        "created_by",
    )
    readonly_fields = ("created_by",)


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
        "created_at",
    )

    list_filter = (
        "area",
        "status",
        "contract_type",
        "active",
        "hire_date",
        "created_at",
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

    inlines = [EmployeeEventInline]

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


@admin.register(EmployeeEvent)
class EmployeeEventAdmin(admin.ModelAdmin):
    list_display = (
        "event_date",
        "employee",
        "company",
        "event_type",
        "title",
        "created_by",
    )
    list_filter = (
        "event_type",
        "event_date",
        "company",
    )
    search_fields = (
        "employee__first_name",
        "employee__last_name",
        "employee__employee_number",
        "title",
        "description",
    )
    readonly_fields = (
        "created_at",
        "updated_at",
    )
