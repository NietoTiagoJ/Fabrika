from django.contrib import admin

from .models import (
    AutomationSetting,
    CompanySettings,
    CurrencySetting,
    DocumentSettings,
    IntegrationSetting,
    NotificationPreference,
    TaxSetting,
    WarehouseSetting,
)


@admin.register(CompanySettings)
class CompanySettingsAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "company",
        "display_name",
        "legal_name",
        "default_currency",
        "default_sale_type",
        "active",
    )
    list_filter = ("active", "default_currency", "default_sale_type")
    search_fields = ("display_name", "legal_name", "tax_id", "email")


@admin.register(DocumentSettings)
class DocumentSettingsAdmin(admin.ModelAdmin):
    list_display = ("id", "company", "quote_prefix", "order_prefix", "invoice_prefix")
    search_fields = ("company__name", "quote_prefix", "order_prefix", "invoice_prefix")


@admin.register(CurrencySetting)
class CurrencySettingAdmin(admin.ModelAdmin):
    list_display = ("id", "company", "code", "name", "symbol", "is_primary", "active")
    list_filter = ("is_primary", "active", "code")
    search_fields = ("name", "code", "symbol")


@admin.register(TaxSetting)
class TaxSettingAdmin(admin.ModelAdmin):
    list_display = ("id", "company", "name", "rate", "is_default", "active")
    list_filter = ("is_default", "active")
    search_fields = ("name",)


@admin.register(WarehouseSetting)
class WarehouseSettingAdmin(admin.ModelAdmin):
    list_display = ("id", "company", "name", "location", "is_default", "active")
    list_filter = ("is_default", "active")
    search_fields = ("name", "location")


@admin.register(IntegrationSetting)
class IntegrationSettingAdmin(admin.ModelAdmin):
    list_display = ("id", "company", "code", "name", "enabled", "status")
    list_filter = ("enabled", "status")
    search_fields = ("code", "name")


@admin.register(NotificationPreference)
class NotificationPreferenceAdmin(admin.ModelAdmin):
    list_display = ("id", "company", "event", "channel", "enabled")
    list_filter = ("event", "channel", "enabled")
    search_fields = ("event", "channel")


@admin.register(AutomationSetting)
class AutomationSettingAdmin(admin.ModelAdmin):
    list_display = ("id", "company", "code", "name", "enabled")
    list_filter = ("enabled",)
    search_fields = ("code", "name", "description")
