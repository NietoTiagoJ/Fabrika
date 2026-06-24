from rest_framework import serializers

from .models import (
    CostCategory,
    Cost,
    EmployeeCost,
    CostSetting,
)


# ============================================================
# BASE
# ============================================================

class CompanyScopedModelSerializer(serializers.ModelSerializer):
    company_name = serializers.CharField(
        source="company.name",
        read_only=True,
    )

    def get_company(self):
        request = self.context.get("request")
        if request and hasattr(request.user, "company"):
            return request.user.company
        return None

    def validate_company_relation(self, obj, field_label):
        company = self.get_company()

        if obj and company and hasattr(obj, "company_id"):
            if obj.company_id != company.id:
                raise serializers.ValidationError({
                    field_label: "El registro seleccionado pertenece a otra empresa."
                })

        return obj


# ============================================================
# COST CATEGORY
# ============================================================

class CostCategorySerializer(CompanyScopedModelSerializer):
    parent_name = serializers.CharField(
        source="parent.name",
        read_only=True,
    )

    class Meta:
        model = CostCategory
        fields = "__all__"
        read_only_fields = (
            "company",
            "company_name",
            "parent_name",
            "created_at",
            "updated_at",
        )

    def validate(self, attrs):
        parent = attrs.get(
            "parent",
            getattr(self.instance, "parent", None),
        )

        self.validate_company_relation(parent, "parent")

        if self.instance and parent and parent.id == self.instance.id:
            raise serializers.ValidationError({
                "parent": "Una categoría no puede ser padre de sí misma."
            })

        return attrs


# ============================================================
# COST
# ============================================================

class CostSerializer(CompanyScopedModelSerializer):
    category_name = serializers.CharField(
        source="category.name",
        read_only=True,
    )

    remaining_amount = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        read_only=True,
    )

    monthly_equivalent = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        read_only=True,
    )

    is_paid = serializers.BooleanField(read_only=True)
    is_pending = serializers.BooleanField(read_only=True)
    is_overdue = serializers.BooleanField(read_only=True)
    days_overdue = serializers.IntegerField(read_only=True)

    created_by_name = serializers.SerializerMethodField()

    class Meta:
        model = Cost
        fields = "__all__"
        read_only_fields = (
            "company",
            "company_name",
            "category_name",
            "remaining_amount",
            "monthly_equivalent",
            "is_paid",
            "is_pending",
            "is_overdue",
            "days_overdue",
            "created_by",
            "created_by_name",
            "created_at",
            "updated_at",
            "cancelled_at",
        )

    def get_created_by_name(self, obj):
        if not obj.created_by:
            return None

        full_name = obj.created_by.get_full_name()
        return full_name or obj.created_by.username

    def validate(self, attrs):
        category = attrs.get(
            "category",
            getattr(self.instance, "category", None),
        )

        amount = attrs.get(
            "amount",
            getattr(self.instance, "amount", None),
        )

        paid_amount = attrs.get(
            "paid_amount",
            getattr(self.instance, "paid_amount", None),
        )

        period_start = attrs.get(
            "period_start",
            getattr(self.instance, "period_start", None),
        )

        period_end = attrs.get(
            "period_end",
            getattr(self.instance, "period_end", None),
        )

        self.validate_company_relation(category, "category")

        if amount is not None and paid_amount is not None:
            if paid_amount > amount:
                raise serializers.ValidationError({
                    "paid_amount": "El monto pagado no puede superar el monto total."
                })

        if period_start and period_end and period_end < period_start:
            raise serializers.ValidationError({
                "period_end": "La fecha de fin no puede ser anterior a la fecha de inicio."
            })

        return attrs


class CostListSerializer(CostSerializer):
    class Meta(CostSerializer.Meta):
        fields = (
            "id",
            "company",
            "company_name",
            "category",
            "category_name",
            "name",
            "cost_type",
            "behavior",
            "amount",
            "paid_amount",
            "remaining_amount",
            "monthly_equivalent",
            "periodicity",
            "due_date",
            "paid_date",
            "payment_status",
            "supplier",
            "affects_break_even",
            "affects_profit",
            "active",
            "is_paid",
            "is_pending",
            "is_overdue",
            "days_overdue",
            "created_at",
            "updated_at",
        )


class CostMarkPaidSerializer(serializers.Serializer):
    paid_amount = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        required=False,
    )
    paid_date = serializers.DateField(required=False)
    payment_method = serializers.CharField(
        required=False,
        allow_blank=True,
    )
    reference_number = serializers.CharField(
        required=False,
        allow_blank=True,
    )
    invoice_number = serializers.CharField(
        required=False,
        allow_blank=True,
    )
    notes = serializers.CharField(
        required=False,
        allow_blank=True,
    )


class CostCancelSerializer(serializers.Serializer):
    reason = serializers.CharField(
        required=False,
        allow_blank=True,
    )


# ============================================================
# EMPLOYEE COST
# ============================================================

class EmployeeCostSerializer(CompanyScopedModelSerializer):
    order_display = serializers.SerializerMethodField()

    remaining_amount = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        read_only=True,
    )

    is_paid = serializers.BooleanField(read_only=True)
    is_pending = serializers.BooleanField(read_only=True)
    is_overdue = serializers.BooleanField(read_only=True)
    days_overdue = serializers.IntegerField(read_only=True)

    created_by_name = serializers.SerializerMethodField()

    class Meta:
        model = EmployeeCost
        fields = "__all__"
        read_only_fields = (
            "company",
            "company_name",
            "order_display",
            "remaining_amount",
            "is_paid",
            "is_pending",
            "is_overdue",
            "days_overdue",
            "created_by",
            "created_by_name",
            "created_at",
            "updated_at",
            "cancelled_at",
        )

    def get_order_display(self, obj):
        if not obj.order:
            return None
        return str(obj.order)

    def get_created_by_name(self, obj):
        if not obj.created_by:
            return None

        full_name = obj.created_by.get_full_name()
        return full_name or obj.created_by.username

    def validate(self, attrs):
        order = attrs.get(
            "order",
            getattr(self.instance, "order", None),
        )

        amount = attrs.get(
            "amount",
            getattr(self.instance, "amount", None),
        )

        paid_amount = attrs.get(
            "paid_amount",
            getattr(self.instance, "paid_amount", None),
        )

        period_start = attrs.get(
            "period_start",
            getattr(self.instance, "period_start", None),
        )

        period_end = attrs.get(
            "period_end",
            getattr(self.instance, "period_end", None),
        )

        self.validate_company_relation(order, "order")

        if amount is not None and paid_amount is not None:
            if paid_amount > amount:
                raise serializers.ValidationError({
                    "paid_amount": "El monto pagado no puede superar el monto total."
                })

        if period_start and period_end and period_end < period_start:
            raise serializers.ValidationError({
                "period_end": "La fecha de fin no puede ser anterior a la fecha de inicio."
            })

        return attrs


class EmployeeCostListSerializer(EmployeeCostSerializer):
    class Meta(EmployeeCostSerializer.Meta):
        fields = (
            "id",
            "company",
            "company_name",
            "employee_name",
            "employee_role",
            "cost_type",
            "amount",
            "paid_amount",
            "remaining_amount",
            "period_start",
            "period_end",
            "due_date",
            "paid_date",
            "payment_status",
            "payment_method",
            "order",
            "order_display",
            "affects_break_even",
            "affects_profit",
            "is_paid",
            "is_pending",
            "is_overdue",
            "days_overdue",
            "created_at",
            "updated_at",
        )


class EmployeeCostMarkPaidSerializer(serializers.Serializer):
    paid_amount = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        required=False,
    )
    paid_date = serializers.DateField(required=False)
    payment_method = serializers.CharField(
        required=False,
        allow_blank=True,
    )
    reference_number = serializers.CharField(
        required=False,
        allow_blank=True,
    )
    notes = serializers.CharField(
        required=False,
        allow_blank=True,
    )


class EmployeeCostCancelSerializer(serializers.Serializer):
    reason = serializers.CharField(
        required=False,
        allow_blank=True,
    )


# ============================================================
# COST SETTING
# ============================================================

class CostSettingSerializer(CompanyScopedModelSerializer):
    class Meta:
        model = CostSetting
        fields = "__all__"
        read_only_fields = (
            "company",
            "company_name",
            "created_at",
            "updated_at",
        )


class CostSettingCalculationSerializer(serializers.Serializer):
    amount = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
    )


class CostSettingCalculationResultSerializer(serializers.Serializer):
    amount = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
    )
    payment_fee = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
    )
    marketplace_fee = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
    )
    tax_amount = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
    )