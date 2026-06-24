from django.contrib import admin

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
# FINANCIAL PERIOD
# ============================================================

@admin.register(FinancialPeriod)
class FinancialPeriodAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "company",
        "name",
        "period_type",
        "start_date",
        "end_date",
        "status",
        "closed_at",
    )

    list_filter = (
        "company",
        "period_type",
        "status",
        "start_date",
        "end_date",
    )

    search_fields = (
        "name",
        "notes",
    )

    readonly_fields = (
        "closed_at",
        "created_at",
        "updated_at",
    )

    actions = (
        "close_periods",
    )

    def close_periods(self, request, queryset):
        for period in queryset:
            period.close()

        self.message_user(request, "Períodos cerrados correctamente.")

    close_periods.short_description = "Cerrar períodos seleccionados"


# ============================================================
# FINANCIAL ACCOUNT
# ============================================================

@admin.register(FinancialAccount)
class FinancialAccountAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "company",
        "name",
        "account_type",
        "currency",
        "initial_balance",
        "current_balance",
        "include_in_cashflow",
        "is_default",
        "active",
    )

    list_filter = (
        "company",
        "account_type",
        "currency",
        "include_in_cashflow",
        "is_default",
        "active",
    )

    search_fields = (
        "name",
        "description",
    )

    readonly_fields = (
        "current_balance",
        "created_at",
        "updated_at",
    )

    actions = (
        "recalculate_balances",
    )

    fieldsets = (
        (
            "Empresa",
            {
                "fields": (
                    "company",
                )
            },
        ),
        (
            "Cuenta",
            {
                "fields": (
                    "name",
                    "account_type",
                    "currency",
                    "initial_balance",
                    "current_balance",
                    "include_in_cashflow",
                    "is_default",
                    "active",
                )
            },
        ),
        (
            "Descripción",
            {
                "fields": (
                    "description",
                )
            },
        ),
        (
            "Auditoría",
            {
                "fields": (
                    "created_at",
                    "updated_at",
                )
            },
        ),
    )

    def recalculate_balances(self, request, queryset):
        for account in queryset:
            account.recalculate_balance()

        self.message_user(request, "Saldos recalculados correctamente.")

    recalculate_balances.short_description = "Recalcular saldos seleccionados"


# ============================================================
# PAYMENT METHOD
# ============================================================

@admin.register(PaymentMethod)
class PaymentMethodAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "company",
        "name",
        "method_type",
        "fee_percent",
        "fixed_fee",
        "active",
    )

    list_filter = (
        "company",
        "method_type",
        "active",
    )

    search_fields = (
        "name",
        "notes",
    )

    readonly_fields = (
        "created_at",
        "updated_at",
    )

    fieldsets = (
        (
            "Empresa",
            {
                "fields": (
                    "company",
                )
            },
        ),
        (
            "Método de pago",
            {
                "fields": (
                    "name",
                    "method_type",
                    "fee_percent",
                    "fixed_fee",
                    "active",
                )
            },
        ),
        (
            "Notas",
            {
                "fields": (
                    "notes",
                )
            },
        ),
        (
            "Auditoría",
            {
                "fields": (
                    "created_at",
                    "updated_at",
                )
            },
        ),
    )


# ============================================================
# FINANCIAL CATEGORY
# ============================================================

@admin.register(FinancialCategory)
class FinancialCategoryAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "company",
        "name",
        "parent",
        "category_type",
        "active",
    )

    list_filter = (
        "company",
        "category_type",
        "active",
    )

    search_fields = (
        "name",
        "description",
    )

    readonly_fields = (
        "created_at",
        "updated_at",
    )

    fieldsets = (
        (
            "Empresa",
            {
                "fields": (
                    "company",
                )
            },
        ),
        (
            "Categoría",
            {
                "fields": (
                    "parent",
                    "name",
                    "category_type",
                    "description",
                    "active",
                )
            },
        ),
        (
            "Auditoría",
            {
                "fields": (
                    "created_at",
                    "updated_at",
                )
            },
        ),
    )


# ============================================================
# FINANCIAL MOVEMENT
# ============================================================

@admin.register(FinancialMovement)
class FinancialMovementAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "company",
        "transaction_date",
        "movement_type",
        "status",
        "origin",
        "account",
        "destination_account",
        "category",
        "amount",
        "fee_amount",
        "net_amount",
        "signed_amount",
        "description",
        "client",
        "order",
        "cost",
        "employee_cost",
        "is_overdue",
    )

    list_filter = (
        "company",
        "movement_type",
        "status",
        "origin",
        "account",
        "category",
        "payment_method",
        "transaction_date",
        "due_date",
        "paid_date",
        "affects_balance",
        "is_reconciled",
    )

    search_fields = (
        "description",
        "notes",
        "reference_number",
        "receipt_number",
        "client__name",
        "client__business_name",
        "order__order_number",
        "cost__name",
        "employee_cost__employee_name",
    )

    readonly_fields = (
        "net_amount",
        "signed_amount",
        "is_pending",
        "is_completed",
        "is_overdue",
        "reconciled_at",
        "cancelled_at",
        "created_at",
        "updated_at",
    )

    raw_id_fields = (
        "period",
        "account",
        "destination_account",
        "category",
        "payment_method",
        "client",
        "order",
        "order_payment",
        "cost",
        "employee_cost",
        "inventory_item",
        "inventory_movement",
        "reserve_fund",
        "profit_distribution",
        "created_by",
    )

    actions = (
        "mark_completed",
        "cancel_movements",
        "recalculate_accounts",
    )

    fieldsets = (
        (
            "Empresa",
            {
                "fields": (
                    "company",
                    "created_by",
                )
            },
        ),
        (
            "Movimiento",
            {
                "fields": (
                    "period",
                    "account",
                    "destination_account",
                    "movement_type",
                    "status",
                    "origin",
                    "category",
                    "payment_method",
                    "amount",
                    "fee_amount",
                    "currency",
                    "description",
                    "notes",
                )
            },
        ),
        (
            "Fechas",
            {
                "fields": (
                    "transaction_date",
                    "due_date",
                    "paid_date",
                )
            },
        ),
        (
            "Ajuste / conciliación",
            {
                "fields": (
                    "adjustment_direction",
                    "affects_balance",
                    "is_reconciled",
                    "reconciled_at",
                )
            },
        ),
        (
            "Referencias",
            {
                "fields": (
                    "reference_number",
                    "receipt_number",
                )
            },
        ),
        (
            "Relaciones comerciales",
            {
                "fields": (
                    "client",
                    "order",
                    "order_payment",
                )
            },
        ),
        (
            "Relaciones de costos",
            {
                "fields": (
                    "cost",
                    "employee_cost",
                )
            },
        ),
        (
            "Relaciones de inventario",
            {
                "fields": (
                    "inventory_item",
                    "inventory_movement",
                )
            },
        ),
        (
            "Relaciones financieras",
            {
                "fields": (
                    "reserve_fund",
                    "profit_distribution",
                )
            },
        ),
        (
            "Calculados",
            {
                "fields": (
                    "net_amount",
                    "signed_amount",
                    "is_pending",
                    "is_completed",
                    "is_overdue",
                )
            },
        ),
        (
            "Cancelación",
            {
                "fields": (
                    "cancelled_at",
                    "cancellation_reason",
                )
            },
        ),
        (
            "Auditoría",
            {
                "fields": (
                    "created_at",
                    "updated_at",
                )
            },
        ),
    )

    def mark_completed(self, request, queryset):
        for movement in queryset:
            movement.mark_completed()

            if movement.account:
                movement.account.recalculate_balance()

            if movement.destination_account:
                movement.destination_account.recalculate_balance()

        self.message_user(request, "Movimientos marcados como completados.")

    mark_completed.short_description = "Marcar movimientos como completados"

    def cancel_movements(self, request, queryset):
        for movement in queryset:
            movement.cancel(reason="Cancelado desde admin")

            if movement.account:
                movement.account.recalculate_balance()

            if movement.destination_account:
                movement.destination_account.recalculate_balance()

        self.message_user(request, "Movimientos cancelados correctamente.")

    cancel_movements.short_description = "Cancelar movimientos seleccionados"

    def recalculate_accounts(self, request, queryset):
        accounts = {}

        for movement in queryset:
            if movement.account:
                accounts[movement.account_id] = movement.account

            if movement.destination_account:
                accounts[movement.destination_account_id] = movement.destination_account

        for account in accounts.values():
            account.recalculate_balance()

        self.message_user(request, "Cuentas recalculadas correctamente.")

    recalculate_accounts.short_description = "Recalcular cuentas relacionadas"


# ============================================================
# RESERVE FUND
# ============================================================

@admin.register(ReserveFund)
class ReserveFundAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "company",
        "name",
        "account",
        "target_amount",
        "current_amount",
        "remaining_amount",
        "monthly_contribution",
        "progress_percent",
        "active",
    )

    list_filter = (
        "company",
        "account",
        "active",
    )

    search_fields = (
        "name",
        "purpose",
    )

    readonly_fields = (
        "progress_percent",
        "remaining_amount",
        "created_at",
        "updated_at",
    )

    fieldsets = (
        (
            "Empresa",
            {
                "fields": (
                    "company",
                    "account",
                )
            },
        ),
        (
            "Fondo",
            {
                "fields": (
                    "name",
                    "target_amount",
                    "current_amount",
                    "remaining_amount",
                    "monthly_contribution",
                    "progress_percent",
                    "purpose",
                    "active",
                )
            },
        ),
        (
            "Auditoría",
            {
                "fields": (
                    "created_at",
                    "updated_at",
                )
            },
        ),
    )


# ============================================================
# RESERVE FUND TRANSACTION
# ============================================================

@admin.register(ReserveFundTransaction)
class ReserveFundTransactionAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "company",
        "reserve_fund",
        "transaction_type",
        "amount",
        "date",
        "movement",
        "created_at",
    )

    list_filter = (
        "company",
        "reserve_fund",
        "transaction_type",
        "date",
    )

    search_fields = (
        "reserve_fund__name",
        "notes",
    )

    readonly_fields = (
        "created_at",
    )

    raw_id_fields = (
        "reserve_fund",
        "movement",
    )

    fieldsets = (
        (
            "Empresa",
            {
                "fields": (
                    "company",
                )
            },
        ),
        (
            "Movimiento de reserva",
            {
                "fields": (
                    "reserve_fund",
                    "movement",
                    "transaction_type",
                    "amount",
                    "date",
                    "notes",
                )
            },
        ),
        (
            "Auditoría",
            {
                "fields": (
                    "created_at",
                )
            },
        ),
    )


# ============================================================
# FINANCIAL GOAL
# ============================================================

@admin.register(FinancialGoal)
class FinancialGoalAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "company",
        "goal_type",
        "name",
        "target_amount",
        "current_amount",
        "target_quantity",
        "current_quantity",
        "period_start",
        "period_end",
        "status",
        "progress_percent",
        "days_left",
        "active",
    )

    list_filter = (
        "company",
        "goal_type",
        "status",
        "active",
        "period_start",
        "period_end",
    )

    search_fields = (
        "name",
        "notes",
    )

    readonly_fields = (
        "progress_percent",
        "days_left",
        "created_at",
        "updated_at",
    )

    fieldsets = (
        (
            "Empresa",
            {
                "fields": (
                    "company",
                )
            },
        ),
        (
            "Objetivo",
            {
                "fields": (
                    "goal_type",
                    "name",
                    "target_amount",
                    "current_amount",
                    "target_quantity",
                    "current_quantity",
                    "period_start",
                    "period_end",
                    "status",
                    "active",
                    "notes",
                )
            },
        ),
        (
            "Calculados",
            {
                "fields": (
                    "progress_percent",
                    "days_left",
                )
            },
        ),
        (
            "Auditoría",
            {
                "fields": (
                    "created_at",
                    "updated_at",
                )
            },
        ),
    )


# ============================================================
# PROFIT DISTRIBUTION
# ============================================================

@admin.register(ProfitDistribution)
class ProfitDistributionAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "company",
        "order",
        "reserve_fund",
        "recipient_type",
        "recipient_name",
        "amount",
        "percentage",
        "period_start",
        "period_end",
        "due_date",
        "paid_date",
        "payment_status",
    )

    list_filter = (
        "company",
        "recipient_type",
        "payment_status",
        "period_start",
        "period_end",
        "due_date",
        "paid_date",
    )

    search_fields = (
        "recipient_name",
        "notes",
        "order__order_number",
    )

    readonly_fields = (
        "is_paid",
        "created_at",
        "updated_at",
    )

    raw_id_fields = (
        "order",
        "reserve_fund",
        "created_by",
    )

    actions = (
        "mark_as_paid",
    )

    fieldsets = (
        (
            "Empresa",
            {
                "fields": (
                    "company",
                    "created_by",
                )
            },
        ),
        (
            "Distribución",
            {
                "fields": (
                    "order",
                    "reserve_fund",
                    "recipient_type",
                    "recipient_name",
                    "amount",
                    "percentage",
                )
            },
        ),
        (
            "Período y pago",
            {
                "fields": (
                    "period_start",
                    "period_end",
                    "due_date",
                    "paid_date",
                    "payment_status",
                )
            },
        ),
        (
            "Notas",
            {
                "fields": (
                    "notes",
                )
            },
        ),
        (
            "Calculados",
            {
                "fields": (
                    "is_paid",
                )
            },
        ),
        (
            "Auditoría",
            {
                "fields": (
                    "created_at",
                    "updated_at",
                )
            },
        ),
    )

    def mark_as_paid(self, request, queryset):
        for distribution in queryset:
            distribution.mark_paid()

        self.message_user(request, "Distribuciones marcadas como pagadas.")

    mark_as_paid.short_description = "Marcar distribuciones como pagadas"


# ============================================================
# FINANCIAL ATTACHMENT
# ============================================================

@admin.register(FinancialAttachment)
class FinancialAttachmentAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "company",
        "movement",
        "cost",
        "employee_cost",
        "order",
        "reserve_fund",
        "financial_goal",
        "profit_distribution",
        "original_filename",
        "mime_type",
        "size_bytes",
        "uploaded_by",
        "uploaded_at",
    )

    list_filter = (
        "company",
        "uploaded_at",
    )

    search_fields = (
        "description",
        "original_filename",
        "movement__description",
        "cost__name",
        "employee_cost__employee_name",
        "order__order_number",
        "reserve_fund__name",
        "financial_goal__name",
        "profit_distribution__recipient_name",
    )

    readonly_fields = (
        "original_filename",
        "mime_type",
        "size_bytes",
        "uploaded_at",
    )

    raw_id_fields = (
        "movement",
        "cost",
        "employee_cost",
        "order",
        "reserve_fund",
        "financial_goal",
        "profit_distribution",
        "uploaded_by",
    )

    fieldsets = (
        (
            "Empresa",
            {
                "fields": (
                    "company",
                    "uploaded_by",
                )
            },
        ),
        (
            "Archivo",
            {
                "fields": (
                    "file",
                    "original_filename",
                    "mime_type",
                    "size_bytes",
                    "description",
                )
            },
        ),
        (
            "Relaciones",
            {
                "fields": (
                    "movement",
                    "cost",
                    "employee_cost",
                    "order",
                    "reserve_fund",
                    "financial_goal",
                    "profit_distribution",
                )
            },
        ),
        (
            "Auditoría",
            {
                "fields": (
                    "uploaded_at",
                )
            },
        ),
    )