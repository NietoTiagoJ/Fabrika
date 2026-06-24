from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    QuoteViewSet,
    QuoteVersionViewSet,
    QuoteAttachmentViewSet,
)

router = DefaultRouter()

router.register(
    r"",
    QuoteViewSet,
    basename="quote"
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

urlpatterns = [
    path(
        "",
        include(router.urls)
    ),
]