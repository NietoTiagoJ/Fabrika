from django.contrib import admin
from .models import Order


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "company",
        "client",
        "status",
        "quantity",
        "printer",
        "final_price",
        "real_cost",
        "real_profit",
        "due_date",
        "delivered_at",
        "created_at",
        "sale_type",
        "paid_amount",
        "pending_amount",
    )

    list_filter = (
        "status",
        "company",
        "printer",
        "due_date",
        "created_at",
    )

    search_fields = (
        "client__first_name",
        "client__last_name",
        "file__name",
        "notes",
    )

    readonly_fields = (
        "real_profit",
        "pending_amount",
        "created_at",
        "updated_at",
    )

    ordering = (
        "-created_at",
    )