from rest_framework import serializers

from .models import (
    AutomationSetting,
    CompanySettings,
    CurrencySetting,
    DocumentSettings,
    IntegrationSetting,
    NotificationPreference,
    TaxSetting,
    WarehouseSetting,
)


class CompanySettingsSerializer(serializers.ModelSerializer):
    logo_url = serializers.SerializerMethodField()

    class Meta:
        model = CompanySettings
        fields = "__all__"
        read_only_fields = ("company", "created_at", "updated_at")

    def get_logo_url(self, obj):
        request = self.context.get("request")

        if not obj.logo:
            return ""

        if request:
            return request.build_absolute_uri(obj.logo.url)

        return obj.logo.url


class DocumentSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = DocumentSettings
        fields = "__all__"
        read_only_fields = ("company", "created_at", "updated_at")


class CurrencySettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = CurrencySetting
        fields = "__all__"
        read_only_fields = ("company", "created_at", "updated_at")


class TaxSettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = TaxSetting
        fields = "__all__"
        read_only_fields = ("company", "created_at", "updated_at")


class WarehouseSettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = WarehouseSetting
        fields = "__all__"
        read_only_fields = ("company", "created_at", "updated_at")


class IntegrationSettingSerializer(serializers.ModelSerializer):
    status_label = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = IntegrationSetting
        fields = "__all__"
        read_only_fields = ("company", "created_at", "updated_at")


class NotificationPreferenceSerializer(serializers.ModelSerializer):
    channel_label = serializers.CharField(source="get_channel_display", read_only=True)
    event_label = serializers.CharField(source="get_event_display", read_only=True)

    class Meta:
        model = NotificationPreference
        fields = "__all__"
        read_only_fields = ("company", "created_at", "updated_at")


class AutomationSettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = AutomationSetting
        fields = "__all__"
        read_only_fields = ("company", "created_at", "updated_at")


class SettingsUserSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    username = serializers.CharField()
    email = serializers.EmailField(allow_blank=True)
    first_name = serializers.CharField(allow_blank=True)
    last_name = serializers.CharField(allow_blank=True)
    is_active = serializers.BooleanField()
    is_staff = serializers.BooleanField()
    role = serializers.SerializerMethodField()
    full_name = serializers.SerializerMethodField()

    def get_role(self, obj):
        if getattr(obj, "is_superuser", False):
            return "Superadmin"

        if getattr(obj, "is_staff", False):
            return "Admin"

        return getattr(obj, "role", "Usuario") or "Usuario"

    def get_full_name(self, obj):
        full_name = f"{getattr(obj, 'first_name', '')} {getattr(obj, 'last_name', '')}".strip()
        return full_name or getattr(obj, "username", "Usuario")
