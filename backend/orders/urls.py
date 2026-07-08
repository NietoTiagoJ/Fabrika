from rest_framework.routers import DefaultRouter

from .views import (
    OrderViewSet,
    OrderItemViewSet,
    OrderPaymentViewSet,
    OrderAttachmentViewSet,
    OrderExtraViewSet,
)

router = DefaultRouter()

router.register(r"items", OrderItemViewSet, basename="order-item")
router.register(r"payments", OrderPaymentViewSet, basename="order-payment")
router.register(r"attachments", OrderAttachmentViewSet, basename="order-attachment")
router.register(r"extras", OrderExtraViewSet, basename="order-extra")

# Este tiene que ir último porque captura /api/orders/<pk>/
router.register(r"", OrderViewSet, basename="order")

urlpatterns = router.urls