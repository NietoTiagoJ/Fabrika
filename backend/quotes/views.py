from rest_framework import viewsets, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Quote
from .serializers import QuoteSerializer

from orders.models import Order
from orders.serializers import OrderSerializer


class QuoteViewSet(viewsets.ModelViewSet):

    serializer_class = QuoteSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user

        if user.is_superuser:
            return Quote.objects.all().order_by("-created_at")

        return Quote.objects.filter(
            company=user.company
        ).order_by("-created_at")

    def perform_create(self, serializer):
        serializer.save(
            company=self.request.user.company
        )

    @action(
        detail=True,
        methods=["post"],
        url_path="create-order"
    )
    def create_order(self, request, pk=None):

        quote = self.get_object()

        existing_order = Order.objects.filter(
            quote=quote
        ).first()

        if existing_order:
            serializer = OrderSerializer(existing_order)

            return Response(
                {
                    "detail": "Este presupuesto ya tiene una orden creada.",
                    "order": serializer.data
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        order = Order.objects.create(
            company=quote.company,
            client=quote.client,
            quote=quote,
            file=quote.file,
            inventory=quote.inventory,
            printer=quote.printer,

            status="pending",

            quantity=quote.quantity,

            estimated_weight_g=quote.weight_g,
            estimated_time_h=quote.print_time_h,

            final_price=quote.final_price,
            real_cost=quote.total_cost,
            paid_amount=quote.deposit_required,

            notes=f"Orden creada desde presupuesto {quote.quote_number}"
        )

        quote.status = "approved"
        quote.save(update_fields=["status", "updated_at"])

        serializer = OrderSerializer(order)

        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED
        )