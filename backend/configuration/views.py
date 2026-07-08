from django.db.models import Q
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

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
from .serializers import (
    AutomationSettingSerializer,
    CompanySettingsSerializer,
    CurrencySettingSerializer,
    DocumentSettingsSerializer,
    IntegrationSettingSerializer,
    NotificationPreferenceSerializer,
    SettingsUserSerializer,
    TaxSettingSerializer,
    WarehouseSettingSerializer,
)
from .services import ensure_default_settings, get_company_users


def get_request_company(request):
    company = getattr(request.user, "company", None)

    if not company:
        raise PermissionDenied("El usuario no tiene empresa asociada.")

    return company


class CompanyScopedViewSetMixin:
    permission_classes = [IsAuthenticated]
    search_fields = []

    def get_queryset(self):
        queryset = self.queryset
        user = self.request.user

        if user.is_superuser:
            company_id = self.request.query_params.get("company")
            if company_id:
                queryset = queryset.filter(company_id=company_id)
        else:
            queryset = queryset.filter(company=user.company)

        active = self.request.query_params.get("active")
        if active in ("true", "false") and hasattr(self.queryset.model, "active"):
            queryset = queryset.filter(active=(active == "true"))

        enabled = self.request.query_params.get("enabled")
        if enabled in ("true", "false") and hasattr(self.queryset.model, "enabled"):
            queryset = queryset.filter(enabled=(enabled == "true"))

        search = self.request.query_params.get("search", "").strip()
        if search and self.search_fields:
            query = Q()
            for field in self.search_fields:
                query |= Q(**{f"{field}__icontains": search})
            queryset = queryset.filter(query)

        return queryset

    def perform_create(self, serializer):
        serializer.save(company=get_request_company(self.request))


class SettingsOverviewView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        company = get_request_company(request)
        ensure_default_settings(company)

        company_settings = CompanySettings.objects.get(company=company)
        document_settings = DocumentSettings.objects.get(company=company)
        users = get_company_users(company)

        data = {
            "company_settings": CompanySettingsSerializer(
                company_settings,
                context={"request": request},
            ).data,
            "document_settings": DocumentSettingsSerializer(document_settings).data,
            "currencies": CurrencySettingSerializer(
                CurrencySetting.objects.filter(company=company),
                many=True,
            ).data,
            "taxes": TaxSettingSerializer(
                TaxSetting.objects.filter(company=company),
                many=True,
            ).data,
            "warehouses": WarehouseSettingSerializer(
                WarehouseSetting.objects.filter(company=company),
                many=True,
            ).data,
            "integrations": IntegrationSettingSerializer(
                IntegrationSetting.objects.filter(company=company),
                many=True,
            ).data,
            "notification_preferences": NotificationPreferenceSerializer(
                NotificationPreference.objects.filter(company=company),
                many=True,
            ).data,
            "automations": AutomationSettingSerializer(
                AutomationSetting.objects.filter(company=company),
                many=True,
            ).data,
            "users": SettingsUserSerializer(users, many=True).data,
        }

        return Response(data)

    def post(self, request):
        company = get_request_company(request)
        ensure_default_settings(company)
        return Response({"detail": "Configuración inicial creada/verificada."})


class CompanySettingsView(APIView):
    permission_classes = [IsAuthenticated]

    def get_object(self, request):
        company = get_request_company(request)
        ensure_default_settings(company)
        return CompanySettings.objects.get(company=company)

    def get(self, request):
        instance = self.get_object(request)
        serializer = CompanySettingsSerializer(instance, context={"request": request})
        return Response(serializer.data)

    def patch(self, request):
        instance = self.get_object(request)
        serializer = CompanySettingsSerializer(
            instance,
            data=request.data,
            partial=True,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class DocumentSettingsView(APIView):
    permission_classes = [IsAuthenticated]

    def get_object(self, request):
        company = get_request_company(request)
        ensure_default_settings(company)
        return DocumentSettings.objects.get(company=company)

    def get(self, request):
        serializer = DocumentSettingsSerializer(self.get_object(request))
        return Response(serializer.data)

    def patch(self, request):
        instance = self.get_object(request)
        serializer = DocumentSettingsSerializer(instance, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class CurrencySettingViewSet(CompanyScopedViewSetMixin, viewsets.ModelViewSet):
    queryset = CurrencySetting.objects.all()
    serializer_class = CurrencySettingSerializer
    search_fields = ["name", "code", "symbol"]

    @action(detail=True, methods=["post"], url_path="set-primary")
    def set_primary(self, request, pk=None):
        currency = self.get_object()
        CurrencySetting.objects.filter(company=currency.company).update(is_primary=False)
        currency.is_primary = True
        currency.active = True
        currency.save(update_fields=["is_primary", "active", "updated_at"])

        settings, _ = CompanySettings.objects.get_or_create(company=currency.company)
        settings.default_currency = currency.code
        settings.currency_symbol = currency.symbol
        settings.save(update_fields=["default_currency", "currency_symbol", "updated_at"])

        return Response(self.get_serializer(currency).data)


class TaxSettingViewSet(CompanyScopedViewSetMixin, viewsets.ModelViewSet):
    queryset = TaxSetting.objects.all()
    serializer_class = TaxSettingSerializer
    search_fields = ["name", "notes"]

    @action(detail=True, methods=["post"], url_path="set-default")
    def set_default(self, request, pk=None):
        tax = self.get_object()
        TaxSetting.objects.filter(company=tax.company).update(is_default=False)
        tax.is_default = True
        tax.active = True
        tax.save(update_fields=["is_default", "active", "updated_at"])
        return Response(self.get_serializer(tax).data)


class WarehouseSettingViewSet(CompanyScopedViewSetMixin, viewsets.ModelViewSet):
    queryset = WarehouseSetting.objects.all()
    serializer_class = WarehouseSettingSerializer
    search_fields = ["name", "location", "notes"]

    @action(detail=True, methods=["post"], url_path="set-default")
    def set_default(self, request, pk=None):
        warehouse = self.get_object()
        WarehouseSetting.objects.filter(company=warehouse.company).update(is_default=False)
        warehouse.is_default = True
        warehouse.active = True
        warehouse.save(update_fields=["is_default", "active", "updated_at"])
        return Response(self.get_serializer(warehouse).data)


class IntegrationSettingViewSet(CompanyScopedViewSetMixin, viewsets.ModelViewSet):
    queryset = IntegrationSetting.objects.all()
    serializer_class = IntegrationSettingSerializer
    search_fields = ["name", "code", "notes"]

    @action(detail=True, methods=["post"])
    def enable(self, request, pk=None):
        integration = self.get_object()
        integration.enabled = True
        if integration.status == "not_configured":
            integration.status = "configured"
        integration.save(update_fields=["enabled", "status", "updated_at"])
        return Response(self.get_serializer(integration).data)

    @action(detail=True, methods=["post"])
    def disable(self, request, pk=None):
        integration = self.get_object()
        integration.enabled = False
        integration.save(update_fields=["enabled", "updated_at"])
        return Response(self.get_serializer(integration).data)


class NotificationPreferenceViewSet(CompanyScopedViewSetMixin, viewsets.ModelViewSet):
    queryset = NotificationPreference.objects.all()
    serializer_class = NotificationPreferenceSerializer

    def get_queryset(self):
        queryset = super().get_queryset()

        event = self.request.query_params.get("event")
        channel = self.request.query_params.get("channel")

        if event:
            queryset = queryset.filter(event=event)

        if channel:
            queryset = queryset.filter(channel=channel)

        return queryset

    @action(detail=True, methods=["post"])
    def toggle(self, request, pk=None):
        preference = self.get_object()
        preference.enabled = not preference.enabled
        preference.save(update_fields=["enabled", "updated_at"])
        return Response(self.get_serializer(preference).data)


class AutomationSettingViewSet(CompanyScopedViewSetMixin, viewsets.ModelViewSet):
    queryset = AutomationSetting.objects.all()
    serializer_class = AutomationSettingSerializer
    search_fields = ["name", "code", "description", "trigger", "action"]

    @action(detail=True, methods=["post"])
    def enable(self, request, pk=None):
        automation = self.get_object()
        automation.enabled = True
        automation.save(update_fields=["enabled", "updated_at"])
        return Response(self.get_serializer(automation).data)

    @action(detail=True, methods=["post"])
    def disable(self, request, pk=None):
        automation = self.get_object()
        automation.enabled = False
        automation.save(update_fields=["enabled", "updated_at"])
        return Response(self.get_serializer(automation).data)
