from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Client
from .serializers import (
    ClientSerializer,
    ClientProfileSerializer,
)


class ClientViewSet(viewsets.ModelViewSet):
    serializer_class = ClientSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user

        if user.is_superuser:
            return Client.objects.all()

        return Client.objects.filter(company=user.company)

    def perform_create(self, serializer):
        serializer.save(company=self.request.user.company)

    def get_serializer_class(self):
        if self.action == "profile":
            return ClientProfileSerializer

        return ClientSerializer

    @action(detail=True, methods=["get"])
    def profile(self, request, pk=None):
        client = self.get_object()
        serializer = self.get_serializer(client)
        return Response(serializer.data)