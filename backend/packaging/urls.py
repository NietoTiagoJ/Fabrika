from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import PackagingViewSet


router = DefaultRouter()
router.register("", PackagingViewSet, basename="packaging")

urlpatterns = [
    path("", include(router.urls)),
]