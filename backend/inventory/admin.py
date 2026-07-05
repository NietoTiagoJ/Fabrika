from django.contrib import admin

from .models import (
    Inventory,
    InventoryMovement,
    InventoryReservation,
    InventoryBatch,
    InventoryUsageLog,
    Supplier,
    SupplierCatalogItem,
    SupplierPriceHistory,
    ServiceCatalog,
    Product,
    ProductImage,
    ProductVariant,
    ProductFile,
    ProductBOM,
    ProductBOMItem,
    ProductStock,
    ProductBundle,
    ProductBundleItem,
    InventoryClaim,
)


@admin.register(Supplier)
class SupplierAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "name",
        "cuit",
        "contact_name",
        "phone",
        "email",
        "active",
        "created_at",
    )

    list_filter = (
        "active",
        "created_at",
    )

    search_fields = (
        "name",
        "cuit",
        "contact_name",
        "phone",
        "email",
    )

    readonly_fields = (
        "created_at",
        "updated_at",
    )

    ordering = ("name",)


@admin.register(SupplierCatalogItem)
class SupplierCatalogItemAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "supplier",
        "name",
        "supplier_sku",
        "category",
        "brand",
        "color",
        "current_price",
        "currency",
        "active",
    )

    list_filter = (
        "supplier",
        "category",
        "unit",
        "currency",
        "active",
    )

    search_fields = (
        "name",
        "supplier_sku",
        "brand",
        "color",
        "supplier__name",
        "inventory__name",
        "inventory__sku",
    )

    raw_id_fields = (
        "supplier",
        "inventory",
    )

    readonly_fields = (
        "created_at",
        "updated_at",
    )

    ordering = ("supplier__name", "name")


@admin.register(SupplierPriceHistory)
class SupplierPriceHistoryAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "supplier_catalog_item",
        "previous_price",
        "new_price",
        "currency",
        "source",
        "created_at",
    )

    list_filter = (
        "currency",
        "source",
        "created_at",
    )

    search_fields = (
        "supplier_catalog_item__name",
        "supplier_catalog_item__supplier__name",
        "notes",
    )

    raw_id_fields = (
        "supplier_catalog_item",
    )

    readonly_fields = (
        "created_at",
    )

    ordering = ("-created_at",)


@admin.register(Inventory)
class InventoryAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "name",
        "sku",
        "item_kind",
        "category",
        "unit",
        "current_quantity",
        "reserved_quantity",
        "available_quantity",
        "low_stock_alert",
        "stock_status_label",
        "cost_per_unit",
        "replacement_cost",
        "condition_status",
        "claim_status",
        "needs_replacement",
        "active",
    )

    list_filter = (
        "item_kind",
        "category",
        "unit",
        "condition_status",
        "claim_status",
        "active",
        "created_at",
    )

    search_fields = (
        "name",
        "sku",
        "serial_number",
        "brand",
        "supplier",
        "supplier_ref__name",
        "color",
        "location",
    )

    raw_id_fields = (
        "supplier_ref",
    )

    readonly_fields = (
        "cost_per_unit",
        "available_quantity",
        "stock_status_label",
        "inventory_value",
        "useful_life_percent",
        "useful_life_remaining",
        "needs_replacement",
        "total_movements",
        "last_movement_date",
        "created_at",
        "updated_at",
    )

    fieldsets = (
        ("Información general", {
            "fields": (
                "company",
                "sku",
                "serial_number",
                "name",
                "description",
                "image",
                "item_kind",
                "category",
                "unit",
                "active",
            )
        }),
        ("Identificación y ubicación", {
            "fields": (
                "brand",
                "color",
                "supplier",
                "supplier_ref",
                "purchase_date",
                "location",
            )
        }),
        ("Stock", {
            "fields": (
                "initial_quantity",
                "current_quantity",
                "reserved_quantity",
                "available_quantity",
                "low_stock_alert",
                "minimum_purchase_quantity",
                "reorder_quantity",
                "stock_status_label",
                "inventory_value",
            )
        }),
        ("Costos", {
            "fields": (
                "purchase_cost",
                "cost_per_unit",
                "replacement_cost",
            )
        }),
        ("Vida útil / reposición", {
            "fields": (
                "useful_life_quantity",
                "useful_life_unit",
                "used_life_quantity",
                "useful_life_percent",
                "useful_life_remaining",
                "needs_replacement",
                "last_replacement_date",
            )
        }),
        ("Estado y reclamos", {
            "fields": (
                "condition_status",
                "claim_status",
            )
        }),
        ("Notas y fechas", {
            "fields": (
                "notes",
                "total_movements",
                "last_movement_date",
                "created_at",
                "updated_at",
            )
        }),
    )

    ordering = ("name",)


@admin.register(InventoryMovement)
class InventoryMovementAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "inventory",
        "movement_type",
        "quantity",
        "unit_cost_snapshot",
        "order",
        "production_job",
        "production_failure",
        "inventory_batch",
        "reservation",
        "reason",
        "created_at",
    )

    list_filter = (
        "movement_type",
        "created_at",
        "inventory__category",
        "inventory__item_kind",
    )

    search_fields = (
        "inventory__name",
        "inventory__sku",
        "reason",
        "notes",
    )

    raw_id_fields = (
        "inventory",
        "order",
        "created_by",
        "production_job",
        "production_failure",
        "inventory_batch",
        "reservation",
    )

    readonly_fields = (
        "unit_cost_snapshot",
        "created_at",
    )

    ordering = ("-created_at",)


@admin.register(InventoryReservation)
class InventoryReservationAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "inventory",
        "order",
        "production_job",
        "quantity_reserved",
        "quantity_consumed",
        "quantity_released",
        "open_quantity",
        "status",
        "reserved_at",
    )

    list_filter = (
        "status",
        "reserved_at",
        "inventory__category",
    )

    search_fields = (
        "inventory__name",
        "inventory__sku",
        "notes",
    )

    raw_id_fields = (
        "inventory",
        "order",
        "production_job",
    )

    readonly_fields = (
        "open_quantity",
        "reserved_at",
        "consumed_at",
        "released_at",
    )

    ordering = ("-reserved_at",)


@admin.register(InventoryBatch)
class InventoryBatchAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "inventory",
        "supplier",
        "supplier_catalog_item",
        "purchase_date",
        "quantity",
        "unit_cost",
        "total_cost",
        "lot_code",
        "invoice_number",
        "created_at",
    )

    list_filter = (
        "supplier",
        "purchase_date",
        "created_at",
        "inventory__category",
    )

    search_fields = (
        "inventory__name",
        "inventory__sku",
        "supplier__name",
        "supplier_catalog_item__name",
        "lot_code",
        "invoice_number",
        "notes",
    )

    raw_id_fields = (
        "inventory",
        "supplier",
        "supplier_catalog_item",
    )

    readonly_fields = (
        "created_at",
    )

    ordering = ("-purchase_date", "-created_at")


@admin.register(InventoryUsageLog)
class InventoryUsageLogAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "inventory",
        "production_job",
        "printer",
        "quantity_used",
        "life_used_quantity",
        "reason",
        "created_by",
        "created_at",
    )

    list_filter = (
        "created_at",
        "inventory__category",
    )

    search_fields = (
        "inventory__name",
        "inventory__sku",
        "reason",
        "notes",
    )

    raw_id_fields = (
        "inventory",
        "production_job",
        "printer",
        "created_by",
    )

    readonly_fields = (
        "created_at",
    )

    ordering = ("-created_at",)


@admin.register(ServiceCatalog)
class ServiceCatalogAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "name",
        "category",
        "base_price",
        "hourly_price",
        "internal_cost",
        "estimated_minutes",
        "visible_in_quotes",
        "visible_in_ecommerce",
        "active",
    )

    list_filter = (
        "category",
        "visible_in_quotes",
        "visible_in_ecommerce",
        "active",
    )

    search_fields = (
        "name",
        "description",
        "notes",
    )

    readonly_fields = (
        "created_at",
        "updated_at",
    )

    ordering = ("name",)


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "display_name",
        "sku",
        "category",
        "production_mode",
        "base_sale_price",
        "ecommerce_price",
        "estimated_cost",
        "estimated_margin_percent",
        "current_stock",
        "reserved_stock",
        "available_stock",
        "active",
        "visible_in_ecommerce",
        "ecommerce_status",
        "can_publish_to_ecommerce",
    )

    list_filter = (
        "active",
        "visible_in_ecommerce",
        "ecommerce_status",
        "ecommerce_featured",
        "production_mode",
        "made_to_order",
        "stock_managed",
        "requires_design",
        "requires_postprocess",
        "requires_assembly",
        "requires_painting",
        "created_at",
    )

    search_fields = (
        "name",
        "public_name",
        "sku",
        "slug",
        "category",
        "internal_description",
        "public_description",
        "notes",
    )

    readonly_fields = (
        "display_name",
        "available_stock",
        "estimated_margin_percent",
        "can_publish_to_ecommerce",
        "current_stock",
        "reserved_stock",
        "created_at",
        "updated_at",
    )

    prepopulated_fields = {
        "slug": ("public_name",),
    }

    fieldsets = (
        ("Producto interno", {
            "fields": (
                "company",
                "name",
                "public_name",
                "display_name",
                "sku",
                "slug",
                "category",
                "main_image",
                "active",
            )
        }),
        ("Descripciones", {
            "fields": (
                "internal_description",
                "public_description",
                "notes",
            )
        }),
        ("E-commerce futuro", {
            "fields": (
                "visible_in_ecommerce",
                "ecommerce_status",
                "ecommerce_featured",
                "ecommerce_price",
                "can_publish_to_ecommerce",
            )
        }),
        ("Precios y costo", {
            "fields": (
                "base_sale_price",
                "wholesale_price",
                "reseller_price",
                "estimated_cost",
                "estimated_margin_percent",
            )
        }),
        ("Producción", {
            "fields": (
                "production_mode",
                "made_to_order",
                "stock_managed",
                "estimated_weight_g",
                "estimated_print_time_minutes",
                "estimated_postprocess_minutes",
                "requires_design",
                "requires_postprocess",
                "requires_assembly",
                "requires_painting",
            )
        }),
        ("Stock terminado", {
            "fields": (
                "current_stock",
                "reserved_stock",
                "available_stock",
                "minimum_stock",
            )
        }),
        ("Fechas", {
            "fields": (
                "created_at",
                "updated_at",
            )
        }),
    )

    ordering = ("name",)


@admin.register(ProductImage)
class ProductImageAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "product",
        "alt_text",
        "is_main",
        "visible_in_ecommerce",
        "position",
        "created_at",
    )

    list_filter = (
        "is_main",
        "visible_in_ecommerce",
        "created_at",
    )

    search_fields = (
        "product__name",
        "product__public_name",
        "alt_text",
    )

    raw_id_fields = (
        "product",
    )

    ordering = ("product", "position", "id")


@admin.register(ProductVariant)
class ProductVariantAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "product",
        "name",
        "sku",
        "base_sale_price",
        "ecommerce_price",
        "estimated_cost",
        "current_stock",
        "reserved_stock",
        "available_stock",
        "active",
        "visible_in_ecommerce",
        "position",
    )

    list_filter = (
        "active",
        "visible_in_ecommerce",
        "stock_managed",
        "created_at",
    )

    search_fields = (
        "product__name",
        "product__public_name",
        "name",
        "sku",
        "notes",
    )

    raw_id_fields = (
        "product",
    )

    readonly_fields = (
        "available_stock",
        "current_stock",
        "reserved_stock",
        "created_at",
        "updated_at",
    )

    ordering = ("product", "position", "name")


@admin.register(ProductFile)
class ProductFileAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "product",
        "variant",
        "file",
        "file_type",
        "usage_type",
        "version",
        "active",
        "visible_for_production",
        "visible_for_client",
        "created_at",
    )

    list_filter = (
        "file_type",
        "usage_type",
        "active",
        "visible_for_production",
        "visible_for_client",
        "created_at",
    )

    search_fields = (
        "product__name",
        "product__public_name",
        "variant__name",
        "version",
        "notes",
    )

    raw_id_fields = (
        "product",
        "variant",
        "file",
    )

    ordering = ("product", "variant", "file_type", "version")


@admin.register(ProductBOM)
class ProductBOMAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "product",
        "variant",
        "name",
        "version",
        "is_default",
        "estimated_print_time_minutes",
        "estimated_postprocess_minutes",
        "waste_percent",
        "total_inventory_cost_estimate",
        "active",
    )

    list_filter = (
        "is_default",
        "active",
        "created_at",
    )

    search_fields = (
        "product__name",
        "product__public_name",
        "variant__name",
        "name",
        "version",
        "notes",
    )

    raw_id_fields = (
        "product",
        "variant",
    )

    filter_horizontal = (
        "compatible_printers",
    )

    readonly_fields = (
        "total_inventory_cost_estimate",
        "created_at",
        "updated_at",
    )

    ordering = ("product", "variant", "-is_default", "version")


@admin.register(ProductBOMItem)
class ProductBOMItemAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "bom",
        "inventory",
        "service",
        "custom_name",
        "quantity",
        "unit",
        "waste_percent",
        "estimated_cost",
        "required",
        "replaceable",
    )

    list_filter = (
        "required",
        "replaceable",
        "unit",
    )

    search_fields = (
        "bom__product__name",
        "bom__variant__name",
        "inventory__name",
        "service__name",
        "custom_name",
        "notes",
    )

    raw_id_fields = (
        "bom",
        "inventory",
        "service",
    )

    readonly_fields = (
        "estimated_cost",
    )

    ordering = ("bom", "id")


@admin.register(ProductStock)
class ProductStockAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "product",
        "variant",
        "source_type",
        "production_job",
        "source_order",
        "reserved_for_order",
        "supplier",
        "quantity",
        "reserved_quantity",
        "available_quantity",
        "unit_cost",
        "status",
        "created_at",
    )

    list_filter = (
        "source_type",
        "status",
        "created_at",
        "supplier",
    )

    search_fields = (
        "product__name",
        "product__public_name",
        "variant__name",
        "supplier__name",
        "location",
        "notes",
    )

    raw_id_fields = (
        "product",
        "variant",
        "production_job",
        "source_order",
        "reserved_for_order",
        "supplier",
        "supplier_catalog_item",
    )

    readonly_fields = (
        "available_quantity",
        "created_at",
        "updated_at",
    )

    ordering = ("product", "variant", "-created_at")


@admin.register(ProductBundle)
class ProductBundleAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "name",
        "base_sale_price",
        "ecommerce_price",
        "visible_in_ecommerce",
        "ecommerce_status",
        "active",
        "created_at",
    )

    list_filter = (
        "active",
        "visible_in_ecommerce",
        "ecommerce_status",
        "created_at",
    )

    search_fields = (
        "name",
        "description",
        "notes",
    )

    readonly_fields = (
        "created_at",
        "updated_at",
    )

    ordering = ("name",)


@admin.register(ProductBundleItem)
class ProductBundleItemAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "bundle",
        "product",
        "variant",
        "quantity",
    )

    search_fields = (
        "bundle__name",
        "product__name",
        "product__public_name",
        "variant__name",
        "notes",
    )

    raw_id_fields = (
        "bundle",
        "product",
        "variant",
    )

    ordering = ("bundle", "product")


@admin.register(InventoryClaim)
class InventoryClaimAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "claim_type",
        "status",
        "supplier",
        "client",
        "inventory",
        "inventory_batch",
        "order",
        "product",
        "product_variant",
        "quantity_affected",
        "reason",
        "estimated_cost",
        "opened_at",
        "closed_at",
    )

    list_filter = (
        "claim_type",
        "status",
        "opened_at",
        "closed_at",
    )

    search_fields = (
        "reason",
        "description",
        "resolution",
        "notes",
        "supplier__name",
        "inventory__name",
        "inventory__sku",
        "product__name",
        "product__public_name",
        "product_variant__name",
    )

    raw_id_fields = (
        "supplier",
        "client",
        "inventory",
        "inventory_batch",
        "order",
        "product",
        "product_variant",
        "production_job",
        "production_failure",
        "created_by",
    )

    readonly_fields = (
        "opened_at",
    )

    ordering = ("-opened_at",)