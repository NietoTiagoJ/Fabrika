from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import ValidationError

from .models import Packaging
from .serializers import PackagingSerializer


class PackagingViewSet(viewsets.ModelViewSet):

    serializer_class = PackagingSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user

        if user.is_superuser:
            return Packaging.objects.all().order_by("name")

        return Packaging.objects.filter(
            company=user.company
        ).order_by("name")

    def perform_create(self, serializer):
        user = self.request.user

        company = user.company

        if company is None:
            raise ValidationError({
                "company": "El usuario autenticado no tiene una empresa asignada."
            })

        serializer.save(company=company)