from django.contrib import admin

from .models import CalendarEvent


@admin.register(CalendarEvent)
class CalendarEventAdmin(admin.ModelAdmin):
    list_display = (
        "title",
        "company",
        "event_type",
        "area",
        "status",
        "source",
        "start_date",
        "start_time",
        "recurrence_type",
        "active",
    )

    list_filter = (
        "event_type",
        "area",
        "status",
        "source",
        "recurrence_type",
        "active",
        "start_date",
    )

    search_fields = (
        "title",
        "subtitle",
        "description",
        "target_path",
    )

    readonly_fields = (
        "created_at",
        "updated_at",
        "completed_at",
        "cancelled_at",
    )

    fieldsets = (
        (
            "Empresa",
            {
                "fields": (
                    "company",
                    "created_by",
                    "active",
                )
            },
        ),
        (
            "Datos principales",
            {
                "fields": (
                    "title",
                    "subtitle",
                    "description",
                    "event_type",
                    "area",
                    "status",
                    "priority",
                )
            },
        ),
        (
            "Origen / navegación",
            {
                "fields": (
                    "source",
                    "source_id",
                    "target_path",
                )
            },
        ),
        (
            "Fecha y hora",
            {
                "fields": (
                    "start_date",
                    "end_date",
                    "start_time",
                    "end_time",
                )
            },
        ),
        (
            "Importe",
            {
                "fields": (
                    "amount",
                )
            },
        ),
        (
            "Recurrencia",
            {
                "fields": (
                    "recurrence_type",
                    "recurrence_interval",
                    "recurrence_until",
                )
            },
        ),
        (
            "Auditoría",
            {
                "fields": (
                    "completed_at",
                    "cancelled_at",
                    "created_at",
                    "updated_at",
                )
            },
        ),
    )