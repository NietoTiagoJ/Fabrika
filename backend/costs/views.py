from decimal import Decimal

from django.db import transaction
from django.db.models import Q, Sum
from django.utils import timezone

from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from finance.services import (
    sync_financial_movement_for_cost,
    cancel_financial_movement_for_cost,
    sync_financial_movement_for_employee_cost,
    cancel_financial_movement_for_employee_cost,
)

from .models import (
    CostCategory,
    Cost,
    EmployeeCost,
    CostSetting,
)

from .serializers import (
    CostCategorySerializer,
    CostSerializer,
    CostListSerializer,
    CostMarkPaidSerializer,
    CostCancelSerializer,
    EmployeeCostSerializer,
    EmployeeCostListSerializer,
    EmployeeCostMarkPaidSerializer,
    EmployeeCostCancelSerializer,
    CostSettingSerializer,
    CostSettingCalculationSerializer,
)


def decimal_or_zero(value):
    return value or Decimal("0")


class CompanyQuerysetMixin:
    permission_classes = [IsAuthenticated]

    def get_company(self):
        return self.request.user.company

    def perform_create(self, serializer):
        serializer.save(company=self.get_company())


class CostCategoryViewSet(CompanyQuerysetMixin, viewsets.ModelViewSet):
    serializer_class = CostCategorySerializer

    def get_queryset(self):
        queryset = (
            CostCategory.objects
            .filter(company=self.get_company())
            .select_related("parent")
        )

        active = self.request.query_params.get("active")
        parent = self.request.query_params.get("parent")
        search = self.request.query_params.get("search")

        if active is not None:
            queryset = queryset.filter(active=active.lower() == "true")

        if parent:
            queryset = queryset.filter(parent_id=parent)

        if search:
            queryset = queryset.filter(
                Q(name__icontains=search) |
                Q(description__icontains=search)
            )

        return queryset


class CostViewSet(CompanyQuerysetMixin, viewsets.ModelViewSet):
    serializer_class = CostSerializer

    def get_serializer_class(self):
        if self.action == "list":
            return CostListSerializer

        return CostSerializer

    def get_queryset(self):
        queryset = (
            Cost.objects
            .filter(company=self.get_company())
            .select_related("category", "created_by")
        )

        active = self.request.query_params.get("active")
        category = self.request.query_params.get("category")
        cost_type = self.request.query_params.get("cost_type")
        behavior = self.request.query_params.get("behavior")
        periodicity = self.request.query_params.get("periodicity")
        payment_status = self.request.query_params.get("payment_status")
        supplier = self.request.query_params.get("supplier")
        affects_break_even = self.request.query_params.get("affects_break_even")
        affects_profit = self.request.query_params.get("affects_profit")
        overdue = self.request.query_params.get("overdue")
        start_date = self.request.query_params.get("start_date")
        end_date = self.request.query_params.get("end_date")
        search = self.request.query_params.get("search")

        if active is not None:
            queryset = queryset.filter(active=active.lower() == "true")

        if category:
            queryset = queryset.filter(category_id=category)

        if cost_type:
            queryset = queryset.filter(cost_type=cost_type)

        if behavior:
            queryset = queryset.filter(behavior=behavior)

        if periodicity:
            queryset = queryset.filter(periodicity=periodicity)

        if payment_status:
            queryset = queryset.filter(payment_status=payment_status)

        if supplier:
            queryset = queryset.filter(supplier__icontains=supplier)

        if affects_break_even is not None:
            queryset = queryset.filter(
                affects_break_even=affects_break_even.lower() == "true"
            )

        if affects_profit is not None:
            queryset = queryset.filter(
                affects_profit=affects_profit.lower() == "true"
            )

        if overdue is not None and overdue.lower() == "true":
            queryset = queryset.exclude(payment_status="paid").filter(
                due_date__lt=timezone.localdate()
            )

        if start_date:
            queryset = queryset.filter(
                Q(due_date__gte=start_date) |
                Q(period_start__gte=start_date)
            )

        if end_date:
            queryset = queryset.filter(
                Q(due_date__lte=end_date) |
                Q(period_end__lte=end_date)
            )

        if search:
            queryset = queryset.filter(
                Q(name__icontains=search) |
                Q(description__icontains=search) |
                Q(supplier__icontains=search) |
                Q(invoice_number__icontains=search) |
                Q(reference_number__icontains=search) |
                Q(notes__icontains=search)
            )

        return queryset

    def perform_create(self, serializer):
        serializer.save(
            company=self.get_company(),
            created_by=self.request.user,
        )

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def mark_paid(self, request, pk=None):
        cost = self.get_object()

        serializer = CostMarkPaidSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        paid_amount = serializer.validated_data.get("paid_amount")
        paid_date = serializer.validated_data.get(
            "paid_date",
            timezone.localdate(),
        )
        payment_method = serializer.validated_data.get("payment_method")
        reference_number = serializer.validated_data.get("reference_number")
        invoice_number = serializer.validated_data.get("invoice_number")
        notes = serializer.validated_data.get("notes")

        cost.mark_paid(
            paid_amount=paid_amount,
            paid_date=paid_date,
        )

        fields_to_update = []

        if payment_method is not None:
            cost.payment_method = payment_method
            fields_to_update.append("payment_method")

        if reference_number is not None:
            cost.reference_number = reference_number
            fields_to_update.append("reference_number")

        if invoice_number is not None:
            cost.invoice_number = invoice_number
            fields_to_update.append("invoice_number")

        if notes is not None:
            cost.notes = notes
            fields_to_update.append("notes")

        if fields_to_update:
            fields_to_update.append("updated_at")
            cost.save(update_fields=fields_to_update)

        movement, movement_created = sync_financial_movement_for_cost(
            cost,
            user=request.user,
        )

        response_serializer = CostSerializer(
            cost,
            context={"request": request},
        )

        return Response({
            "success": True,
            "cost": response_serializer.data,
            "financial_movement": {
                "id": movement.id,
                "created": movement_created,
            },
        })

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def cancel(self, request, pk=None):
        cost = self.get_object()

        serializer = CostCancelSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        reason = serializer.validated_data.get("reason", "")

        movement = cancel_financial_movement_for_cost(
            cost,
            reason=reason or "Costo cancelado desde API.",
        )

        cost.cancel(reason=reason)

        response_serializer = CostSerializer(
            cost,
            context={"request": request},
        )

        return Response({
            "success": True,
            "cost": response_serializer.data,
            "financial_movement_cancelled": movement.id if movement else None,
        })

    @transaction.atomic
    def perform_destroy(self, instance):
        cancel_financial_movement_for_cost(
            instance,
            reason="Costo eliminado desde API.",
        )
        instance.delete()

    @action(detail=False, methods=["get"])
    def summary(self, request):
        queryset = self.get_queryset()

        total = decimal_or_zero(
            queryset.aggregate(total=Sum("amount"))["total"]
        )

        paid = decimal_or_zero(
            queryset.filter(payment_status="paid").aggregate(
                total=Sum("amount")
            )["total"]
        )

        pending = decimal_or_zero(
            queryset.filter(
                payment_status__in=["pending", "partial", "overdue"]
            ).aggregate(total=Sum("amount"))["total"]
        )

        overdue = decimal_or_zero(
            queryset.exclude(payment_status="paid").filter(
                due_date__lt=timezone.localdate()
            ).aggregate(total=Sum("amount"))["total"]
        )

        monthly_equivalent = Decimal("0")
        for cost in queryset:
            monthly_equivalent += cost.monthly_equivalent

        by_category = (
            queryset
            .values("category__name")
            .annotate(amount=Sum("amount"))
            .order_by("-amount")
        )

        by_behavior = (
            queryset
            .values("behavior")
            .annotate(amount=Sum("amount"))
            .order_by("-amount")
        )

        return Response({
            "total": total,
            "paid": paid,
            "pending": pending,
            "overdue": overdue,
            "monthly_equivalent": monthly_equivalent,
            "by_category": [
                {
                    "category": item["category__name"] or "Sin categoría",
                    "amount": item["amount"] or Decimal("0"),
                }
                for item in by_category
            ],
            "by_behavior": [
                {
                    "behavior": item["behavior"],
                    "amount": item["amount"] or Decimal("0"),
                }
                for item in by_behavior
            ],
        })


class EmployeeCostViewSet(CompanyQuerysetMixin, viewsets.ModelViewSet):
    serializer_class = EmployeeCostSerializer

    def get_serializer_class(self):
        if self.action == "list":
            return EmployeeCostListSerializer

        return EmployeeCostSerializer

    def get_queryset(self):
        queryset = (
            EmployeeCost.objects
            .filter(company=self.get_company())
            .select_related("order", "created_by")
        )

        employee_name = self.request.query_params.get("employee_name")
        cost_type = self.request.query_params.get("cost_type")
        payment_status = self.request.query_params.get("payment_status")
        order = self.request.query_params.get("order")
        overdue = self.request.query_params.get("overdue")
        start_date = self.request.query_params.get("start_date")
        end_date = self.request.query_params.get("end_date")
        search = self.request.query_params.get("search")

        if employee_name:
            queryset = queryset.filter(employee_name__icontains=employee_name)

        if cost_type:
            queryset = queryset.filter(cost_type=cost_type)

        if payment_status:
            queryset = queryset.filter(payment_status=payment_status)

        if order:
            queryset = queryset.filter(order_id=order)

        if overdue is not None and overdue.lower() == "true":
            queryset = queryset.exclude(payment_status="paid").filter(
                due_date__lt=timezone.localdate()
            )

        if start_date:
            queryset = queryset.filter(
                Q(due_date__gte=start_date) |
                Q(period_start__gte=start_date) |
                Q(paid_date__gte=start_date)
            )

        if end_date:
            queryset = queryset.filter(
                Q(due_date__lte=end_date) |
                Q(period_end__lte=end_date) |
                Q(paid_date__lte=end_date)
            )

        if search:
            queryset = queryset.filter(
                Q(employee_name__icontains=search) |
                Q(employee_role__icontains=search) |
                Q(reference_number__icontains=search) |
                Q(notes__icontains=search)
            )

        return queryset

    def perform_create(self, serializer):
        serializer.save(
            company=self.get_company(),
            created_by=self.request.user,
        )

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def mark_paid(self, request, pk=None):
        employee_cost = self.get_object()

        serializer = EmployeeCostMarkPaidSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        paid_amount = serializer.validated_data.get("paid_amount")
        paid_date = serializer.validated_data.get(
            "paid_date",
            timezone.localdate(),
        )
        payment_method = serializer.validated_data.get("payment_method")
        reference_number = serializer.validated_data.get("reference_number")
        notes = serializer.validated_data.get("notes")

        employee_cost.mark_paid(
            paid_amount=paid_amount,
            paid_date=paid_date,
        )

        fields_to_update = []

        if payment_method is not None:
            employee_cost.payment_method = payment_method
            fields_to_update.append("payment_method")

        if reference_number is not None:
            employee_cost.reference_number = reference_number
            fields_to_update.append("reference_number")

        if notes is not None:
            employee_cost.notes = notes
            fields_to_update.append("notes")

        if fields_to_update:
            fields_to_update.append("updated_at")
            employee_cost.save(update_fields=fields_to_update)

        movement, movement_created = sync_financial_movement_for_employee_cost(
            employee_cost,
            user=request.user,
        )

        response_serializer = EmployeeCostSerializer(
            employee_cost,
            context={"request": request},
        )

        return Response({
            "success": True,
            "employee_cost": response_serializer.data,
            "financial_movement": {
                "id": movement.id,
                "created": movement_created,
            },
        })

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def cancel(self, request, pk=None):
        employee_cost = self.get_object()

        serializer = EmployeeCostCancelSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        reason = serializer.validated_data.get("reason", "")

        movement = cancel_financial_movement_for_employee_cost(
            employee_cost,
            reason=reason or "Costo de empleado cancelado desde API.",
        )

        employee_cost.cancel(reason=reason)

        response_serializer = EmployeeCostSerializer(
            employee_cost,
            context={"request": request},
        )

        return Response({
            "success": True,
            "employee_cost": response_serializer.data,
            "financial_movement_cancelled": movement.id if movement else None,
        })

    @transaction.atomic
    def perform_destroy(self, instance):
        cancel_financial_movement_for_employee_cost(
            instance,
            reason="Costo de empleado eliminado desde API.",
        )
        instance.delete()

    @action(detail=False, methods=["get"])
    def summary(self, request):
        queryset = self.get_queryset()

        total = decimal_or_zero(
            queryset.aggregate(total=Sum("amount"))["total"]
        )

        paid = decimal_or_zero(
            queryset.filter(payment_status="paid").aggregate(
                total=Sum("amount")
            )["total"]
        )

        pending = decimal_or_zero(
            queryset.filter(
                payment_status__in=["pending", "partial", "overdue"]
            ).aggregate(total=Sum("amount"))["total"]
        )

        overdue = decimal_or_zero(
            queryset.exclude(payment_status="paid").filter(
                due_date__lt=timezone.localdate()
            ).aggregate(total=Sum("amount"))["total"]
        )

        by_employee = (
            queryset
            .values("employee_name")
            .annotate(amount=Sum("amount"))
            .order_by("-amount")
        )

        by_type = (
            queryset
            .values("cost_type")
            .annotate(amount=Sum("amount"))
            .order_by("-amount")
        )

        return Response({
            "total": total,
            "paid": paid,
            "pending": pending,
            "overdue": overdue,
            "by_employee": [
                {
                    "employee_name": item["employee_name"],
                    "amount": item["amount"] or Decimal("0"),
                }
                for item in by_employee
            ],
            "by_type": [
                {
                    "cost_type": item["cost_type"],
                    "amount": item["amount"] or Decimal("0"),
                }
                for item in by_type
            ],
        })


class CostSettingViewSet(CompanyQuerysetMixin, viewsets.ModelViewSet):
    serializer_class = CostSettingSerializer

    def get_queryset(self):
        return CostSetting.objects.filter(company=self.get_company())

    def perform_create(self, serializer):
        serializer.save(company=self.get_company())

    @action(detail=False, methods=["get"])
    def mine(self, request):
        setting, created = CostSetting.objects.get_or_create(
            company=self.get_company()
        )

        serializer = self.get_serializer(setting)
        return Response(serializer.data)

    @action(detail=True, methods=["post"])
    def calculate_fees(self, request, pk=None):
        setting = self.get_object()

        serializer = CostSettingCalculationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        amount = serializer.validated_data["amount"]

        return Response({
            "amount": amount,
            "payment_fee": setting.calculate_payment_fee(amount),
            "marketplace_fee": setting.calculate_marketplace_fee(amount),
            "tax_amount": setting.calculate_tax_amount(amount),
        })