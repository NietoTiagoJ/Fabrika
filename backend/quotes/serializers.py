from rest_framework import serializers

from .models import (
    Quote,
    QuoteVersion,
    QuoteAttachment,
)


class QuoteSerializer(serializers.ModelSerializer):

    client_name = serializers.CharField(
        source="client.name",
        read_only=True
    )

    file_name = serializers.CharField(
        source="file.name",
        read_only=True
    )

    material_name = serializers.CharField(
        source="material.name",
        read_only=True
    )

    printer_name = serializers.CharField(
        source="printer.name",
        read_only=True
    )

    is_expired = serializers.BooleanField(
        read_only=True
    )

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
            "labor_cost",
            "total_cost",
            "final_price",
            "expected_profit",
            "valid_until",
            "sent_at",
            "approved_at",
            "rejected_at",
            "converted_at",
            "created_at",
            "updated_at",
        )

    def validate(self, data):

        pricing_method = data.get(
            "pricing_method",
            getattr(self.instance, "pricing_method", "margin")
        )

        manual_price = data.get(
            "manual_price",
            getattr(self.instance, "manual_price", 0)
        )

        margin_percent = data.get(
            "margin_percent",
            getattr(self.instance, "margin_percent", 0)
        )

        cost_multiplier = data.get(
            "cost_multiplier",
            getattr(self.instance, "cost_multiplier", 0)
        )

        multiplier_preset = data.get(
            "multiplier_preset",
            getattr(self.instance, "multiplier_preset", "normal")
        )

        deposit_required = data.get(
            "deposit_required",
            getattr(self.instance, "deposit_required", 0)
        )

        quantity = data.get(
            "quantity",
            getattr(self.instance, "quantity", 1)
        )

        weight_g = data.get(
            "weight_g",
            getattr(self.instance, "weight_g", 0)
        )

        print_time_h = data.get(
            "print_time_h",
            getattr(self.instance, "print_time_h", 0)
        )

        labor_time_h = data.get(
            "labor_time_h",
            getattr(self.instance, "labor_time_h", 0)
        )

        if quantity <= 0:
            raise serializers.ValidationError({
                "quantity": "La cantidad debe ser mayor a 0."
            })

        if weight_g < 0:
            raise serializers.ValidationError({
                "weight_g": "El peso no puede ser negativo."
            })

        if print_time_h < 0:
            raise serializers.ValidationError({
                "print_time_h": "El tiempo de impresión no puede ser negativo."
            })

        if labor_time_h < 0:
            raise serializers.ValidationError({
                "labor_time_h": "El tiempo de mano de obra no puede ser negativo."
            })

        if deposit_required < 0:
            raise serializers.ValidationError({
                "deposit_required": "La seña no puede ser negativa."
            })

        if pricing_method == "manual" and manual_price <= 0:
            raise serializers.ValidationError({
                "manual_price": "Si usás precio manual, el precio debe ser mayor a 0."
            })

        if pricing_method == "margin" and margin_percent < 0:
            raise serializers.ValidationError({
                "margin_percent": "El margen no puede ser negativo."
            })

        if pricing_method == "multiplier":

            allowed_presets = [
                "normal",
                "wholesale",
                "keychain",
                "custom",
            ]

            if multiplier_preset not in allowed_presets:
                raise serializers.ValidationError({
                    "multiplier_preset": "Preset de multiplicador inválido."
                })

            if multiplier_preset == "custom" and cost_multiplier <= 0:
                raise serializers.ValidationError({
                    "cost_multiplier": "Si usás multiplicador personalizado, debe ser mayor a 0."
                })

        return data


class QuoteVersionSerializer(serializers.ModelSerializer):

    class Meta:
        model = QuoteVersion
        fields = "__all__"


class QuoteAttachmentSerializer(serializers.ModelSerializer):

    class Meta:
        model = QuoteAttachment
        fields = "__all__"