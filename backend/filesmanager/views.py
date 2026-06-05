from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated

from .models import (
    FileFolder,
    FileLibrary
)

from .serializers import (
    FileFolderSerializer,
    FileLibrarySerializer
)


class FileFolderViewSet(viewsets.ModelViewSet):

    serializer_class = FileFolderSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):

        user = self.request.user

        if user.is_superuser:
            return FileFolder.objects.all()

        return FileFolder.objects.filter(
            company=user.company
        )


class FileLibraryViewSet(viewsets.ModelViewSet):

    serializer_class = FileLibrarySerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):

        user = self.request.user

        if user.is_superuser:
            return FileLibrary.objects.all()

        return FileLibrary.objects.filter(
            company=user.company
        )