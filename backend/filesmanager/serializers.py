from rest_framework import serializers

from .models import (
    FileFolder,
    FileLibrary
)


class FileFolderSerializer(serializers.ModelSerializer):

    class Meta:
        model = FileFolder
        fields = "__all__"


class FileLibrarySerializer(serializers.ModelSerializer):

    class Meta:
        model = FileLibrary
        fields = "__all__"