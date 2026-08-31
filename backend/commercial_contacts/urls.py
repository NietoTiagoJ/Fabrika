from rest_framework.routers import DefaultRouter

from .views import CommercialContactViewSet, CommercialContactPersonViewSet

router = DefaultRouter()

router.register(
    r"contacts",
    CommercialContactViewSet,
    basename="commercial-contact"
)

router.register(
    r"people",
    CommercialContactPersonViewSet,
    basename="commercial-contact-person"
)

urlpatterns = router.urls