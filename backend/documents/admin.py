from django.contrib import admin

from .models import DocumentSequence


@admin.register(DocumentSequence)
class DocumentSequenceAdmin(admin.ModelAdmin):
    list_display = (
        "code",
        "prefix",
        "last_number",
        "description",
        "active",
        "updated_at",
    )

    list_filter = (
        "active",
    )

    search_fields = (
        "code",
        "prefix",
        "description",
    )

    readonly_fields = (
        "created_at",
        "updated_at",
    )

    ordering = (
        "code",
    )