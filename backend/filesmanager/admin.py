from django.contrib import admin
from .models import FileLibrary, FileFolder


@admin.register(FileFolder)
class FileFolderAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "name",
        "company",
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


@admin.register(FileLibrary)
class FileLibraryAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "name",
        "company",
        "folder",
        "client",
        "category",
        "status",
        "recommended_material",
        "real_weight_g",
        "real_time_h",
        "average_sale_price",
        "average_profit",
        "times_printed",
        "active",
    )

    list_filter = (
        "status",
        "category",
        "active",
        "recommended_material",
        "folder",
    )

    search_fields = (
        "name",
        "description",
        "tags",
        "client__first_name",
        "client__last_name",
        "folder__name",
    )

    readonly_fields = (
        "average_profit",
        "created_at",
        "updated_at",
    )

    ordering = (
        "-created_at",
    )