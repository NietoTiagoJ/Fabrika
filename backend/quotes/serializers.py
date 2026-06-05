from rest_framework import serializers
from .models import Quote


class QuoteSerializer(serializers.ModelSerializer):

    class Meta:
        model = Quote
        fields = "__all__"

        read_only_fields = (
            "company",
            "quote_number",

            "material_cost",
            "electricity_cost",
            "machine_cost",
            "maintenance_cost",
            "packaging_cost",

            "total_cost",
            "final_price",
            "expected_profit",

            "valid_until",

            "created_at",
            "updated_at",
        )