from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    NotificationViewSet,
    NotificationRuleViewSet,
    NotificationRecipientViewSet,
    MarkNotificationReadView,
    NotificationSummaryView,
    RunNotificationEngineView,
)


router = DefaultRouter()

router.register(
    r"notifications",
    NotificationViewSet,
    basename="notification"
)

router.register(
    r"rules",
    NotificationRuleViewSet,
    basename="notification-rule"
)

router.register(
    r"recipients",
    NotificationRecipientViewSet,
    basename="notification-recipient"
)

urlpatterns = [
    path(
        "summary/",
        NotificationSummaryView.as_view(),
        name="notification-summary",
    ),

    path(
        "run-engine/",
        RunNotificationEngineView.as_view(),
        name="notification-run-engine",
    ),

    path(
        "read/<int:pk>/",
        MarkNotificationReadView.as_view(),
        name="notification-read",
    ),

    path(
        "",
        include(router.urls),
    ),
]