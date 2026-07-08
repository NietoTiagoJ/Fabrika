from django.db import transaction
from django.utils import timezone

from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from orders.models import Order, OrderExtra, OrderAttachment

from .models import (
    Quote,
    QuoteExtra,
    QuoteVersion,
    QuoteAttachment,
)

from .serializers import (
    QuoteSerializer,
    QuoteExtraSerializer,
    QuoteVersionSerializer,
    QuoteAttachmentSerializer,
)


class CompanyQuerysetMixin:

    permission_classes = [IsAuthenticated]

    def get_company(self):
        return self.request.user.company

    def perform_create(self, serializer):
        serializer.save(
            company=self.get_company()
        )


class QuoteViewSet(
    CompanyQuerysetMixin,
    viewsets.ModelViewSet
):

    serializer_class = QuoteSerializer

    def get_queryset(self):
        return (
            Quote.objects
            .select_related("company", "client", "file", "material", "printer")
            .prefetch_related("extras", "attachments")
            .filter(company=self.get_company())
            .order_by("-created_at")
        )

    @action(
        detail=True,
        methods=["post"]
    )
    def approve(self, request, pk=None):

        quote = self.get_object()

        quote.status = "approved"
        quote.approved_at = timezone.now()
        quote.save(update_fields=["status", "approved_at", "updated_at"])

        return Response({
            "success": True,
            "quote": QuoteSerializer(quote, context={"request": request}).data,
        })

    @action(
        detail=True,
        methods=["post"]
    )
    def reject(self, request, pk=None):

        quote = self.get_object()

        quote.status = "rejected"
        quote.rejected_at = timezone.now()
        quote.save(update_fields=["status", "rejected_at", "updated_at"])

        return Response({
            "success": True,
            "quote": QuoteSerializer(quote, context={"request": request}).data,
        })

    @action(
        detail=True,
        methods=["post"]
    )
    def send(self, request, pk=None):

        quote = self.get_object()

        quote.status = "sent"
        quote.sent_at = timezone.now()
        quote.save(update_fields=["status", "sent_at", "updated_at"])

        return Response({
            "success": True,
            "quote": QuoteSerializer(quote, context={"request": request}).data,
        })

    @action(
        detail=True,
        methods=["post"]
    )
    def convert(self, request, pk=None):

        quote = self.get_object()

        with transaction.atomic():

            existing_order = getattr(quote, "order", None)

            if existing_order:
                return Response({
                    "success": True,
                    "idempotent": True,
                    "detail": "Este presupuesto ya tenía un pedido generado.",
                    "quote_id": quote.id,
                    "quote_number": quote.quote_number,
                    "order_id": existing_order.id,
                    "order_number": existing_order.order_number,
                    "order_status": existing_order.status,
                })

            quote = (
                Quote.objects
                .select_for_update()
                .select_related("company", "client", "file", "material", "printer")
                .prefetch_related("extras", "attachments")
                .get(pk=quote.pk)
            )

            order = Order.objects.create(
                company=quote.company,
                client=quote.client,
                quote=quote,
                status="pending",
                priority="normal",
                sale_type="deposit" if quote.deposit_required > 0 else "cash",
                due_date=quote.valid_until,
                notes=quote.notes,
                internal_notes=quote.internal_notes,
                created_by=request.user,
            )

            quantity = quote.quantity or 1
            subtotal_amount = quote.get_subtotal_amount()

            order.items.create(
                item_type="printed_product",
                status="pending",
                priority="normal",
                name=f"Trabajo desde {quote.quote_number}",
                description=quote.notes or "",
                file=quote.file,
                inventory=quote.material,
                quantity=quantity,
                unit_price=(subtotal_amount / quantity) if quantity else subtotal_amount,
                estimated_cost=quote.total_cost,
                real_cost=quote.total_cost,
                estimated_weight_g=quote.weight_g,
                estimated_time_h=quote.print_time_h,
                requires_production=True,
                requires_design=False,
                requires_postprocess=False,
                due_date=quote.valid_until,
                notes=quote.notes,
                internal_notes=quote.internal_notes,
                idempotency_key=f"quote-item-{quote.id}",
            )

            for extra in quote.extras.filter(active=True):
                OrderExtra.objects.create(
                    order=order,
                    type=extra.type,
                    name=extra.name,
                    calculation_type=extra.calculation_type,
                    percentage=extra.percentage,
                    amount=extra.amount,
                    active=extra.active,
                    notes=extra.notes,
                    created_by=request.user,
                    idempotency_key=f"quote-{quote.id}-extra-{extra.id}",
                )

            for attachment in quote.attachments.all():
                OrderAttachment.objects.create(
                    order=order,
                    file=attachment.file,
                    description=attachment.description or f"Archivo importado desde {quote.quote_number}",
                    uploaded_by=request.user,
                )

            if quote.deposit_required > 0:
                order.payments.create(
                    amount=quote.deposit_required,
                    payment_date=timezone.now().date(),
                    payment_method="Seña",
                    notes=f"Seña generada desde presupuesto {quote.quote_number}",
                    idempotency_key=f"quote-deposit-{quote.id}",
                    created_by=request.user,
                )

            order.recalculate_totals(save=True)

            quote.status = "converted"
            quote.converted_at = timezone.now()
            quote.save(
                update_fields=[
                    "status",
                    "converted_at",
                    "updated_at",
                ]
            )

        return Response({
            "success": True,
            "idempotent": False,
            "quote_id": quote.id,
            "quote_number": quote.quote_number,
            "order_id": order.id,
            "order_number": order.order_number,
            "order_status": order.status,
        })


class QuoteExtraViewSet(viewsets.ModelViewSet):

    permission_classes = [IsAuthenticated]

    serializer_class = QuoteExtraSerializer

    def get_queryset(self):
        return (
            QuoteExtra.objects
            .select_related("quote", "created_by")
            .filter(quote__company=self.request.user.company)
            .order_by("quote", "type", "name", "id")
        )

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class QuoteVersionViewSet(viewsets.ModelViewSet):

    permission_classes = [IsAuthenticated]

    serializer_class = QuoteVersionSerializer

    def get_queryset(self):
        return QuoteVersion.objects.filter(
            quote__company=self.request.user.company
        )


class QuoteAttachmentViewSet(viewsets.ModelViewSet):

    permission_classes = [IsAuthenticated]

    serializer_class = QuoteAttachmentSerializer

    def get_queryset(self):
        return QuoteAttachment.objects.filter(
            quote__company=self.request.user.company
        )

    def perform_create(self, serializer):
        serializer.save(uploaded_by=self.request.user)
