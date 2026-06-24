from decimal import Decimal

from django.db.models import Count, Sum
from django.db.models.functions import Coalesce

from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Employee
from .serializers import EmployeeSerializer


class EmployeeViewSet(viewsets.ModelViewSet):
    serializer_class = EmployeeSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        queryset = Employee.objects.filter(
            company=self.request.user.company,
        )

        status = self.request.query_params.get("status")
        area = self.request.query_params.get("area")
        contract_type = self.request.query_params.get("contract_type")
        active = self.request.query_params.get("active")
        search = self.request.query_params.get("search")

        if status:
            queryset = queryset.filter(status=status)

        if area:
            queryset = queryset.filter(area=area)

        if contract_type:
            queryset = queryset.filter(contract_type=contract_type)

        if active in ["true", "1"]:
            queryset = queryset.filter(active=True)

        if active in ["false", "0"]:
            queryset = queryset.filter(active=False)

        if search:
            queryset = queryset.filter(
                first_name__icontains=search
            ) | queryset.filter(
                last_name__icontains=search
            ) | queryset.filter(
                employee_number__icontains=search
            ) | queryset.filter(
                document_number__icontains=search
            ) | queryset.filter(
                email__icontains=search
            ) | queryset.filter(
                phone__icontains=search
            )

        return queryset.distinct()

    def perform_create(self, serializer):
        serializer.save(
            company=self.request.user.company,
            created_by=self.request.user,
        )

    @action(detail=True, methods=["post"])
    def activate(self, request, pk=None):
        employee = self.get_object()
        employee.active = True
        employee.status = Employee.Status.ACTIVE
        employee.termination_date = None
        employee.save(
            update_fields=[
                "active",
                "status",
                "termination_date",
                "updated_at",
            ]
        )

        serializer = self.get_serializer(employee)
        return Response(serializer.data)

    @action(detail=True, methods=["post"])
    def deactivate(self, request, pk=None):
        employee = self.get_object()
        employee.active = False
        employee.status = Employee.Status.INACTIVE
        employee.save(
            update_fields=[
                "active",
                "status",
                "updated_at",
            ]
        )

        serializer = self.get_serializer(employee)
        return Response(serializer.data)

    @action(detail=True, methods=["post"])
    def mark_on_leave(self, request, pk=None):
        employee = self.get_object()
        employee.status = Employee.Status.ON_LEAVE
        employee.save(
            update_fields=[
                "status",
                "updated_at",
            ]
        )

        serializer = self.get_serializer(employee)
        return Response(serializer.data)

    @action(detail=True, methods=["post"])
    def mark_resigned(self, request, pk=None):
        employee = self.get_object()
        employee.active = False
        employee.status = Employee.Status.RESIGNED
        employee.termination_date = request.data.get("termination_date") or employee.termination_date
        employee.save(
            update_fields=[
                "active",
                "status",
                "termination_date",
                "updated_at",
            ]
        )

        serializer = self.get_serializer(employee)
        return Response(serializer.data)

    @action(detail=False, methods=["get"])
    def summary(self, request):
        queryset = self.get_queryset()

        total = queryset.count()
        active = queryset.filter(
            active=True,
            status=Employee.Status.ACTIVE,
        ).count()

        inactive = queryset.filter(active=False).count()
        on_leave = queryset.filter(status=Employee.Status.ON_LEAVE).count()

        payroll_data = queryset.filter(active=True).aggregate(
            monthly_payroll=Coalesce(Sum("base_salary"), Decimal("0.00")),
            hourly_cost_total=Coalesce(Sum("hourly_cost"), Decimal("0.00")),
        )

        by_area = list(
            queryset.values("area")
            .annotate(count=Count("id"))
            .order_by("area")
        )

        by_status = list(
            queryset.values("status")
            .annotate(count=Count("id"))
            .order_by("status")
        )

        return Response({
            "total": total,
            "active": active,
            "inactive": inactive,
            "on_leave": on_leave,
            "monthly_payroll": payroll_data["monthly_payroll"],
            "hourly_cost_total": payroll_data["hourly_cost_total"],
            "by_area": by_area,
            "by_status": by_status,
        })