from django.utils import timezone

from django.db import transaction

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import (
    Order,
    OrderPayment,
    OrderStatusHistory,
    OrderAttachment,
)

from finance.services import (
    sync_financial_movement_for_order_payment,
    cancel_financial_movement_for_order_payment,
)

from .serializers import (
    OrderSerializer,
    OrderPaymentSerializer,
    OrderStatusHistorySerializer,
    OrderAttachmentSerializer,
)


class CompanyQuerysetMixin:

    permission_classes = [IsAuthenticated]

    def get_company(self):
        return self.request.user.company

    def perform_create(self, serializer):
        serializer.save(
            company=self.get_company()
        )


class OrderViewSet(
    CompanyQuerysetMixin,
    viewsets.ModelViewSet
):

    serializer_class = OrderSerializer

    def get_queryset(self):
        return Order.objects.filter(
            company=self.get_company()
        )

    def change_status(self, order, new_status, allowed_statuses=None):

        if order.status == new_status:
            return Response({
                "success": True,
                "detail": "El pedido ya se encuentra en ese estado.",
                "order_id": order.id,
                "order_number": order.order_number,
                "status": order.status,
            })

        if order.status == "cancelled":
            return Response(
                {
                    "success": False,
                    "detail": "No se puede modificar un pedido cancelado.",
                    "current_status": order.status,
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        if order.status == "delivered":
            return Response(
                {
                    "success": False,
                    "detail": "No se puede modificar un pedido ya entregado.",
                    "current_status": order.status,
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        if allowed_statuses and order.status not in allowed_statuses:
            return Response(
                {
                    "success": False,
                    "detail": "Transición de estado no permitida.",
                    "current_status": order.status,
                    "target_status": new_status,
                    "allowed_from": allowed_statuses,
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        order.status = new_status
        order.save()

        return Response({
            "success": True,
            "order_id": order.id,
            "order_number": order.order_number,
            "status": order.status,
            "progress_percent": order.progress_percent,
        })

    @action(
        detail=True,
        methods=["post"]
    )
    def mark_queued(self, request, pk=None):

        order = self.get_object()

        return self.change_status(
            order=order,
            new_status="queued",
            allowed_statuses=[
                "pending",
            ]
        )

    @action(
        detail=True,
        methods=["post"]
    )
    def start_printing(self, request, pk=None):

        order = self.get_object()

        return self.change_status(
            order=order,
            new_status="printing",
            allowed_statuses=[
                "pending",
                "queued",
            ]
        )

    @action(
        detail=True,
        methods=["post"]
    )
    def mark_ready(self, request, pk=None):

        order = self.get_object()

        return self.change_status(
            order=order,
            new_status="ready",
            allowed_statuses=[
                "printing",
                "postprocessing",
            ]
        )

    @action(
        detail=True,
        methods=["post"]
    )
    def mark_delivered(self, request, pk=None):

        order = self.get_object()

        return self.change_status(
            order=order,
            new_status="delivered",
            allowed_statuses=[
                "ready",
            ]
        )

    @action(
        detail=True,
        methods=["post"]
    )
    def cancel(self, request, pk=None):

        order = self.get_object()

        if order.status == "cancelled":
            return Response({
                "success": True,
                "detail": "El pedido ya estaba cancelado.",
                "order_id": order.id,
                "order_number": order.order_number,
                "status": order.status,
            })

        if order.status == "delivered":
            return Response(
                {
                    "success": False,
                    "detail": "No se puede cancelar un pedido entregado.",
                    "current_status": order.status,
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        order.status = "cancelled"
        order.cancelled_at = timezone.now()
        order.save()

        return Response({
            "success": True,
            "order_id": order.id,
            "order_number": order.order_number,
            "status": order.status,
        })


class OrderPaymentViewSet(viewsets.ModelViewSet):

    permission_classes = [IsAuthenticated]

    serializer_class = OrderPaymentSerializer

    def get_queryset(self):
        return OrderPayment.objects.filter(
            order__company=self.request.user.company
        )

    def perform_create(self, serializer):
        serializer.save(
            created_by=self.request.user,
        )

    @transaction.atomic
    def create(self, request, *args, **kwargs):

        order_id = request.data.get("order")
        idempotency_key = request.data.get("idempotency_key")

        if idempotency_key and order_id:
            existing_payment = OrderPayment.objects.filter(
                order_id=order_id,
                order__company=request.user.company,
                idempotency_key=idempotency_key,
            ).first()

            if existing_payment:
                movement, movement_created = sync_financial_movement_for_order_payment(
                    existing_payment,
                    user=request.user,
                )

                serializer = self.get_serializer(existing_payment)

                return Response({
                    "success": True,
                    "idempotent": True,
                    "detail": "Este pago ya había sido registrado.",
                    "payment": serializer.data,
                    "financial_movement": {
                        "id": movement.id,
                        "created": movement_created,
                    },
                })

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        self.perform_create(serializer)

        payment = serializer.instance

        movement, movement_created = sync_financial_movement_for_order_payment(
            payment,
            user=request.user,
        )

        response_serializer = self.get_serializer(payment)

        return Response({
            "success": True,
            "idempotent": False,
            "payment": response_serializer.data,
            "financial_movement": {
                "id": movement.id,
                "created": movement_created,
            },
        }, status=201)

    @transaction.atomic
    def perform_update(self, serializer):
        payment = serializer.save()

        sync_financial_movement_for_order_payment(
            payment,
            user=self.request.user,
        )

    @transaction.atomic
    def perform_destroy(self, instance):
        cancel_financial_movement_for_order_payment(
            instance,
            reason="Pago de pedido eliminado desde API.",
        )

        instance.delete()

class OrderStatusHistoryViewSet(viewsets.ModelViewSet):

    permission_classes = [IsAuthenticated]

    serializer_class = OrderStatusHistorySerializer

    def get_queryset(self):
        return OrderStatusHistory.objects.filter(
            order__company=self.request.user.company
        )


class OrderAttachmentViewSet(viewsets.ModelViewSet):

    permission_classes = [IsAuthenticated]

    serializer_class = OrderAttachmentSerializer

    def get_queryset(self):
        return OrderAttachment.objects.filter(
            order__company=self.request.user.company
        )