from rest_framework import serializers
from .models import Inventory, InventoryMovement


class InventorySerializer(serializers.ModelSerializer):
    stock_status = serializers.CharField(read_only=True)
    stock_status_label = serializers.CharField(read_only=True)
    inventory_value = serializers.ReadOnlyField()
    total_movements = serializers.ReadOnlyField()
    last_movement_date = serializers.ReadOnlyField()

    class Meta:
        model = Inventory
        fields = (
            "id",
            "company",
            "sku",
            "serial_number",
            "name",
            "description",
            "image",
            "item_kind",
            "category",
            "unit",
            "brand",
            "color",
            "supplier",
            "purchase_date",
            "location",
            "initial_quantity",
            "current_quantity",
            "low_stock_alert",
            "minimum_purchase_quantity",
            "reorder_quantity",
            "purchase_cost",
            "cost_per_unit",
            "stock_status",
            "stock_status_label",
            "inventory_value",
            "total_movements",
            "last_movement_date",
            "condition_status",
            "claim_status",
            "notes",
            "active",
            "created_at",
            "updated_at",
        )

        read_only_fields = (
            "id",
            "cost_per_unit",
            "stock_status",
            "stock_status_label",
            "inventory_value",
            "total_movements",
            "last_movement_date",
            "created_at",
            "updated_at",
        )


class InventoryMovementSerializer(serializers.ModelSerializer):
    inventory_name = serializers.CharField(source="inventory.name", read_only=True)
    inventory_sku = serializers.CharField(source="inventory.sku", read_only=True)
    created_by_username = serializers.CharField(source="created_by.username", read_only=True)
    inventory_category = serializers.CharField(source="inventory.category", read_only=True)
    inventory_unit = serializers.CharField(source="inventory.unit", read_only=True)

    class Meta:
        model = InventoryMovement
        fields = (
            "id",
            "inventory",
            "inventory_name",
            "inventory_sku",
            "inventory_category",
            "inventory_unit",
            "order",
            "created_by",
            "created_by_username",
            "movement_type",
            "quantity",
            "unit_cost_snapshot",
            "idempotency_key",
            "reason",
            "notes",
            "created_at",
        )

        read_only_fields = (
            "id",
            "inventory_name",
            "inventory_sku",
            "inventory_category",
            "inventory_unit",
            "created_by",
            "created_by_username",
            "unit_cost_snapshot",
            "created_at",
        )


class InventoryStatsSerializer(serializers.Serializer):
    total_items = serializers.IntegerField()
    consumables = serializers.IntegerField()
    assets = serializers.IntegerField()
    low_stock = serializers.IntegerField()
    out_of_stock = serializers.IntegerField()
    inventory_value = serializers.DecimalField(max_digits=14, decimal_places=2)
    movements_this_month = serializers.IntegerField()


class InventoryConsumptionByCategorySerializer(serializers.Serializer):
    category = serializers.CharField()
    total_quantity = serializers.DecimalField(max_digits=14, decimal_places=2)