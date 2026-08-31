from rest_framework import serializers

from .models import CommercialContact, CommercialContactPerson


class CommercialContactPersonSerializer(serializers.ModelSerializer):
    role_display = serializers.CharField(
        source="get_role_display",
        read_only=True
    )

    commercial_contact_name = serializers.CharField(
        source="commercial_contact.name",
        read_only=True
    )

    company_name = serializers.CharField(
        source="commercial_contact.company.name",
        read_only=True
    )

    class Meta:
        model = CommercialContactPerson
        fields = [
            "id",
            "commercial_contact",
            "commercial_contact_name",
            "company_name",
            "full_name",
            "role",
            "role_display",
            "email",
            "phone",
            "whatsapp",
            "notes",
            "active",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "commercial_contact_name",
            "company_name",
            "created_at",
            "updated_at",
        ]

class CommercialContactPersonNestedSerializer(serializers.ModelSerializer):
    role_display = serializers.CharField(
        source="get_role_display",
        read_only=True
    )

    class Meta:
        model = CommercialContactPerson
        fields = [
            "id",
            "full_name",
            "role",
            "role_display",
            "email",
            "phone",
            "whatsapp",
            "notes",
            "active",
        ]


class CommercialContactSerializer(serializers.ModelSerializer):
    person_type_display = serializers.CharField(
        source="get_person_type_display",
        read_only=True
    )
    primary_type_display = serializers.CharField(
        source="get_primary_type_display",
        read_only=True
    )
    status_display = serializers.CharField(
        source="get_status_display",
        read_only=True
    )
    priority_display = serializers.CharField(
        source="get_priority_display",
        read_only=True
    )
    tax_id_type_display = serializers.CharField(
        source="get_tax_id_type_display",
        read_only=True
    )
    tax_condition_display = serializers.CharField(
        source="get_tax_condition_display",
        read_only=True
    )

    people = CommercialContactPersonNestedSerializer(
        many=True,
        read_only=True
    )

    people_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = CommercialContact
        fields = [
            "id",

            "name",
            "trade_name",
            "person_type",
            "person_type_display",
            "primary_type",
            "primary_type_display",

            "is_supplier",
            "is_customer",
            "is_service_provider",
            "is_employee_related",

            "tax_id_type",
            "tax_id_type_display",
            "tax_id_number",
            "tax_condition",
            "tax_condition_display",

            "contact_person",
            "email",
            "phone",
            "whatsapp",

            "address",
            "city",
            "province",
            "country",

            "status",
            "status_display",
            "priority",
            "priority_display",

            "notes",
            "active",

            "people",
            "people_count",

            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "created_at",
            "updated_at",
            "people",
            "people_count",
        ]

    def validate(self, attrs):
        tax_id_type = attrs.get("tax_id_type")
        tax_id_number = attrs.get("tax_id_number")

        if tax_id_number and not tax_id_type:
            raise serializers.ValidationError({
                "tax_id_type": "Si cargás un número fiscal, indicá el tipo: DNI, CUIT, CUIL u otro."
            })

        return attrs