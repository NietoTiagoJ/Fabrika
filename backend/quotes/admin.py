from django.contrib import admin
from .models import Quote


@admin.register(Quote)
class QuoteAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "company",
        "client",
        "status",
        "quantity",
        "material",
        "printer",
        "weight_g",
        "print_time_h",
        "total_cost",
        "margin_percent",
        "final_price",
        "created_at",
        "deposit_required",
        "valid_until",
    )

    list_filter = (
        "status",
        "company",
        "material",
        "printer",
        "created_at",
    )

    search_fields = (
        "client__first_name",
        "client__last_name",
        "client__email",
        "file__name",
        "notes",
    )

    readonly_fields = (
        "total_cost",
        "final_price",
        "created_at",
        "updated_at",
    )

    ordering = (
        "-created_at",
    )