from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    PrinterMaintenanceViewSet,
    PrinterModelViewSet,
    PrinterStatusLogViewSet,
    PrinterUsageLogViewSet,
    PrinterViewSet,
)


router = DefaultRouter()

router.register(
    r"models",
    PrinterModelViewSet,
    basename="printer-models",
)

router.register(
    r"maintenance",
    PrinterMaintenanceViewSet,
    basename="printer-maintenance",
)

router.register(
    r"usage-logs",
    PrinterUsageLogViewSet,
    basename="printer-usage-logs",
)

router.register(
    r"status-logs",
    PrinterStatusLogViewSet,
    basename="printer-status-logs",
)

# Mantener el root /api/printers/ para impresoras físicas.
router.register(
    r"",
    PrinterViewSet,
    basename="printers",
)

urlpatterns = [
    path("", include(router.urls)),
]
