from decimal import Decimal

from django.db.models import Sum
from rest_framework import serializers

from .models import (
    Order,
    OrderItem,
    OrderExtra,
    OrderPayment,
    OrderStatusHistory,
    OrderAttachment,
)


class OrderItemSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(
        source="product.name",
        read_only=True,
    )
    product_sku = serializers.CharField(
        source="product.sku",
        read_only=True,
    )
    product_variant_name = serializers.CharField(
        source="product_variant.name",
        read_only=True,
    )
    bom_name = serializers.CharField(
        source="bom.name",
        read_only=True,
    )
    inventory_name = serializers.CharField(
        source="inventory.name",
        read_only=True,
    )
    inventory_sku = serializers.CharField(
        source="inventory.sku",
        read_only=True,
    )
    production_count = serializers.SerializerMethodField()
    production_status = serializers.SerializerMethodField()
    production_progress = serializers.SerializerMethodField()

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
            "product",
            "product_name",
            "product_sku",
            "product_variant",
            "product_variant_name",
            "bom",
            "bom_name",
            "service_name",
            "service_category",
            "file",
            "inventory",
            "inventory_name",
            "inventory_sku",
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
            "production_count",
            "production_status",
            "production_progress",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "total_price",
            "estimated_profit",
            "real_profit",
            "is_overdue",
            "production_count",
            "production_status",
            "production_progress",
            "created_at",
            "updated_at",
        ]

    def get_production_queues(self, obj):
        relation = getattr(obj, "production_queues", None)

        if not relation:
            return []

        return list(relation.all())

    def get_production_count(self, obj):
        return len(self.get_production_queues(obj))

    def get_production_status(self, obj):
        queues = self.get_production_queues(obj)

        if not queues:
            return "none"

        if any(queue.status == "failed" for queue in queues):
            return "failed"

        if all(queue.status == "finished" for queue in queues):
            return "finished"

        if any(queue.status in ["in_progress", "postprocess", "quality_check"] for queue in queues):
            return "in_progress"

        if any(queue.status == "materials_reserved" for queue in queues):
            return "materials_reserved"

        return queues[0].status

    def get_production_progress(self, obj):
        queues = self.get_production_queues(obj)

        if not queues:
            return 0

        total = sum(
            Decimal(str(getattr(queue, "progress_percent", 0) or 0))
            for queue in queues
        )

        return round(total / len(queues), 2)


class OrderExtraSerializer(serializers.ModelSerializer):
    computed_amount = serializers.SerializerMethodField()
    base_amount = serializers.SerializerMethodField()
    created_by_username = serializers.CharField(
        source="created_by.username",
        read_only=True,
    )

    class Meta:
        model = OrderExtra
        fields = [
            "id",
            "order",
            "type",
            "name",
            "calculation_type",
            "percentage",
            "amount",
            "computed_amount",
            "base_amount",
            "active",
            "notes",
            "created_by",
            "created_by_username",
            "idempotency_key",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "computed_amount",
            "base_amount",
            "created_by",
            "created_by_username",
            "created_at",
            "updated_at",
        ]

    def get_computed_amount(self, obj):
        return obj.get_computed_amount()

    def get_base_amount(self, obj):
        return obj.get_base_amount()

    def validate(self, attrs):
        request = self.context.get("request")

        order = attrs.get(
            "order",
            getattr(self.instance, "order", None),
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

        return attrs


class OrderPaymentSerializer(serializers.ModelSerializer):
    financial_movement_id = serializers.SerializerMethodField()
    created_by_username = serializers.CharField(
        source="created_by.username",
        read_only=True,
    )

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
            "created_by_username",
            "created_at",
            "financial_movement_id",
        ]
        read_only_fields = [
            "created_by",
            "created_by_username",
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
    created_by_username = serializers.CharField(
        source="created_by.username",
        read_only=True,
    )

    class Meta:
        model = OrderStatusHistory
        fields = [
            "id",
            "order",
            "previous_status",
            "new_status",
            "notes",
            "created_by",
            "created_by_username",
            "created_at",
        ]
        read_only_fields = [
            "created_at",
            "created_by_username",
        ]


class OrderAttachmentSerializer(serializers.ModelSerializer):
    uploaded_by_username = serializers.CharField(
        source="uploaded_by.username",
        read_only=True,
    )
    file_url = serializers.SerializerMethodField()

    class Meta:
        model = OrderAttachment
        fields = [
            "id",
            "order",
            "file",
            "file_url",
            "description",
            "uploaded_by",
            "uploaded_by_username",
            "uploaded_at",
        ]
        read_only_fields = [
            "uploaded_by",
            "uploaded_by_username",
            "uploaded_at",
            "file_url",
        ]

    def get_file_url(self, obj):
        request = self.context.get("request")

        if not obj.file:
            return ""

        try:
            url = obj.file.url
        except Exception:
            return ""

        if request:
            return request.build_absolute_uri(url)

        return url


class OrderProductionSummarySerializer(serializers.Serializer):
    id = serializers.IntegerField()
    code = serializers.CharField()
    status = serializers.CharField()
    origin_type = serializers.CharField()
    progress_percent = serializers.DecimalField(max_digits=8, decimal_places=2)
    is_overdue = serializers.BooleanField()
    quantity_planned = serializers.CharField()
    quantity_completed = serializers.CharField()
    quantity_failed = serializers.CharField()
    order_item = serializers.IntegerField(allow_null=True)
    product = serializers.IntegerField(allow_null=True)
    product_name = serializers.CharField(allow_blank=True)
    bom = serializers.IntegerField(allow_null=True)
    bom_name = serializers.CharField(allow_blank=True)
    has_failures = serializers.BooleanField()
    active_job_name = serializers.CharField(allow_blank=True)
    active_job_status = serializers.CharField(allow_blank=True)


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(
        many=True,
        read_only=True,
    )

    payments = OrderPaymentSerializer(
        many=True,
        read_only=True,
    )

    extras = OrderExtraSerializer(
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

    client_name = serializers.SerializerMethodField()
    quote_number = serializers.CharField(
        source="quote.quote_number",
        read_only=True,
    )
    items_count = serializers.SerializerMethodField()
    subtotal_amount = serializers.SerializerMethodField()
    extras_total = serializers.SerializerMethodField()
    shipping_total = serializers.SerializerMethodField()
    tax_total = serializers.SerializerMethodField()
    fee_total = serializers.SerializerMethodField()
    discount_total = serializers.SerializerMethodField()

    # Compatibilidad temporal con el frontend anterior.
    # Se pueden mandar por PATCH y se transforman en OrderExtra.
    shipping_amount = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        required=False,
        allow_null=True,
        write_only=True,
    )
    tax_amount = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        required=False,
        allow_null=True,
        write_only=True,
    )

    production_queues = serializers.SerializerMethodField()
    production_count = serializers.SerializerMethodField()
    production_status = serializers.SerializerMethodField()
    production_progress = serializers.SerializerMethodField()
    production_code = serializers.SerializerMethodField()
    production_has_failures = serializers.SerializerMethodField()
    production_ready = serializers.SerializerMethodField()

    can_approve = serializers.SerializerMethodField()
    can_send_to_production = serializers.SerializerMethodField()
    can_mark_ready = serializers.SerializerMethodField()
    can_deliver = serializers.SerializerMethodField()
    can_cancel = serializers.SerializerMethodField()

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
            "subtotal_amount",
            "extras_total",
            "shipping_amount",
            "tax_amount",
            "shipping_total",
            "tax_total",
            "fee_total",
            "discount_total",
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
            "production_queues",
            "production_count",
            "production_status",
            "production_progress",
            "production_code",
            "production_has_failures",
            "production_ready",
            "can_approve",
            "can_send_to_production",
            "can_mark_ready",
            "can_deliver",
            "can_cancel",
            "created_at",
            "updated_at",
            "items",
            "payments",
            "extras",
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
            "subtotal_amount",
            "extras_total",
            "shipping_total",
            "tax_total",
            "fee_total",
            "discount_total",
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
            "production_queues",
            "production_count",
            "production_status",
            "production_progress",
            "production_code",
            "production_has_failures",
            "production_ready",
            "can_approve",
            "can_send_to_production",
            "can_mark_ready",
            "can_deliver",
            "can_cancel",
            "created_at",
            "updated_at",
        ]

    def get_client_name(self, obj):
        client = obj.client

        if not client:
            return ""

        business_name = getattr(client, "business_name", "") or ""

        if business_name:
            return business_name

        first_name = getattr(client, "first_name", "") or ""
        last_name = getattr(client, "last_name", "") or ""
        full_name = f"{first_name} {last_name}".strip()

        return full_name or getattr(client, "name", "") or str(client)

    def get_items_count(self, obj):
        return obj.items.count()

    def get_subtotal_amount(self, obj):
        return obj.get_items_subtotal()

    def _get_extras(self, obj):
        relation = getattr(obj, "extras", None)

        if not relation:
            return []

        return list(relation.filter(active=True))

    def get_extras_total(self, obj):
        return sum((extra.get_computed_amount() for extra in self._get_extras(obj)), Decimal("0"))

    def get_shipping_total(self, obj):
        return sum((extra.get_computed_amount() for extra in self._get_extras(obj) if extra.type == "shipping"), Decimal("0"))

    def get_tax_total(self, obj):
        return sum((extra.get_computed_amount() for extra in self._get_extras(obj) if extra.type == "tax"), Decimal("0"))

    def get_fee_total(self, obj):
        return sum((extra.get_computed_amount() for extra in self._get_extras(obj) if extra.type == "fee"), Decimal("0"))

    def get_discount_total(self, obj):
        return sum((extra.get_computed_amount() for extra in self._get_extras(obj) if extra.type == "discount"), Decimal("0"))

    def _sync_legacy_extra(self, order, extra_type, name, amount):
        existing = order.extras.filter(
            type=extra_type,
            idempotency_key=f"order-{order.id}-{extra_type}-legacy",
        ).first()

        if amount is None:
            if existing:
                existing.delete()
            return

        amount = Decimal(str(amount or 0))

        if amount <= 0:
            if existing:
                existing.delete()
            return

        if existing:
            existing.name = name
            existing.calculation_type = "fixed"
            existing.percentage = Decimal("0")
            existing.amount = amount
            existing.active = True
            existing.save()
            return

        order.extras.create(
            type=extra_type,
            name=name,
            calculation_type="fixed",
            percentage=Decimal("0"),
            amount=amount,
            active=True,
            idempotency_key=f"order-{order.id}-{extra_type}-legacy",
        )

    def update(self, instance, validated_data):
        shipping_amount = validated_data.pop("shipping_amount", serializers.empty)
        tax_amount = validated_data.pop("tax_amount", serializers.empty)

        order = super().update(instance, validated_data)

        if shipping_amount is not serializers.empty:
            self._sync_legacy_extra(
                order=order,
                extra_type="shipping",
                name="Envío",
                amount=shipping_amount,
            )

        if tax_amount is not serializers.empty:
            self._sync_legacy_extra(
                order=order,
                extra_type="tax",
                name="Impuestos",
                amount=tax_amount,
            )

        order.recalculate_totals(save=True)
        return order

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["shipping_amount"] = str(self.get_shipping_total(instance))
        data["tax_amount"] = str(self.get_tax_total(instance))
        return data

    def _get_production_queues(self, obj):
        relation = getattr(obj, "production_queues", None)

        if relation:
            return list(relation.all())

        single_queue = getattr(obj, "production_queue", None)

        if single_queue:
            return [single_queue]

        return []

    def get_production_queues(self, obj):
        result = []

        for queue in self._get_production_queues(obj):
            jobs = list(getattr(queue, "jobs", []).all()) if hasattr(queue, "jobs") else []
            active_job = next(
                (
                    job for job in jobs
                    if job.status not in ["finished", "cancelled", "failed"]
                ),
                None,
            )

            failures = getattr(queue, "failures", None)
            has_failures = failures.filter(status="open").exists() if failures else False

            result.append({
                "id": queue.id,
                "code": getattr(queue, "code", "") or f"PR-{queue.id:06d}",
                "status": queue.status,
                "origin_type": getattr(queue, "origin_type", "order"),
                "progress_percent": getattr(queue, "progress_percent", 0),
                "is_overdue": getattr(queue, "is_overdue", False),
                "quantity_planned": str(getattr(queue, "quantity_planned", "")),
                "quantity_completed": str(getattr(queue, "quantity_completed", "")),
                "quantity_failed": str(getattr(queue, "quantity_failed", "")),
                "order_item": getattr(queue, "order_item_id", None),
                "product": getattr(queue, "product_id", None),
                "product_name": getattr(getattr(queue, "product", None), "name", "") or "",
                "bom": getattr(queue, "bom_id", None),
                "bom_name": getattr(getattr(queue, "bom", None), "name", "") or "",
                "has_failures": has_failures,
                "active_job_name": getattr(active_job, "name", "") if active_job else "",
                "active_job_status": getattr(active_job, "status", "") if active_job else "",
            })

        return result

    def get_production_count(self, obj):
        return len(self._get_production_queues(obj))

    def get_production_status(self, obj):
        queues = self._get_production_queues(obj)

        if not queues:
            return "none"

        if any(queue.status == "failed" for queue in queues):
            return "failed"

        if all(queue.status == "finished" for queue in queues):
            return "finished"

        if any(queue.status in ["in_progress", "postprocess", "quality_check"] for queue in queues):
            return "in_progress"

        if any(queue.status == "materials_reserved" for queue in queues):
            return "materials_reserved"

        if any(queue.status == "planned" for queue in queues):
            return "planned"

        return queues[0].status

    def get_production_progress(self, obj):
        queues = self._get_production_queues(obj)

        if not queues:
            return 0

        total = sum(
            Decimal(str(getattr(queue, "progress_percent", 0) or 0))
            for queue in queues
        )

        return round(total / len(queues), 2)

    def get_production_code(self, obj):
        queues = self._get_production_queues(obj)

        if not queues:
            return ""

        return getattr(queues[0], "code", "") or f"PR-{queues[0].id:06d}"

    def get_production_has_failures(self, obj):
        for queue in self._get_production_queues(obj):
            failures = getattr(queue, "failures", None)

            if failures and failures.filter(status="open").exists():
                return True

        return False

    def get_production_ready(self, obj):
        queues = self._get_production_queues(obj)

        if not queues:
            return False

        return all(queue.status == "finished" for queue in queues)

    def get_can_approve(self, obj):
        return obj.status in ["draft", "pending"]

    def get_can_send_to_production(self, obj):
        if obj.status not in ["approved"]:
            return False

        return obj.items.filter(active=True, requires_production=True).exists()

    def get_can_mark_ready(self, obj):
        if obj.status not in ["approved", "in_production"]:
            return False

        return not obj.production_queues.exclude(status__in=["finished", "cancelled"]).exists()

    def get_can_deliver(self, obj):
        return obj.status == "ready"

    def get_can_cancel(self, obj):
        return obj.status not in ["delivered", "cancelled"]
