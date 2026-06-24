from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    CostCategoryViewSet,
    CostViewSet,
    EmployeeCostViewSet,
    CostSettingViewSet,
)


router = DefaultRouter()

router.register(
    r"categories",
    CostCategoryViewSet,
    basename="cost-category",
)

router.register(
    r"costs",
    CostViewSet,
    basename="cost",
)

router.register(
    r"employee-costs",
    EmployeeCostViewSet,
    basename="employee-cost",
)

router.register(
    r"settings",
    CostSettingViewSet,
    basename="cost-setting",
)


urlpatterns = [
    path("", include(router.urls)),
]