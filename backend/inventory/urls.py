from rest_framework.routers import DefaultRouter

from .views import (
    InventoryViewSet,
    InventoryMovementViewSet,
    InventoryReservationViewSet,
    InventoryBatchViewSet,
    InventoryUsageLogViewSet,
    SupplierViewSet,
    SupplierCatalogItemViewSet,
    SupplierPriceHistoryViewSet,
    ServiceCatalogViewSet,
    ProductViewSet,
    ProductImageViewSet,
    ProductVariantViewSet,
    ProductFileViewSet,
    ProductBOMViewSet,
    ProductBOMItemViewSet,
    ProductStockViewSet,
    ProductBundleViewSet,
    ProductBundleItemViewSet,
    InventoryClaimViewSet,
)

router = DefaultRouter()

# ============================================================
# INVENTORY
# ============================================================

router.register(
    "items",
    InventoryViewSet,
    basename="inventory",
)

router.register(
    "movements",
    InventoryMovementViewSet,
    basename="inventory-movement",
)

router.register(
    "reservations",
    InventoryReservationViewSet,
    basename="inventory-reservation",
)

router.register(
    "batches",
    InventoryBatchViewSet,
    basename="inventory-batch",
)

router.register(
    "usage-logs",
    InventoryUsageLogViewSet,
    basename="inventory-usage-log",
)

router.register(
    "claims",
    InventoryClaimViewSet,
    basename="inventory-claim",
)


# ============================================================
# SUPPLIERS
# ============================================================

router.register(
    "suppliers",
    SupplierViewSet,
    basename="supplier",
)

router.register(
    "supplier-catalog",
    SupplierCatalogItemViewSet,
    basename="supplier-catalog",
)

router.register(
    "supplier-price-history",
    SupplierPriceHistoryViewSet,
    basename="supplier-price-history",
)


# ============================================================
# SERVICES
# ============================================================

router.register(
    "services",
    ServiceCatalogViewSet,
    basename="service-catalog",
)


# ============================================================
# PRODUCTS
# ============================================================

router.register(
    "products",
    ProductViewSet,
    basename="product",
)

router.register(
    "product-images",
    ProductImageViewSet,
    basename="product-image",
)

router.register(
    "product-variants",
    ProductVariantViewSet,
    basename="product-variant",
)

router.register(
    "product-files",
    ProductFileViewSet,
    basename="product-file",
)

router.register(
    "product-boms",
    ProductBOMViewSet,
    basename="product-bom",
)

router.register(
    "product-bom-items",
    ProductBOMItemViewSet,
    basename="product-bom-item",
)

router.register(
    "product-stock",
    ProductStockViewSet,
    basename="product-stock",
)

router.register(
    "product-bundles",
    ProductBundleViewSet,
    basename="product-bundle",
)

router.register(
    "product-bundle-items",
    ProductBundleItemViewSet,
    basename="product-bundle-item",
)


urlpatterns = router.urls