from decimal import Decimal, InvalidOperation

from rest_framework import serializers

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


# ============================================================
# SUPPLIERS
# ============================================================

class SupplierSerializer(serializers.ModelSerializer):
    class Meta:
        model = Supplier
        fields = (
            "id",
            "company",
            "name",
            "cuit",
            "contact_name",
            "phone",
            "email",
            "address",
            "notes",
            "active",
            "created_at",
            "updated_at",
        )

        read_only_fields = (
            "id",
            "company",
            "created_at",
            "updated_at",
        )


class SupplierCatalogItemSerializer(serializers.ModelSerializer):
    supplier_name = serializers.CharField(source="supplier.name", read_only=True)
    inventory_name = serializers.CharField(source="inventory.name", read_only=True)
    inventory_sku = serializers.CharField(source="inventory.sku", read_only=True)

    class Meta:
        model = SupplierCatalogItem
        fields = (
            "id",
            "supplier",
            "supplier_name",
            "inventory",
            "inventory_name",
            "inventory_sku",
            "name",
            "supplier_sku",
            "category",
            "brand",
            "color",
            "unit",
            "quantity_per_purchase_unit",
            "current_price",
            "currency",
            "minimum_purchase_quantity",
            "estimated_delivery_days",
            "last_price_update",
            "active",
            "notes",
            "created_at",
            "updated_at",
        )

        read_only_fields = (
            "id",
            "supplier_name",
            "inventory_name",
            "inventory_sku",
            "created_at",
            "updated_at",
        )


class SupplierPriceHistorySerializer(serializers.ModelSerializer):
    supplier_catalog_item_name = serializers.CharField(
        source="supplier_catalog_item.name",
        read_only=True,
    )
    supplier_name = serializers.CharField(
        source="supplier_catalog_item.supplier.name",
        read_only=True,
    )

    class Meta:
        model = SupplierPriceHistory
        fields = (
            "id",
            "supplier_catalog_item",
            "supplier_catalog_item_name",
            "supplier_name",
            "previous_price",
            "new_price",
            "currency",
            "source",
            "notes",
            "created_at",
        )

        read_only_fields = (
            "id",
            "supplier_catalog_item_name",
            "supplier_name",
            "created_at",
        )


# ============================================================
# INVENTORY
# ============================================================

class InventorySerializer(serializers.ModelSerializer):
    supplier_ref_name = serializers.CharField(
        source="supplier_ref.name",
        read_only=True,
    )

    stock_status = serializers.CharField(read_only=True)
    stock_status_label = serializers.CharField(read_only=True)
    available_quantity = serializers.ReadOnlyField()
    inventory_value = serializers.ReadOnlyField()
    useful_life_percent = serializers.ReadOnlyField()
    useful_life_remaining = serializers.ReadOnlyField()
    needs_replacement = serializers.ReadOnlyField()
    total_movements = serializers.ReadOnlyField()
    last_movement_date = serializers.ReadOnlyField()

    class Meta:
        model = Inventory
        fields = (
            "id",
            "company",
            "sku",
            "serial_number",
            "name",
            "description",
            "image",
            "item_kind",
            "category",
            "unit",
            "brand",
            "color",
            "supplier",
            "supplier_ref",
            "supplier_ref_name",
            "purchase_date",
            "location",
            "initial_quantity",
            "current_quantity",
            "reserved_quantity",
            "available_quantity",
            "low_stock_alert",
            "minimum_purchase_quantity",
            "reorder_quantity",
            "purchase_cost",
            "cost_per_unit",
            "replacement_cost",
            "stock_status",
            "stock_status_label",
            "inventory_value",
            "useful_life_quantity",
            "useful_life_unit",
            "used_life_quantity",
            "useful_life_percent",
            "useful_life_remaining",
            "needs_replacement",
            "last_replacement_date",
            "total_movements",
            "last_movement_date",
            "condition_status",
            "claim_status",
            "notes",
            "active",
            "created_at",
            "updated_at",
        )

        read_only_fields = (
            "id",
            "company",
            "supplier_ref_name",
            "cost_per_unit",
            "available_quantity",
            "stock_status",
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


class InventoryBatchSerializer(serializers.ModelSerializer):
    inventory_name = serializers.CharField(source="inventory.name", read_only=True)
    inventory_sku = serializers.CharField(source="inventory.sku", read_only=True)
    inventory_unit = serializers.CharField(source="inventory.unit", read_only=True)
    supplier_name = serializers.CharField(source="supplier.name", read_only=True)
    supplier_catalog_item_name = serializers.CharField(
        source="supplier_catalog_item.name",
        read_only=True,
    )

    class Meta:
        model = InventoryBatch
        fields = (
            "id",
            "inventory",
            "inventory_name",
            "inventory_sku",
            "inventory_unit",
            "supplier",
            "supplier_name",
            "supplier_catalog_item",
            "supplier_catalog_item_name",
            "purchase_date",
            "quantity",
            "unit_cost",
            "total_cost",
            "lot_code",
            "invoice_number",
            "receipt_file",
            "notes",
            "created_at",
        )

        read_only_fields = (
            "id",
            "inventory_name",
            "inventory_sku",
            "inventory_unit",
            "supplier_name",
            "supplier_catalog_item_name",
            "created_at",
        )


class InventoryReservationSerializer(serializers.ModelSerializer):
    inventory_name = serializers.CharField(source="inventory.name", read_only=True)
    inventory_sku = serializers.CharField(source="inventory.sku", read_only=True)
    inventory_unit = serializers.CharField(source="inventory.unit", read_only=True)
    open_quantity = serializers.ReadOnlyField()

    OPEN_STATUSES = (
        "active",
        "partially_consumed",
    )

    CLOSED_STATUSES = (
        "consumed",
        "released",
        "cancelled",
    )

    class Meta:
        model = InventoryReservation
        fields = (
            "id",
            "inventory",
            "inventory_name",
            "inventory_sku",
            "inventory_unit",
            "order",
            "production_job",
            "quantity_reserved",
            "quantity_consumed",
            "quantity_released",
            "open_quantity",
            "status",
            "reserved_at",
            "consumed_at",
            "released_at",
            "notes",
        )

        read_only_fields = (
            "id",
            "inventory_name",
            "inventory_sku",
            "inventory_unit",
            "quantity_consumed",
            "quantity_released",
            "open_quantity",
            "reserved_at",
            "consumed_at",
            "released_at",
        )

    def _get_decimal_value(
        self,
        attrs,
        field_name,
        default="0",
    ):
        """
        Obtiene un Decimal desde attrs o desde la instancia actual.

        Sirve para validar correctamente tanto create como partial update.
        """

        if field_name in attrs:
            value = attrs.get(field_name)
        elif self.instance is not None:
            value = getattr(self.instance, field_name, default)
        else:
            value = default

        if value in [None, ""]:
            value = default

        try:
            return Decimal(str(value))
        except (InvalidOperation, ValueError, TypeError):
            raise serializers.ValidationError({
                field_name: "Debe ser un número válido."
            })

    def _calculate_open_quantity(
        self,
        quantity_reserved,
        quantity_consumed,
        quantity_released,
    ):
        open_quantity = (
            quantity_reserved
            - quantity_consumed
            - quantity_released
        )

        if open_quantity < 0:
            return Decimal("0")

        return open_quantity

    def _get_instance_open_quantity(self):
        if self.instance is None:
            return Decimal("0")

        quantity_reserved = Decimal(str(self.instance.quantity_reserved or 0))
        quantity_consumed = Decimal(str(self.instance.quantity_consumed or 0))
        quantity_released = Decimal(str(self.instance.quantity_released or 0))

        return self._calculate_open_quantity(
            quantity_reserved=quantity_reserved,
            quantity_consumed=quantity_consumed,
            quantity_released=quantity_released,
        )

    def validate(self, attrs):
        quantity_reserved = self._get_decimal_value(
            attrs,
            "quantity_reserved",
            default="0",
        )

        quantity_consumed = self._get_decimal_value(
            attrs,
            "quantity_consumed",
            default="0",
        )

        quantity_released = self._get_decimal_value(
            attrs,
            "quantity_released",
            default="0",
        )

        status = attrs.get(
            "status",
            getattr(self.instance, "status", "active"),
        )

        inventory = attrs.get(
            "inventory",
            getattr(self.instance, "inventory", None),
        )

        errors = {}

        if quantity_reserved <= 0:
            errors["quantity_reserved"] = (
                "La cantidad reservada debe ser mayor a 0."
            )

        if quantity_consumed < 0:
            errors["quantity_consumed"] = (
                "La cantidad consumida no puede ser negativa."
            )

        if quantity_released < 0:
            errors["quantity_released"] = (
                "La cantidad liberada no puede ser negativa."
            )

        if quantity_consumed + quantity_released > quantity_reserved:
            errors["quantity_consumed"] = (
                "La suma de cantidad consumida y liberada no puede superar "
                "la cantidad reservada."
            )
            errors["quantity_released"] = (
                "La suma de cantidad consumida y liberada no puede superar "
                "la cantidad reservada."
            )

        open_quantity = self._calculate_open_quantity(
            quantity_reserved=quantity_reserved,
            quantity_consumed=quantity_consumed,
            quantity_released=quantity_released,
        )

        if status == "active":
            if quantity_consumed > 0 and open_quantity > 0:
                errors["status"] = (
                    "Una reserva con consumo parcial debe tener estado "
                    "partially_consumed."
                )

        if status == "partially_consumed":
            if quantity_consumed <= 0:
                errors["status"] = (
                    "Una reserva parcialmente consumida debe tener "
                    "cantidad consumida mayor a 0."
                )

            if open_quantity <= 0:
                errors["status"] = (
                    "Una reserva parcialmente consumida debe conservar "
                    "cantidad abierta."
                )

        if status == "consumed":
            if open_quantity > 0:
                errors["status"] = (
                    "Una reserva consumida no puede tener cantidad abierta."
                )

            if quantity_consumed <= 0:
                errors["status"] = (
                    "Una reserva consumida debe tener cantidad consumida."
                )

        if status == "released":
            if open_quantity > 0:
                errors["status"] = (
                    "Una reserva liberada no puede tener cantidad abierta."
                )

            if quantity_released <= 0:
                errors["status"] = (
                    "Una reserva liberada debe tener cantidad liberada."
                )
        if status == "cancelled":
            if self.instance is None:
                errors["status"] = (
                    "No se puede crear una reserva directamente como cancelada."
                )

            elif open_quantity > 0:
                errors["status"] = (
                    "Para cancelar una reserva abierta usá la acción cancel. "
                    "No cambies el estado manualmente."
                )
                
        if status in self.OPEN_STATUSES and inventory:
            available_quantity = Decimal(
                str(getattr(inventory, "available_quantity", 0) or 0)
            )

            current_instance_open_quantity = Decimal("0")

            if (
                self.instance is not None
                and getattr(self.instance, "inventory_id", None) == inventory.id
            ):
                current_instance_open_quantity = self._get_instance_open_quantity()

            available_to_reserve = (
                available_quantity
                + current_instance_open_quantity
            )

            if open_quantity > available_to_reserve:
                errors["quantity_reserved"] = (
                    "No hay stock disponible suficiente para esta reserva. "
                    f"Disponible: {available_to_reserve}. "
                    f"Abierto solicitado: {open_quantity}."
                )

        if errors:
            raise serializers.ValidationError(errors)

        return attrs

class InventoryMovementSerializer(serializers.ModelSerializer):
    inventory_name = serializers.CharField(source="inventory.name", read_only=True)
    inventory_sku = serializers.CharField(source="inventory.sku", read_only=True)
    created_by_username = serializers.CharField(
        source="created_by.username",
        read_only=True,
    )
    inventory_category = serializers.CharField(
        source="inventory.category",
        read_only=True,
    )
    inventory_unit = serializers.CharField(
        source="inventory.unit",
        read_only=True,
    )
    production_job_label = serializers.SerializerMethodField()

    class Meta:
        model = InventoryMovement
        fields = (
            "id",
            "inventory",
            "inventory_name",
            "inventory_sku",
            "inventory_category",
            "inventory_unit",
            "order",
            "created_by",
            "created_by_username",
            "movement_type",
            "quantity",
            "unit_cost_snapshot",
            "idempotency_key",
            "reason",
            "production_job",
            "production_job_label",
            "production_failure",
            "inventory_batch",
            "reservation",
            "notes",
            "created_at",
        )

        read_only_fields = (
            "id",
            "inventory_name",
            "inventory_sku",
            "inventory_category",
            "inventory_unit",
            "created_by",
            "created_by_username",
            "unit_cost_snapshot",
            "production_job_label",
            "created_at",
        )

    def get_production_job_label(self, obj):
        if not obj.production_job:
            return None

        return str(obj.production_job)


class InventoryUsageLogSerializer(serializers.ModelSerializer):
    inventory_name = serializers.CharField(source="inventory.name", read_only=True)
    inventory_sku = serializers.CharField(source="inventory.sku", read_only=True)
    created_by_username = serializers.CharField(
        source="created_by.username",
        read_only=True,
    )
    printer_name = serializers.CharField(source="printer.name", read_only=True)

    class Meta:
        model = InventoryUsageLog
        fields = (
            "id",
            "inventory",
            "inventory_name",
            "inventory_sku",
            "production_job",
            "printer",
            "printer_name",
            "quantity_used",
            "life_used_quantity",
            "reason",
            "created_by",
            "created_by_username",
            "notes",
            "created_at",
        )

        read_only_fields = (
            "id",
            "inventory_name",
            "inventory_sku",
            "printer_name",
            "created_by",
            "created_by_username",
            "created_at",
        )


# ============================================================
# SERVICES
# ============================================================

class ServiceCatalogSerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceCatalog
        fields = (
            "id",
            "company",
            "name",
            "category",
            "description",
            "base_price",
            "hourly_price",
            "internal_cost",
            "estimated_minutes",
            "visible_in_quotes",
            "visible_in_ecommerce",
            "active",
            "notes",
            "created_at",
            "updated_at",
        )

        read_only_fields = (
            "id",
            "company",
            "created_at",
            "updated_at",
        )


# ============================================================
# PRODUCTS
# ============================================================

class ProductImageSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.display_name", read_only=True)

    class Meta:
        model = ProductImage
        fields = (
            "id",
            "product",
            "product_name",
            "image",
            "alt_text",
            "is_main",
            "visible_in_ecommerce",
            "position",
            "created_at",
        )

        read_only_fields = (
            "id",
            "product_name",
            "created_at",
        )


class ProductVariantSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.display_name", read_only=True)
    display_price = serializers.ReadOnlyField()
    display_ecommerce_price = serializers.ReadOnlyField()
    available_stock = serializers.ReadOnlyField()

    class Meta:
        model = ProductVariant
        fields = (
            "id",
            "product",
            "product_name",
            "name",
            "sku",
            "image",
            "base_sale_price",
            "ecommerce_price",
            "wholesale_price",
            "reseller_price",
            "estimated_cost",
            "estimated_weight_g",
            "estimated_print_time_minutes",
            "stock_managed",
            "current_stock",
            "reserved_stock",
            "available_stock",
            "display_price",
            "display_ecommerce_price",
            "active",
            "visible_in_ecommerce",
            "position",
            "notes",
            "created_at",
            "updated_at",
        )

        read_only_fields = (
            "id",
            "product_name",
            "available_stock",
            "display_price",
            "display_ecommerce_price",
            "current_stock",
            "reserved_stock",
            "created_at",
            "updated_at",
        )


class ProductFileSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.display_name", read_only=True)
    variant_name = serializers.CharField(source="variant.name", read_only=True)

    class Meta:
        model = ProductFile
        fields = (
            "id",
            "product",
            "product_name",
            "variant",
            "variant_name",
            "file",
            "file_type",
            "usage_type",
            "version",
            "active",
            "visible_for_production",
            "visible_for_client",
            "notes",
            "created_at",
        )

        read_only_fields = (
            "id",
            "product_name",
            "variant_name",
            "created_at",
        )


class ProductBOMItemSerializer(serializers.ModelSerializer):
    bom_name = serializers.CharField(source="bom.name", read_only=True)
    product_name = serializers.CharField(source="bom.product.display_name", read_only=True)
    variant_name = serializers.CharField(source="bom.variant.name", read_only=True)
    inventory_name = serializers.CharField(source="inventory.name", read_only=True)
    inventory_sku = serializers.CharField(source="inventory.sku", read_only=True)
    service_name = serializers.CharField(source="service.name", read_only=True)
    estimated_cost = serializers.ReadOnlyField()

    class Meta:
        model = ProductBOMItem
        fields = (
            "id",
            "bom",
            "bom_name",
            "product_name",
            "variant_name",
            "inventory",
            "inventory_name",
            "inventory_sku",
            "service",
            "service_name",
            "custom_name",
            "quantity",
            "unit",
            "waste_percent",
            "estimated_cost",
            "required",
            "replaceable",
            "notes",
        )

        read_only_fields = (
            "id",
            "bom_name",
            "product_name",
            "variant_name",
            "inventory_name",
            "inventory_sku",
            "service_name",
            "estimated_cost",
        )


class ProductBOMSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.display_name", read_only=True)
    variant_name = serializers.CharField(source="variant.name", read_only=True)
    total_inventory_cost_estimate = serializers.ReadOnlyField()
    items = ProductBOMItemSerializer(many=True, read_only=True)

    class Meta:
        model = ProductBOM
        fields = (
            "id",
            "product",
            "product_name",
            "variant",
            "variant_name",
            "name",
            "version",
            "is_default",
            "estimated_print_time_minutes",
            "estimated_postprocess_minutes",
            "waste_percent",
            "compatible_printers",
            "total_inventory_cost_estimate",
            "active",
            "notes",
            "items",
            "created_at",
            "updated_at",
        )

        read_only_fields = (
            "id",
            "product_name",
            "variant_name",
            "total_inventory_cost_estimate",
            "items",
            "created_at",
            "updated_at",
        )


class ProductStockSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.display_name", read_only=True)
    variant_name = serializers.CharField(source="variant.name", read_only=True)
    supplier_name = serializers.CharField(source="supplier.name", read_only=True)
    supplier_catalog_item_name = serializers.CharField(
        source="supplier_catalog_item.name",
        read_only=True,
    )
    available_quantity = serializers.ReadOnlyField()

    class Meta:
        model = ProductStock
        fields = (
            "id",
            "company",
            "product",
            "product_name",
            "variant",
            "variant_name",
            "source_type",
            "production_job",
            "source_order",
            "reserved_for_order",
            "supplier",
            "supplier_name",
            "supplier_catalog_item",
            "supplier_catalog_item_name",
            "location",
            "quantity",
            "reserved_quantity",
            "available_quantity",
            "unit_cost",
            "status",
            "notes",
            "created_at",
            "updated_at",
        )

        read_only_fields = (
            "id",
            "company",
            "product_name",
            "variant_name",
            "supplier_name",
            "supplier_catalog_item_name",
            "available_quantity",
            "created_at",
            "updated_at",
        )


class ProductSerializer(serializers.ModelSerializer):
    main_image = serializers.ImageField(
        required=False,
        allow_null=True,
    )

    display_name = serializers.ReadOnlyField()
    available_stock = serializers.ReadOnlyField()
    estimated_margin_percent = serializers.ReadOnlyField()
    can_publish_to_ecommerce = serializers.ReadOnlyField()

    images = ProductImageSerializer(many=True, read_only=True)
    variants = ProductVariantSerializer(many=True, read_only=True)
    boms = ProductBOMSerializer(many=True, read_only=True)
    stock_records = ProductStockSerializer(many=True, read_only=True)

    class Meta:
        model = Product
        fields = (
            "id",
            "company",
            "name",
            "public_name",
            "display_name",
            "sku",
            "slug",
            "category",
            "internal_description",
            "public_description",
            "main_image",
            "active",
            "visible_in_ecommerce",
            "ecommerce_status",
            "ecommerce_featured",
            "base_sale_price",
            "ecommerce_price",
            "wholesale_price",
            "reseller_price",
            "estimated_cost",
            "estimated_margin_percent",
            "production_mode",
            "made_to_order",
            "stock_managed",
            "current_stock",
            "reserved_stock",
            "available_stock",
            "minimum_stock",
            "estimated_weight_g",
            "estimated_print_time_minutes",
            "estimated_postprocess_minutes",
            "requires_design",
            "requires_postprocess",
            "requires_assembly",
            "requires_painting",
            "can_publish_to_ecommerce",
            "notes",
            "images",
            "variants",
            "boms",
            "stock_records",
            "created_at",
            "updated_at",
        )

        read_only_fields = (
            "id",
            "company",
            "display_name",
            "estimated_margin_percent",
            "current_stock",
            "reserved_stock",
            "available_stock",
            "can_publish_to_ecommerce",
            "images",
            "variants",
            "boms",
            "stock_records",
            "created_at",
            "updated_at",
        )

# ============================================================
# BUNDLES
# ============================================================

class ProductBundleItemSerializer(serializers.ModelSerializer):
    bundle_name = serializers.CharField(source="bundle.name", read_only=True)
    product_name = serializers.CharField(source="product.display_name", read_only=True)
    variant_name = serializers.CharField(source="variant.name", read_only=True)

    class Meta:
        model = ProductBundleItem
        fields = (
            "id",
            "bundle",
            "bundle_name",
            "product",
            "product_name",
            "variant",
            "variant_name",
            "quantity",
            "notes",
        )

        read_only_fields = (
            "id",
            "bundle_name",
            "product_name",
            "variant_name",
        )


class ProductBundleSerializer(serializers.ModelSerializer):
    items = ProductBundleItemSerializer(many=True, read_only=True)

    class Meta:
        model = ProductBundle
        fields = (
            "id",
            "company",
            "name",
            "description",
            "image",
            "base_sale_price",
            "ecommerce_price",
            "visible_in_ecommerce",
            "ecommerce_status",
            "active",
            "notes",
            "items",
            "created_at",
            "updated_at",
        )

        read_only_fields = (
            "id",
            "company",
            "items",
            "created_at",
            "updated_at",
        )


# ============================================================
# CLAIMS
# ============================================================

class InventoryClaimSerializer(serializers.ModelSerializer):
    supplier_name = serializers.CharField(source="supplier.name", read_only=True)
    client_name = serializers.SerializerMethodField()
    inventory_name = serializers.CharField(source="inventory.name", read_only=True)
    inventory_sku = serializers.CharField(source="inventory.sku", read_only=True)
    product_name = serializers.CharField(source="product.display_name", read_only=True)
    product_variant_name = serializers.CharField(
        source="product_variant.name",
        read_only=True,
    )
    created_by_username = serializers.CharField(
        source="created_by.username",
        read_only=True,
    )

    class Meta:
        model = InventoryClaim
        fields = (
            "id",
            "company",
            "claim_type",
            "status",
            "supplier",
            "supplier_name",
            "client",
            "client_name",
            "inventory",
            "inventory_name",
            "inventory_sku",
            "inventory_batch",
            "order",
            "product",
            "product_name",
            "product_variant",
            "product_variant_name",
            "production_job",
            "production_failure",
            "quantity_affected",
            "reason",
            "description",
            "estimated_cost",
            "resolution",
            "evidence_file",
            "created_by",
            "created_by_username",
            "opened_at",
            "closed_at",
            "notes",
        )

        read_only_fields = (
            "id",
            "company",
            "supplier_name",
            "client_name",
            "inventory_name",
            "inventory_sku",
            "product_name",
            "product_variant_name",
            "created_by",
            "created_by_username",
            "opened_at",
        )

    def get_client_name(self, obj):
        if not obj.client:
            return None

        if getattr(obj.client, "business_name", None):
            return obj.client.business_name

        first_name = getattr(obj.client, "first_name", "") or ""
        last_name = getattr(obj.client, "last_name", "") or ""

        full_name = f"{first_name} {last_name}".strip()

        return full_name or str(obj.client)


# ============================================================
# DASHBOARD / STATS
# ============================================================

class InventoryStatsSerializer(serializers.Serializer):
    total_items = serializers.IntegerField()
    materials = serializers.IntegerField()
    consumables = serializers.IntegerField()
    tools = serializers.IntegerField()
    spare_parts = serializers.IntegerField()
    packaging = serializers.IntegerField()
    assets = serializers.IntegerField()
    low_stock = serializers.IntegerField()
    out_of_stock = serializers.IntegerField()
    reserved_items = serializers.IntegerField()
    needs_replacement = serializers.IntegerField()
    inventory_value = serializers.DecimalField(max_digits=14, decimal_places=2)
    movements_this_month = serializers.IntegerField()


class InventoryConsumptionByCategorySerializer(serializers.Serializer):
    category = serializers.CharField()
    total_quantity = serializers.DecimalField(max_digits=14, decimal_places=2)


class ProductStatsSerializer(serializers.Serializer):
    total_products = serializers.IntegerField()
    active_products = serializers.IntegerField()
    ecommerce_ready = serializers.IntegerField()
    ecommerce_published = serializers.IntegerField()
    with_stock = serializers.IntegerField()
    low_stock = serializers.IntegerField()
    variants = serializers.IntegerField()
    boms = serializers.IntegerField()