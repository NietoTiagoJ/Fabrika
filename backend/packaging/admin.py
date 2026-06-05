from django.contrib import admin
from .models import Packaging


@admin.register(Packaging)
class PackagingAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "company",
        "name",
        "unit_cost",
        "active",
    )

    list_filter = (
        "company",
        "active",
    )

    search_fields = (
        "name",
        "description",
    )