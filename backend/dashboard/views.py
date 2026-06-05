from django.db.models import Sum
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from drf_spectacular.utils import extend_schema

from clients.models import Client
from inventory.models import Inventory
from quotes.models import Quote
from orders.models import Order
from costs.models import MonthlyCost

from .serializers import DashboardSerializer


class DashboardView(APIView):

    permission_classes = [IsAuthenticated]

    @extend_schema(
        responses=DashboardSerializer
    )
    def get(self, request):

        user = request.user
        company = user.company

        clients_count = Client.objects.filter(company=company).count()

        inventory_count = Inventory.objects.filter(
            company=company,
            active=True
        ).count()

        pending_quotes = Quote.objects.filter(
            company=company,
            status="draft"
        ).count()

        active_orders = Order.objects.filter(
            company=company
        ).exclude(
            status="delivered"
        ).count()

        monthly_costs = (
            MonthlyCost.objects.filter(
                company=company,
                active=True
            ).aggregate(total=Sum("amount"))["total"]
            or 0
        )

        sales = (
            Order.objects.filter(
                company=company
            ).aggregate(total=Sum("final_price"))["total"]
            or 0
        )

        data = {
            "clients": clients_count,
            "inventory": inventory_count,
            "pending_quotes": pending_quotes,
            "active_orders": active_orders,
            "monthly_costs": monthly_costs,
            "sales": sales,
            "estimated_profit": sales - monthly_costs,
        }

        return Response(data)