from rest_framework import serializers
from decimal import Decimal
from django.db.models import Sum

from .models import (
    Order,
    OrderItem,
    OrderPayment,
    OrderStatusHistory,
    OrderAttachment,
)


class OrderItemSerializer(serializers.ModelSerializer):

    class Meta:
        model = OrderItem
        fields = [
            "id",
            "order",
            "item_type",
            "status",
            "priority",
            "name",
            "description",
            "file",
            "inventory",
            "quantity",
            "unit_price",
            "total_price",
            "estimated_cost",
            "real_cost",
            "estimated_profit",
            "real_profit",
            "estimated_weight_g",
            "estimated_time_h",
            "requires_production",
            "requires_design",
            "requires_postprocess",
            "due_date",
            "notes",
            "internal_notes",
            "active",
            "idempotency_key",
            "is_overdue",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "total_price",
            "estimated_profit",
            "real_profit",
            "is_overdue",
            "created_at",
            "updated_at",
        ]


class OrderPaymentSerializer(serializers.ModelSerializer):
    financial_movement_id = serializers.SerializerMethodField()

    class Meta:
        model = OrderPayment
        fields = [
            "id",
            "order",
            "idempotency_key",
            "amount",
            "payment_date",
            "payment_method",
            "notes",
            "created_by",
            "created_at",
            "financial_movement_id",
        ]
        read_only_fields = [
            "created_by",
            "created_at",
            "financial_movement_id",
        ]

    def get_financial_movement_id(self, obj):
        try:
            return obj.financial_movement.id
        except Exception:
            return None

    def validate(self, attrs):
        request = self.context.get("request")

        order = attrs.get(
            "order",
            getattr(self.instance, "order", None),
        )

        amount = attrs.get(
            "amount",
            getattr(self.instance, "amount", None),
        )

        if not order:
            raise serializers.ValidationError({
                "order": "El pedido es obligatorio."
            })

        if request and hasattr(request.user, "company"):
            if order.company_id != request.user.company.id:
                raise serializers.ValidationError({
                    "order": "El pedido pertenece a otra empresa."
                })

        if amount is None:
            raise serializers.ValidationError({
                "amount": "El monto es obligatorio."
            })

        if amount <= 0:
            raise serializers.ValidationError({
                "amount": "El monto debe ser mayor a cero."
            })

        if order.final_price <= 0:
            raise serializers.ValidationError({
                "amount": "No se puede registrar un pago en un pedido sin importe final."
            })

        already_paid = (
            order.payments
            .exclude(pk=getattr(self.instance, "pk", None))
            .aggregate(total=Sum("amount"))
            .get("total")
            or Decimal("0")
        )

        available_balance = order.final_price - already_paid
        new_total_paid = already_paid + amount

        if available_balance <= 0:
            raise serializers.ValidationError({
                "amount": "El pedido ya está pagado o tiene saldo a favor."
            })

        if new_total_paid > order.final_price:
            raise serializers.ValidationError({
                "amount": f"Saldo pendiente disponible: {available_balance}."
            })

        return attrs

class OrderStatusHistorySerializer(serializers.ModelSerializer):

    class Meta:
        model = OrderStatusHistory
        fields = [
            "id",
            "order",
            "previous_status",
            "new_status",
            "notes",
            "created_by",
            "created_at",
        ]
        read_only_fields = [
            "created_at",
        ]


class OrderAttachmentSerializer(serializers.ModelSerializer):

    class Meta:
        model = OrderAttachment
        fields = [
            "id",
            "order",
            "file",
            "description",
            "uploaded_by",
            "uploaded_at",
        ]
        read_only_fields = [
            "uploaded_by",
            "uploaded_at",
        ]


class OrderSerializer(serializers.ModelSerializer):

    items = OrderItemSerializer(
        many=True,
        read_only=True,
    )

    payments = OrderPaymentSerializer(
        many=True,
        read_only=True,
    )

    status_history = OrderStatusHistorySerializer(
        many=True,
        read_only=True,
    )

    attachments = OrderAttachmentSerializer(
        many=True,
        read_only=True,
    )

    client_name = serializers.CharField(
        source="client.name",
        read_only=True
    )

    quote_number = serializers.CharField(
        source="quote.quote_number",
        read_only=True
    )

    items_count = serializers.SerializerMethodField()

    def get_items_count(self, obj):
        return obj.items.count()

    class Meta:
        model = Order
        fields = [
            "id",
            "client_name",
            "quote_number",
            "items_count",
            "order_number",
            "company",
            "client",
            "quote",
            "status",
            "priority",
            "sale_type",
            "payment_status",
            "estimated_cost",
            "real_cost",
            "final_price",
            "paid_amount",
            "pending_amount",
            "estimated_profit",
            "real_profit",
            "due_date",
            "approved_at",
            "ready_at",
            "delivered_at",
            "cancelled_at",
            "notes",
            "internal_notes",
            "active",
            "created_by",
            "idempotency_key",
            "is_overdue",
            "progress_percent",
            "created_at",
            "updated_at",
            "items",
            "payments",
            "status_history",
            "attachments",
        ]
        read_only_fields = [
            "client_name",
            "quote_number",
            "items_count",
            "order_number",
            "payment_status",
            "estimated_cost",
            "real_cost",
            "final_price",
            "paid_amount",
            "pending_amount",
            "estimated_profit",
            "real_profit",
            "approved_at",
            "ready_at",
            "delivered_at",
            "cancelled_at",
            "created_by",
            "is_overdue",
            "progress_percent",
            "created_at",
            "updated_at",
        ]