from django.contrib import admin

from .models import CalendarEvent


@admin.register(CalendarEvent)
class CalendarEventAdmin(admin.ModelAdmin):
    list_display = (
        "title",
        "company",
        "event_type",
        "status",
        "area",
        "source",
        "start_date",
        "start_time",
        "recurrence_type",
        "active",
    )
    list_filter = (
        "event_type",
        "status",
        "area",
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
            "Evento",
            {
                "fields": (
                    "title",
                    "subtitle",
                    "description",
                    "event_type",
                    "status",
                    "area",
                    "priority",
                )
            },
        ),
        (
            "Origen",
            {
                "fields": (
                    "source",
                    "source_id",
                    "target_path",
                )
            },
        ),
        (
            "Fechas y horarios",
            {
                "fields": (
                    "start_date",
                    "end_date",
                    "start_time",
                    "end_time",
                    "amount",
                )
            },
        ),
        (
            "Repetición",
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
                    "created_at",
                    "updated_at",
                )
            },
        ),
    )
