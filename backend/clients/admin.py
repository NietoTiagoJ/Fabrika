from django.contrib import admin

from .models import Client, ClientContact


class ClientContactInline(admin.TabularInline):
    model = ClientContact
    extra = 0
    fields = (
        "name",
        "role",
        "email",
        "phone",
        "whatsapp",
        "is_primary",
        "active",
    )


@admin.register(Client)
class ClientAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "company",
        "full_name_display",
        "entity_type",
        "document_type",
        "dni_cuit",
        "email",
        "phone",
        "client_type",
        "default_sale_type",
        "price_list_type",
        "active",
        "created_at",
    )

    list_filter = (
        "company",
        "entity_type",
        "document_type",
        "client_type",
        "default_sale_type",
        "price_list_type",
        "active",
        "province",
        "city",
        "created_at",
    )

    search_fields = (
        "first_name",
        "last_name",
        "business_name",
        "dni_cuit",
        "email",
        "phone",
        "instagram",
        "contacts__name",
        "contacts__email",
        "contacts__phone",
        "contacts__whatsapp",
    )

    readonly_fields = (
        "created_at",
        "updated_at",
    )

    inlines = [ClientContactInline]

    actions = (
        "activate_clients",
        "deactivate_clients",
    )

    fieldsets = (
        (
            "Empresa",
            {
                "fields": (
                    "company",
                    "active",
                )
            },
        ),
        (
            "Identificación",
            {
                "fields": (
                    "entity_type",
                    "document_type",
                    "dni_cuit",
                    "first_name",
                    "last_name",
                    "business_name",
                )
            },
        ),
        (
            "Contacto",
            {
                "fields": (
                    "email",
                    "phone",
                    "instagram",
                    "address",
                    "city",
                    "province",
                )
            },
        ),
        (
            "Comercial",
            {
                "fields": (
                    "client_type",
                    "default_sale_type",
                    "price_list_type",
                )
            },
        ),
        (
            "Notas",
            {
                "fields": (
                    "notes",
                )
            },
        ),
        (
            "Auditoría",
            {
                "fields": (
                    "created_at",
                    "updated_at",
                )
            },
        ),
    )

    def full_name_display(self, obj):
        return obj.full_name()

    full_name_display.short_description = "Cliente"

    def activate_clients(self, request, queryset):
        queryset.update(active=True)
        self.message_user(request, "Clientes activados correctamente.")

    activate_clients.short_description = "Activar clientes seleccionados"

    def deactivate_clients(self, request, queryset):
        queryset.update(active=False)
        self.message_user(request, "Clientes desactivados correctamente.")

    deactivate_clients.short_description = "Desactivar clientes seleccionados"


@admin.register(ClientContact)
class ClientContactAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "company",
        "client",
        "name",
        "role",
        "email",
        "phone",
        "whatsapp",
        "is_primary",
        "active",
    )

    list_filter = (
        "company",
        "role",
        "is_primary",
        "active",
    )

    search_fields = (
        "client__first_name",
        "client__last_name",
        "client__business_name",
        "name",
        "email",
        "phone",
        "whatsapp",
        "notes",
    )

    readonly_fields = (
        "created_at",
        "updated_at",
    )

    raw_id_fields = (
        "client",
    )

    fieldsets = (
        (
            "Empresa y cliente",
            {
                "fields": (
                    "company",
                    "client",
                )
            },
        ),
        (
            "Contacto",
            {
                "fields": (
                    "name",
                    "role",
                    "email",
                    "phone",
                    "whatsapp",
                    "is_primary",
                    "active",
                    "notes",
                )
            },
        ),
        (
            "Auditoría",
            {
                "fields": (
                    "created_at",
                    "updated_at",
                )
            },
        ),
    )
