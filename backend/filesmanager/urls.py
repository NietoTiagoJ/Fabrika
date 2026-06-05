from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    FileFolderViewSet,
    FileLibraryViewSet
)

router = DefaultRouter()

router.register(
    "folders",
    FileFolderViewSet,
    basename="folders"
)

router.register(
    "files",
    FileLibraryViewSet,
    basename="files"
)

urlpatterns = [
    path("", include(router.urls))
]