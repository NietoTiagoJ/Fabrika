import csv
from datetime import timedelta
from decimal import Decimal

from django.db.models import Count, DecimalField, F, Sum
from django.db.models.fields import DateField, DateTimeField
from django.db.models.functions import Coalesce
from django.http import HttpResponse
from django.utils import timezone
from django.utils.dateparse import parse_date

from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView


class ReportsMixin:
    def get_company(self, request):
        return getattr(request.user, "company", None)

    def get_period(self, request):
        today = timezone.localdate()

        start_date = parse_date(request.query_params.get("start_date", ""))
        end_date = parse_date(request.query_params.get("end_date", ""))

        if not start_date:
            start_date = today.replace(day=1)

        if not end_date:
            end_date = today

        if end_date < start_date:
            end_date = start_date

        return start_date, end_date

    def money(self, value):
        if value is None:
            return 0

        try:
            return float(value)
        except (TypeError, ValueError):
            return 0

    def percent(self, numerator, denominator):
        numerator = self.money(numerator)
        denominator = self.money(denominator)

        if denominator == 0:
            return 0

        return round((numerator / denominator) * 100, 2)

    def model_has_field(self, model, field_name):
        try:
            model._meta.get_field(field_name)
            return True
        except Exception:
            return False

    def get_model_field(self, model, field_name):
        try:
            return model._meta.get_field(field_name)
        except Exception:
            return None

    def first_existing_field(self, model, candidate_fields):
        for field_name in candidate_fields:
            if self.model_has_field(model, field_name):
                return field_name

        return None

    def empty_response(self):
        return {
            "period": {
                "start_date": "",
                "end_date": "",
            },
            "summary": {
                "sales": 0,
                "collected": 0,
                "pending_collection": 0,
                "gross_profit": 0,
                "gross_margin_percent": 0,
                "net_financial_result": 0,
                "orders": 0,
                "quotes": 0,
                "active_employees": 0,
                "monthly_payroll": 0,
                "low_stock": 0,
                "overdue_orders": 0,
            },
            "sales": self.empty_sales_report(),
            "quotes": {
                "total_quotes": 0,
                "approved_quotes": 0,
                "rejected_quotes": 0,
                "converted_quotes": 0,
                "sent_quotes": 0,
                "conversion_rate_percent": 0,
                "potential_revenue": 0,
                "by_status": [],
            },
            "finance": self.empty_finance_report(),
            "clients": {
                "total_clients": 0,
                "clients_with_sales": 0,
                "clients_with_debt": 0,
                "top_clients": [],
            },
            "inventory": {
                "total_items": 0,
                "low_stock": 0,
                "out_of_stock": 0,
                "consumables": 0,
                "assets": 0,
                "top_colors": [],
            },
            "production": {
                "active_orders": 0,
                "queued": 0,
                "printing": 0,
                "postprocessing": 0,
                "ready": 0,
                "delivered": 0,
                "overdue": 0,
                "by_status": [],
            },
            "employees": {
                "total": 0,
                "active": 0,
                "inactive": 0,
                "on_leave": 0,
                "monthly_payroll": 0,
                "hourly_cost_total": 0,
                "by_area": [],
                "by_status": [],
            },
            "costs": {
                "total_costs": 0,
                "paid_costs": 0,
                "pending_costs": 0,
                "overdue_costs": 0,
                "total_amount": 0,
                "paid_amount": 0,
                "pending_amount": 0,
                "by_status": [],
            },
            "alerts": [],
            "generated_at": timezone.now(),
        }

    def apply_period_filter(self, queryset, start_date, end_date, candidate_fields):
        model = queryset.model

        for field_name in candidate_fields:
            field = self.get_model_field(model, field_name)

            if not field:
                continue

            if isinstance(field, DateTimeField):
                return queryset.filter(
                    **{
                        f"{field_name}__date__gte": start_date,
                        f"{field_name}__date__lte": end_date,
                    }
                )

            if isinstance(field, DateField):
                return queryset.filter(
                    **{
                        f"{field_name}__gte": start_date,
                        f"{field_name}__lte": end_date,
                    }
                )

        return queryset

    def sum_field(self, queryset, field_name):
        model = queryset.model

        if not self.model_has_field(model, field_name):
            return Decimal("0.00")

        result = queryset.aggregate(
            total=Coalesce(
                Sum(field_name),
                Decimal("0.00"),
                output_field=DecimalField(max_digits=14, decimal_places=2),
            )
        )

        return result["total"] or Decimal("0.00")

    def count_by_field(self, queryset, field_name):
        model = queryset.model

        if not self.model_has_field(model, field_name):
            return []

        return list(
            queryset
            .values(field_name)
            .annotate(count=Count("id"))
            .order_by(field_name)
        )

    def get_object_display(self, obj, fallback="-"):
        if not obj:
            return fallback

        for attr in ["display_name", "full_name", "name", "business_name", "title"]:
            if not hasattr(obj, attr):
                continue

            value = getattr(obj, attr)

            if callable(value):
                try:
                    value = value()
                except TypeError:
                    value = None

            if value:
                return str(value)

        text = str(obj)

        if "bound method" in text:
            first_name = getattr(obj, "first_name", "")
            last_name = getattr(obj, "last_name", "")

            full_name = f"{first_name} {last_name}".strip()

            if full_name:
                return full_name

            return fallback

        return text or fallback

    
    def get_order_item_name(self, order):
        for relation_name in ["file", "product", "quote"]:
            relation = getattr(order, relation_name, None)

            if relation:
                label = self.get_object_display(relation, "")

                if label and label != "-":
                    return label[:90]

        for attr in ["title", "name", "description", "notes"]:
            value = getattr(order, attr, None)

            if value:
                return str(value)[:90]

        return "Pedido sin descripción"


    def get_order_is_overdue(self, order):
        due_date = getattr(order, "due_date", None)
        status = getattr(order, "status", "")

        if not due_date:
            return False

        if status in ["delivered", "cancelled"]:
            return False

        return due_date < timezone.localdate()


    def get_priority_label(self, priority):
        labels = {
            "low": "Baja",
            "normal": "Normal",
            "high": "Alta",
            "urgent": "Urgente",
        }

        return labels.get(priority or "normal", priority or "Normal")


    # =========================
    # SALES / ORDERS
    # =========================

    def build_sales_report(self, company, start_date, end_date):
        try:
            from orders.models import Order
        except Exception:
            return self.empty_sales_report()

        orders = Order.objects.filter(company=company)

        period_orders = self.apply_period_filter(
            orders,
            start_date,
            end_date,
            ["created_at", "updated_at", "due_date", "delivered_at"],
        )

        total_orders = period_orders.count()
        total_sales = self.sum_field(period_orders, "final_price")
        paid_amount = self.sum_field(period_orders, "paid_amount")
        pending_amount = self.sum_field(period_orders, "pending_amount")
        real_cost = self.sum_field(period_orders, "real_cost")
        real_profit = self.sum_field(period_orders, "real_profit")

        delivered = 0
        cancelled = 0
        active = total_orders
        overdue = 0

        if self.model_has_field(Order, "status"):
            delivered = period_orders.filter(status="delivered").count()
            cancelled = period_orders.filter(status="cancelled").count()
            active = period_orders.exclude(
                status__in=["delivered", "cancelled"]
            ).count()

        if self.model_has_field(Order, "due_date"):
            overdue_queryset = period_orders.filter(
                due_date__lt=timezone.localdate(),
            )

            if self.model_has_field(Order, "status"):
                overdue_queryset = overdue_queryset.exclude(
                    status__in=["delivered", "cancelled"]
                )

            overdue = overdue_queryset.count()

        average_ticket = self.money(total_sales) / total_orders if total_orders else 0

        top_orders = []

        order_by_field = "-id"

        if self.model_has_field(Order, "final_price"):
            order_by_field = "-final_price"

        queryset = period_orders.order_by(order_by_field)[:8]

        for order in queryset:
            client = getattr(order, "client", None)

            top_orders.append({
                "id": order.id,
                "number": getattr(order, "order_number", f"#{order.id}"),
                "client": self.get_object_display(client),
                "item_name": self.get_order_item_name(order),
                "status": getattr(order, "status", ""),
                "priority": getattr(order, "priority", "normal"),
                "priority_label": self.get_priority_label(getattr(order, "priority", "normal")),
                "is_overdue": self.get_order_is_overdue(order),
                "final_price": self.money(getattr(order, "final_price", 0)),
                "paid_amount": self.money(getattr(order, "paid_amount", 0)),
                "pending_amount": self.money(getattr(order, "pending_amount", 0)),
                "real_profit": self.money(getattr(order, "real_profit", 0)),
                "due_date": getattr(order, "due_date", None),
            })

        return {
            "total_orders": total_orders,
            "active_orders": active,
            "delivered_orders": delivered,
            "cancelled_orders": cancelled,
            "overdue_orders": overdue,
            "total_sales": self.money(total_sales),
            "paid_amount": self.money(paid_amount),
            "pending_amount": self.money(pending_amount),
            "real_cost": self.money(real_cost),
            "real_profit": self.money(real_profit),
            "gross_margin_percent": self.percent(real_profit, total_sales),
            "average_ticket": round(average_ticket, 2),
            "by_status": self.count_by_field(period_orders, "status"),
            "top_orders": top_orders,
        }

    def empty_sales_report(self):
        return {
            "total_orders": 0,
            "active_orders": 0,
            "delivered_orders": 0,
            "cancelled_orders": 0,
            "overdue_orders": 0,
            "total_sales": 0,
            "paid_amount": 0,
            "pending_amount": 0,
            "real_cost": 0,
            "real_profit": 0,
            "gross_margin_percent": 0,
            "average_ticket": 0,
            "by_status": [],
            "top_orders": [],
        }

    # =========================
    # QUOTES
    # =========================

    def build_quotes_report(self, company, start_date, end_date):
        try:
            from quotes.models import Quote
        except Exception:
            return {
                "total_quotes": 0,
                "approved_quotes": 0,
                "rejected_quotes": 0,
                "converted_quotes": 0,
                "sent_quotes": 0,
                "conversion_rate_percent": 0,
                "potential_revenue": 0,
                "by_status": [],
            }

        quotes = Quote.objects.filter(company=company)

        period_quotes = self.apply_period_filter(
            quotes,
            start_date,
            end_date,
            ["created_at", "updated_at", "valid_until"],
        )

        total = period_quotes.count()

        approved = 0
        rejected = 0
        converted = 0
        sent = 0

        if self.model_has_field(Quote, "status"):
            approved = period_quotes.filter(status="approved").count()
            rejected = period_quotes.filter(status="rejected").count()
            converted = period_quotes.filter(status="converted").count()
            sent = period_quotes.filter(status="sent").count()

        potential_revenue = self.sum_field(period_quotes, "final_price")

        return {
            "total_quotes": total,
            "approved_quotes": approved,
            "rejected_quotes": rejected,
            "converted_quotes": converted,
            "sent_quotes": sent,
            "conversion_rate_percent": self.percent(approved + converted, total),
            "potential_revenue": self.money(potential_revenue),
            "by_status": self.count_by_field(period_quotes, "status"),
        }

    # =========================
    # FINANCE
    # =========================

    def build_finance_report(self, company, start_date, end_date):
        try:
            from finance.models import FinancialAccount, FinancialMovement
        except Exception:
            return self.empty_finance_report()

        movements = FinancialMovement.objects.filter(company=company)

        movements = self.apply_period_filter(
            movements,
            start_date,
            end_date,
            ["transaction_date", "paid_date", "created_at"],
        )

        completed = movements

        if self.model_has_field(FinancialMovement, "status"):
            completed = movements.filter(status="completed")

        income_movements = completed

        if self.model_has_field(FinancialMovement, "movement_type"):
            income_movements = completed.filter(movement_type="income")
            expense_movements = completed.filter(movement_type="expense")
        else:
            expense_movements = FinancialMovement.objects.none()

        income = self.sum_field(income_movements, "amount")
        expenses = self.sum_field(expense_movements, "amount")
        net_result = income - expenses

        income_by_category = []
        expense_by_category = []

        if self.model_has_field(FinancialMovement, "category"):
            income_by_category = list(
                income_movements
                .values("category__name")
                .annotate(amount=Coalesce(
                    Sum("amount"),
                    Decimal("0.00"),
                    output_field=DecimalField(max_digits=14, decimal_places=2),
                ))
                .order_by("-amount")[:10]
            )

            expense_by_category = list(
                expense_movements
                .values("category__name")
                .annotate(amount=Coalesce(
                    Sum("amount"),
                    Decimal("0.00"),
                    output_field=DecimalField(max_digits=14, decimal_places=2),
                ))
                .order_by("-amount")[:10]
            )

        for item in income_by_category:
            item["category"] = item.pop("category__name") or "Sin categoría"
            item["amount"] = self.money(item["amount"])

        for item in expense_by_category:
            item["category"] = item.pop("category__name") or "Sin categoría"
            item["amount"] = self.money(item["amount"])

        accounts = []

        try:
            account_queryset = FinancialAccount.objects.filter(company=company)

            if self.model_has_field(FinancialAccount, "active"):
                account_queryset = account_queryset.filter(active=True)

            for account in account_queryset.order_by("name"):
                accounts.append({
                    "id": account.id,
                    "name": getattr(account, "name", ""),
                    "account_type": getattr(account, "account_type", ""),
                    "current_balance": self.money(getattr(account, "current_balance", 0)),
                })
        except Exception:
            accounts = []

        return {
            "income": self.money(income),
            "expenses": self.money(expenses),
            "net_result": self.money(net_result),
            "movement_count": completed.count(),
            "income_by_category": income_by_category,
            "expense_by_category": expense_by_category,
            "accounts": accounts,
        }

    def empty_finance_report(self):
        return {
            "income": 0,
            "expenses": 0,
            "net_result": 0,
            "movement_count": 0,
            "income_by_category": [],
            "expense_by_category": [],
            "accounts": [],
        }

    # =========================
    # CLIENTS
    # =========================

    def build_clients_report(self, company, start_date, end_date):
        try:
            from clients.models import Client
            from orders.models import Order
        except Exception:
            return {
                "total_clients": 0,
                "clients_with_sales": 0,
                "clients_with_debt": 0,
                "top_clients": [],
            }

        clients = Client.objects.filter(company=company)
        total_clients = clients.count()

        orders = Order.objects.filter(company=company)

        period_orders = self.apply_period_filter(
            orders,
            start_date,
            end_date,
            ["created_at", "updated_at", "due_date", "delivered_at"],
        )

        clients_map = {}

        for order in period_orders:
            client = getattr(order, "client", None)

            if not client:
                continue

            client_id = client.id

            if client_id not in clients_map:
                clients_map[client_id] = {
                    "id": client_id,
                    "name": self.get_object_display(client),
                    "orders": 0,
                    "sales": 0,
                    "paid": 0,
                    "pending": 0,
                    "profit": 0,
                }

            clients_map[client_id]["orders"] += 1
            clients_map[client_id]["sales"] += self.money(getattr(order, "final_price", 0))
            clients_map[client_id]["paid"] += self.money(getattr(order, "paid_amount", 0))
            clients_map[client_id]["pending"] += self.money(getattr(order, "pending_amount", 0))
            clients_map[client_id]["profit"] += self.money(getattr(order, "real_profit", 0))

        top_clients = sorted(
            clients_map.values(),
            key=lambda item: item["sales"],
            reverse=True,
        )[:10]

        clients_with_debt = len([
            item for item in clients_map.values()
            if item["pending"] > 0
        ])

        return {
            "total_clients": total_clients,
            "clients_with_sales": len(clients_map),
            "clients_with_debt": clients_with_debt,
            "top_clients": top_clients,
        }

    # =========================
    # INVENTORY
    # =========================

    def build_inventory_report(self, company):
        try:
            from inventory.models import Inventory
        except Exception:
            return {
                "total_items": 0,
                "low_stock": 0,
                "out_of_stock": 0,
                "consumables": 0,
                "assets": 0,
                "top_colors": [],
            }

        items = Inventory.objects.filter(company=company)

        if self.model_has_field(Inventory, "active"):
            items = items.filter(active=True)

        total_items = items.count()

        stock_field = self.first_existing_field(
            Inventory,
            ["stock", "current_stock", "quantity", "available_stock"],
        )
        minimum_stock_field = self.first_existing_field(
            Inventory,
            ["minimum_stock", "min_stock", "reorder_point"],
        )

        low_stock = 0
        out_of_stock = 0

        if stock_field:
            out_of_stock = items.filter(**{f"{stock_field}__lte": 0}).count()

            if minimum_stock_field:
                low_stock = items.filter(
                    **{
                        f"{stock_field}__lte": F(minimum_stock_field),
                        f"{stock_field}__gt": 0,
                    }
                ).count()

        kind_field = self.first_existing_field(
            Inventory,
            ["item_kind", "item_type", "type", "category_type"],
        )

        consumables = 0
        assets = 0

        if kind_field:
            consumables = items.filter(**{kind_field: "consumable"}).count()
            assets = items.filter(**{kind_field: "asset"}).count()

        color_field = self.first_existing_field(
            Inventory,
            ["color", "color_name"],
        )

        top_colors = []

        if color_field:
            color_queryset = items.exclude(**{color_field: ""})

            if stock_field:
                top_colors = list(
                    color_queryset
                    .values(color_field)
                    .annotate(
                        items=Count("id"),
                        stock=Coalesce(
                            Sum(stock_field),
                            Decimal("0.00"),
                            output_field=DecimalField(max_digits=14, decimal_places=2),
                        ),
                    )
                    .order_by("-stock")[:10]
                )

                for item in top_colors:
                    item["color"] = item.pop(color_field) or "Sin color"
                    item["stock"] = self.money(item["stock"])
            else:
                top_colors = list(
                    color_queryset
                    .values(color_field)
                    .annotate(items=Count("id"))
                    .order_by("-items")[:10]
                )

                for item in top_colors:
                    item["color"] = item.pop(color_field) or "Sin color"

        return {
            "total_items": total_items,
            "low_stock": low_stock,
            "out_of_stock": out_of_stock,
            "consumables": consumables,
            "assets": assets,
            "top_colors": top_colors,
        }


    # =========================
    # PRODUCTION
    # =========================

    def build_production_report(self, company, start_date, end_date):
        try:
            from orders.models import Order
        except Exception:
            return {
                "active_orders": 0,
                "queued": 0,
                "printing": 0,
                "postprocessing": 0,
                "ready": 0,
                "delivered": 0,
                "overdue": 0,
                "by_status": [],
            }

        orders = Order.objects.filter(company=company)

        period_orders = self.apply_period_filter(
            orders,
            start_date,
            end_date,
            ["created_at", "updated_at", "due_date", "delivered_at"],
        )

        def status_count(status):
            if not self.model_has_field(Order, "status"):
                return 0

            return period_orders.filter(status=status).count()

        overdue = 0

        if self.model_has_field(Order, "due_date"):
            overdue_queryset = period_orders.filter(due_date__lt=timezone.localdate())

            if self.model_has_field(Order, "status"):
                overdue_queryset = overdue_queryset.exclude(
                    status__in=["delivered", "cancelled"]
                )

            overdue = overdue_queryset.count()

        active_orders = period_orders.count()

        if self.model_has_field(Order, "status"):
            active_orders = period_orders.exclude(
                status__in=["delivered", "cancelled"]
            ).count()

        return {
            "active_orders": active_orders,
            "queued": status_count("queued"),
            "printing": status_count("printing"),
            "postprocessing": status_count("postprocessing"),
            "ready": status_count("ready"),
            "delivered": status_count("delivered"),
            "overdue": overdue,
            "by_status": self.count_by_field(period_orders, "status"),
        }

    # =========================
    # EMPLOYEES
    # =========================

    def build_employees_report(self, company):
        try:
            from employees.models import Employee
        except Exception:
            return {
                "total": 0,
                "active": 0,
                "inactive": 0,
                "on_leave": 0,
                "monthly_payroll": 0,
                "hourly_cost_total": 0,
                "by_area": [],
                "by_status": [],
            }

        employees = Employee.objects.filter(company=company)

        total = employees.count()

        active = employees.filter(
            active=True,
            status="active",
        ).count()

        inactive = employees.filter(active=False).count()
        on_leave = employees.filter(status="on_leave").count()

        monthly_payroll = self.sum_field(
            employees.filter(active=True),
            "base_salary",
        )

        hourly_cost_total = self.sum_field(
            employees.filter(active=True),
            "hourly_cost",
        )

        return {
            "total": total,
            "active": active,
            "inactive": inactive,
            "on_leave": on_leave,
            "monthly_payroll": self.money(monthly_payroll),
            "hourly_cost_total": self.money(hourly_cost_total),
            "by_area": self.count_by_field(employees, "area"),
            "by_status": self.count_by_field(employees, "status"),
        }

    # =========================
    # COSTS
    # =========================

    def build_costs_report(self, company, start_date, end_date):
        try:
            from costs.models import Cost
        except Exception:
            return {
                "total_costs": 0,
                "paid_costs": 0,
                "pending_costs": 0,
                "overdue_costs": 0,
                "total_amount": 0,
                "paid_amount": 0,
                "pending_amount": 0,
                "by_status": [],
            }

        costs = Cost.objects.filter(company=company)

        if self.model_has_field(Cost, "active"):
            costs = costs.filter(active=True)

        period_costs = self.apply_period_filter(
            costs,
            start_date,
            end_date,
            ["created_at", "updated_at", "due_date", "paid_date"],
        )

        status_field = self.first_existing_field(
            Cost,
            ["payment_status", "status"],
        )
        amount_field = self.first_existing_field(
            Cost,
            ["amount", "total_amount", "cost_amount"],
        )
        paid_amount_field = self.first_existing_field(
            Cost,
            ["paid_amount", "amount_paid"],
        )
        pending_amount_field = self.first_existing_field(
            Cost,
            ["remaining_amount", "pending_amount", "amount_pending"],
        )

        total_amount = self.sum_field(period_costs, amount_field) if amount_field else Decimal("0.00")
        paid_amount = self.sum_field(period_costs, paid_amount_field) if paid_amount_field else Decimal("0.00")

        if pending_amount_field:
            pending_amount = self.sum_field(period_costs, pending_amount_field)
        else:
            pending_amount = total_amount - paid_amount

        paid_costs = 0
        pending_costs = 0

        if status_field:
            paid_costs = period_costs.filter(**{status_field: "paid"}).count()
            pending_costs = period_costs.filter(
                **{f"{status_field}__in": ["pending", "partial"]}
            ).count()

        overdue_costs = 0

        if self.model_has_field(Cost, "due_date"):
            overdue_queryset = period_costs.filter(
                due_date__lt=timezone.localdate(),
            )

            if status_field:
                overdue_queryset = overdue_queryset.exclude(
                    **{f"{status_field}__in": ["paid", "cancelled"]}
                )

            overdue_costs = overdue_queryset.count()

        return {
            "total_costs": period_costs.count(),
            "paid_costs": paid_costs,
            "pending_costs": pending_costs,
            "overdue_costs": overdue_costs,
            "total_amount": self.money(total_amount),
            "paid_amount": self.money(paid_amount),
            "pending_amount": self.money(pending_amount),
            "by_status": self.count_by_field(period_costs, status_field) if status_field else [],
        }


    # =========================
    # ALERTS
    # =========================

    def build_alerts(
        self,
        sales,
        finance,
        inventory,
        production,
        employees,
        costs,
    ):
        alerts = []

        if sales["overdue_orders"] > 0:
            alerts.append({
                "type": "danger",
                "title": "Pedidos atrasados",
                "message": f"Hay {sales['overdue_orders']} pedidos vencidos que requieren revisión.",
                "target": "/orders",
            })

        if sales["pending_amount"] > 0:
            alerts.append({
                "type": "warning",
                "title": "Cobros pendientes",
                "message": f"Hay ${sales['pending_amount']:,.0f} pendientes de cobro.",
                "target": "/finance",
            })

        if costs["overdue_costs"] > 0:
            alerts.append({
                "type": "danger",
                "title": "Costos vencidos",
                "message": f"Hay {costs['overdue_costs']} costos vencidos.",
                "target": "/finance",
            })

        if inventory["low_stock"] > 0:
            alerts.append({
                "type": "warning",
                "title": "Stock bajo",
                "message": f"Hay {inventory['low_stock']} materiales por debajo del mínimo.",
                "target": "/materials",
            })

        if inventory["out_of_stock"] > 0:
            alerts.append({
                "type": "danger",
                "title": "Sin stock",
                "message": f"Hay {inventory['out_of_stock']} materiales sin stock.",
                "target": "/materials",
            })

        if finance["net_result"] < 0:
            alerts.append({
                "type": "danger",
                "title": "Resultado negativo",
                "message": "Los egresos superan a los ingresos en el período seleccionado.",
                "target": "/finance",
            })

        if employees["on_leave"] > 0:
            alerts.append({
                "type": "info",
                "title": "Empleados en licencia",
                "message": f"Hay {employees['on_leave']} empleados temporalmente fuera.",
                "target": "/employees",
            })

        if not alerts:
            alerts.append({
                "type": "success",
                "title": "Sin alertas críticas",
                "message": "No hay alertas importantes para el período seleccionado.",
                "target": "",
            })

        return alerts

    def build_dashboard(self, company, start_date, end_date):
        if not company:
            data = self.empty_response()
            data["period"] = {
                "start_date": start_date,
                "end_date": end_date,
            }
            return data

        sales = self.build_sales_report(company, start_date, end_date)
        quotes = self.build_quotes_report(company, start_date, end_date)
        finance = self.build_finance_report(company, start_date, end_date)
        clients = self.build_clients_report(company, start_date, end_date)
        inventory = self.build_inventory_report(company)
        production = self.build_production_report(company, start_date, end_date)
        employees = self.build_employees_report(company)
        costs = self.build_costs_report(company, start_date, end_date)

        alerts = self.build_alerts(
            sales=sales,
            finance=finance,
            inventory=inventory,
            production=production,
            employees=employees,
            costs=costs,
        )

        return {
            "period": {
                "start_date": start_date,
                "end_date": end_date,
            },
            "summary": {
                "sales": sales["total_sales"],
                "collected": sales["paid_amount"],
                "pending_collection": sales["pending_amount"],
                "gross_profit": sales["real_profit"],
                "gross_margin_percent": sales["gross_margin_percent"],
                "net_financial_result": finance["net_result"],
                "orders": sales["total_orders"],
                "quotes": quotes["total_quotes"],
                "active_employees": employees["active"],
                "monthly_payroll": employees["monthly_payroll"],
                "low_stock": inventory["low_stock"],
                "overdue_orders": sales["overdue_orders"],
            },
            "sales": sales,
            "quotes": quotes,
            "finance": finance,
            "clients": clients,
            "inventory": inventory,
            "production": production,
            "employees": employees,
            "costs": costs,
            "alerts": alerts,
            "generated_at": timezone.now(),
        }


class ReportsDashboardView(ReportsMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        company = self.get_company(request)
        start_date, end_date = self.get_period(request)

        data = self.build_dashboard(company, start_date, end_date)

        return Response(data)


class ReportsSalesView(ReportsMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        company = self.get_company(request)
        start_date, end_date = self.get_period(request)

        return Response({
            "period": {
                "start_date": start_date,
                "end_date": end_date,
            },
            "sales": self.build_sales_report(company, start_date, end_date),
            "quotes": self.build_quotes_report(company, start_date, end_date),
        })


class ReportsFinanceView(ReportsMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        company = self.get_company(request)
        start_date, end_date = self.get_period(request)

        return Response({
            "period": {
                "start_date": start_date,
                "end_date": end_date,
            },
            "finance": self.build_finance_report(company, start_date, end_date),
            "costs": self.build_costs_report(company, start_date, end_date),
        })


class ReportsClientsView(ReportsMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        company = self.get_company(request)
        start_date, end_date = self.get_period(request)

        return Response({
            "period": {
                "start_date": start_date,
                "end_date": end_date,
            },
            "clients": self.build_clients_report(company, start_date, end_date),
        })


class ReportsInventoryView(ReportsMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        company = self.get_company(request)

        return Response({
            "inventory": self.build_inventory_report(company),
        })


class ReportsProductionView(ReportsMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        company = self.get_company(request)
        start_date, end_date = self.get_period(request)

        return Response({
            "period": {
                "start_date": start_date,
                "end_date": end_date,
            },
            "production": self.build_production_report(company, start_date, end_date),
        })


class ReportsEmployeesView(ReportsMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        company = self.get_company(request)

        return Response({
            "employees": self.build_employees_report(company),
        })


class ReportsExportCsvView(ReportsMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        company = self.get_company(request)
        start_date, end_date = self.get_period(request)

        data = self.build_dashboard(company, start_date, end_date)

        response = HttpResponse(content_type="text/csv")
        response["Content-Disposition"] = 'attachment; filename="reportes_pagina3d.csv"'

        writer = csv.writer(response)

        writer.writerow(["Reporte Pagina3D"])
        writer.writerow(["Desde", start_date])
        writer.writerow(["Hasta", end_date])
        writer.writerow([])

        writer.writerow(["Indicador", "Valor"])
        writer.writerow(["Ventas", data["summary"]["sales"]])
        writer.writerow(["Cobrado", data["summary"]["collected"]])
        writer.writerow(["Pendiente de cobro", data["summary"]["pending_collection"]])
        writer.writerow(["Ganancia bruta", data["summary"]["gross_profit"]])
        writer.writerow(["Margen bruto %", data["summary"]["gross_margin_percent"]])
        writer.writerow(["Resultado financiero neto", data["summary"]["net_financial_result"]])
        writer.writerow(["Pedidos", data["summary"]["orders"]])
        writer.writerow(["Presupuestos", data["summary"]["quotes"]])
        writer.writerow(["Empleados activos", data["summary"]["active_employees"]])
        writer.writerow(["Nómina mensual", data["summary"]["monthly_payroll"]])
        writer.writerow(["Stock bajo", data["summary"]["low_stock"]])
        writer.writerow(["Pedidos atrasados", data["summary"]["overdue_orders"]])
        writer.writerow([])

        writer.writerow(["Alertas"])
        writer.writerow(["Tipo", "Título", "Mensaje"])

        for alert in data["alerts"]:
            writer.writerow([
                alert["type"],
                alert["title"],
                alert["message"],
            ])

        writer.writerow([])
        writer.writerow(["Top pedidos"])
        writer.writerow([
            "Número",
            "Cliente",
            "Estado",
            "Precio final",
            "Cobrado",
            "Pendiente",
            "Ganancia",
            "Vencimiento",
        ])

        for order in data["sales"]["top_orders"]:
            writer.writerow([
                order["number"],
                order["client"],
                order["status"],
                order["final_price"],
                order["paid_amount"],
                order["pending_amount"],
                order["real_profit"],
                order["due_date"],
            ])

        return response