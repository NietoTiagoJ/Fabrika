from django.db.models import Count, Q
from rest_framework import viewsets, filters
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from .models import CommercialContact, CommercialContactPerson
from .serializers import (
    CommercialContactSerializer,
    CommercialContactPersonSerializer,
)


class CommercialContactViewSet(viewsets.ModelViewSet):
    serializer_class = CommercialContactSerializer
    permission_classes = [IsAuthenticated]

    filter_backends = [
        filters.SearchFilter,
        filters.OrderingFilter,
    ]

    search_fields = [
        "name",
        "trade_name",
        "tax_id_number",
        "email",
        "phone",
        "whatsapp",
        "contact_person",
        "city",
        "province",
        "notes",
    ]

    ordering_fields = [
        "name",
        "trade_name",
        "primary_type",
        "status",
        "priority",
        "created_at",
        "updated_at",
    ]

    ordering = ["name"]
    
    def perform_create(self, serializer):
        serializer.save(company=self.request.user.company)

    def get_queryset(self):
        queryset = CommercialContact.objects.annotate(
            people_count=Count("people", filter=Q(people__active=True))
        )

        primary_type = self.request.query_params.get("primary_type")
        status_param = self.request.query_params.get("status")
        priority = self.request.query_params.get("priority")
        person_type = self.request.query_params.get("person_type")
        active = self.request.query_params.get("active")

        is_supplier = self.request.query_params.get("is_supplier")
        is_customer = self.request.query_params.get("is_customer")
        is_service_provider = self.request.query_params.get("is_service_provider")
        is_employee_related = self.request.query_params.get("is_employee_related")

        if primary_type:
            queryset = queryset.filter(primary_type=primary_type)

        if status_param:
            queryset = queryset.filter(status=status_param)

        if priority:
            queryset = queryset.filter(priority=priority)

        if person_type:
            queryset = queryset.filter(person_type=person_type)

        if active in ["true", "false"]:
            queryset = queryset.filter(active=active == "true")

        if is_supplier in ["true", "false"]:
            queryset = queryset.filter(is_supplier=is_supplier == "true")

        if is_customer in ["true", "false"]:
            queryset = queryset.filter(is_customer=is_customer == "true")

        if is_service_provider in ["true", "false"]:
            queryset = queryset.filter(is_service_provider=is_service_provider == "true")

        if is_employee_related in ["true", "false"]:
            queryset = queryset.filter(is_employee_related=is_employee_related == "true")

        return queryset

    @action(detail=False, methods=["get"], url_path="stats")
    def stats(self, request):
        queryset = self.get_queryset()

        data = {
            "total": queryset.count(),
            "active": queryset.filter(status=CommercialContact.Status.ACTIVE).count(),
            "inactive": queryset.filter(status=CommercialContact.Status.INACTIVE).count(),
            "blocked": queryset.filter(status=CommercialContact.Status.BLOCKED).count(),
            "suppliers": queryset.filter(is_supplier=True).count(),
            "customers": queryset.filter(is_customer=True).count(),
            "service_providers": queryset.filter(is_service_provider=True).count(),
            "employee_related": queryset.filter(is_employee_related=True).count(),
            "critical": queryset.filter(priority=CommercialContact.Priority.CRITICAL).count(),
        }

        return Response(data)


class CommercialContactPersonViewSet(viewsets.ModelViewSet):
    serializer_class = CommercialContactPersonSerializer
    permission_classes = [IsAuthenticated]

    filter_backends = [
        filters.SearchFilter,
        filters.OrderingFilter,
    ]

    search_fields = [
        "full_name",
        "email",
        "phone",
        "whatsapp",
        "notes",
        "commercial_contact__name",
        "commercial_contact__trade_name",
    ]

    ordering_fields = [
        "full_name",
        "role",
        "created_at",
        "updated_at",
    ]

    ordering = ["full_name"]

    def get_queryset(self):
        queryset = CommercialContact.objects.filter(
            company=self.request.user.company
        ).annotate(
            people_count=Count("people", filter=Q(people__active=True))
        )

        commercial_contact = self.request.query_params.get("commercial_contact")
        role = self.request.query_params.get("role")
        active = self.request.query_params.get("active")

        if commercial_contact:
            queryset = queryset.filter(commercial_contact_id=commercial_contact)

        if role:
            queryset = queryset.filter(role=role)

        if active in ["true", "false"]:
            queryset = queryset.filter(active=active == "true")

        return queryset