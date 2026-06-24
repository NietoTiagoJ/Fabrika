from decimal import Decimal

from rest_framework import serializers

from .models import Client
from quotes.models import Quote
from orders.models import Order


class ClientSerializer(serializers.ModelSerializer):
    full_name_display = serializers.SerializerMethodField()

    class Meta:
        model = Client
        fields = "__all__"
        read_only_fields = (
            "company",
            "created_at",
            "updated_at",
        )

    def get_full_name_display(self, obj):
        return obj.full_name()


class ClientProfileQuoteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Quote
        fields = (
            "id",
            "quote_number",
            "status",
            "final_price",
            "expected_profit",
            "created_at",
            "valid_until",
        )


class ClientProfileOrderSerializer(serializers.ModelSerializer):
    progress_percent = serializers.ReadOnlyField()
    is_overdue = serializers.ReadOnlyField()

    class Meta:
        model = Order
        fields = (
            "id",
            "order_number",
            "status",
            "payment_status",
            "priority",
            "final_price",
            "paid_amount",
            "pending_amount",
            "estimated_profit",
            "real_profit",
            "progress_percent",
            "is_overdue",
            "due_date",
            "created_at",
            "delivered_at",
        )


class ClientProfileSerializer(serializers.ModelSerializer):
    full_name_display = serializers.SerializerMethodField()
    quotes = serializers.SerializerMethodField()
    orders = serializers.SerializerMethodField()
    summary = serializers.SerializerMethodField()

    class Meta:
        model = Client
        fields = (
            "id",
            "company",
            "first_name",
            "last_name",
            "business_name",
            "full_name_display",
            "dni_cuit",
            "email",
            "phone",
            "instagram",
            "address",
            "city",
            "province",
            "client_type",
            "notes",
            "active",
            "created_at",
            "updated_at",
            "summary",
            "quotes",
            "orders",
        )

        read_only_fields = (
            "created_at",
            "updated_at",
            "summary",
            "quotes",
            "orders",
        )

    def get_full_name_display(self, obj):
        return obj.full_name()

    def get_quotes(self, obj):
        quotes = (
            Quote.objects
            .filter(client=obj)
            .order_by("-created_at")[:10]
        )

        return ClientProfileQuoteSerializer(
            quotes,
            many=True
        ).data

    def get_orders(self, obj):
        orders = (
            Order.objects
            .filter(client=obj)
            .order_by("-created_at")[:10]
        )

        return ClientProfileOrderSerializer(
            orders,
            many=True
        ).data

    def get_summary(self, obj):
        orders = Order.objects.filter(client=obj)
        quotes = Quote.objects.filter(client=obj)

        total_orders = orders.count()
        total_quotes = quotes.count()

        total_billed = sum(
            (order.final_price or Decimal("0"))
            for order in orders
        )

        total_paid = sum(
            (order.paid_amount or Decimal("0"))
            for order in orders
        )

        total_pending = sum(
            (order.pending_amount or Decimal("0"))
            for order in orders
        )

        total_real_profit = sum(
            (order.real_profit or Decimal("0"))
            for order in orders
        )

        active_orders = orders.exclude(
            status__in=[
                "delivered",
                "cancelled",
            ]
        ).count()

        delivered_orders = orders.filter(
            status="delivered"
        ).count()

        approved_quotes = quotes.filter(
            status__in=[
                "approved",
                "converted",
            ]
        ).count()

        rejected_quotes = quotes.filter(
            status="rejected"
        ).count()

        conversion_rate = Decimal("0")

        if total_quotes > 0:
            conversion_rate = (
                Decimal(approved_quotes) /
                Decimal(total_quotes)
            ) * Decimal("100")

        return {
            "total_orders": total_orders,
            "total_quotes": total_quotes,
            "approved_quotes": approved_quotes,
            "rejected_quotes": rejected_quotes,
            "conversion_rate": round(conversion_rate, 2),
            "active_orders": active_orders,
            "delivered_orders": delivered_orders,
            "total_billed": total_billed,
            "total_paid": total_paid,
            "total_pending": total_pending,
            "total_real_profit": total_real_profit,
        }