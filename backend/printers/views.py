from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated

from .models import Printer
from .serializers import PrinterSerializer


class PrinterViewSet(viewsets.ModelViewSet):

    serializer_class = PrinterSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user

        if user.is_superuser:
            return Printer.objects.all()

        return Printer.objects.filter(
            company=user.company
        )

    def perform_create(self, serializer):
        serializer.save(
            company=self.request.user.company
        )