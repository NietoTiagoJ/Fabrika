from decimal import Decimal
from datetime import timedelta
from django.db.models import Sum
from django.utils import timezone


from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from drf_spectacular.utils import extend_schema

from clients.models import Client
from inventory.models import Inventory, InventoryMovement
from quotes.models import Quote
from orders.models import Order
from costs.models import Cost, EmployeeCost
from notifications.models import Notification
from production.models import (
    ProductionQueue,
    ProductionJob,
    ProductionFailure,
    ProductionMaterialReservation,
)

from .serializers import DashboardSerializer


class DashboardView(APIView):

    permission_classes = [IsAuthenticated]

    @extend_schema(responses=DashboardSerializer)
    def get(self, request):

        user = request.user
        company = user.company

        now = timezone.now()
        today = now.date()
        month_start = today.replace(day=1)

        clients_count = Client.objects.filter(company=company).count()

        inventory_qs = Inventory.objects.filter(
            company=company,
            active=True,
        )

        inventory_count = inventory_qs.count()
        consumables_count = inventory_qs.filter(item_kind="consumable").count()
        assets_count = inventory_qs.filter(item_kind="asset").count()

        low_stock_count = sum(
            1 for item in inventory_qs
            if item.stock_status == "low_stock"
        )

        out_of_stock_count = sum(
            1 for item in inventory_qs
            if item.stock_status == "out_of_stock"
        )

        inventory_value = sum(
            item.inventory_value for item in inventory_qs
        ) or Decimal("0")

        movements_this_month = InventoryMovement.objects.filter(
            inventory__company=company,
            created_at__date__gte=month_start,
            created_at__date__lte=today,
        ).count()

        material_consumed_month = (
            InventoryMovement.objects.filter(
                inventory__company=company,
                movement_type="consumption",
                created_at__date__gte=month_start,
                created_at__date__lte=today,
            ).aggregate(total=Sum("quantity"))["total"]
            or Decimal("0")
        )

        material_lost_month = (
            InventoryMovement.objects.filter(
                inventory__company=company,
                movement_type="loss",
                created_at__date__gte=month_start,
                created_at__date__lte=today,
            ).aggregate(total=Sum("quantity"))["total"]
            or Decimal("0")
        )

        material_reserved = (
            ProductionMaterialReservation.objects.filter(
                job__queue__company=company,
                status__in=["active", "partially_consumed"],
            ).aggregate(total=Sum("reserved_quantity"))["total"]
            or Decimal("0")
        )

        quotes_qs = Quote.objects.filter(
            company=company,
            active=True,
        )

        pending_quotes = quotes_qs.filter(status="draft").count()
        sent_quotes = quotes_qs.filter(status="sent").count()
        approved_quotes = quotes_qs.filter(status="approved").count()
        converted_quotes = quotes_qs.filter(status="converted").count()

        orders_qs = Order.objects.filter(
            company=company,
            active=True,
        )

        active_orders = orders_qs.exclude(
            status__in=["delivered", "cancelled"]
        ).count()

        delivered_orders = orders_qs.filter(status="delivered").count()

        overdue_orders = sum(
            1 for order in orders_qs
            if order.is_overdue
        )

        month_orders_qs = orders_qs.filter(
            created_at__date__gte=month_start,
            created_at__date__lte=today,
        )

        sales = (
            month_orders_qs.aggregate(total=Sum("final_price"))["total"]
            or Decimal("0")
        )

        paid_sales = (
            month_orders_qs.aggregate(total=Sum("paid_amount"))["total"]
            or Decimal("0")
        )

        pending_sales = (
            month_orders_qs.aggregate(total=Sum("pending_amount"))["total"]
            or Decimal("0")
        )

        estimated_profit = (
            month_orders_qs.aggregate(total=Sum("estimated_profit"))["total"]
            or Decimal("0")
        )

        real_profit = (
            month_orders_qs.aggregate(total=Sum("real_profit"))["total"]
            or Decimal("0")
        )

        general_costs = (
            Cost.objects.filter(
                company=company,
                active=True,
            ).aggregate(total=Sum("amount"))["total"]
            or Decimal("0")
        )

        employee_costs = (
            EmployeeCost.objects.filter(
                company=company,
            ).aggregate(total=Sum("amount"))["total"]
            or Decimal("0")
        )

        monthly_costs = general_costs + employee_costs

        production_queues_qs = ProductionQueue.objects.filter(
            company=company,
        )

        jobs_qs = ProductionJob.objects.filter(
            queue__company=company,
        )

        pending_jobs = jobs_qs.filter(
            status__in=["pending", "scheduled", "assigned"]
        ).count()

        in_progress_jobs = jobs_qs.filter(
            status="in_progress"
        ).count()

        blocked_jobs = jobs_qs.filter(
            status="blocked"
        ).count()

        paused_jobs = jobs_qs.filter(
            status="paused"
        ).count()

        failed_jobs = jobs_qs.filter(
            status="failed"
        ).count()

        finished_jobs = jobs_qs.filter(
            status="finished"
        ).count()

        overdue_production = sum(
            1 for queue in production_queues_qs
            if queue.is_overdue
        )

        committed_minutes = (
            jobs_qs.exclude(
                status__in=["finished", "cancelled"]
            ).aggregate(total=Sum("estimated_minutes"))["total"]
            or 0
        )

        committed_hours = Decimal(committed_minutes) / Decimal("60")

        available_monthly_hours = Decimal("160")

        if available_monthly_hours > 0:
            capacity_sold_percent = round(
                (committed_hours / available_monthly_hours) * Decimal("100"),
                2,
            )
        else:
            capacity_sold_percent = Decimal("0")

        failures_qs = ProductionFailure.objects.filter(
            queue__company=company,
            created_at__date__gte=month_start,
            created_at__date__lte=today,
        )

        failures_count = failures_qs.count()

        failure_loss_cost = (
            failures_qs.aggregate(total=Sum("total_loss_cost"))["total"]
            or Decimal("0")
        )

        lost_print_minutes = (
            failures_qs.aggregate(total=Sum("lost_print_minutes"))["total"]
            or 0
        )

        lost_labor_minutes = (
            failures_qs.aggregate(total=Sum("lost_labor_minutes"))["total"]
            or 0
        )

        unread_notifications = Notification.objects.filter(
            company=company,
            status="unread",
        ).count()

        danger_notifications = Notification.objects.filter(
            company=company,
            status="unread",
            notification_type="danger",
        ).count()

        warning_notifications = Notification.objects.filter(
            company=company,
            status="unread",
            notification_type="warning",
        ).count()

        recent_orders_qs = orders_qs.select_related(
            "client",
            "quote",
        ).order_by("-created_at")[:5]

        recent_quotes_qs = quotes_qs.select_related(
            "client",
            "file",
            "printer",
        ).order_by("-created_at")[:5]

        recent_jobs_qs = jobs_qs.select_related(
            "queue",
            "queue__order",
            "printer",
            "assigned_to",
        ).order_by("-created_at")[:5]


        rejected_quotes = quotes_qs.filter(status="rejected").count()

        total_quotes_for_rate = approved_quotes + rejected_quotes

        if total_quotes_for_rate > 0:
            approval_rate = round((approved_quotes / total_quotes_for_rate) * 100, 2)
        else:
            approval_rate = 0

        monthly_goal = Decimal("5000000")

        if monthly_goal > 0:
            goal_percent = round((sales / monthly_goal) * Decimal("100"), 2)
        else:
            goal_percent = Decimal("0")

        projected_closing = sales

        if monthly_goal > 0:
            projected_percent = round((projected_closing / monthly_goal) * Decimal("100"), 2)
        else:
            projected_percent = Decimal("0")

        orders_today = orders_qs.filter(due_date=today).count()

        orders_week = orders_qs.filter(
            due_date__gte=today,
            due_date__lte=today + timedelta(days=7),
        ).count()

        next_order = orders_qs.filter(
            due_date__gte=today,
        ).exclude(
            status__in=["delivered", "cancelled"]
        ).select_related("client").order_by("due_date").first()

        if next_order:
            next_delivery = {
                "date_label": next_order.due_date.strftime("%d/%m/%Y"),
                "client": str(next_order.client),
                "order_number": next_order.order_number,
            }
        else:
            next_delivery = None

        materials_status = []

        for item in inventory_qs[:3]:
            stock_status = item.stock_status

            if stock_status == "out_of_stock":
                level = "danger"
                percent = 5
            elif stock_status == "low_stock":
                level = "warning"
                percent = 25
            else:
                level = "ok"
                percent = 75

            current_stock = getattr(item, "current_stock", None)
            minimum_stock = getattr(item, "minimum_stock", None)

            materials_status.append({
                "name": str(item),
                "remaining_label": f"{current_stock} restantes" if current_stock is not None else "Stock disponible",
                "percent": percent,
                "minimum_label": f"Mínimo: {minimum_stock}" if minimum_stock is not None else "Sin mínimo definido",
                "level": level,
            })

        important_notifications_qs = Notification.objects.filter(
            company=company,
            status="unread",
        ).order_by("-created_at")[:4]

        important_alerts = [
            {
                "title": getattr(notification, "title", "Notificación"),
                "description": getattr(notification, "message", ""),
                "time_label": "Pendiente",
            }
            for notification in important_notifications_qs
        ]

        notification_center = [
            {
                "title": getattr(notification, "title", "Notificación"),
            }
            for notification in important_notifications_qs
        ]

        today_summary = {
            "deliveries": orders_today,
            "quotes_to_answer": sent_quotes,
            "pending_payments": 0,
            "meetings": 0,
            "total_activities": orders_today + sent_quotes,
        }

        data = {
            "sales": {
                "monthly_sales": sales,
                "paid_sales": paid_sales,
                "pending_sales": pending_sales,
                "estimated_profit": estimated_profit,
                "real_profit": real_profit,
                "costs": monthly_costs,
                "monthly_goal": monthly_goal,
                "goal_percent": goal_percent,
                "projected_closing": projected_closing,
                "projected_percent": projected_percent,
            },

            "commercial": {
                "clients": clients_count,
                "pending_quotes": pending_quotes,
                "sent_quotes": sent_quotes,
                "approved_quotes": approved_quotes,
                "rejected_quotes": rejected_quotes,
                "converted_quotes": converted_quotes,
                "approval_rate": approval_rate,
                "rejection_reasons": [
                    {
                        "label": "Precio alto",
                        "percent": 45,
                    },
                    {
                        "label": "Plazo de entrega",
                        "percent": 30,
                    },
                    {
                        "label": "Otro",
                        "percent": 25,
                    },
                ],
                "active_orders": active_orders,
                "overdue_orders": overdue_orders,
                "delivered_orders": delivered_orders,
                "orders_today": orders_today,
                "orders_week": orders_week,
                "next_delivery": next_delivery,
            },

            "production": {
                "pending_jobs": pending_jobs,
                "in_progress_jobs": in_progress_jobs,
                "blocked_jobs": blocked_jobs,
                "paused_jobs": paused_jobs,
                "failed_jobs": failed_jobs,
                "finished_jobs": finished_jobs,
                "overdue_production": overdue_production,
                "committed_hours": committed_hours,
                "capacity_sold_percent": capacity_sold_percent,
            },

            "inventory": {
                "total_items": inventory_count,
                "consumables": consumables_count,
                "assets": assets_count,
                "low_stock": low_stock_count,
                "out_of_stock": out_of_stock_count,
                "inventory_value": inventory_value,
                "movements_this_month": movements_this_month,
                "material_consumed_month": material_consumed_month,
                "material_lost_month": material_lost_month,
                "material_reserved": material_reserved,
                "materials_status": materials_status,
            },

            "finance": {
                "upcoming_payments": [],
            },

            "calendar": {
                "upcoming_events": [],
            },

            "quality": {
                "failures_count": failures_count,
                "failure_loss_cost": failure_loss_cost,
                "lost_print_minutes": lost_print_minutes,
                "lost_labor_minutes": lost_labor_minutes,
            },

            "notifications": {
                "unread": unread_notifications,
                "danger": danger_notifications,
                "warning": warning_notifications,
                "important_alerts": important_alerts,
                "notification_center": notification_center,
            },

            "today_summary": today_summary,

            "recent_orders": [
                {
                    "id": order.id,
                    "order_number": order.order_number,
                    "client": str(order.client),
                    "status": order.status,
                    "progress_percent": order.progress_percent,
                    "final_price": order.final_price,
                    "paid_amount": order.paid_amount,
                    "pending_amount": order.pending_amount,
                    "due_date": order.due_date,
                    "is_overdue": order.is_overdue,
                }
                for order in recent_orders_qs
            ],

            "recent_quotes": [
                {
                    "id": quote.id,
                    "quote_number": quote.quote_number,
                    "client": str(quote.client),
                    "status": quote.status,
                    "final_price": quote.final_price,
                    "expected_profit": quote.expected_profit,
                    "valid_until": quote.valid_until,
                    "is_expired": quote.is_expired,
                    "file": quote.file.name if quote.file else None,
                    "printer": quote.printer.name if quote.printer else None,
                }
                for quote in recent_quotes_qs
            ],

            "recent_jobs": [
                {
                    "id": job.id,
                    "order_number": job.queue.order.order_number,
                    "name": job.name,
                    "status": job.status,
                    "job_type": job.job_type,
                    "priority": job.priority,
                    "printer": job.printer.name if job.printer else None,
                    "assigned_to": str(job.assigned_to) if job.assigned_to else None,
                    "estimated_minutes": job.estimated_minutes,
                    "actual_work_minutes": job.actual_work_minutes,
                }
                for job in recent_jobs_qs
            ],
        }

        return Response(data)