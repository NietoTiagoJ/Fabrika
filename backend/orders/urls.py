from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    OrderViewSet,
    OrderPaymentViewSet,
    OrderStatusHistoryViewSet,
    OrderAttachmentViewSet,
)

router = DefaultRouter()

router.register(
    r"payments",
    OrderPaymentViewSet,
    basename="order-payment"
)

router.register(
    r"history",
    OrderStatusHistoryViewSet,
    basename="order-history"
)

router.register(
    r"attachments",
    OrderAttachmentViewSet,
    basename="order-attachment"
)

router.register(
    r"",
    OrderViewSet,
    basename="order"
)

urlpatterns = [
    path("", include(router.urls)),
]