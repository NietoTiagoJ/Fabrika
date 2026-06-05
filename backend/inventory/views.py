from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated

from .models import Inventory, InventoryMovement
from .serializers import InventorySerializer, InventoryMovementSerializer


class InventoryViewSet(viewsets.ModelViewSet):

    serializer_class = InventorySerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user

        if user.is_superuser:
            return Inventory.objects.all().order_by("name")

        return Inventory.objects.filter(
            company=user.company
        ).order_by("name")

    def perform_create(self, serializer):
        serializer.save(
            company=self.request.user.company
        )


class InventoryMovementViewSet(viewsets.ModelViewSet):

    serializer_class = InventoryMovementSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user

        if user.is_superuser:
            return InventoryMovement.objects.all().order_by("-created_at")

        return InventoryMovement.objects.filter(
            inventory__company=user.company
        ).order_by("-created_at")