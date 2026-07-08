from django.contrib import admin

from .models import (
    Printer,
    PrinterMaintenance,
    PrinterModel,
    PrinterStatusLog,
    PrinterUsageLog,
)


@admin.register(PrinterModel)
class PrinterModelAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "company",
        "brand",
        "name",
        "technology",
        "default_daily_capacity_hours",
        "default_total_cost_per_hour",
        "active",
    )

    list_filter = (
        "company",
        "technology",
        "closed_chamber",
        "multi_material",
        "active",
    )

    search_fields = (
        "brand",
        "name",
        "notes",
    )

    readonly_fields = (
        "default_total_cost_per_hour",
        "volume_display",
        "created_at",
        "updated_at",
    )


@admin.register(Printer)
class PrinterAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "company",
        "name",
        "internal_code",
        "printer_model",
        "model",
        "status",
        "daily_capacity_hours",
        "total_print_hours",
        "last_maintenance_hours",
        "hours_until_maintenance",
        "needs_maintenance",
        "total_cost_per_hour",
        "active",
    )

    list_filter = (
        "company",
        "printer_model",
        "status",
        "active",
        "location",
    )

    search_fields = (
        "name",
        "model",
        "internal_code",
        "serial_number",
        "location",
        "notes",
    )

    readonly_fields = (
        "model_display",
        "total_cost_per_hour",
        "hours_since_last_maintenance",
        "hours_until_maintenance",
        "maintenance_progress_percent",
        "needs_maintenance",
        "is_available_for_production",
        "created_at",
        "updated_at",
    )

    actions = (
        "mark_available",
        "mark_maintenance",
        "mark_offline",
    )

    def mark_available(self, request, queryset):
        queryset.update(status="available")
        self.message_user(request, "Impresoras marcadas como disponibles.")

    mark_available.short_description = "Marcar como disponible"

    def mark_maintenance(self, request, queryset):
        queryset.update(status="maintenance")
        self.message_user(request, "Impresoras marcadas en mantenimiento.")

    mark_maintenance.short_description = "Marcar en mantenimiento"

    def mark_offline(self, request, queryset):
        queryset.update(status="offline")
        self.message_user(request, "Impresoras marcadas fuera de servicio.")

    mark_offline.short_description = "Marcar fuera de servicio"


@admin.register(PrinterMaintenance)
class PrinterMaintenanceAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "company",
        "printer",
        "maintenance_type",
        "status",
        "date",
        "print_hours_at_maintenance",
        "cost",
        "performed_by",
        "next_maintenance_hours",
        "next_maintenance_date",
    )

    list_filter = (
        "company",
        "printer",
        "maintenance_type",
        "status",
        "date",
    )

    search_fields = (
        "printer__name",
        "description",
        "parts_replaced",
        "performed_by",
    )

    readonly_fields = (
        "created_by",
        "created_at",
        "updated_at",
    )


@admin.register(PrinterUsageLog)
class PrinterUsageLogAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "company",
        "printer",
        "production_queue",
        "production_job",
        "started_at",
        "ended_at",
        "hours",
        "material_used",
        "created_by",
        "created_at",
    )

    list_filter = (
        "company",
        "printer",
        "started_at",
        "created_at",
    )

    search_fields = (
        "printer__name",
        "notes",
    )

    readonly_fields = (
        "created_by",
        "created_at",
        "updated_at",
    )


@admin.register(PrinterStatusLog)
class PrinterStatusLogAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "company",
        "printer",
        "previous_status",
        "new_status",
        "changed_by",
        "created_at",
    )

    list_filter = (
        "company",
        "printer",
        "previous_status",
        "new_status",
        "created_at",
    )

    search_fields = (
        "printer__name",
        "reason",
    )

    readonly_fields = (
        "created_at",
    )
