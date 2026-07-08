from decimal import Decimal

from django.db.models import Count, Q, Sum
from django.db.models.functions import Coalesce
from django.utils import timezone

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Employee, EmployeeEvent
from .serializers import (
    EmployeeEventSerializer,
    EmployeeProfileSerializer,
    EmployeeSerializer,
)


class EmployeeViewSet(viewsets.ModelViewSet):
    serializer_class = EmployeeSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user

        if user.is_superuser:
            queryset = Employee.objects.all()
        else:
            queryset = Employee.objects.filter(company=user.company)

        queryset = queryset.select_related("company", "created_by").prefetch_related("events")

        status_param = self.request.query_params.get("status")
        area = self.request.query_params.get("area")
        contract_type = self.request.query_params.get("contract_type")
        active = self.request.query_params.get("active")
        search = self.request.query_params.get("search")
        ordering = self.request.query_params.get("ordering")

        if status_param:
            queryset = queryset.filter(status=status_param)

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
                Q(first_name__icontains=search)
                | Q(last_name__icontains=search)
                | Q(employee_number__icontains=search)
                | Q(document_number__icontains=search)
                | Q(email__icontains=search)
                | Q(phone__icontains=search)
                | Q(position__icontains=search)
            )

        allowed_ordering = {
            "created_at",
            "-created_at",
            "first_name",
            "-first_name",
            "last_name",
            "-last_name",
            "employee_number",
            "-employee_number",
            "base_salary",
            "-base_salary",
            "hourly_cost",
            "-hourly_cost",
        }

        if ordering in allowed_ordering:
            queryset = queryset.order_by(ordering)

        return queryset.distinct()

    def get_serializer_class(self):
        if self.action == "profile":
            return EmployeeProfileSerializer

        return EmployeeSerializer

    def perform_create(self, serializer):
        employee = serializer.save(
            company=self.request.user.company,
            created_by=self.request.user,
        )

        EmployeeEvent.objects.create(
            company=employee.company,
            employee=employee,
            event_type=EmployeeEvent.EventType.CREATED,
            title="Empleado creado",
            description="Alta inicial del empleado en el sistema.",
            event_date=timezone.localdate(),
            created_by=self.request.user,
        )

    @action(detail=False, methods=["get"])
    def options(self, request):
        return Response({
            "statuses": [
                {"value": value, "label": label}
                for value, label in Employee.Status.choices
            ],
            "areas": [
                {"value": value, "label": label}
                for value, label in Employee.Area.choices
            ],
            "contract_types": [
                {"value": value, "label": label}
                for value, label in Employee.ContractType.choices
            ],
            "event_types": [
                {"value": value, "label": label}
                for value, label in EmployeeEvent.EventType.choices
            ],
        })

    @action(detail=False, methods=["get"])
    def summary(self, request):
        queryset = self.get_queryset()

        total = queryset.count()
        active = queryset.filter(
            active=True,
            status=Employee.Status.ACTIVE,
        ).count()

        inactive = queryset.filter(status=Employee.Status.INACTIVE).count()
        on_leave = queryset.filter(status=Employee.Status.ON_LEAVE).count()
        fired = queryset.filter(status=Employee.Status.FIRED).count()
        resigned = queryset.filter(status=Employee.Status.RESIGNED).count()

        payroll_data = queryset.filter(active=True).aggregate(
            monthly_payroll=Coalesce(Sum("base_salary"), Decimal("0.00")),
            hourly_cost_total=Coalesce(Sum("hourly_cost"), Decimal("0.00")),
        )

        monthly_payroll = payroll_data["monthly_payroll"] or Decimal("0.00")
        average_salary = Decimal("0.00")

        if active > 0:
            average_salary = monthly_payroll / Decimal(active)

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
            "fired": fired,
            "resigned": resigned,
            "monthly_payroll": monthly_payroll,
            "hourly_cost_total": payroll_data["hourly_cost_total"],
            "average_salary": round(average_salary, 2),
            "by_area": by_area,
            "by_status": by_status,
        })

    @action(detail=True, methods=["get"])
    def profile(self, request, pk=None):
        employee = self.get_object()
        serializer = EmployeeProfileSerializer(employee, context={"request": request})
        return Response(serializer.data)

    @action(detail=True, methods=["post"])
    def activate(self, request, pk=None):
        employee = self.get_object()
        previous_status = employee.status
        employee.active = True
        employee.status = Employee.Status.ACTIVE
        employee.termination_date = None
        employee.save(update_fields=["active", "status", "termination_date", "updated_at"])
        self._create_status_event(employee, previous_status, "Empleado activado")

        serializer = self.get_serializer(employee)
        return Response(serializer.data)

    @action(detail=True, methods=["post"])
    def deactivate(self, request, pk=None):
        employee = self.get_object()
        previous_status = employee.status
        employee.active = False
        employee.status = Employee.Status.INACTIVE
        employee.save(update_fields=["active", "status", "updated_at"])
        self._create_status_event(employee, previous_status, "Empleado desactivado")

        serializer = self.get_serializer(employee)
        return Response(serializer.data)

    @action(detail=True, methods=["post"])
    def mark_on_leave(self, request, pk=None):
        employee = self.get_object()
        previous_status = employee.status
        employee.status = Employee.Status.ON_LEAVE
        employee.active = True
        employee.save(update_fields=["status", "active", "updated_at"])
        self._create_status_event(employee, previous_status, "Empleado marcado en licencia")

        serializer = self.get_serializer(employee)
        return Response(serializer.data)

    @action(detail=True, methods=["post"])
    def mark_resigned(self, request, pk=None):
        employee = self.get_object()
        previous_status = employee.status
        employee.active = False
        employee.status = Employee.Status.RESIGNED
        employee.termination_date = request.data.get("termination_date") or employee.termination_date or timezone.localdate()
        employee.save(update_fields=["active", "status", "termination_date", "updated_at"])
        self._create_status_event(employee, previous_status, "Empleado marcado como renuncia")

        serializer = self.get_serializer(employee)
        return Response(serializer.data)

    @action(detail=True, methods=["post"])
    def mark_fired(self, request, pk=None):
        employee = self.get_object()
        previous_status = employee.status
        employee.active = False
        employee.status = Employee.Status.FIRED
        employee.termination_date = request.data.get("termination_date") or employee.termination_date or timezone.localdate()
        employee.save(update_fields=["active", "status", "termination_date", "updated_at"])
        self._create_status_event(employee, previous_status, "Empleado marcado como despedido")

        serializer = self.get_serializer(employee)
        return Response(serializer.data)

    @action(detail=True, methods=["get", "post"], url_path="events")
    def events(self, request, pk=None):
        employee = self.get_object()

        if request.method == "GET":
            events = employee.events.all().order_by("-event_date", "-created_at")
            serializer = EmployeeEventSerializer(events, many=True)
            return Response(serializer.data)

        serializer = EmployeeEventSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(
            company=employee.company,
            employee=employee,
            created_by=request.user,
        )
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(
        detail=True,
        methods=["patch", "delete"],
        url_path=r"events/(?P<event_id>[^/.]+)",
    )
    def event_detail(self, request, pk=None, event_id=None):
        employee = self.get_object()
        event = employee.events.filter(id=event_id, company=employee.company).first()

        if not event:
            return Response(
                {"detail": "Evento no encontrado."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if request.method == "DELETE":
            event.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)

        serializer = EmployeeEventSerializer(event, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def _create_status_event(self, employee, previous_status, title):
        EmployeeEvent.objects.create(
            company=employee.company,
            employee=employee,
            event_type=EmployeeEvent.EventType.STATUS_CHANGE,
            title=title,
            description=(
                f"Cambio de estado: {previous_status} → {employee.status}."
            ),
            event_date=timezone.localdate(),
            created_by=self.request.user,
        )
