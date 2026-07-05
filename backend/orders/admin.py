from django.contrib import admin

from .models import (
    Order,
    OrderItem,
    OrderPayment,
    OrderStatusHistory,
    OrderAttachment,
)


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    fields = [
        "item_type",
        "status",
        "priority",
        "name",
        "product",
        "product_variant",
        "bom",
        "inventory",
        "quantity",
        "unit_price",
        "total_price",
        "requires_production",
        "requires_design",
        "requires_postprocess",
    ]
    readonly_fields = [
        "total_price",
    ]


class OrderPaymentInline(admin.TabularInline):
    model = OrderPayment
    extra = 0
    fields = [
        "amount",
        "payment_date",
        "payment_method",
        "idempotency_key",
    ]


class OrderAttachmentInline(admin.TabularInline):
    model = OrderAttachment
    extra = 0


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = [
        "order_number",
        "company",
        "client",
        "status",
        "priority",
        "payment_status",
        "final_price",
        "paid_amount",
        "pending_amount",
        "due_date",
        "active",
        "created_at",
    ]

    list_filter = [
        "company",
        "status",
        "priority",
        "payment_status",
        "sale_type",
        "active",
        "created_at",
        "due_date",
    ]

    search_fields = [
        "order_number",
        "client__first_name",
        "client__last_name",
        "client__business_name",
        "client__dni_cuit",
        "notes",
        "internal_notes",
    ]

    readonly_fields = [
        "order_number",
        "payment_status",
        "estimated_cost",
        "real_cost",
        "final_price",
        "paid_amount",
        "pending_amount",
        "estimated_profit",
        "real_profit",
        "approved_at",
        "ready_at",
        "delivered_at",
        "cancelled_at",
        "created_at",
        "updated_at",
    ]

    fieldsets = [
        (
            "Datos principales",
            {
                "fields": [
                    "order_number",
                    "company",
                    "client",
                    "quote",
                    "status",
                    "priority",
                    "sale_type",
                    "active",
                ]
            },
        ),
        (
            "Fechas",
            {
                "fields": [
                    "due_date",
                    "approved_at",
                    "ready_at",
                    "delivered_at",
                    "cancelled_at",
                ]
            },
        ),
        (
            "Importes",
            {
                "fields": [
                    "estimated_cost",
                    "real_cost",
                    "final_price",
                    "paid_amount",
                    "pending_amount",
                    "estimated_profit",
                    "real_profit",
                    "payment_status",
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
                    "created_by",
                    "idempotency_key",
                    "created_at",
                    "updated_at",
                ]
            },
        ),
    ]

    inlines = [
        OrderItemInline,
        OrderPaymentInline,
        OrderAttachmentInline,
    ]


@admin.register(OrderItem)
class OrderItemAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "order",
        "item_type",
        "status",
        "priority",
        "name",
        "product",
        "product_variant",
        "bom",
        "inventory",
        "quantity",
        "unit_price",
        "total_price",
        "requires_production",
        "created_at",
    ]

    list_filter = [
        "item_type",
        "status",
        "priority",
        "requires_production",
        "requires_design",
        "requires_postprocess",
        "active",
        "created_at",
    ]

    search_fields = [
        "order__order_number",
        "name",
        "product__name",
        "product__sku",
        "bom__name",
        "inventory__name",
        "inventory__sku",
        "service_name",
        "description",
        "notes",
        "internal_notes",
    ]

    readonly_fields = [
        "total_price",
        "estimated_profit",
        "real_profit",
        "created_at",
        "updated_at",
    ]


@admin.register(OrderPayment)
class OrderPaymentAdmin(admin.ModelAdmin):
    list_display = [
        "order",
        "amount",
        "payment_date",
        "payment_method",
        "created_at",
    ]

    list_filter = [
        "payment_method",
        "payment_date",
        "created_at",
    ]

    search_fields = [
        "order__order_number",
        "notes",
        "idempotency_key",
    ]

    readonly_fields = [
        "created_at",
    ]


@admin.register(OrderStatusHistory)
class OrderStatusHistoryAdmin(admin.ModelAdmin):
    list_display = [
        "order",
        "previous_status",
        "new_status",
        "created_by",
        "created_at",
    ]

    list_filter = [
        "previous_status",
        "new_status",
        "created_at",
    ]

    search_fields = [
        "order__order_number",
        "notes",
    ]

    readonly_fields = [
        "created_at",
    ]


@admin.register(OrderAttachment)
class OrderAttachmentAdmin(admin.ModelAdmin):
    list_display = [
        "order",
        "description",
        "uploaded_by",
        "uploaded_at",
    ]

    search_fields = [
        "order__order_number",
        "description",
    ]

    readonly_fields = [
        "uploaded_at",
    ]
