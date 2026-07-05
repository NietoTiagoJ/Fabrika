from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.utils.text import slugify


# ============================================================
# CHOICES
# ============================================================

ITEM_KINDS = [
    ("material", "Material"),
    ("consumable", "Consumible"),
    ("tool", "Herramienta"),
    ("spare_part", "Repuesto"),
    ("packaging", "Packaging"),
    ("asset", "Activo físico"),
    ("other", "Otro"),
]

ITEM_CATEGORIES = [
    ("filament", "Filamento"),
    ("resin", "Resina"),
    ("packaging", "Packaging"),
    ("accessory", "Accesorio"),
    ("tool", "Herramienta"),
    ("spare_part", "Repuesto"),
    ("consumable", "Consumible"),
    ("paint", "Pintura"),
    ("chemical", "Químico"),
    ("hardware", "Ferretería"),
    ("other", "Otro"),
]

UNITS = [
    ("g", "Gramos"),
    ("kg", "Kilogramos"),
    ("unit", "Unidad"),
    ("ml", "Mililitros"),
    ("l", "Litros"),
    ("m", "Metros"),
    ("cm", "Centímetros"),
    ("hour", "Hora"),
    ("minute", "Minuto"),
]

CONDITION_STATUS = [
    ("available", "Disponible"),
    ("in_use", "En uso"),
    ("loaned", "Prestado"),
    ("damaged", "Dañado"),
    ("lost", "Perdido"),
    ("repair", "En reparación"),
    ("out_of_service", "Fuera de servicio"),
    ("discarded", "Descartado"),
]

CLAIM_STATUS = [
    ("none", "Sin reclamo"),
    ("requested", "Reclamo solicitado"),
    ("approved", "Reclamo aprobado"),
    ("rejected", "Reclamo rechazado"),
    ("refunded", "Reembolsado"),
    ("replaced", "Reemplazado"),
    ("closed", "Cerrado"),
]

MOVEMENT_TYPES = [
    ("entry", "Ingreso"),
    ("consumption", "Consumo"),
    ("adjustment", "Ajuste"),
    ("loss", "Merma"),
    ("damage", "Daño"),
    ("loan", "Préstamo"),
    ("return", "Devolución"),
    ("claim", "Reclamo"),
    ("refund", "Reembolso"),
    ("transfer", "Transferencia"),
    ("reservation", "Reserva informativa"),
    ("release", "Liberación informativa"),
]

RESERVATION_STATUS = [
    ("active", "Activa"),
    ("partially_consumed", "Parcialmente consumida"),
    ("consumed", "Consumida"),
    ("released", "Liberada"),
    ("cancelled", "Cancelada"),
]

USEFUL_LIFE_UNITS = [
    ("hours", "Horas"),
    ("uses", "Usos"),
    ("prints", "Impresiones"),
    ("days", "Días"),
    ("units", "Unidades"),
]

ECOMMERCE_STATUS = [
    ("draft", "Borrador"),
    ("published", "Publicado"),
    ("hidden", "Oculto"),
    ("archived", "Archivado"),
]

PRODUCTION_MODES = [
    ("made_to_order", "Fabricado bajo pedido"),
    ("stock_product", "Producto con stock"),
    ("custom_product", "Producto personalizado"),
    ("external_product", "Producto comprado / revendido"),
    ("digital_file", "Archivo digital"),
]

PRODUCT_FILE_TYPES = [
    ("stl", "STL"),
    ("3mf", "3MF"),
    ("gcode", "GCODE"),
    ("pdf", "PDF"),
    ("image", "Imagen"),
    ("reference", "Referencia"),
    ("editable", "Editable"),
    ("manual", "Manual / instrucciones"),
    ("other", "Otro"),
]

PRODUCT_FILE_USES = [
    ("production", "Producción"),
    ("reference", "Referencia"),
    ("client", "Cliente"),
    ("design", "Diseño"),
    ("instructions", "Instrucciones"),
    ("quality", "Calidad"),
    ("other", "Otro"),
]

SERVICE_CATEGORIES = [
    ("design", "Diseño"),
    ("modeling", "Modelado"),
    ("scan", "Escaneo"),
    ("postprocess", "Postproceso"),
    ("paint", "Pintura"),
    ("assembly", "Armado"),
    ("repair", "Reparación"),
    ("urgent", "Urgencia"),
    ("packaging", "Packaging especial"),
    ("consulting", "Asesoría"),
    ("other", "Otro"),
]

CLAIM_TYPES = [
    ("supplier_claim", "Reclamo a proveedor"),
    ("client_claim", "Reclamo de cliente"),
    ("internal_claim", "Reclamo interno"),
]

CLAIM_RESULT_STATUS = [
    ("open", "Abierto"),
    ("requested", "Solicitado"),
    ("in_review", "En revisión"),
    ("approved", "Aprobado"),
    ("rejected", "Rechazado"),
    ("refunded", "Reembolsado"),
    ("replaced", "Reemplazado"),
    ("resolved", "Resuelto"),
    ("closed", "Cerrado"),
]

PRODUCT_STOCK_SOURCE_TYPES = [
    ("production", "Producción"),
    ("purchase", "Compra a proveedor"),
    ("manual", "Carga manual"),
    ("return", "Devolución"),
    ("adjustment", "Ajuste"),
]

PRODUCT_STOCK_STATUS = [
    ("available", "Disponible"),
    ("reserved", "Reservado"),
    ("sold", "Vendido"),
    ("damaged", "Dañado"),
    ("returned", "Devuelto"),
    ("discarded", "Descartado"),
]


# ============================================================
# SUPPLIERS
# ============================================================

class Supplier(models.Model):
    """
    Proveedor real.
    Sirve para compras, precios, lotes, reclamos y reposición.
    """

    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="suppliers",
    )

    name = models.CharField(max_length=150)

    cuit = models.CharField(
        max_length=30,
        blank=True,
    )

    contact_name = models.CharField(
        max_length=120,
        blank=True,
    )

    phone = models.CharField(
        max_length=60,
        blank=True,
    )

    email = models.EmailField(
        blank=True,
    )

    address = models.CharField(
        max_length=180,
        blank=True,
    )

    notes = models.TextField(blank=True)

    active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["company", "name"],
                name="unique_supplier_name_per_company",
            ),
        ]

    def __str__(self):
        return self.name


# ============================================================
# INVENTORY ITEM
# ============================================================

class Inventory(models.Model):
    """
    Ítem físico del inventario.

    Ejemplos:
    - PLA blanco
    - Resina gris
    - Boquilla 0.4
    - Alcohol isopropílico
    - Caja de packaging
    - Herramienta
    - Repuesto
    """

    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="inventory_items",
    )

    sku = models.CharField(
        max_length=80,
        blank=True,
        help_text="Código interno opcional del ítem.",
    )

    serial_number = models.CharField(
        max_length=100,
        blank=True,
        help_text="Número de serie opcional para activos físicos.",
    )

    name = models.CharField(max_length=150)

    description = models.TextField(blank=True)

    image = models.ImageField(
        upload_to="inventory/",
        null=True,
        blank=True,
    )

    item_kind = models.CharField(
        max_length=30,
        choices=ITEM_KINDS,
        default="material",
    )

    category = models.CharField(
        max_length=30,
        choices=ITEM_CATEGORIES,
        default="filament",
    )

    unit = models.CharField(
        max_length=20,
        choices=UNITS,
        default="unit",
    )

    brand = models.CharField(max_length=100, blank=True)
    color = models.CharField(max_length=80, blank=True)

    supplier = models.CharField(
        max_length=150,
        blank=True,
        help_text="Texto libre para compatibilidad con datos existentes.",
    )

    supplier_ref = models.ForeignKey(
        Supplier,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="inventory_items",
        help_text="Proveedor vinculado real.",
    )

    purchase_date = models.DateField(
        null=True,
        blank=True,
    )

    location = models.CharField(
        max_length=120,
        blank=True,
        help_text="Ubicación física: estante, caja, depósito, etc.",
    )

    initial_quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
    )

    current_quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
    )

    reserved_quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        help_text="Cantidad reservada para pedidos o producción.",
    )

    low_stock_alert = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
    )

    minimum_purchase_quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        help_text="Cantidad mínima que normalmente se compra.",
    )

    reorder_quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        help_text="Cantidad sugerida para reponer stock.",
    )

    purchase_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    cost_per_unit = models.DecimalField(
        max_digits=12,
        decimal_places=4,
        default=0,
    )

    replacement_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
        help_text="Costo actual estimado para reponer este ítem.",
    )

    condition_status = models.CharField(
        max_length=30,
        choices=CONDITION_STATUS,
        default="available",
    )

    claim_status = models.CharField(
        max_length=30,
        choices=CLAIM_STATUS,
        default="none",
        help_text="Estado rápido. Para reclamos reales usar InventoryClaim.",
    )

    useful_life_quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        help_text="Vida útil estimada total.",
    )

    useful_life_unit = models.CharField(
        max_length=20,
        choices=USEFUL_LIFE_UNITS,
        blank=True,
    )

    used_life_quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        help_text="Vida útil ya consumida.",
    )

    last_replacement_date = models.DateField(
        null=True,
        blank=True,
    )

    notes = models.TextField(blank=True)

    active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["company", "sku"],
                condition=~models.Q(sku=""),
                name="unique_inventory_sku_per_company",
            ),
        ]

    @property
    def available_quantity(self):
        available = self.current_quantity - self.reserved_quantity
        return available if available > 0 else Decimal("0")

    @property
    def stock_status(self):
        if not self.active:
            return "inactive"

        if self.available_quantity <= 0:
            return "out_of_stock"

        if self.low_stock_alert and self.available_quantity <= self.low_stock_alert:
            return "low_stock"

        return "available_stock"

    @property
    def stock_status_label(self):
        labels = {
            "inactive": "Inactivo",
            "out_of_stock": "Agotado",
            "low_stock": "Bajo stock",
            "available_stock": "Stock disponible",
        }
        return labels.get(self.stock_status, "Sin estado")

    @property
    def inventory_value(self):
        return self.current_quantity * self.cost_per_unit

    @property
    def useful_life_percent(self):
        if not self.useful_life_quantity:
            return Decimal("0")

        return min(
            Decimal("100"),
            (self.used_life_quantity / self.useful_life_quantity) * Decimal("100"),
        )

    @property
    def useful_life_remaining(self):
        remaining = self.useful_life_quantity - self.used_life_quantity
        return remaining if remaining > 0 else Decimal("0")

    @property
    def needs_replacement(self):
        if self.stock_status in ["out_of_stock", "low_stock"]:
            return True

        if self.useful_life_quantity and self.useful_life_percent >= Decimal("80"):
            return True

        return False

    @property
    def total_movements(self):
        return self.movements.count()

    @property
    def last_movement_date(self):
        movement = self.movements.order_by("-created_at").first()
        return movement.created_at if movement else None

    def calculate_stock_from_movements(self):
        stock = self.initial_quantity or Decimal("0")

        for movement in self.movements.all().order_by("created_at", "id"):
            quantity = movement.quantity or Decimal("0")

            if movement.movement_type in ["entry", "return", "refund"]:
                stock += quantity

            elif movement.movement_type in [
                "consumption",
                "loss",
                "damage",
                "loan",
            ]:
                stock -= quantity

            elif movement.movement_type == "adjustment":
                stock = quantity

            elif movement.movement_type in [
                "claim",
                "transfer",
                "reservation",
                "release",
            ]:
                pass

        return stock

    def recalculate_stock(self, save=True):
        new_stock = self.calculate_stock_from_movements()

        if new_stock < 0:
            raise ValidationError(
                "El movimiento deja el stock en negativo. Revisá la cantidad."
            )

        self.current_quantity = new_stock

        if save:
            self.save(update_fields=["current_quantity", "updated_at"])

        return self.current_quantity

    def calculate_reserved_quantity(self):
        reserved = Decimal("0")

        reservations = self.reservations.filter(
            status__in=["active", "partially_consumed"]
        )

        for reservation in reservations:
            open_quantity = reservation.open_quantity

            if open_quantity > 0:
                reserved += open_quantity

        return reserved

    def recalculate_reserved_quantity(self, save=True):
        self.reserved_quantity = self.calculate_reserved_quantity()

        if save:
            self.save(update_fields=["reserved_quantity", "updated_at"])

        return self.reserved_quantity

    def save(self, *args, **kwargs):
        if self.initial_quantity and self.purchase_cost:
            self.cost_per_unit = self.purchase_cost / self.initial_quantity

        if not self.replacement_cost and self.purchase_cost:
            self.replacement_cost = self.purchase_cost

        super().save(*args, **kwargs)

    def __str__(self):
        extra = self.color or self.brand or self.sku
        return f"{self.name} - {extra}" if extra else self.name


# ============================================================
# SUPPLIER CATALOG
# ============================================================

class SupplierCatalogItem(models.Model):
    """
    Catálogo propio del proveedor.
    Sirve para comprar rápido y comparar precios.
    """

    supplier = models.ForeignKey(
        Supplier,
        on_delete=models.CASCADE,
        related_name="catalog_items",
    )

    inventory = models.ForeignKey(
        Inventory,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="supplier_catalog_items",
    )

    name = models.CharField(max_length=150)

    supplier_sku = models.CharField(
        max_length=100,
        blank=True,
    )

    category = models.CharField(
        max_length=30,
        choices=ITEM_CATEGORIES,
        default="other",
    )

    brand = models.CharField(max_length=100, blank=True)
    color = models.CharField(max_length=80, blank=True)

    unit = models.CharField(
        max_length=20,
        choices=UNITS,
        default="unit",
    )

    quantity_per_purchase_unit = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=1,
    )

    current_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    currency = models.CharField(
        max_length=10,
        default="ARS",
    )

    minimum_purchase_quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=1,
    )

    estimated_delivery_days = models.PositiveIntegerField(default=0)

    last_price_update = models.DateField(
        null=True,
        blank=True,
    )

    active = models.BooleanField(default=True)

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["supplier__name", "name"]
        constraints = [
            models.UniqueConstraint(
                fields=["supplier", "supplier_sku"],
                condition=~models.Q(supplier_sku=""),
                name="unique_supplier_catalog_sku_per_supplier",
            ),
        ]

    def __str__(self):
        return f"{self.supplier} - {self.name}"


class SupplierPriceHistory(models.Model):
    """
    Historial de precios de productos de proveedor.
    """

    supplier_catalog_item = models.ForeignKey(
        SupplierCatalogItem,
        on_delete=models.CASCADE,
        related_name="price_history",
    )

    previous_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    new_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
    )

    currency = models.CharField(
        max_length=10,
        default="ARS",
    )

    source = models.CharField(
        max_length=40,
        default="manual",
        help_text="manual / comprobante / importación / otro",
    )

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.supplier_catalog_item} - {self.new_price}"


# ============================================================
# INVENTORY BATCHES / PURCHASE LOTS
# ============================================================

class InventoryBatch(models.Model):
    """
    Compra o lote recibido de un ítem físico.
    """

    inventory = models.ForeignKey(
        Inventory,
        on_delete=models.CASCADE,
        related_name="batches",
    )

    supplier = models.ForeignKey(
        Supplier,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="inventory_batches",
    )

    supplier_catalog_item = models.ForeignKey(
        SupplierCatalogItem,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="inventory_batches",
    )

    purchase_date = models.DateField(
        null=True,
        blank=True,
    )

    quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
    )

    unit_cost = models.DecimalField(
        max_digits=12,
        decimal_places=4,
        default=0,
    )

    total_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    lot_code = models.CharField(
        max_length=120,
        blank=True,
    )

    invoice_number = models.CharField(
        max_length=120,
        blank=True,
    )

    receipt_file = models.FileField(
        upload_to="inventory/receipts/",
        null=True,
        blank=True,
    )

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-purchase_date", "-created_at"]

    def clean(self):
        if self.quantity <= 0:
            raise ValidationError(
                {"quantity": "La cantidad debe ser mayor a cero."}
            )

    def save(self, *args, **kwargs):
        self.full_clean()

        if self.quantity and self.unit_cost and not self.total_cost:
            self.total_cost = self.quantity * self.unit_cost

        if self.quantity and self.total_cost and not self.unit_cost:
            self.unit_cost = self.total_cost / self.quantity

        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.inventory} - {self.quantity} {self.inventory.unit}"


# ============================================================
# INVENTORY RESERVATIONS
# ============================================================

class InventoryReservation(models.Model):
    """
    Reserva de material o ítem para pedido/producción.
    No descuenta stock real hasta que se registra InventoryMovement.
    """

    inventory = models.ForeignKey(
        Inventory,
        on_delete=models.CASCADE,
        related_name="reservations",
    )

    order = models.ForeignKey(
        "orders.Order",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="inventory_reservations",
    )

    production_job = models.ForeignKey(
        "production.ProductionJob",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="inventory_reservations",
    )

    quantity_reserved = models.DecimalField(
        max_digits=10,
        decimal_places=2,
    )

    quantity_consumed = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
    )

    quantity_released = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
    )

    status = models.CharField(
        max_length=30,
        choices=RESERVATION_STATUS,
        default="active",
    )

    reserved_at = models.DateTimeField(auto_now_add=True)

    consumed_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    released_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["-reserved_at"]

    @property
    def open_quantity(self):
        open_quantity = (
            self.quantity_reserved -
            self.quantity_consumed -
            self.quantity_released
        )

        return open_quantity if open_quantity > 0 else Decimal("0")

    def clean(self):
        if self.quantity_reserved <= 0:
            raise ValidationError(
                {"quantity_reserved": "La cantidad reservada debe ser mayor a cero."}
            )

        if self.quantity_consumed < 0 or self.quantity_released < 0:
            raise ValidationError(
                "Las cantidades consumidas o liberadas no pueden ser negativas."
            )

        if self.quantity_consumed + self.quantity_released > self.quantity_reserved:
            raise ValidationError(
                "La suma consumida/liberada no puede superar la cantidad reservada."
            )

        if self.quantity_reserved > self.inventory.available_quantity and self.status == "active":
            raise ValidationError(
                "No hay stock disponible suficiente para esta reserva."
            )

    def save(self, *args, **kwargs):
        self.full_clean()

        if self.quantity_consumed > 0 and self.open_quantity > 0:
            self.status = "partially_consumed"

        if self.quantity_consumed >= self.quantity_reserved:
            self.status = "consumed"

        if self.quantity_released >= self.quantity_reserved:
            self.status = "released"

        super().save(*args, **kwargs)
        self.inventory.recalculate_reserved_quantity(save=True)

    def delete(self, *args, **kwargs):
        inventory = self.inventory
        result = super().delete(*args, **kwargs)
        inventory.recalculate_reserved_quantity(save=True)
        return result

    def __str__(self):
        return f"{self.inventory} - reservado {self.quantity_reserved}"


# ============================================================
# INVENTORY MOVEMENTS
# ============================================================

class InventoryMovement(models.Model):
    """
    Movimiento real de stock.
    """

    inventory = models.ForeignKey(
        Inventory,
        on_delete=models.CASCADE,
        related_name="movements",
    )

    order = models.ForeignKey(
        "orders.Order",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="inventory_movements",
    )

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="inventory_movements",
    )

    movement_type = models.CharField(
        max_length=30,
        choices=MOVEMENT_TYPES,
    )

    quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
    )

    unit_cost_snapshot = models.DecimalField(
        max_digits=12,
        decimal_places=4,
        default=0,
    )

    idempotency_key = models.CharField(
        max_length=120,
        blank=True,
        null=True,
        help_text="Clave opcional para evitar movimientos duplicados.",
    )

    reason = models.CharField(
        max_length=150,
        blank=True,
    )

    production_job = models.ForeignKey(
        "production.ProductionJob",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="inventory_movements",
    )

    production_failure = models.ForeignKey(
        "production.ProductionFailure",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="inventory_movements",
    )

    inventory_batch = models.ForeignKey(
        InventoryBatch,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="movements",
    )

    reservation = models.ForeignKey(
        InventoryReservation,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="movements",
    )

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["inventory", "idempotency_key"],
                condition=models.Q(idempotency_key__isnull=False),
                name="unique_inventory_movement_idempotency_key",
            ),
        ]

    def clean(self):
        if self.quantity <= 0:
            raise ValidationError(
                {"quantity": "La cantidad debe ser mayor a cero."}
            )

    def save(self, *args, **kwargs):
        self.full_clean()

        if not self.unit_cost_snapshot and self.inventory_id:
            self.unit_cost_snapshot = self.inventory.cost_per_unit

        super().save(*args, **kwargs)

        self.inventory.recalculate_stock(save=True)
        self.inventory.recalculate_reserved_quantity(save=True)

    def delete(self, *args, **kwargs):
        inventory = self.inventory
        result = super().delete(*args, **kwargs)

        inventory.recalculate_stock(save=True)
        inventory.recalculate_reserved_quantity(save=True)

        return result

    def __str__(self):
        return f"{self.inventory} - {self.movement_type} - {self.quantity}"


# ============================================================
# INVENTORY USAGE / TOOL LIFE
# ============================================================

class InventoryUsageLog(models.Model):
    """
    Registro de uso o desgaste.
    Sirve para herramientas/consumibles que no siempre bajan stock,
    pero sí acumulan vida útil.
    """

    inventory = models.ForeignKey(
        Inventory,
        on_delete=models.CASCADE,
        related_name="usage_logs",
    )

    production_job = models.ForeignKey(
        "production.ProductionJob",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="inventory_usage_logs",
    )

    printer = models.ForeignKey(
        "printers.Printer",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="inventory_usage_logs",
    )

    quantity_used = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
    )

    life_used_quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
    )

    reason = models.CharField(
        max_length=150,
        blank=True,
    )

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="inventory_usage_logs",
    )

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def apply_life_usage(self, save=True):
        self.inventory.used_life_quantity += self.life_used_quantity

        if save:
            self.inventory.save(update_fields=["used_life_quantity", "updated_at"])

        return self.inventory.used_life_quantity

    def __str__(self):
        return f"{self.inventory} - uso {self.life_used_quantity}"


# ============================================================
# SERVICES CATALOG
# ============================================================

class ServiceCatalog(models.Model):
    """
    Servicio vendible o interno.
    Ejemplos: diseño, modelado, pintura, armado, postproceso, urgencia.
    """

    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="service_catalog",
    )

    name = models.CharField(max_length=150)

    category = models.CharField(
        max_length=30,
        choices=SERVICE_CATEGORIES,
        default="other",
    )

    description = models.TextField(blank=True)

    base_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    hourly_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    internal_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    estimated_minutes = models.PositiveIntegerField(default=0)

    visible_in_quotes = models.BooleanField(default=True)
    visible_in_ecommerce = models.BooleanField(default=False)

    active = models.BooleanField(default=True)

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["company", "name"],
                name="unique_service_catalog_name_per_company",
            ),
        ]

    def __str__(self):
        return self.name


# ============================================================
# PRODUCTS
# ============================================================

class Product(models.Model):
    """
    Producto de catálogo interno.

    Regla:
    - active controla si se usa dentro del sistema.
    - visible_in_ecommerce + ecommerce_status controlan si aparece online.

    Todo producto debe tener foto principal, esté o no en e-commerce.
    """

    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="products",
    )

    name = models.CharField(
        max_length=160,
        help_text="Nombre interno.",
    )

    public_name = models.CharField(
        max_length=160,
        blank=True,
        help_text="Nombre visible para cliente/e-commerce.",
    )

    sku = models.CharField(
        max_length=80,
        blank=True,
    )

    slug = models.SlugField(
        max_length=180,
        blank=True,
    )

    category = models.CharField(
        max_length=100,
        blank=True,
    )

    internal_description = models.TextField(blank=True)
    public_description = models.TextField(blank=True)

    main_image = models.ImageField(
        upload_to="inventory/products/",
        blank=True,
        null=True,
        verbose_name="Foto principal",
        help_text="Foto principal del producto. Obligatoria solo para publicar en e-commerce.",
    )

    active = models.BooleanField(default=True)

    visible_in_ecommerce = models.BooleanField(default=False)

    ecommerce_status = models.CharField(
        max_length=30,
        choices=ECOMMERCE_STATUS,
        default="draft",
    )

    ecommerce_featured = models.BooleanField(default=False)

    base_sale_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    ecommerce_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    wholesale_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    reseller_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    estimated_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    production_mode = models.CharField(
        max_length=30,
        choices=PRODUCTION_MODES,
        default="made_to_order",
    )

    made_to_order = models.BooleanField(default=True)
    stock_managed = models.BooleanField(default=False)

    current_stock = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
    )

    reserved_stock = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
    )

    minimum_stock = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
    )

    estimated_weight_g = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
    )

    estimated_print_time_minutes = models.PositiveIntegerField(default=0)
    estimated_postprocess_minutes = models.PositiveIntegerField(default=0)

    requires_design = models.BooleanField(default=False)
    requires_postprocess = models.BooleanField(default=False)
    requires_assembly = models.BooleanField(default=False)
    requires_painting = models.BooleanField(default=False)

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["company", "sku"],
                condition=~models.Q(sku=""),
                name="unique_product_sku_per_company",
            ),
            models.UniqueConstraint(
                fields=["company", "slug"],
                condition=~models.Q(slug=""),
                name="unique_product_slug_per_company",
            ),
        ]

    @property
    def display_name(self):
        return self.public_name or self.name

    @property
    def available_stock(self):
        available = self.current_stock - self.reserved_stock
        return available if available > 0 else Decimal("0")

    @property
    def estimated_margin_percent(self):
        price = self.base_sale_price or self.ecommerce_price

        if not price:
            return Decimal("0")

        return ((price - self.estimated_cost) / price) * Decimal("100")

    @property
    def can_publish_to_ecommerce(self):
        return (
            self.active and
            self.visible_in_ecommerce and
            self.ecommerce_status == "published" and
            bool(self.main_image) and
            bool(self.public_name) and
            bool(self.public_description) and
            bool(self.slug) and
            self.ecommerce_price > 0
        )

    def clean(self):
        if self.ecommerce_status == "published":
            errors = {}

            if not self.active:
                errors["active"] = "El producto debe estar activo para publicarse."

            if not self.visible_in_ecommerce:
                errors["visible_in_ecommerce"] = (
                    "Debe estar visible en e-commerce para publicarse."
                )

            if not self.public_name:
                errors["public_name"] = "El nombre público es obligatorio."

            if not self.public_description:
                errors["public_description"] = "La descripción pública es obligatoria."

            if not self.slug:
                errors["slug"] = "El slug es obligatorio."

            if not self.main_image:
                errors["main_image"] = "La imagen principal es obligatoria."

            if self.ecommerce_price <= 0:
                errors["ecommerce_price"] = "El precio e-commerce debe ser mayor a cero."

            if errors:
                raise ValidationError(errors)

    def recalculate_stock(self, save=True):
        stock_records = self.stock_records.filter(
            status__in=["available", "reserved"]
        )

        current = Decimal("0")
        reserved = Decimal("0")

        for record in stock_records:
            current += record.quantity
            reserved += record.reserved_quantity

        self.current_stock = current
        self.reserved_stock = reserved

        if save:
            self.save(update_fields=["current_stock", "reserved_stock", "updated_at"])

        return self.current_stock

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.public_name or self.name)

        self.full_clean()
        super().save(*args, **kwargs)

    def __str__(self):
        return self.display_name


class ProductImage(models.Model):
    """
    Fotos comerciales adicionales del producto.
    """

    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name="images",
    )

    image = models.ImageField(upload_to="products/gallery/")

    alt_text = models.CharField(
        max_length=160,
        blank=True,
    )

    is_main = models.BooleanField(default=False)
    visible_in_ecommerce = models.BooleanField(default=True)

    position = models.PositiveIntegerField(default=0)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["position", "id"]

    def __str__(self):
        return f"{self.product} - imagen {self.position}"


class ProductVariant(models.Model):
    """
    Variante vendible del producto.
    Ejemplos: color, tamaño, pack x10, pack x50, con nombre, sin nombre.
    """

    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name="variants",
    )

    name = models.CharField(max_length=150)

    sku = models.CharField(
        max_length=80,
        blank=True,
    )

    image = models.ImageField(
        upload_to="products/variants/",
        null=True,
        blank=True,
    )

    base_sale_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    ecommerce_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    wholesale_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    reseller_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    estimated_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    estimated_weight_g = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
    )

    estimated_print_time_minutes = models.PositiveIntegerField(default=0)

    stock_managed = models.BooleanField(default=False)

    current_stock = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
    )

    reserved_stock = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
    )

    active = models.BooleanField(default=True)
    visible_in_ecommerce = models.BooleanField(default=False)

    position = models.PositiveIntegerField(default=0)

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["position", "name"]
        constraints = [
            models.UniqueConstraint(
                fields=["product", "sku"],
                condition=~models.Q(sku=""),
                name="unique_product_variant_sku_per_product",
            ),
        ]

    @property
    def display_price(self):
        return self.base_sale_price or self.product.base_sale_price

    @property
    def display_ecommerce_price(self):
        return self.ecommerce_price or self.product.ecommerce_price

    @property
    def available_stock(self):
        available = self.current_stock - self.reserved_stock
        return available if available > 0 else Decimal("0")

    def recalculate_stock(self, save=True):
        stock_records = self.stock_records.filter(
            status__in=["available", "reserved"]
        )

        current = Decimal("0")
        reserved = Decimal("0")

        for record in stock_records:
            current += record.quantity
            reserved += record.reserved_quantity

        self.current_stock = current
        self.reserved_stock = reserved

        if save:
            self.save(update_fields=["current_stock", "reserved_stock", "updated_at"])

        return self.current_stock

    def __str__(self):
        return f"{self.product} - {self.name}"


class ProductFile(models.Model):
    """
    Relación entre producto/variante y un archivo de filesManager.
    No duplica almacenamiento.
    """

    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name="product_files",
    )

    variant = models.ForeignKey(
        ProductVariant,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="product_files",
    )

    file = models.ForeignKey(
        "filesmanager.FileLibrary",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="product_links",
    )

    file_type = models.CharField(
        max_length=30,
        choices=PRODUCT_FILE_TYPES,
        default="other",
    )

    usage_type = models.CharField(
        max_length=30,
        choices=PRODUCT_FILE_USES,
        default="production",
    )

    version = models.CharField(
        max_length=40,
        blank=True,
    )

    active = models.BooleanField(default=True)

    visible_for_production = models.BooleanField(default=True)
    visible_for_client = models.BooleanField(default=False)

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["product", "variant", "file_type", "version"]

    def __str__(self):
        variant = f" - {self.variant}" if self.variant else ""
        return f"{self.product}{variant} - {self.file_type}"


# ============================================================
# PRODUCT BOM / RECIPE
# ============================================================

class ProductBOM(models.Model):
    """
    Receta productiva del producto o variante.
    """

    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name="boms",
    )

    variant = models.ForeignKey(
        ProductVariant,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="boms",
    )

    name = models.CharField(
        max_length=150,
        default="Receta principal",
    )

    version = models.CharField(
        max_length=40,
        default="1.0",
    )

    is_default = models.BooleanField(default=True)

    estimated_print_time_minutes = models.PositiveIntegerField(default=0)
    estimated_postprocess_minutes = models.PositiveIntegerField(default=0)

    waste_percent = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=0,
    )

    compatible_printers = models.ManyToManyField(
        "printers.Printer",
        blank=True,
        related_name="compatible_product_boms",
    )

    active = models.BooleanField(default=True)

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["product", "variant", "-is_default", "version"]

    def clean(self):
        if self.variant and self.variant.product_id != self.product_id:
            raise ValidationError(
                {"variant": "La variante debe pertenecer al producto seleccionado."}
            )

    @property
    def total_inventory_cost_estimate(self):
        total = Decimal("0")

        for item in self.items.all():
            total += item.estimated_cost

        return total

    def __str__(self):
        if self.variant:
            return f"{self.product} - {self.variant} - {self.version}"

        return f"{self.product} - {self.version}"


class ProductBOMItem(models.Model):
    """
    Línea de receta.
    Puede ser material/ítem de inventario o servicio.
    """

    bom = models.ForeignKey(
        ProductBOM,
        on_delete=models.CASCADE,
        related_name="items",
    )

    inventory = models.ForeignKey(
        Inventory,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="bom_items",
    )

    service = models.ForeignKey(
        ServiceCatalog,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="bom_items",
    )

    custom_name = models.CharField(
        max_length=150,
        blank=True,
        help_text="Nombre manual para ítems todavía no cargados.",
    )

    quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=1,
    )

    unit = models.CharField(
        max_length=20,
        choices=UNITS,
        default="unit",
    )

    waste_percent = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=0,
    )

    required = models.BooleanField(default=True)
    replaceable = models.BooleanField(default=False)

    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["id"]

    @property
    def estimated_cost(self):
        quantity_with_waste = self.quantity

        if self.waste_percent:
            quantity_with_waste += self.quantity * (self.waste_percent / Decimal("100"))

        if self.inventory:
            return quantity_with_waste * self.inventory.cost_per_unit

        if self.service:
            if self.service.hourly_price and self.service.estimated_minutes:
                hours = Decimal(self.service.estimated_minutes) / Decimal("60")
                return self.service.base_price + (self.service.hourly_price * hours)

            return self.service.base_price or self.service.internal_cost

        return Decimal("0")

    def clean(self):
        if not self.inventory and not self.service and not self.custom_name:
            raise ValidationError(
                "La línea de BOM debe tener inventory, service o custom_name."
            )

        if self.inventory and self.service:
            raise ValidationError(
                "La línea de BOM no puede tener inventory y service al mismo tiempo."
            )

        if self.quantity <= 0:
            raise ValidationError(
                {"quantity": "La cantidad debe ser mayor a cero."}
            )

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)

    def __str__(self):
        target = self.inventory or self.service or self.custom_name
        return f"{self.bom} - {target}"


# ============================================================
# PRODUCT STOCK
# ============================================================

class ProductStock(models.Model):
    """
    Stock físico de producto terminado.

    Se puede originar por:
    - producción terminada
    - compra a proveedor
    - carga manual
    - devolución
    - ajuste
    """

    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="product_stock_records",
    )

    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name="stock_records",
    )

    variant = models.ForeignKey(
        ProductVariant,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="stock_records",
    )

    source_type = models.CharField(
        max_length=30,
        choices=PRODUCT_STOCK_SOURCE_TYPES,
        default="manual",
    )

    production_job = models.ForeignKey(
        "production.ProductionJob",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="product_stock_records",
    )

    source_order = models.ForeignKey(
        "orders.Order",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_product_stock_records",
        help_text="Pedido relacionado al origen, si aplica.",
    )

    reserved_for_order = models.ForeignKey(
        "orders.Order",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reserved_product_stock_records",
    )

    supplier = models.ForeignKey(
        Supplier,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="product_stock_records",
    )

    supplier_catalog_item = models.ForeignKey(
        SupplierCatalogItem,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="product_stock_records",
    )

    location = models.CharField(
        max_length=120,
        blank=True,
    )

    quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
    )

    reserved_quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
    )

    unit_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    status = models.CharField(
        max_length=30,
        choices=PRODUCT_STOCK_STATUS,
        default="available",
    )

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["product", "variant", "-created_at"]

    @property
    def available_quantity(self):
        available = self.quantity - self.reserved_quantity
        return available if available > 0 else Decimal("0")

    def clean(self):
        if self.variant and self.variant.product_id != self.product_id:
            raise ValidationError(
                {"variant": "La variante debe pertenecer al producto seleccionado."}
            )

        if self.quantity < 0:
            raise ValidationError(
                {"quantity": "La cantidad no puede ser negativa."}
            )

        if self.reserved_quantity < 0:
            raise ValidationError(
                {"reserved_quantity": "La cantidad reservada no puede ser negativa."}
            )

        if self.reserved_quantity > self.quantity:
            raise ValidationError(
                "La cantidad reservada no puede superar la cantidad total."
            )

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)

        self.product.recalculate_stock(save=True)

        if self.variant:
            self.variant.recalculate_stock(save=True)

    def delete(self, *args, **kwargs):
        product = self.product
        variant = self.variant

        result = super().delete(*args, **kwargs)

        product.recalculate_stock(save=True)

        if variant:
            variant.recalculate_stock(save=True)

        return result

    def __str__(self):
        variant = f" - {self.variant.name}" if self.variant else ""
        return f"{self.product}{variant} - {self.quantity}"


# ============================================================
# PRODUCT BUNDLES
# ============================================================

class ProductBundle(models.Model):
    """
    Combo o kit vendible.
    """

    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="product_bundles",
    )

    name = models.CharField(max_length=160)

    description = models.TextField(blank=True)

    image = models.ImageField(
        upload_to="products/bundles/",
        null=True,
        blank=True,
    )

    base_sale_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    ecommerce_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    visible_in_ecommerce = models.BooleanField(default=False)
    ecommerce_status = models.CharField(
        max_length=30,
        choices=ECOMMERCE_STATUS,
        default="draft",
    )

    active = models.BooleanField(default=True)

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class ProductBundleItem(models.Model):
    """
    Producto dentro de un combo.
    """

    bundle = models.ForeignKey(
        ProductBundle,
        on_delete=models.CASCADE,
        related_name="items",
    )

    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name="bundle_items",
    )

    variant = models.ForeignKey(
        ProductVariant,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="bundle_items",
    )

    quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=1,
    )

    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["bundle", "product"]

    def clean(self):
        if self.variant and self.variant.product_id != self.product_id:
            raise ValidationError(
                {"variant": "La variante debe pertenecer al producto seleccionado."}
            )

        if self.quantity <= 0:
            raise ValidationError(
                {"quantity": "La cantidad debe ser mayor a cero."}
            )

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)

    def __str__(self):
        variant = f" - {self.variant}" if self.variant else ""
        return f"{self.bundle} - {self.product}{variant}"


# ============================================================
# CLAIMS
# ============================================================

class InventoryClaim(models.Model):
    """
    Reclamo asociado a proveedor, cliente, lote, unidad, pedido,
    producto, producción o falla.
    """

    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="inventory_claims",
    )

    claim_type = models.CharField(
        max_length=30,
        choices=CLAIM_TYPES,
        default="supplier_claim",
    )

    status = models.CharField(
        max_length=30,
        choices=CLAIM_RESULT_STATUS,
        default="open",
    )

    supplier = models.ForeignKey(
        Supplier,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="claims",
    )

    client = models.ForeignKey(
        "clients.Client",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="inventory_claims",
    )

    inventory = models.ForeignKey(
        Inventory,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="claims",
    )

    inventory_batch = models.ForeignKey(
        InventoryBatch,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="claims",
    )

    order = models.ForeignKey(
        "orders.Order",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="inventory_claims",
    )

    product = models.ForeignKey(
        Product,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="claims",
    )

    product_variant = models.ForeignKey(
        ProductVariant,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="claims",
    )

    production_job = models.ForeignKey(
        "production.ProductionJob",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="inventory_claims",
    )

    production_failure = models.ForeignKey(
        "production.ProductionFailure",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="inventory_claims",
    )

    quantity_affected = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
    )

    reason = models.CharField(
        max_length=180,
        blank=True,
    )

    description = models.TextField(blank=True)

    estimated_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
    )

    resolution = models.TextField(blank=True)

    evidence_file = models.FileField(
        upload_to="inventory/claims/",
        null=True,
        blank=True,
    )

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="inventory_claims_created",
    )

    opened_at = models.DateTimeField(auto_now_add=True)

    closed_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["-opened_at"]

    def clean(self):
        if self.claim_type == "supplier_claim" and not self.supplier:
            raise ValidationError(
                {"supplier": "Un reclamo a proveedor debe tener proveedor."}
            )

        if self.claim_type == "client_claim" and not self.client:
            raise ValidationError(
                {"client": "Un reclamo de cliente debe tener cliente."}
            )

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.get_claim_type_display()} - {self.status} - {self.reason}"