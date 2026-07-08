from decimal import Decimal

from django.db import transaction
from django.db.models import Q, Sum
from django.utils import timezone

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import (
    Printer,
    PrinterMaintenance,
    PrinterModel,
    PrinterStatusLog,
    PrinterUsageLog,
)
from .serializers import (
    PrinterChangeStatusSerializer,
    PrinterMaintenanceSerializer,
    PrinterModelSerializer,
    PrinterRegisterHoursSerializer,
    PrinterSerializer,
    PrinterStatusLogSerializer,
    PrinterUsageLogSerializer,
)


# ============================================================
# BASE MIXIN
# ============================================================

class CompanyQuerysetMixin:
    permission_classes = [IsAuthenticated]

    def get_company(self):
        return self.request.user.company

    def perform_create(self, serializer):
        serializer.save(company=self.get_company())


# ============================================================
# PRINTER MODEL
# ============================================================

class PrinterModelViewSet(CompanyQuerysetMixin, viewsets.ModelViewSet):
    serializer_class = PrinterModelSerializer

    def get_queryset(self):
        queryset = PrinterModel.objects.filter(
            company=self.get_company(),
        )

        active = self.request.query_params.get("active")
        technology = self.request.query_params.get("technology")
        search = self.request.query_params.get("search")

        if active is not None:
            queryset = queryset.filter(active=active.lower() == "true")

        if technology:
            queryset = queryset.filter(technology=technology)

        if search:
            queryset = queryset.filter(
                Q(brand__icontains=search) |
                Q(name__icontains=search) |
                Q(notes__icontains=search)
            )

        return queryset.order_by("brand", "name")


# ============================================================
# PRINTER
# ============================================================

class PrinterViewSet(CompanyQuerysetMixin, viewsets.ModelViewSet):
    serializer_class = PrinterSerializer

    def get_queryset(self):
        queryset = (
            Printer.objects
            .filter(company=self.get_company())
            .select_related("printer_model", "company")
        )

        active = self.request.query_params.get("active")
        status_param = self.request.query_params.get("status")
        printer_model = self.request.query_params.get("printer_model")
        technology = self.request.query_params.get("technology")
        available = self.request.query_params.get("available")
        maintenance_due = self.request.query_params.get("maintenance_due")
        search = self.request.query_params.get("search")

        if active is not None:
            queryset = queryset.filter(active=active.lower() == "true")

        if status_param:
            queryset = queryset.filter(status=status_param)

        if printer_model:
            queryset = queryset.filter(printer_model_id=printer_model)

        if technology:
            queryset = queryset.filter(printer_model__technology=technology)

        if available is not None and available.lower() == "true":
            queryset = queryset.filter(active=True, status="available")

        if search:
            queryset = queryset.filter(
                Q(name__icontains=search) |
                Q(model__icontains=search) |
                Q(internal_code__icontains=search) |
                Q(serial_number__icontains=search) |
                Q(location__icontains=search) |
                Q(printer_model__brand__icontains=search) |
                Q(printer_model__name__icontains=search)
            )

        # needs_maintenance es property. Para MVP filtramos en Python.
        if maintenance_due is not None and maintenance_due.lower() == "true":
            ids = [printer.id for printer in queryset if printer.needs_maintenance]
            queryset = queryset.filter(id__in=ids)

        return queryset.order_by("name")

    def _create_status_log(self, printer, previous_status, new_status, reason=""):
        return PrinterStatusLog.objects.create(
            company=printer.company,
            printer=printer,
            previous_status=previous_status or "",
            new_status=new_status,
            reason=reason or "",
            changed_by=self.request.user,
        )

    def _set_status(self, printer, new_status, reason=""):
        previous_status = printer.status
        printer.status = new_status
        printer.save(update_fields=["status", "updated_at"])

        if previous_status != new_status:
            self._create_status_log(
                printer=printer,
                previous_status=previous_status,
                new_status=new_status,
                reason=reason,
            )

        serializer = self.get_serializer(printer)
        return Response(serializer.data)

    @action(detail=False, methods=["get"])
    def stats(self, request):
        printers = list(
            Printer.objects
            .filter(company=self.get_company(), active=True)
            .select_related("printer_model")
        )

        total_printers = len(printers)
        available = len([printer for printer in printers if printer.status == "available"])
        reserved = len([printer for printer in printers if printer.status == "reserved"])
        printing = len([printer for printer in printers if printer.status == "printing"])
        maintenance = len([printer for printer in printers if printer.status == "maintenance"])
        offline = len([printer for printer in printers if printer.status == "offline"])
        needs_maintenance = len([printer for printer in printers if printer.needs_maintenance])

        total_daily_capacity = sum(
            (printer.daily_capacity_hours or Decimal("0"))
            for printer in printers
        )

        total_print_hours = sum(
            (printer.total_print_hours or Decimal("0"))
            for printer in printers
        )

        total_cost_per_hour_sum = sum(
            (printer.total_cost_per_hour or Decimal("0"))
            for printer in printers
        )

        average_cost_per_hour = Decimal("0")
        if total_printers > 0:
            average_cost_per_hour = round(total_cost_per_hour_sum / total_printers, 2)

        return Response({
            "total_printers": total_printers,
            "available": available,
            "reserved": reserved,
            "printing": printing,
            "maintenance": maintenance,
            "offline": offline,
            "needs_maintenance": needs_maintenance,
            "total_daily_capacity_hours": total_daily_capacity,
            "total_print_hours": total_print_hours,
            "average_cost_per_hour": average_cost_per_hour,
        })

    @action(detail=False, methods=["get"], url_path="available")
    def available_printers(self, request):
        queryset = [
            printer for printer in self.get_queryset().filter(active=True, status="available")
            if printer.is_available_for_production
        ]

        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=["get"], url_path="maintenance-due")
    def maintenance_due(self, request):
        queryset = [
            printer for printer in self.get_queryset().filter(active=True)
            if printer.needs_maintenance
        ]

        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=["post"], url_path="change-status")
    def change_status(self, request, pk=None):
        printer = self.get_object()

        serializer = PrinterChangeStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        return self._set_status(
            printer=printer,
            new_status=serializer.validated_data["status"],
            reason=serializer.validated_data.get("reason", ""),
        )

    @action(detail=True, methods=["post"], url_path="mark-available")
    def mark_available(self, request, pk=None):
        printer = self.get_object()
        reason = request.data.get("reason", "Marcada disponible desde operación.")
        return self._set_status(printer, "available", reason)

    @action(detail=True, methods=["post"], url_path="mark-maintenance")
    def mark_maintenance(self, request, pk=None):
        printer = self.get_object()
        reason = request.data.get("reason", "Marcada en mantenimiento desde operación.")
        return self._set_status(printer, "maintenance", reason)

    @action(detail=True, methods=["post"], url_path="mark-offline")
    def mark_offline(self, request, pk=None):
        printer = self.get_object()
        reason = request.data.get("reason", "Marcada fuera de servicio desde operación.")
        return self._set_status(printer, "offline", reason)

    @action(detail=True, methods=["post"], url_path="register-hours")
    @transaction.atomic
    def register_hours(self, request, pk=None):
        printer = self.get_object()

        serializer = PrinterRegisterHoursSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        usage_log = PrinterUsageLog.objects.create(
            company=printer.company,
            printer=printer,
            started_at=data.get("started_at"),
            ended_at=data.get("ended_at"),
            hours=data["hours"],
            material_used=data.get("material_used", Decimal("0.00")),
            notes=data.get("notes", ""),
            created_by=request.user,
        )

        printer.register_print_hours(data["hours"])

        if data.get("set_available_after"):
            previous_status = printer.status
            printer.status = "available"
            printer.save(update_fields=["status", "updated_at"])

            if previous_status != "available":
                self._create_status_log(
                    printer=printer,
                    previous_status=previous_status,
                    new_status="available",
                    reason="La impresora se marcó disponible al registrar horas.",
                )

        response_serializer = PrinterUsageLogSerializer(
            usage_log,
            context={"request": request},
        )
        return Response(response_serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get"], url_path="history")
    def history(self, request, pk=None):
        printer = self.get_object()

        usage_logs = printer.usage_logs.all()[:10]
        maintenances = printer.maintenances.all()[:10]
        status_logs = printer.status_logs.all()[:10]

        return Response({
            "usage_logs": PrinterUsageLogSerializer(
                usage_logs,
                many=True,
                context={"request": request},
            ).data,
            "maintenances": PrinterMaintenanceSerializer(
                maintenances,
                many=True,
                context={"request": request},
            ).data,
            "status_logs": PrinterStatusLogSerializer(
                status_logs,
                many=True,
                context={"request": request},
            ).data,
        })


# ============================================================
# PRINTER MAINTENANCE
# ============================================================

class PrinterMaintenanceViewSet(CompanyQuerysetMixin, viewsets.ModelViewSet):
    serializer_class = PrinterMaintenanceSerializer

    def get_queryset(self):
        queryset = (
            PrinterMaintenance.objects
            .filter(company=self.get_company())
            .select_related("printer", "printer__printer_model", "created_by")
        )

        printer = self.request.query_params.get("printer")
        maintenance_type = self.request.query_params.get("maintenance_type")
        status_param = self.request.query_params.get("status")
        start_date = self.request.query_params.get("start_date")
        end_date = self.request.query_params.get("end_date")

        if printer:
            queryset = queryset.filter(printer_id=printer)

        if maintenance_type:
            queryset = queryset.filter(maintenance_type=maintenance_type)

        if status_param:
            queryset = queryset.filter(status=status_param)

        if start_date:
            queryset = queryset.filter(date__gte=start_date)

        if end_date:
            queryset = queryset.filter(date__lte=end_date)

        return queryset

    def perform_create(self, serializer):
        maintenance = serializer.save(
            company=self.get_company(),
            created_by=self.request.user,
        )
        maintenance.apply_to_printer()

    def perform_update(self, serializer):
        maintenance = serializer.save()
        maintenance.apply_to_printer()


# ============================================================
# PRINTER USAGE LOG
# ============================================================

class PrinterUsageLogViewSet(CompanyQuerysetMixin, viewsets.ModelViewSet):
    serializer_class = PrinterUsageLogSerializer

    def get_queryset(self):
        queryset = (
            PrinterUsageLog.objects
            .filter(company=self.get_company())
            .select_related(
                "printer",
                "printer__printer_model",
                "production_queue",
                "production_job",
                "created_by",
            )
        )

        printer = self.request.query_params.get("printer")
        production_queue = self.request.query_params.get("production_queue")
        production_job = self.request.query_params.get("production_job")
        start_date = self.request.query_params.get("start_date")
        end_date = self.request.query_params.get("end_date")

        if printer:
            queryset = queryset.filter(printer_id=printer)

        if production_queue:
            queryset = queryset.filter(production_queue_id=production_queue)

        if production_job:
            queryset = queryset.filter(production_job_id=production_job)

        if start_date:
            queryset = queryset.filter(created_at__date__gte=start_date)

        if end_date:
            queryset = queryset.filter(created_at__date__lte=end_date)

        return queryset

    @transaction.atomic
    def perform_create(self, serializer):
        usage_log = serializer.save(
            company=self.get_company(),
            created_by=self.request.user,
        )
        usage_log.printer.register_print_hours(usage_log.hours)

    @transaction.atomic
    def perform_update(self, serializer):
        old_log = PrinterUsageLog.objects.get(pk=serializer.instance.pk)
        old_printer = old_log.printer
        old_hours = old_log.hours

        usage_log = serializer.save()

        # Reversa simple para mantener total_print_hours consistente si se corrige el log.
        old_printer.total_print_hours -= old_hours
        if old_printer.total_print_hours < 0:
            old_printer.total_print_hours = Decimal("0")
        old_printer.save(update_fields=["total_print_hours", "updated_at"])

        usage_log.printer.register_print_hours(usage_log.hours)

    @transaction.atomic
    def perform_destroy(self, instance):
        printer = instance.printer
        hours = instance.hours

        instance.delete()

        printer.total_print_hours -= hours
        if printer.total_print_hours < 0:
            printer.total_print_hours = Decimal("0")
        printer.save(update_fields=["total_print_hours", "updated_at"])


# ============================================================
# PRINTER STATUS LOG
# Solo lectura desde API operativa.
# ============================================================

class PrinterStatusLogViewSet(CompanyQuerysetMixin, viewsets.ReadOnlyModelViewSet):
    serializer_class = PrinterStatusLogSerializer

    def get_queryset(self):
        queryset = (
            PrinterStatusLog.objects
            .filter(company=self.get_company())
            .select_related("printer", "changed_by")
        )

        printer = self.request.query_params.get("printer")
        new_status = self.request.query_params.get("new_status")
        start_date = self.request.query_params.get("start_date")
        end_date = self.request.query_params.get("end_date")

        if printer:
            queryset = queryset.filter(printer_id=printer)

        if new_status:
            queryset = queryset.filter(new_status=new_status)

        if start_date:
            queryset = queryset.filter(created_at__date__gte=start_date)

        if end_date:
            queryset = queryset.filter(created_at__date__lte=end_date)

        return queryset
