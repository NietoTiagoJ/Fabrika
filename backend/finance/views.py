from decimal import Decimal

from django.db.models import Sum, Q
from django.utils import timezone

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .services import sync_existing_financial_movements

from .services import ensure_default_finance_data

from costs.models import Cost, EmployeeCost
from orders.models import Order

from .models import (
    FinancialPeriod,
    FinancialAccount,
    PaymentMethod,
    FinancialCategory,
    FinancialMovement,
    ReserveFund,
    ReserveFundTransaction,
    FinancialGoal,
    ProfitDistribution,
    FinancialAttachment,
)

from .serializers import (
    FinancialPeriodSerializer,
    FinancialAccountSerializer,
    PaymentMethodSerializer,
    FinancialCategorySerializer,
    FinancialMovementSerializer,
    FinancialMovementListSerializer,
    FinancialMovementCompleteSerializer,
    FinancialMovementCancelSerializer,
    ReserveFundSerializer,
    ReserveFundTransactionSerializer,
    FinancialGoalSerializer,
    ProfitDistributionSerializer,
    ProfitDistributionMarkPaidSerializer,
    FinancialAttachmentSerializer,
)


# ============================================================
# HELPERS
# ============================================================

def decimal_or_zero(value):
    return value or Decimal("0")


def safe_decimal(value):
    if value is None:
        return Decimal("0")
    return value


def get_month_range(request):
    """
    Si llegan start_date y end_date por query params, usa esas fechas.
    Si no llegan, usa el mes actual.
    """

    today = timezone.localdate()

    start_date = request.query_params.get("start_date")
    end_date = request.query_params.get("end_date")

    if not start_date:
        start_date = today.replace(day=1)

    if not end_date:
        end_date = today

    return start_date, end_date


def calculate_margin_percent(profit, sale_amount):
    sale_amount = safe_decimal(sale_amount)
    profit = safe_decimal(profit)

    if sale_amount <= 0:
        return Decimal("0")

    return round((profit / sale_amount) * Decimal("100"), 2)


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
# FINANCIAL PERIOD
# ============================================================

class FinancialPeriodViewSet(CompanyQuerysetMixin, viewsets.ModelViewSet):
    serializer_class = FinancialPeriodSerializer

    def get_queryset(self):
        queryset = FinancialPeriod.objects.filter(
            company=self.get_company()
        )

        status_param = self.request.query_params.get("status")
        period_type = self.request.query_params.get("period_type")

        if status_param:
            queryset = queryset.filter(status=status_param)

        if period_type:
            queryset = queryset.filter(period_type=period_type)

        return queryset

    @action(detail=True, methods=["post"])
    def close(self, request, pk=None):
        period = self.get_object()
        period.close()

        serializer = self.get_serializer(period)
        return Response(serializer.data)


# ============================================================
# FINANCIAL ACCOUNT
# ============================================================

class FinancialAccountViewSet(CompanyQuerysetMixin, viewsets.ModelViewSet):
    serializer_class = FinancialAccountSerializer

    def get_queryset(self):
        queryset = FinancialAccount.objects.filter(
            company=self.get_company()
        )

        active = self.request.query_params.get("active")
        account_type = self.request.query_params.get("account_type")

        if active is not None:
            queryset = queryset.filter(active=active.lower() == "true")

        if account_type:
            queryset = queryset.filter(account_type=account_type)

        return queryset

    @action(detail=True, methods=["post"])
    def recalculate_balance(self, request, pk=None):
        account = self.get_object()
        account.recalculate_balance()

        serializer = self.get_serializer(account)
        return Response(serializer.data)


# ============================================================
# PAYMENT METHOD
# ============================================================

class PaymentMethodViewSet(CompanyQuerysetMixin, viewsets.ModelViewSet):
    serializer_class = PaymentMethodSerializer

    def get_queryset(self):
        queryset = PaymentMethod.objects.filter(
            company=self.get_company()
        )

        active = self.request.query_params.get("active")
        method_type = self.request.query_params.get("method_type")

        if active is not None:
            queryset = queryset.filter(active=active.lower() == "true")

        if method_type:
            queryset = queryset.filter(method_type=method_type)

        return queryset


# ============================================================
# FINANCIAL CATEGORY
# ============================================================

class FinancialCategoryViewSet(CompanyQuerysetMixin, viewsets.ModelViewSet):
    serializer_class = FinancialCategorySerializer

    def get_queryset(self):
        queryset = FinancialCategory.objects.filter(
            company=self.get_company()
        ).select_related("parent")

        active = self.request.query_params.get("active")
        category_type = self.request.query_params.get("category_type")
        parent = self.request.query_params.get("parent")
        search = self.request.query_params.get("search")

        if active is not None:
            queryset = queryset.filter(active=active.lower() == "true")

        if category_type:
            queryset = queryset.filter(category_type=category_type)

        if parent:
            queryset = queryset.filter(parent_id=parent)

        if search:
            queryset = queryset.filter(
                Q(name__icontains=search) |
                Q(description__icontains=search)
            )

        return queryset


# ============================================================
# FINANCIAL MOVEMENT
# ============================================================

class FinancialMovementViewSet(CompanyQuerysetMixin, viewsets.ModelViewSet):
    serializer_class = FinancialMovementSerializer

    def get_serializer_class(self):
        if self.action == "list":
            return FinancialMovementListSerializer

        return FinancialMovementSerializer

    def get_queryset(self):
        queryset = (
            FinancialMovement.objects
            .filter(company=self.get_company())
            .select_related(
                "period",
                "account",
                "destination_account",
                "category",
                "payment_method",
                "client",
                "order",
                "order_payment",
                "cost",
                "employee_cost",
                "commercial_contact",
                "inventory_item",
                "inventory_movement",
                "reserve_fund",
                "profit_distribution",
                "created_by",
            )
        )


        commercial_contact = self.request.query_params.get("commercial_contact")
        movement_type = self.request.query_params.get("movement_type")
        status_param = self.request.query_params.get("status")
        origin = self.request.query_params.get("origin")
        account = self.request.query_params.get("account")
        category = self.request.query_params.get("category")
        client = self.request.query_params.get("client")
        order = self.request.query_params.get("order")
        start_date = self.request.query_params.get("start_date")
        end_date = self.request.query_params.get("end_date")
        search = self.request.query_params.get("search")
        overdue = self.request.query_params.get("overdue")


        if commercial_contact:
            queryset = queryset.filter(commercial_contact_id=commercial_contact)

        if movement_type:
            queryset = queryset.filter(movement_type=movement_type)

        if status_param:
            queryset = queryset.filter(status=status_param)

        if origin:
            queryset = queryset.filter(origin=origin)

        if account:
            queryset = queryset.filter(
                Q(account_id=account) |
                Q(destination_account_id=account)
            )

        if category:
            queryset = queryset.filter(category_id=category)

        if client:
            queryset = queryset.filter(client_id=client)

        if order:
            queryset = queryset.filter(order_id=order)

        if start_date:
            queryset = queryset.filter(transaction_date__gte=start_date)

        if end_date:
            queryset = queryset.filter(transaction_date__lte=end_date)

        if overdue is not None and overdue.lower() == "true":
            queryset = queryset.filter(
                status="pending",
                due_date__lt=timezone.localdate(),
            )

        if search:
            queryset = queryset.filter(
                Q(description__icontains=search) |
                Q(notes__icontains=search) |
                Q(reference_number__icontains=search) |
                Q(commercial_contact__name__icontains=search) |
                Q(commercial_contact__trade_name__icontains=search) |                
                Q(receipt_number__icontains=search)
                
            )

        return queryset

    def recalculate_related_accounts(self, movement):
        accounts = []

        if movement.account_id:
            accounts.append(movement.account)

        if movement.destination_account_id:
            accounts.append(movement.destination_account)

        for account in accounts:
            account.recalculate_balance()

    def perform_create(self, serializer):
        movement = serializer.save(
            company=self.get_company(),
            created_by=self.request.user,
        )

        self.recalculate_related_accounts(movement)

    def perform_update(self, serializer):
        old_movement = FinancialMovement.objects.get(pk=serializer.instance.pk)

        old_account = old_movement.account
        old_destination_account = old_movement.destination_account

        movement = serializer.save()

        accounts = []

        if old_account:
            accounts.append(old_account)

        if old_destination_account:
            accounts.append(old_destination_account)

        if movement.account:
            accounts.append(movement.account)

        if movement.destination_account:
            accounts.append(movement.destination_account)

        unique_accounts = {account.id: account for account in accounts}.values()

        for account in unique_accounts:
            account.recalculate_balance()

    def perform_destroy(self, instance):
        account = instance.account
        destination_account = instance.destination_account

        instance.delete()

        if account:
            account.recalculate_balance()

        if destination_account:
            destination_account.recalculate_balance()

    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        movement = self.get_object()

        serializer = FinancialMovementCompleteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        paid_date = serializer.validated_data.get(
            "paid_date",
            timezone.localdate(),
        )

        reference_number = serializer.validated_data.get("reference_number")
        receipt_number = serializer.validated_data.get("receipt_number")
        notes = serializer.validated_data.get("notes")

        movement.status = "completed"
        movement.paid_date = paid_date

        if reference_number is not None:
            movement.reference_number = reference_number

        if receipt_number is not None:
            movement.receipt_number = receipt_number

        if notes is not None:
            movement.notes = notes

        movement.save()

        self.recalculate_related_accounts(movement)

        response_serializer = FinancialMovementSerializer(
            movement,
            context={"request": request},
        )

        return Response(response_serializer.data)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        movement = self.get_object()

        serializer = FinancialMovementCancelSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        reason = serializer.validated_data.get("reason", "")

        movement.cancel(reason=reason)

        self.recalculate_related_accounts(movement)

        response_serializer = FinancialMovementSerializer(
            movement,
            context={"request": request},
        )

        return Response(response_serializer.data)


# ============================================================
# RESERVE FUND
# ============================================================

class ReserveFundViewSet(CompanyQuerysetMixin, viewsets.ModelViewSet):
    serializer_class = ReserveFundSerializer

    def get_queryset(self):
        queryset = ReserveFund.objects.filter(
            company=self.get_company()
        ).select_related("account")

        active = self.request.query_params.get("active")

        if active is not None:
            queryset = queryset.filter(active=active.lower() == "true")

        return queryset


class ReserveFundTransactionViewSet(CompanyQuerysetMixin, viewsets.ModelViewSet):
    serializer_class = ReserveFundTransactionSerializer

    def get_queryset(self):
        queryset = (
            ReserveFundTransaction.objects
            .filter(company=self.get_company())
            .select_related("reserve_fund", "movement")
        )

        reserve_fund = self.request.query_params.get("reserve_fund")
        transaction_type = self.request.query_params.get("transaction_type")
        start_date = self.request.query_params.get("start_date")
        end_date = self.request.query_params.get("end_date")

        if reserve_fund:
            queryset = queryset.filter(reserve_fund_id=reserve_fund)

        if transaction_type:
            queryset = queryset.filter(transaction_type=transaction_type)

        if start_date:
            queryset = queryset.filter(date__gte=start_date)

        if end_date:
            queryset = queryset.filter(date__lte=end_date)

        return queryset

    def apply_reserve_delta(self, transaction, reverse=False):
        reserve_fund = transaction.reserve_fund
        amount = transaction.amount

        if reverse:
            amount = -amount

        if transaction.transaction_type == "contribution":
            reserve_fund.current_amount += amount

        elif transaction.transaction_type == "withdrawal":
            reserve_fund.current_amount -= amount

        elif transaction.transaction_type == "adjustment":
            reserve_fund.current_amount += amount

        if reserve_fund.current_amount < 0:
            reserve_fund.current_amount = Decimal("0")

        reserve_fund.save(update_fields=["current_amount", "updated_at"])

    def perform_create(self, serializer):
        transaction = serializer.save(company=self.get_company())
        self.apply_reserve_delta(transaction)

    def perform_update(self, serializer):
        old_transaction = ReserveFundTransaction.objects.get(
            pk=serializer.instance.pk
        )

        self.apply_reserve_delta(old_transaction, reverse=True)

        transaction = serializer.save()

        self.apply_reserve_delta(transaction)

    def perform_destroy(self, instance):
        self.apply_reserve_delta(instance, reverse=True)
        instance.delete()


# ============================================================
# FINANCIAL GOAL
# ============================================================

class FinancialGoalViewSet(CompanyQuerysetMixin, viewsets.ModelViewSet):
    serializer_class = FinancialGoalSerializer

    def get_queryset(self):
        queryset = FinancialGoal.objects.filter(
            company=self.get_company()
        )

        active = self.request.query_params.get("active")
        goal_type = self.request.query_params.get("goal_type")
        status_param = self.request.query_params.get("status")

        if active is not None:
            queryset = queryset.filter(active=active.lower() == "true")

        if goal_type:
            queryset = queryset.filter(goal_type=goal_type)

        if status_param:
            queryset = queryset.filter(status=status_param)

        return queryset


# ============================================================
# PROFIT DISTRIBUTION
# ============================================================

class ProfitDistributionViewSet(CompanyQuerysetMixin, viewsets.ModelViewSet):
    serializer_class = ProfitDistributionSerializer

    def get_queryset(self):
        queryset = (
            ProfitDistribution.objects
            .filter(company=self.get_company())
            .select_related("order", "reserve_fund", "created_by")
        )

        recipient_type = self.request.query_params.get("recipient_type")
        payment_status = self.request.query_params.get("payment_status")
        order = self.request.query_params.get("order")
        reserve_fund = self.request.query_params.get("reserve_fund")
        start_date = self.request.query_params.get("start_date")
        end_date = self.request.query_params.get("end_date")

        if recipient_type:
            queryset = queryset.filter(recipient_type=recipient_type)

        if payment_status:
            queryset = queryset.filter(payment_status=payment_status)

        if order:
            queryset = queryset.filter(order_id=order)

        if reserve_fund:
            queryset = queryset.filter(reserve_fund_id=reserve_fund)

        if start_date:
            queryset = queryset.filter(
                Q(period_start__gte=start_date) |
                Q(paid_date__gte=start_date)
            )

        if end_date:
            queryset = queryset.filter(
                Q(period_end__lte=end_date) |
                Q(paid_date__lte=end_date)
            )

        return queryset

    def perform_create(self, serializer):
        serializer.save(
            company=self.get_company(),
            created_by=self.request.user,
        )

    @action(detail=True, methods=["post"])
    def mark_paid(self, request, pk=None):
        distribution = self.get_object()

        serializer = ProfitDistributionMarkPaidSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        paid_date = serializer.validated_data.get(
            "paid_date",
            timezone.localdate(),
        )

        distribution.mark_paid(paid_date=paid_date)

        response_serializer = self.get_serializer(distribution)
        return Response(response_serializer.data)


# ============================================================
# FINANCIAL ATTACHMENT
# ============================================================

class FinancialAttachmentViewSet(CompanyQuerysetMixin, viewsets.ModelViewSet):
    serializer_class = FinancialAttachmentSerializer

    def get_queryset(self):
        queryset = (
            FinancialAttachment.objects
            .filter(company=self.get_company())
            .select_related(
                "movement",
                "cost",
                "employee_cost",
                "order",
                "reserve_fund",
                "financial_goal",
                "profit_distribution",
                "uploaded_by",
            )
        )

        movement = self.request.query_params.get("movement")
        cost = self.request.query_params.get("cost")
        employee_cost = self.request.query_params.get("employee_cost")
        order = self.request.query_params.get("order")
        reserve_fund = self.request.query_params.get("reserve_fund")

        if movement:
            queryset = queryset.filter(movement_id=movement)

        if cost:
            queryset = queryset.filter(cost_id=cost)

        if employee_cost:
            queryset = queryset.filter(employee_cost_id=employee_cost)

        if order:
            queryset = queryset.filter(order_id=order)

        if reserve_fund:
            queryset = queryset.filter(reserve_fund_id=reserve_fund)

        return queryset

    def perform_create(self, serializer):
        serializer.save(
            company=self.get_company(),
            uploaded_by=self.request.user,
        )


# ============================================================
# DASHBOARD FINANCIERO
# ============================================================

class FinanceDashboardView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        company = request.user.company
        start_date, end_date = get_month_range(request)

        orders = (
            Order.objects
            .filter(company=company)
            .exclude(status="cancelled")
        )

        if start_date:
            orders = orders.filter(created_at__date__gte=start_date)

        if end_date:
            orders = orders.filter(created_at__date__lte=end_date)

        billed = decimal_or_zero(
            orders.aggregate(total=Sum("final_price"))["total"]
        )

        pending_collection = decimal_or_zero(
            Order.objects
            .filter(company=company)
            .exclude(status="cancelled")
            .aggregate(total=Sum("pending_amount"))["total"]
        )

        collected = decimal_or_zero(
            FinancialMovement.objects.filter(
                company=company,
                movement_type="income",
                status="completed",
                transaction_date__gte=start_date,
                transaction_date__lte=end_date,
                affects_balance=True,
            ).aggregate(total=Sum("amount"))["total"]
        )

        costs_paid = decimal_or_zero(
            FinancialMovement.objects.filter(
                company=company,
                movement_type="expense",
                status="completed",
                transaction_date__gte=start_date,
                transaction_date__lte=end_date,
                affects_balance=True,
            ).aggregate(total=Sum("amount"))["total"]
        )

        pending_costs = decimal_or_zero(
            Cost.objects.filter(
                company=company,
                payment_status__in=["pending", "partial", "overdue"],
                active=True,
            ).aggregate(total=Sum("amount"))["total"]
        )

        pending_employee_costs = decimal_or_zero(
            EmployeeCost.objects.filter(
                company=company,
                payment_status__in=["pending", "partial", "overdue"],
            ).aggregate(total=Sum("amount"))["total"]
        )

        costs_pending = pending_costs + pending_employee_costs

        current_cash = decimal_or_zero(
            FinancialAccount.objects.filter(
                company=company,
                active=True,
                include_in_cashflow=True,
            ).aggregate(total=Sum("current_balance"))["total"]
        )

        real_result = collected - costs_paid
        projected_cash = current_cash + pending_collection - costs_pending

        income_by_category = (
            FinancialMovement.objects.filter(
                company=company,
                movement_type="income",
                status="completed",
                transaction_date__gte=start_date,
                transaction_date__lte=end_date,
            )
            .values("category__name")
            .annotate(amount=Sum("amount"))
            .order_by("-amount")
        )

        expense_by_category = (
            FinancialMovement.objects.filter(
                company=company,
                movement_type="expense",
                status="completed",
                transaction_date__gte=start_date,
                transaction_date__lte=end_date,
            )
            .values("category__name")
            .annotate(amount=Sum("amount"))
            .order_by("-amount")
        )

        recent_movements = (
            FinancialMovement.objects
            .filter(company=company)
            .select_related("account", "category", "client", "order")
            .order_by("-transaction_date", "-created_at")[:10]
        )

        return Response({
            "period": {
                "start_date": start_date,
                "end_date": end_date,
            },
            "summary": {
                "billed": billed,
                "collected": collected,
                "pending_collection": pending_collection,
                "costs_paid": costs_paid,
                "costs_pending": costs_pending,
                "real_result": real_result,
                "current_cash": current_cash,
                "projected_cash": projected_cash,
            },
            "income_by_category": [
                {
                    "category": item["category__name"] or "Sin categoría",
                    "amount": item["amount"] or Decimal("0"),
                }
                for item in income_by_category
            ],
            "expense_by_category": [
                {
                    "category": item["category__name"] or "Sin categoría",
                    "amount": item["amount"] or Decimal("0"),
                }
                for item in expense_by_category
            ],
            "recent_movements": FinancialMovementListSerializer(
                recent_movements,
                many=True,
                context={"request": request},
            ).data,
        })


# ============================================================
# CENTRO DE COBRANZAS
# ============================================================

class FinanceCollectionsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        company = request.user.company
        today = timezone.localdate()

        queryset = (
            Order.objects
            .filter(company=company)
            .exclude(status="cancelled")
            .filter(pending_amount__gt=0)
            .select_related("client")
            .order_by("due_date", "-created_at")
        )

        client = request.query_params.get("client")
        overdue = request.query_params.get("overdue")

        if client:
            queryset = queryset.filter(client_id=client)

        if overdue is not None and overdue.lower() == "true":
            queryset = queryset.filter(due_date__lt=today)

        items = []

        for order in queryset:
            due_date = getattr(order, "due_date", None)
            pending_amount = safe_decimal(getattr(order, "pending_amount", 0))
            paid_amount = safe_decimal(getattr(order, "paid_amount", 0))
            total_amount = safe_decimal(getattr(order, "final_price", 0))

            days_overdue = 0

            if due_date and due_date < today:
                days_overdue = (today - due_date).days

            if not due_date:
                collection_status = "sin_vencimiento"
            elif days_overdue >= 30:
                collection_status = "deuda_critica"
            elif days_overdue > 0:
                collection_status = "vencido"
            elif (due_date - today).days <= 3:
                collection_status = "vence_pronto"
            else:
                collection_status = "al_dia"

            items.append({
                "client_id": order.client_id,
                "client_name": str(order.client) if order.client else "Sin cliente",
                "order_id": order.id,
                "order_display": str(order),
                "total_amount": total_amount,
                "paid_amount": paid_amount,
                "pending_amount": pending_amount,
                "due_date": due_date,
                "days_overdue": days_overdue,
                "status": collection_status,
            })

        total_pending = sum(
            item["pending_amount"] for item in items
        )

        overdue_pending = sum(
            item["pending_amount"]
            for item in items
            if item["days_overdue"] > 0
        )

        return Response({
            "summary": {
                "clients_with_debt": len(set(item["client_id"] for item in items)),
                "orders_with_debt": len(items),
                "total_pending": total_pending,
                "overdue_pending": overdue_pending,
            },
            "items": items,
        })


# ============================================================
# RENTABILIDAD POR PEDIDO
# ============================================================

class FinanceProfitabilityOrdersView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        company = request.user.company
        start_date = request.query_params.get("start_date")
        end_date = request.query_params.get("end_date")

        queryset = (
            Order.objects
            .filter(company=company)
            .exclude(status="cancelled")
            .select_related("client", "quote")
            .order_by("-created_at")
        )

        if start_date:
            queryset = queryset.filter(created_at__date__gte=start_date)

        if end_date:
            queryset = queryset.filter(created_at__date__lte=end_date)

        items = []

        for order in queryset:
            sale_amount = safe_decimal(getattr(order, "final_price", 0))

            estimated_cost = Decimal("0")
            if getattr(order, "quote", None):
                estimated_cost = safe_decimal(
                    getattr(order.quote, "total_cost", 0)
                )

            real_cost = safe_decimal(getattr(order, "real_cost", 0))

            if real_cost <= 0:
                cost_base = estimated_cost
            else:
                cost_base = real_cost

            profit = sale_amount - cost_base
            margin_percent = calculate_margin_percent(profit, sale_amount)

            items.append({
                "order_id": order.id,
                "order_display": str(order),
                "client_id": order.client_id,
                "client_name": str(order.client) if order.client else "",
                "sale_amount": sale_amount,
                "estimated_cost": estimated_cost,
                "real_cost": real_cost,
                "profit": profit,
                "margin_percent": margin_percent,
            })

        total_sales = sum(item["sale_amount"] for item in items)
        total_costs = sum(
            item["real_cost"] if item["real_cost"] > 0 else item["estimated_cost"]
            for item in items
        )
        total_profit = total_sales - total_costs
        average_margin = calculate_margin_percent(total_profit, total_sales)

        return Response({
            "summary": {
                "orders_count": len(items),
                "total_sales": total_sales,
                "total_costs": total_costs,
                "total_profit": total_profit,
                "average_margin_percent": average_margin,
            },
            "items": items,
        })


# ============================================================
# RENTABILIDAD POR CLIENTE
# ============================================================

class FinanceProfitabilityClientsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        company = request.user.company
        start_date = request.query_params.get("start_date")
        end_date = request.query_params.get("end_date")

        queryset = (
            Order.objects
            .filter(company=company)
            .exclude(status="cancelled")
            .select_related("client", "quote")
        )

        if start_date:
            queryset = queryset.filter(created_at__date__gte=start_date)

        if end_date:
            queryset = queryset.filter(created_at__date__lte=end_date)

        grouped = {}

        for order in queryset:
            client_id = order.client_id or 0
            client_name = str(order.client) if order.client else "Sin cliente"

            if client_id not in grouped:
                grouped[client_id] = {
                    "client_id": client_id,
                    "client_name": client_name,
                    "orders_count": 0,
                    "total_billed": Decimal("0"),
                    "total_collected": Decimal("0"),
                    "pending_amount": Decimal("0"),
                    "total_cost": Decimal("0"),
                    "total_profit": Decimal("0"),
                    "average_margin_percent": Decimal("0"),
                }

            sale_amount = safe_decimal(getattr(order, "final_price", 0))
            paid_amount = safe_decimal(getattr(order, "paid_amount", 0))
            pending_amount = safe_decimal(getattr(order, "pending_amount", 0))

            estimated_cost = Decimal("0")
            if getattr(order, "quote", None):
                estimated_cost = safe_decimal(
                    getattr(order.quote, "total_cost", 0)
                )

            real_cost = safe_decimal(getattr(order, "real_cost", 0))
            cost_base = real_cost if real_cost > 0 else estimated_cost
            profit = sale_amount - cost_base

            grouped[client_id]["orders_count"] += 1
            grouped[client_id]["total_billed"] += sale_amount
            grouped[client_id]["total_collected"] += paid_amount
            grouped[client_id]["pending_amount"] += pending_amount
            grouped[client_id]["total_cost"] += cost_base
            grouped[client_id]["total_profit"] += profit

        items = []

        for item in grouped.values():
            item["average_margin_percent"] = calculate_margin_percent(
                item["total_profit"],
                item["total_billed"],
            )
            items.append(item)

        items = sorted(
            items,
            key=lambda item: item["total_profit"],
            reverse=True,
        )

        return Response({
            "items": items,
        })


# ============================================================
# PUNTO DE EQUILIBRIO
# ============================================================

class FinanceBreakEvenView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        company = request.user.company
        start_date, end_date = get_month_range(request)

        costs = Cost.objects.filter(
            company=company,
            active=True,
            cost_type="expense",
        )

        fixed_costs = Decimal("0")
        variable_costs = Decimal("0")

        for cost in costs:
            monthly_equivalent = safe_decimal(cost.monthly_equivalent)

            if cost.periodicity in ["weekly", "monthly", "yearly"]:
                fixed_costs += monthly_equivalent
            else:
                variable_costs += monthly_equivalent

        employee_costs = decimal_or_zero(
            EmployeeCost.objects.filter(
                company=company,
            ).aggregate(total=Sum("amount"))["total"]
        )

        fixed_costs += employee_costs

        orders = (
            Order.objects
            .filter(company=company)
            .exclude(status="cancelled")
        )

        if start_date:
            orders = orders.filter(created_at__date__gte=start_date)

        if end_date:
            orders = orders.filter(created_at__date__lte=end_date)

        current_revenue = decimal_or_zero(
            orders.aggregate(total=Sum("final_price"))["total"]
        )

        total_sales = Decimal("0")
        total_profit = Decimal("0")

        for order in orders.select_related("quote"):
            sale_amount = safe_decimal(getattr(order, "final_price", 0))

            estimated_cost = Decimal("0")
            if getattr(order, "quote", None):
                estimated_cost = safe_decimal(
                    getattr(order.quote, "total_cost", 0)
                )

            real_cost = safe_decimal(getattr(order, "real_cost", 0))
            cost_base = real_cost if real_cost > 0 else estimated_cost

            profit = sale_amount - cost_base

            total_sales += sale_amount
            total_profit += profit

        average_margin_percent = calculate_margin_percent(
            total_profit,
            total_sales,
        )

        if average_margin_percent > 0:
            margin_decimal = average_margin_percent / Decimal("100")
            required_revenue = fixed_costs / margin_decimal
        else:
            required_revenue = Decimal("0")

        remaining_revenue = required_revenue - current_revenue

        if remaining_revenue < 0:
            remaining_revenue = Decimal("0")

        if required_revenue > 0:
            progress_percent = round(
                (current_revenue / required_revenue) * Decimal("100"),
                2,
            )
        else:
            progress_percent = Decimal("0")

        return Response({
            "period": {
                "start_date": start_date,
                "end_date": end_date,
            },
            "fixed_costs": fixed_costs,
            "variable_costs": variable_costs,
            "average_margin_percent": average_margin_percent,
            "required_revenue": required_revenue,
            "current_revenue": current_revenue,
            "remaining_revenue": remaining_revenue,
            "progress_percent": progress_percent,
        })
    

# ============================================================
# SETUP DEFAULT FINANCE DATA
# ============================================================

class FinanceSetupDefaultsView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        result = ensure_default_finance_data(request.user.company)
        return Response(result)    
    
# ============================================================
# SYNC EXISTING FINANCIAL DATA
# ============================================================

class FinanceSyncExistingDataView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        result = sync_existing_financial_movements(
            company=request.user.company,
            user=request.user,
        )

        return Response(result)    