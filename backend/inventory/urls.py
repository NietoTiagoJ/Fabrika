from django.urls import path

from .views import InventoryViewSet, InventoryMovementViewSet


inventory_list = InventoryViewSet.as_view({
    "get": "list",
    "post": "create",
})

inventory_detail = InventoryViewSet.as_view({
    "get": "retrieve",
    "patch": "partial_update",
    "put": "update",
    "delete": "destroy",
})

movement_list = InventoryMovementViewSet.as_view({
    "get": "list",
    "post": "create",
})

movement_detail = InventoryMovementViewSet.as_view({
    "get": "retrieve",
    "patch": "partial_update",
    "put": "update",
    "delete": "destroy",
})


urlpatterns = [
    path("", inventory_list, name="inventory-list"),
    path("<int:pk>/", inventory_detail, name="inventory-detail"),

    path("movements/", movement_list, name="inventory-movement-list"),
    path("movements/<int:pk>/", movement_detail, name="inventory-movement-detail"),
]