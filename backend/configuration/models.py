from django.db import models
from django.core.validators import MinValueValidator, MaxValueValidator


LANGUAGE_CHOICES = [
    ("es-AR", "Español - Argentina"),
    ("es", "Español"),
    ("en", "English"),
]

TIMEZONE_CHOICES = [
    ("America/Argentina/Cordoba", "Argentina / Córdoba"),
    ("America/Argentina/Buenos_Aires", "Argentina / Buenos Aires"),
    ("UTC", "UTC"),
]

SALE_TYPES = [
    ("cash", "Contado"),
    ("deposit", "Seña + saldo"),
    ("account", "Cuenta corriente"),
    ("consignment", "Consignación"),
]

PRICE_LIST_TYPES = [
    ("general", "Lista general"),
    ("reseller", "Revendedor"),
    ("wholesale", "Mayorista"),
]

INTEGRATION_STATUS = [
    ("not_configured", "No configurada"),
    ("configured", "Configurada"),
    ("connected", "Conectada"),
    ("error", "Con error"),
]

NOTIFICATION_CHANNELS = [
    ("system", "Sistema"),
    ("email", "Email"),
    ("whatsapp", "WhatsApp"),
]

NOTIFICATION_EVENTS = [
    ("low_stock", "Stock bajo"),
    ("quote_expiring", "Presupuesto por vencer"),
    ("quote_approved", "Presupuesto aprobado"),
    ("order_overdue", "Pedido vencido"),
    ("payment_pending", "Pago pendiente"),
    ("printer_maintenance", "Mantenimiento de impresora"),
    ("production_blocked", "Producción bloqueada"),
]


class CompanySettings(models.Model):
    """Configuración general de la empresa/tenant.

    No representa los settings internos de Django. Es la configuración editable
    desde el SaaS para datos de empresa, documentos, moneda y reglas por defecto.
    """

    company = models.OneToOneField(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="settings_profile",
    )

    display_name = models.CharField(max_length=150, blank=True)
    legal_name = models.CharField(max_length=180, blank=True)
    tax_id = models.CharField(max_length=30, blank=True)

    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=40, blank=True)
    website = models.URLField(blank=True)

    address = models.CharField(max_length=220, blank=True)
    city = models.CharField(max_length=100, blank=True)
    province = models.CharField(max_length=100, blank=True)
    country = models.CharField(max_length=100, default="Argentina")

    logo = models.ImageField(upload_to="company_logos/", blank=True, null=True)

    language = models.CharField(
        max_length=20,
        choices=LANGUAGE_CHOICES,
        default="es-AR",
    )
    timezone = models.CharField(
        max_length=60,
        choices=TIMEZONE_CHOICES,
        default="America/Argentina/Cordoba",
    )

    default_currency = models.CharField(max_length=10, default="ARS")
    currency_symbol = models.CharField(max_length=10, default="$")

    # Usado por impresoras/producción para estimar energía.
    electricity_cost_per_kwh = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(0)],
    )

    # Preferencias comerciales por defecto.
    default_sale_type = models.CharField(
        max_length=20,
        choices=SALE_TYPES,
        default="cash",
    )
    default_price_list_type = models.CharField(
        max_length=20,
        choices=PRICE_LIST_TYPES,
        default="general",
    )
    default_quote_valid_days = models.PositiveIntegerField(default=7)
    default_quote_close_probability = models.PositiveIntegerField(
        default=50,
        validators=[MinValueValidator(0), MaxValueValidator(100)],
    )

    # Preferencias operativas simples.
    auto_create_production_on_order = models.BooleanField(default=True)
    require_material_reservation_before_printing = models.BooleanField(default=True)
    require_quality_check_before_delivery = models.BooleanField(default=False)

    active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Configuración de empresa"
        verbose_name_plural = "Configuraciones de empresa"

    def __str__(self):
        return self.display_name or self.legal_name or f"Configuración empresa {self.company_id}"


class DocumentSettings(models.Model):
    company = models.OneToOneField(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="document_settings",
    )

    quote_prefix = models.CharField(max_length=12, default="P")
    order_prefix = models.CharField(max_length=12, default="OT")
    invoice_prefix = models.CharField(max_length=12, default="FAC")
    receipt_prefix = models.CharField(max_length=12, default="REC")

    quote_title = models.CharField(max_length=120, default="Presupuesto")
    order_title = models.CharField(max_length=120, default="Orden de trabajo")

    quote_terms = models.TextField(
        blank=True,
        default="Presupuesto sujeto a disponibilidad de materiales y validación técnica.",
    )
    footer_text = models.TextField(blank=True)

    show_company_logo = models.BooleanField(default=True)
    show_client_tax_id = models.BooleanField(default=True)
    show_filament_brand_to_client = models.BooleanField(default=False)
    show_internal_costs = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Configuración de documentos"
        verbose_name_plural = "Configuraciones de documentos"

    def __str__(self):
        return f"Documentos empresa {self.company_id}"


class CurrencySetting(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="currency_settings",
    )

    name = models.CharField(max_length=80)
    code = models.CharField(max_length=10)
    symbol = models.CharField(max_length=10)
    exchange_rate = models.DecimalField(
        max_digits=14,
        decimal_places=4,
        default=1,
        validators=[MinValueValidator(0)],
    )
    is_primary = models.BooleanField(default=False)
    active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("company", "code")
        ordering = ["-is_primary", "code"]
        verbose_name = "Moneda"
        verbose_name_plural = "Monedas"

    def __str__(self):
        return f"{self.code} - {self.name}"


class TaxSetting(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="tax_settings",
    )

    name = models.CharField(max_length=100)
    rate = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(0), MaxValueValidator(100)],
    )
    is_default = models.BooleanField(default=False)
    active = models.BooleanField(default=True)
    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("company", "name")
        ordering = ["-is_default", "name"]
        verbose_name = "Impuesto"
        verbose_name_plural = "Impuestos"

    def __str__(self):
        return f"{self.name} ({self.rate}%)"


class WarehouseSetting(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="warehouse_settings",
    )

    name = models.CharField(max_length=120)
    location = models.CharField(max_length=180, blank=True)
    is_default = models.BooleanField(default=False)
    active = models.BooleanField(default=True)
    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("company", "name")
        ordering = ["-is_default", "name"]
        verbose_name = "Almacén"
        verbose_name_plural = "Almacenes"

    def __str__(self):
        return self.name


class IntegrationSetting(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="integration_settings",
    )

    code = models.CharField(max_length=50)
    name = models.CharField(max_length=100)
    enabled = models.BooleanField(default=False)
    status = models.CharField(
        max_length=30,
        choices=INTEGRATION_STATUS,
        default="not_configured",
    )
    public_config = models.JSONField(default=dict, blank=True)
    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("company", "code")
        ordering = ["name"]
        verbose_name = "Integración"
        verbose_name_plural = "Integraciones"

    def __str__(self):
        return self.name


class NotificationPreference(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="notification_preferences",
    )

    channel = models.CharField(max_length=20, choices=NOTIFICATION_CHANNELS)
    event = models.CharField(max_length=40, choices=NOTIFICATION_EVENTS)
    enabled = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("company", "channel", "event")
        ordering = ["event", "channel"]
        verbose_name = "Preferencia de notificación"
        verbose_name_plural = "Preferencias de notificación"

    def __str__(self):
        return f"{self.event} / {self.channel}"


class AutomationSetting(models.Model):
    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="automation_settings",
    )

    code = models.CharField(max_length=60)
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    enabled = models.BooleanField(default=False)
    trigger = models.CharField(max_length=120, blank=True)
    action = models.CharField(max_length=120, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("company", "code")
        ordering = ["name"]
        verbose_name = "Automatización"
        verbose_name_plural = "Automatizaciones"

    def __str__(self):
        return self.name
