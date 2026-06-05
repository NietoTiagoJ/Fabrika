from rest_framework import serializers
from .models import Printer


class PrinterSerializer(serializers.ModelSerializer):

    class Meta:
        model = Printer
        fields = "__all__"
        read_only_fields = (
            "company",
            "created_at",
            "updated_at",
        )