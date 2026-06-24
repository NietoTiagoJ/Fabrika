from django.contrib import admin

from .models import (
    Quote,
    QuoteVersion,
    QuoteAttachment,
)


class QuoteVersionInline(admin.TabularInline):
    model = QuoteVersion
    extra = 0
    readonly_fields = [
        "version_number",
        "final_price",
        "total_cost",
        "expected_profit",
        "created_at",
    ]


class QuoteAttachmentInline(admin.TabularInline):
    model = QuoteAttachment
    extra = 0
    readonly_fields = [
        "uploaded_at",
    ]


@admin.register(Quote)
class QuoteAdmin(admin.ModelAdmin):
    list_display = [
        "quote_number",
        "company",
        "client",
        "status",
        "final_price",
        "expected_profit",
        "valid_until",
        "created_at",
    ]

    list_filter = [
        "status",
        "company",
        "created_at",
        "valid_until",
    ]

    search_fields = [
        "quote_number",
        "client__name",
        "notes",
        "internal_notes",
    ]

    readonly_fields = [
        "quote_number",
        "material_cost",
        "electricity_cost",
        "machine_cost",
        "maintenance_cost",
        "total_cost",
        "final_price",
        "expected_profit",
        "sent_at",
        "approved_at",
        "rejected_at",
        "converted_at",
        "created_at",
        "updated_at",
    ]

    fieldsets = [
        (
            "Datos principales",
            {
                "fields": [
                    "quote_number",
                    "company",
                    "client",
                    "file",
                    "material",
                    "printer",
                    "status",
                    "active",
                ]
            },
        ),
        (
            "Producción estimada",
            {
                "fields": [
                    "quantity",
                    "weight_g",
                    "print_time_h",
                    "labor_mode",
                    "labor_time_h",
                ]
            },
        ),
        (
            "Costos calculados",
            {
                "fields": [
                    "material_cost",
                    "electricity_cost",
                    "machine_cost",
                    "maintenance_cost",
                    "labor_cost",
                    "packaging_quantity",
                    "packaging_cost",
                    "extra_cost",
                    "total_cost",
                ]
            },
        ),
        (
            "Precio",
            {
                "fields": [
                    "pricing_method",
                    "margin_percent",
                    "cost_multiplier",
                    "multiplier_preset",
                    "manual_price",
                    "final_price",
                    "expected_profit",
                    "deposit_required",
                ]
            },
        ),
        (
            "Fechas",
            {
                "fields": [
                    "valid_until",
                    "sent_at",
                    "approved_at",
                    "rejected_at",
                    "converted_at",
                ]
            },
        ),
        (
            "Notas",
            {
                "fields": [
                    "notes",
                    "internal_notes",
                ]
            },
        ),
        (
            "Auditoría",
            {
                "fields": [
                    "created_at",
                    "updated_at",
                ]
            },
        ),
    ]

    inlines = [
        QuoteVersionInline,
        QuoteAttachmentInline,
    ]


@admin.register(QuoteVersion)
class QuoteVersionAdmin(admin.ModelAdmin):
    list_display = [
        "quote",
        "version_number",
        "final_price",
        "created_at",
    ]

    search_fields = [
        "quote__quote_number",
        "notes",
    ]

    readonly_fields = [
        "created_at",
    ]


@admin.register(QuoteAttachment)
class QuoteAttachmentAdmin(admin.ModelAdmin):
    list_display = [
        "quote",
        "uploaded_at",
    ]

    search_fields = [
        "quote__quote_number",
        "description",
    ]

    readonly_fields = [
        "uploaded_at",
    ]