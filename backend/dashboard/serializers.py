from rest_framework import serializers


class DashboardSerializer(serializers.Serializer):
    clients = serializers.IntegerField()
    materials = serializers.IntegerField()
    pending_quotes = serializers.IntegerField()
    active_orders = serializers.IntegerField()
    monthly_costs = serializers.DecimalField(
        max_digits=12,
        decimal_places=2
    )
    sales = serializers.DecimalField(
        max_digits=12,
        decimal_places=2
    )
    estimated_profit = serializers.DecimalField(
        max_digits=12,
        decimal_places=2
    )