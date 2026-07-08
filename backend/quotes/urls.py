from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    QuoteViewSet,
    QuoteExtraViewSet,
    QuoteVersionViewSet,
    QuoteAttachmentViewSet,
)

router = DefaultRouter()

# Estos tienen que ir antes del registro vacío de QuoteViewSet,
# porque si no /api/quotes/extras/ puede matchear como /api/quotes/<pk>/.
router.register(
    r"extras",
    QuoteExtraViewSet,
    basename="quote-extra"
)

router.register(
    r"versions",
    QuoteVersionViewSet,
    basename="quote-version"
)

router.register(
    r"attachments",
    QuoteAttachmentViewSet,
    basename="quote-attachment"
)

router.register(
    r"",
    QuoteViewSet,
    basename="quote"
)

urlpatterns = [
    path(
        "",
        include(router.urls)
    ),
]
