from rest_framework import serializers

from .models import (
    FinancialPeriod,
    FinancialAccount,
    PaymentMethod,
    FinancialCategory,
    FinancialMovement,
    ReserveFund,
    ReserveFundTransaction,
    FinancialGoal,
    ProfitDistribution,
    FinancialAttachment,
)


# ============================================================
# BASE
# ============================================================

class CompanyScopedModelSerializer(serializers.ModelSerializer):
    """
    Base para serializers multiempresa.
    La company se asigna desde la view con:
    serializer.save(company=request.user.company)
    """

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
# FINANCIAL PERIOD
# ============================================================

class FinancialPeriodSerializer(CompanyScopedModelSerializer):
    class Meta:
        model = FinancialPeriod
        fields = "__all__"
        read_only_fields = (
            "company",
            "company_name",
            "closed_at",
            "created_at",
            "updated_at",
        )

    def validate(self, attrs):
        start_date = attrs.get(
            "start_date",
            getattr(self.instance, "start_date", None),
        )
        end_date = attrs.get(
            "end_date",
            getattr(self.instance, "end_date", None),
        )

        if start_date and end_date and end_date < start_date:
            raise serializers.ValidationError({
                "end_date": "La fecha de fin no puede ser anterior a la fecha de inicio."
            })

        return attrs


# ============================================================
# FINANCIAL ACCOUNT
# ============================================================

class FinancialAccountSerializer(CompanyScopedModelSerializer):
    class Meta:
        model = FinancialAccount
        fields = "__all__"
        read_only_fields = (
            "company",
            "company_name",
            "current_balance",
            "created_at",
            "updated_at",
        )


# ============================================================
# PAYMENT METHOD
# ============================================================

class PaymentMethodSerializer(CompanyScopedModelSerializer):
    estimated_fee = serializers.SerializerMethodField()

    class Meta:
        model = PaymentMethod
        fields = "__all__"
        read_only_fields = (
            "company",
            "company_name",
            "created_at",
            "updated_at",
            "estimated_fee",
        )

    def get_estimated_fee(self, obj):
        amount = self.context.get("amount")
        if amount is None:
            return None

        return obj.calculate_fee(amount)


# ============================================================
# FINANCIAL CATEGORY
# ============================================================

class FinancialCategorySerializer(CompanyScopedModelSerializer):
    parent_name = serializers.CharField(
        source="parent.name",
        read_only=True,
    )

    class Meta:
        model = FinancialCategory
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

        return attrs


# ============================================================
# RESERVE FUND
# ============================================================

class ReserveFundSerializer(CompanyScopedModelSerializer):
    account_name = serializers.CharField(
        source="account.name",
        read_only=True,
    )

    progress_percent = serializers.FloatField(read_only=True)
    remaining_amount = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        read_only=True,
    )

    class Meta:
        model = ReserveFund
        fields = "__all__"
        read_only_fields = (
            "company",
            "company_name",
            "account_name",
            "progress_percent",
            "remaining_amount",
            "created_at",
            "updated_at",
        )

    def validate(self, attrs):
        account = attrs.get(
            "account",
            getattr(self.instance, "account", None),
        )

        self.validate_company_relation(account, "account")

        return attrs


class ReserveFundTransactionSerializer(CompanyScopedModelSerializer):
    reserve_fund_name = serializers.CharField(
        source="reserve_fund.name",
        read_only=True,
    )

    movement_description = serializers.CharField(
        source="movement.description",
        read_only=True,
    )

    class Meta:
        model = ReserveFundTransaction
        fields = "__all__"
        read_only_fields = (
            "company",
            "company_name",
            "reserve_fund_name",
            "movement_description",
            "created_at",
        )

    def validate(self, attrs):
        reserve_fund = attrs.get(
            "reserve_fund",
            getattr(self.instance, "reserve_fund", None),
        )
        movement = attrs.get(
            "movement",
            getattr(self.instance, "movement", None),
        )

        self.validate_company_relation(reserve_fund, "reserve_fund")
        self.validate_company_relation(movement, "movement")

        return attrs


# ============================================================
# FINANCIAL MOVEMENT
# ============================================================

class FinancialMovementSerializer(CompanyScopedModelSerializer):
    account_name = serializers.CharField(
        source="account.name",
        read_only=True,
    )

    commercial_contact_display = serializers.SerializerMethodField()

    destination_account_name = serializers.CharField(
        source="destination_account.name",
        read_only=True,
    )

    category_name = serializers.CharField(
        source="category.name",
        read_only=True,
    )

    payment_method_name = serializers.CharField(
        source="payment_method.name",
        read_only=True,
    )

    client_display = serializers.SerializerMethodField()
    order_display = serializers.SerializerMethodField()
    cost_display = serializers.SerializerMethodField()
    employee_cost_display = serializers.SerializerMethodField()
    reserve_fund_name = serializers.CharField(
        source="reserve_fund.name",
        read_only=True,
    )

    net_amount = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        read_only=True,
    )

    signed_amount = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        read_only=True,
    )

    is_pending = serializers.BooleanField(read_only=True)
    is_completed = serializers.BooleanField(read_only=True)
    is_overdue = serializers.BooleanField(read_only=True)

    class Meta:
        model = FinancialMovement
        fields = "__all__"
        read_only_fields = (
            "company",
            "company_name",
            "account_name",
            "destination_account_name",
            "category_name",
            "payment_method_name",
            "client_display",
            "order_display",
            "cost_display",
            "employee_cost_display",
            "reserve_fund_name",
            "net_amount",
            "signed_amount",
            "is_pending",
            "is_completed",
            "is_overdue",
            "created_at",
            "updated_at",
            "cancelled_at",
        )

    def get_client_display(self, obj):
        if not obj.client:
            return None
        return str(obj.client)

    def get_order_display(self, obj):
        if not obj.order:
            return None
        return str(obj.order)
    
    def get_commercial_contact_display(self, obj):
        if not obj.commercial_contact:
            return None
        return str(obj.commercial_contact)
    
    def get_cost_display(self, obj):
        if not obj.cost:
            return None
        return str(obj.cost)

    def get_employee_cost_display(self, obj):
        if not obj.employee_cost:
            return None
        return str(obj.employee_cost)

    def validate(self, attrs):

        commercial_contact = attrs.get(
            "commercial_contact",
            getattr(self.instance, "commercial_contact", None),
        )        

        account = attrs.get(
            "account",
            getattr(self.instance, "account", None),
        )
        destination_account = attrs.get(
            "destination_account",
            getattr(self.instance, "destination_account", None),
        )
        category = attrs.get(
            "category",
            getattr(self.instance, "category", None),
        )
        payment_method = attrs.get(
            "payment_method",
            getattr(self.instance, "payment_method", None),
        )
        client = attrs.get(
            "client",
            getattr(self.instance, "client", None),
        )
        order = attrs.get(
            "order",
            getattr(self.instance, "order", None),
        )
        order_payment = attrs.get(
            "order_payment",
            getattr(self.instance, "order_payment", None),
        )
        cost = attrs.get(
            "cost",
            getattr(self.instance, "cost", None),
        )
        employee_cost = attrs.get(
            "employee_cost",
            getattr(self.instance, "employee_cost", None),
        )
        inventory_item = attrs.get(
            "inventory_item",
            getattr(self.instance, "inventory_item", None),
        )
        inventory_movement = attrs.get(
            "inventory_movement",
            getattr(self.instance, "inventory_movement", None),
        )
        reserve_fund = attrs.get(
            "reserve_fund",
            getattr(self.instance, "reserve_fund", None),
        )
        profit_distribution = attrs.get(
            "profit_distribution",
            getattr(self.instance, "profit_distribution", None),
        )

        movement_type = attrs.get(
            "movement_type",
            getattr(self.instance, "movement_type", None),
        )
        adjustment_direction = attrs.get(
            "adjustment_direction",
            getattr(self.instance, "adjustment_direction", None),
        )

        self.validate_company_relation(account, "account")
        self.validate_company_relation(destination_account, "destination_account")
        self.validate_company_relation(category, "category")
        self.validate_company_relation(payment_method, "payment_method")
        self.validate_company_relation(client, "client")
        self.validate_company_relation(order, "order")
        self.validate_company_relation(order_payment, "order_payment")
        self.validate_company_relation(cost, "cost")
        self.validate_company_relation(employee_cost, "employee_cost")
        self.validate_company_relation(inventory_item, "inventory_item")
        self.validate_company_relation(inventory_movement, "inventory_movement")
        self.validate_company_relation(reserve_fund, "reserve_fund")
        self.validate_company_relation(profit_distribution, "profit_distribution")
        self.validate_company_relation(commercial_contact, "commercial_contact")
        
        if movement_type == "transfer":
            if not destination_account:
                raise serializers.ValidationError({
                    "destination_account": "Una transferencia necesita una cuenta destino."
                })

            if account and destination_account and account.id == destination_account.id:
                raise serializers.ValidationError({
                    "destination_account": "La cuenta origen y destino no pueden ser la misma."
                })

        if movement_type != "transfer" and destination_account:
            raise serializers.ValidationError({
                "destination_account": "Solo las transferencias pueden tener cuenta destino."
            })

        if movement_type == "adjustment" and not adjustment_direction:
            raise serializers.ValidationError({
                "adjustment_direction": "Un ajuste necesita indicar si aumenta o disminuye caja."
            })

        if movement_type != "adjustment" and adjustment_direction:
            raise serializers.ValidationError({
                "adjustment_direction": "Solo los ajustes pueden tener dirección de ajuste."
            })

        return attrs


class FinancialMovementListSerializer(FinancialMovementSerializer):
    """
    Serializer liviano para listados tipo cuenta corriente bancaria.
    """

    class Meta(FinancialMovementSerializer.Meta):
        fields = (
            "id",
            "company",
            "company_name",
            "account",
            "account_name",
            "destination_account",
            "destination_account_name",
            "movement_type",
            "status",
            "origin",
            "category",
            "category_name",
            "payment_method",
            "payment_method_name",
            "amount",
            "fee_amount",
            "net_amount",
            "signed_amount",
            "currency",
            "transaction_date",
            "due_date",
            "paid_date",
            "description",
            "reference_number",
            "receipt_number",
            "client",
            "client_display",
            "order",
            "order_display",
            "is_overdue",
            "created_at",
            "commercial_contact_display",   
            "commercial_contact",
            "commercial_contact_display",                     
        )


class FinancialMovementCompleteSerializer(serializers.Serializer):
    paid_date = serializers.DateField(required=False)
    reference_number = serializers.CharField(required=False, allow_blank=True)
    receipt_number = serializers.CharField(required=False, allow_blank=True)
    notes = serializers.CharField(required=False, allow_blank=True)


class FinancialMovementCancelSerializer(serializers.Serializer):
    reason = serializers.CharField(required=False, allow_blank=True)


# ============================================================
# FINANCIAL GOAL
# ============================================================

class FinancialGoalSerializer(CompanyScopedModelSerializer):
    progress_percent = serializers.FloatField(read_only=True)
    days_left = serializers.IntegerField(read_only=True)

    class Meta:
        model = FinancialGoal
        fields = "__all__"
        read_only_fields = (
            "company",
            "company_name",
            "progress_percent",
            "days_left",
            "created_at",
            "updated_at",
        )

    def validate(self, attrs):
        period_start = attrs.get(
            "period_start",
            getattr(self.instance, "period_start", None),
        )
        period_end = attrs.get(
            "period_end",
            getattr(self.instance, "period_end", None),
        )

        if period_start and period_end and period_end < period_start:
            raise serializers.ValidationError({
                "period_end": "La fecha de fin no puede ser anterior a la fecha de inicio."
            })

        return attrs


# ============================================================
# PROFIT DISTRIBUTION
# ============================================================

class ProfitDistributionSerializer(CompanyScopedModelSerializer):
    order_display = serializers.SerializerMethodField()

    reserve_fund_name = serializers.CharField(
        source="reserve_fund.name",
        read_only=True,
    )

    is_paid = serializers.BooleanField(read_only=True)

    class Meta:
        model = ProfitDistribution
        fields = "__all__"
        read_only_fields = (
            "company",
            "company_name",
            "order_display",
            "reserve_fund_name",
            "is_paid",
            "created_by",
            "created_at",
            "updated_at",
        )

    def get_order_display(self, obj):
        if not obj.order:
            return None
        return str(obj.order)

    def validate(self, attrs):
        order = attrs.get(
            "order",
            getattr(self.instance, "order", None),
        )
        reserve_fund = attrs.get(
            "reserve_fund",
            getattr(self.instance, "reserve_fund", None),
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
        self.validate_company_relation(reserve_fund, "reserve_fund")

        if period_start and period_end and period_end < period_start:
            raise serializers.ValidationError({
                "period_end": "La fecha de fin no puede ser anterior a la fecha de inicio."
            })

        return attrs


class ProfitDistributionMarkPaidSerializer(serializers.Serializer):
    paid_date = serializers.DateField(required=False)


# ============================================================
# FINANCIAL ATTACHMENT
# ============================================================

class FinancialAttachmentSerializer(CompanyScopedModelSerializer):
    movement_display = serializers.SerializerMethodField()
    cost_display = serializers.SerializerMethodField()
    employee_cost_display = serializers.SerializerMethodField()
    order_display = serializers.SerializerMethodField()

    reserve_fund_name = serializers.CharField(
        source="reserve_fund.name",
        read_only=True,
    )

    financial_goal_name = serializers.CharField(
        source="financial_goal.name",
        read_only=True,
    )

    profit_distribution_display = serializers.SerializerMethodField()

    class Meta:
        model = FinancialAttachment
        fields = "__all__"
        read_only_fields = (
            "company",
            "company_name",
            "movement_display",
            "cost_display",
            "employee_cost_display",
            "order_display",
            "reserve_fund_name",
            "financial_goal_name",
            "profit_distribution_display",
            "original_filename",
            "mime_type",
            "size_bytes",
            "uploaded_by",
            "uploaded_at",
        )

    def get_movement_display(self, obj):
        if not obj.movement:
            return None
        return str(obj.movement)

    def get_cost_display(self, obj):
        if not obj.cost:
            return None
        return str(obj.cost)

    def get_employee_cost_display(self, obj):
        if not obj.employee_cost:
            return None
        return str(obj.employee_cost)

    def get_order_display(self, obj):
        if not obj.order:
            return None
        return str(obj.order)

    def get_profit_distribution_display(self, obj):
        if not obj.profit_distribution:
            return None
        return str(obj.profit_distribution)

    def validate(self, attrs):
        movement = attrs.get(
            "movement",
            getattr(self.instance, "movement", None),
        )
        cost = attrs.get(
            "cost",
            getattr(self.instance, "cost", None),
        )
        employee_cost = attrs.get(
            "employee_cost",
            getattr(self.instance, "employee_cost", None),
        )
        order = attrs.get(
            "order",
            getattr(self.instance, "order", None),
        )
        reserve_fund = attrs.get(
            "reserve_fund",
            getattr(self.instance, "reserve_fund", None),
        )
        financial_goal = attrs.get(
            "financial_goal",
            getattr(self.instance, "financial_goal", None),
        )
        profit_distribution = attrs.get(
            "profit_distribution",
            getattr(self.instance, "profit_distribution", None),
        )

        linked_objects = [
            movement,
            cost,
            employee_cost,
            order,
            reserve_fund,
            financial_goal,
            profit_distribution,
        ]

        if not any(linked_objects):
            raise serializers.ValidationError(
                "El comprobante debe estar asociado a algún registro financiero."
            )

        self.validate_company_relation(movement, "movement")
        self.validate_company_relation(cost, "cost")
        self.validate_company_relation(employee_cost, "employee_cost")
        self.validate_company_relation(order, "order")
        self.validate_company_relation(reserve_fund, "reserve_fund")
        self.validate_company_relation(financial_goal, "financial_goal")
        self.validate_company_relation(profit_distribution, "profit_distribution")

        return attrs


# ============================================================
# DASHBOARD / REPORT SERIALIZERS
# No dependen de modelos. Sirven para documentar respuestas.
# Los vamos a usar después en views con drf-spectacular.
# ============================================================

class FinanceDashboardSummarySerializer(serializers.Serializer):
    billed = serializers.DecimalField(max_digits=14, decimal_places=2)
    collected = serializers.DecimalField(max_digits=14, decimal_places=2)
    pending_collection = serializers.DecimalField(max_digits=14, decimal_places=2)

    costs_paid = serializers.DecimalField(max_digits=14, decimal_places=2)
    costs_pending = serializers.DecimalField(max_digits=14, decimal_places=2)

    real_result = serializers.DecimalField(max_digits=14, decimal_places=2)

    current_cash = serializers.DecimalField(max_digits=14, decimal_places=2)
    projected_cash = serializers.DecimalField(max_digits=14, decimal_places=2)


class CollectionItemSerializer(serializers.Serializer):
    client_id = serializers.IntegerField()
    client_name = serializers.CharField()
    order_id = serializers.IntegerField()
    order_display = serializers.CharField()

    total_amount = serializers.DecimalField(max_digits=14, decimal_places=2)
    paid_amount = serializers.DecimalField(max_digits=14, decimal_places=2)
    pending_amount = serializers.DecimalField(max_digits=14, decimal_places=2)

    due_date = serializers.DateField(allow_null=True)
    days_overdue = serializers.IntegerField()
    status = serializers.CharField()


class ProfitabilityOrderSerializer(serializers.Serializer):
    order_id = serializers.IntegerField()
    order_display = serializers.CharField()

    client_id = serializers.IntegerField(allow_null=True)
    client_name = serializers.CharField(allow_blank=True)

    sale_amount = serializers.DecimalField(max_digits=14, decimal_places=2)
    estimated_cost = serializers.DecimalField(max_digits=14, decimal_places=2)
    real_cost = serializers.DecimalField(max_digits=14, decimal_places=2)
    profit = serializers.DecimalField(max_digits=14, decimal_places=2)
    margin_percent = serializers.DecimalField(max_digits=8, decimal_places=2)


class ProfitabilityClientSerializer(serializers.Serializer):
    client_id = serializers.IntegerField()
    client_name = serializers.CharField()

    orders_count = serializers.IntegerField()
    total_billed = serializers.DecimalField(max_digits=14, decimal_places=2)
    total_collected = serializers.DecimalField(max_digits=14, decimal_places=2)
    pending_amount = serializers.DecimalField(max_digits=14, decimal_places=2)

    total_cost = serializers.DecimalField(max_digits=14, decimal_places=2)
    total_profit = serializers.DecimalField(max_digits=14, decimal_places=2)
    average_margin_percent = serializers.DecimalField(max_digits=8, decimal_places=2)


class BreakEvenSerializer(serializers.Serializer):
    fixed_costs = serializers.DecimalField(max_digits=14, decimal_places=2)
    variable_costs = serializers.DecimalField(max_digits=14, decimal_places=2)
    average_margin_percent = serializers.DecimalField(max_digits=8, decimal_places=2)
    required_revenue = serializers.DecimalField(max_digits=14, decimal_places=2)
    current_revenue = serializers.DecimalField(max_digits=14, decimal_places=2)
    remaining_revenue = serializers.DecimalField(max_digits=14, decimal_places=2)
    progress_percent = serializers.DecimalField(max_digits=8, decimal_places=2)