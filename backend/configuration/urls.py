from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    AutomationSettingViewSet,
    CompanySettingsView,
    CurrencySettingViewSet,
    DocumentSettingsView,
    IntegrationSettingViewSet,
    NotificationPreferenceViewSet,
    SettingsOverviewView,
    TaxSettingViewSet,
    WarehouseSettingViewSet,
)

router = DefaultRouter()
router.register("currencies", CurrencySettingViewSet, basename="settings-currencies")
router.register("taxes", TaxSettingViewSet, basename="settings-taxes")
router.register("warehouses", WarehouseSettingViewSet, basename="settings-warehouses")
router.register("integrations", IntegrationSettingViewSet, basename="settings-integrations")
router.register("notifications", NotificationPreferenceViewSet, basename="settings-notifications")
router.register("automations", AutomationSettingViewSet, basename="settings-automations")

urlpatterns = [
    path("", SettingsOverviewView.as_view(), name="settings-overview"),
    path("overview/", SettingsOverviewView.as_view(), name="settings-overview-alias"),
    path("setup-defaults/", SettingsOverviewView.as_view(), name="settings-setup-defaults"),
    path("company/", CompanySettingsView.as_view(), name="settings-company"),
    path("documents/", DocumentSettingsView.as_view(), name="settings-documents"),
    path("", include(router.urls)),
]
