from django.contrib import admin
from .models import Inventory, InventoryMovement


@admin.register(Inventory)
class InventoryAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "name",
        "sku",
        "item_kind",
        "category",
        "unit",
        "current_quantity",
        "low_stock_alert",
        "stock_status_label",
        "cost_per_unit",
        "condition_status",
        "claim_status",
        "active",
    )

    list_filter = (
        "item_kind",
        "category",
        "unit",
        "condition_status",
        "claim_status",
        "active",
        "created_at",
    )

    search_fields = (
        "name",
        "sku",
        "serial_number",
        "brand",
        "supplier",
        "color",
        "location",
    )

    readonly_fields = (
        "cost_per_unit",
        "stock_status_label",
        "created_at",
        "updated_at",
    )

    fieldsets = (
        ("Información general", {
            "fields": (
                "company",
                "sku",
                "serial_number",
                "name",
                "description",
                "image",
                "item_kind",
                "category",
                "unit",
                "active",
            )
        }),
        ("Identificación y ubicación", {
            "fields": (
                "brand",
                "color",
                "supplier",
                "purchase_date",
                "location",
            )
        }),
        ("Stock y costos", {
            "fields": (
                "initial_quantity",
                "current_quantity",
                "low_stock_alert",
                "purchase_cost",
                "cost_per_unit",
                "stock_status_label",
            )
        }),
        ("Estado y reclamos", {
            "fields": (
                "condition_status",
                "claim_status",
            )
        }),
        ("Notas y fechas", {
            "fields": (
                "notes",
                "created_at",
                "updated_at",
            )
        }),
    )

    ordering = (
        "name",
    )


@admin.register(InventoryMovement)
class InventoryMovementAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "inventory",
        "movement_type",
        "quantity",
        "unit_cost_snapshot",
        "order",
        "reason",
        "created_at",
    )

    list_filter = (
        "movement_type",
        "created_at",
        "inventory__category",
        "inventory__item_kind",
    )

    search_fields = (
        "inventory__name",
        "inventory__sku",
        "reason",
        "notes",
    )

    readonly_fields = (
        "unit_cost_snapshot",
        "created_at",
    )

    ordering = (
        "-created_at",
    )