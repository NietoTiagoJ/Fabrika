from django.contrib import admin

from .models import (
    CostCategory,
    Cost,
    EmployeeCost,
    CostSetting,
)


# ============================================================
# COST CATEGORY
# ============================================================

@admin.register(CostCategory)
class CostCategoryAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "company",
        "name",
        "parent",
        "active",
        "created_at",
    )

    list_filter = (
        "company",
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


# ============================================================
# COST
# ============================================================

@admin.register(Cost)
class CostAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "company",
        "name",
        "category",
        "cost_type",
        "behavior",
        "amount",
        "paid_amount",
        "remaining_amount",
        "periodicity",
        "payment_status",
        "due_date",
        "paid_date",
        "active",
    )

    list_filter = (
        "company",
        "category",
        "cost_type",
        "behavior",
        "periodicity",
        "payment_status",
        "affects_break_even",
        "affects_profit",
        "active",
    )

    search_fields = (
        "name",
        "description",
        "supplier",
        "supplier_tax_id",
        "invoice_number",
        "reference_number",
        "notes",
    )

    readonly_fields = (
        "remaining_amount",
        "monthly_equivalent",
        "is_paid",
        "is_pending",
        "is_overdue",
        "days_overdue",
        "cancelled_at",
        "created_at",
        "updated_at",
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
            "Datos principales",
            {
                "fields": (
                    "category",
                    "name",
                    "description",
                    "cost_type",
                    "behavior",
                    "amount",
                    "paid_amount",
                    "periodicity",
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
                    "payment_method",
                )
            },
        ),
        (
            "Proveedor y comprobante",
            {
                "fields": (
                    "supplier",
                    "supplier_tax_id",
                    "invoice_number",
                    "reference_number",
                )
            },
        ),
        (
            "Impacto financiero",
            {
                "fields": (
                    "affects_break_even",
                    "affects_profit",
                )
            },
        ),
        (
            "Estado",
            {
                "fields": (
                    "active",
                    "cancelled_at",
                    "cancellation_reason",
                    "notes",
                )
            },
        ),
        (
            "Calculados",
            {
                "fields": (
                    "remaining_amount",
                    "monthly_equivalent",
                    "is_paid",
                    "is_pending",
                    "is_overdue",
                    "days_overdue",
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
# EMPLOYEE COST
# ============================================================

@admin.register(EmployeeCost)
class EmployeeCostAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "company",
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
    )

    list_filter = (
        "company",
        "cost_type",
        "payment_status",
        "affects_break_even",
        "affects_profit",
    )

    search_fields = (
        "employee_name",
        "employee_role",
        "reference_number",
        "notes",
    )

    readonly_fields = (
        "remaining_amount",
        "is_paid",
        "is_pending",
        "is_overdue",
        "days_overdue",
        "cancelled_at",
        "created_at",
        "updated_at",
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
            "Empleado",
            {
                "fields": (
                    "employee_name",
                    "employee_role",
                    "cost_type",
                    "order",
                )
            },
        ),
        (
            "Importes",
            {
                "fields": (
                    "amount",
                    "paid_amount",
                    "remaining_amount",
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
                    "payment_method",
                    "reference_number",
                )
            },
        ),
        (
            "Impacto financiero",
            {
                "fields": (
                    "affects_break_even",
                    "affects_profit",
                )
            },
        ),
        (
            "Estado",
            {
                "fields": (
                    "cancelled_at",
                    "cancellation_reason",
                    "notes",
                )
            },
        ),
        (
            "Calculados",
            {
                "fields": (
                    "is_paid",
                    "is_pending",
                    "is_overdue",
                    "days_overdue",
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
# COST SETTING
# ============================================================

@admin.register(CostSetting)
class CostSettingAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "company",
        "currency",
        "electricity_cost_per_kwh",
        "electricity_cost_per_hour",
        "labor_cost_per_hour",
        "machine_depreciation_per_hour",
        "maintenance_cost_per_hour",
        "default_profit_margin",
        "default_cost_multiplier",
        "waste_factor",
        "active",
    )

    list_filter = (
        "company",
        "active",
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
                    "currency",
                    "active",
                )
            },
        ),
        (
            "Costeo de producción",
            {
                "fields": (
                    "electricity_cost_per_kwh",
                    "electricity_cost_per_hour",
                    "labor_cost_per_hour",
                    "machine_depreciation_per_hour",
                    "maintenance_cost_per_hour",
                    "waste_factor",
                )
            },
        ),
        (
            "Precio y margen",
            {
                "fields": (
                    "default_profit_margin",
                    "default_cost_multiplier",
                )
            },
        ),
        (
            "Comisiones e impuestos",
            {
                "fields": (
                    "payment_fee_percent",
                    "marketplace_fee_percent",
                    "tax_percent",
                    "reserve_percent",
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