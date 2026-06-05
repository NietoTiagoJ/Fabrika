from rest_framework import serializers
from .models import Inventory, InventoryMovement


class InventorySerializer(serializers.ModelSerializer):

    class Meta:
        model = Inventory
        fields = "__all__"
        read_only_fields = (
            "company",
            "cost_per_unit",
            "created_at",
            "updated_at",
        )


class InventoryMovementSerializer(serializers.ModelSerializer):

    class Meta:
        model = InventoryMovement
        fields = "__all__"
        read_only_fields = (
            "created_at",
        )