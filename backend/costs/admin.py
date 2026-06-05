from django.contrib import admin
from .models import MonthlyCost


@admin.register(MonthlyCost)
class MonthlyCostAdmin(admin.ModelAdmin):

    list_display = (
        "id",
        "name",
        "cost_type",
        "amount",
        "active",
    )

    list_filter = (
        "cost_type",
        "active",
    )

    search_fields = (
        "name",
    )