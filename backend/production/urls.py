from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    ProductionQueueViewSet,
    ProductionJobViewSet,
    ProductionEventViewSet,
    ProductionFailureViewSet,
    ProductionMaterialReservationViewSet,
)


router = DefaultRouter()

router.register(
    r"queues",
    ProductionQueueViewSet,
    basename="production-queue",
)

router.register(
    r"jobs",
    ProductionJobViewSet,
    basename="production-job",
)

router.register(
    r"events",
    ProductionEventViewSet,
    basename="production-event",
)

router.register(
    r"failures",
    ProductionFailureViewSet,
    basename="production-failure",
)

router.register(
    r"reservations",
    ProductionMaterialReservationViewSet,
    basename="production-reservation",
)


urlpatterns = [
    path("", include(router.urls)),
]