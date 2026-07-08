from django.contrib.auth import get_user_model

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


DEFAULT_CURRENCIES = [
    {
        "name": "Peso Argentino",
        "code": "ARS",
        "symbol": "$",
        "exchange_rate": 1,
        "is_primary": True,
    },
    {
        "name": "Dólar Estadounidense",
        "code": "USD",
        "symbol": "US$",
        "exchange_rate": 1,
        "is_primary": False,
    },
]

DEFAULT_TAXES = [
    {"name": "IVA 21%", "rate": 21, "is_default": True},
    {"name": "IVA 10.5%", "rate": 10.5, "is_default": False},
]

DEFAULT_WAREHOUSES = [
    {"name": "Principal", "location": "Central", "is_default": True},
    {"name": "Filamentos", "location": "Depósito", "is_default": False},
]

DEFAULT_INTEGRATIONS = [
    {"code": "mercadopago", "name": "Mercado Pago"},
    {"code": "google_drive", "name": "Google Drive"},
    {"code": "whatsapp", "name": "WhatsApp"},
    {"code": "smtp", "name": "SMTP / Email"},
]

DEFAULT_NOTIFICATION_EVENTS = [
    "low_stock",
    "quote_expiring",
    "quote_approved",
    "order_overdue",
    "payment_pending",
    "printer_maintenance",
    "production_blocked",
]

DEFAULT_AUTOMATIONS = [
    {
        "code": "low_stock_alert",
        "name": "Avisar stock bajo",
        "description": "Genera alerta cuando un insumo queda por debajo del stock mínimo.",
        "trigger": "stock_below_minimum",
        "action": "create_notification",
        "enabled": True,
    },
    {
        "code": "quote_expiring_alert",
        "name": "Avisar presupuestos por vencer",
        "description": "Genera alerta cuando un presupuesto está cerca de vencer.",
        "trigger": "quote_close_to_expiration",
        "action": "create_notification",
        "enabled": True,
    },
    {
        "code": "printer_maintenance_alert",
        "name": "Avisar mantenimiento de impresora",
        "description": "Genera alerta cuando una impresora se acerca al intervalo de mantenimiento.",
        "trigger": "printer_maintenance_due",
        "action": "create_notification",
        "enabled": True,
    },
]


def company_display_name(company):
    for attr in ("name", "display_name", "business_name", "legal_name"):
        value = getattr(company, attr, "")
        if value:
            return value

    return f"Empresa {company.id}"


def ensure_default_settings(company):
    """Crea la configuración mínima para una empresa si todavía no existe."""

    company_settings, _ = CompanySettings.objects.get_or_create(
        company=company,
        defaults={
            "display_name": company_display_name(company),
            "legal_name": getattr(company, "legal_name", "") or company_display_name(company),
            "tax_id": getattr(company, "tax_id", "") or "",
        },
    )

    document_settings, _ = DocumentSettings.objects.get_or_create(company=company)

    for currency in DEFAULT_CURRENCIES:
        CurrencySetting.objects.get_or_create(
            company=company,
            code=currency["code"],
            defaults=currency,
        )

    for tax in DEFAULT_TAXES:
        TaxSetting.objects.get_or_create(
            company=company,
            name=tax["name"],
            defaults=tax,
        )

    for warehouse in DEFAULT_WAREHOUSES:
        WarehouseSetting.objects.get_or_create(
            company=company,
            name=warehouse["name"],
            defaults=warehouse,
        )

    for integration in DEFAULT_INTEGRATIONS:
        IntegrationSetting.objects.get_or_create(
            company=company,
            code=integration["code"],
            defaults={
                "name": integration["name"],
                "enabled": False,
                "status": "not_configured",
            },
        )

    for event in DEFAULT_NOTIFICATION_EVENTS:
        for channel in ("system", "email"):
            NotificationPreference.objects.get_or_create(
                company=company,
                event=event,
                channel=channel,
                defaults={"enabled": channel == "system"},
            )

    for automation in DEFAULT_AUTOMATIONS:
        AutomationSetting.objects.get_or_create(
            company=company,
            code=automation["code"],
            defaults=automation,
        )

    return {
        "company_settings": company_settings,
        "document_settings": document_settings,
    }


def get_company_users(company):
    User = get_user_model()

    if hasattr(User, "company"):
        return User.objects.filter(company=company).order_by("id")

    return User.objects.none()
