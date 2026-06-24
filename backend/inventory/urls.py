from rest_framework.routers import DefaultRouter

from .views import (
    InventoryViewSet,
    InventoryMovementViewSet,
)

router = DefaultRouter()

router.register(
    "items",
    InventoryViewSet,
    basename="inventory"
)

router.register(
    "movements",
    InventoryMovementViewSet,
    basename="inventory-movement"
)

urlpatterns = router.urls