from decimal import Decimal

from django.db.models import Sum
from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend

from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.filters import SearchFilter, OrderingFilter

from .models import Inventory, InventoryMovement
from .serializers import (
    InventorySerializer,
    InventoryMovementSerializer,
)


class InventoryViewSet(viewsets.ModelViewSet):
    serializer_class = InventorySerializer
    permission_classes = [IsAuthenticated]

    filter_backends = [
        DjangoFilterBackend,
        SearchFilter,
        OrderingFilter,
    ]

    filterset_fields = [
        "item_kind",
        "category",
        "condition_status",
        "claim_status",
        "active",
        "company",
    ]

    search_fields = [
        "name",
        "sku",
        "serial_number",
        "brand",
        "supplier",
        "location",
    ]

    ordering_fields = [
        "name",
        "current_quantity",
        "cost_per_unit",
        "created_at",
        "updated_at",
    ]

    ordering = ["name"]

    def get_queryset(self):
        user = self.request.user

        queryset = Inventory.objects.select_related("company")

        if hasattr(user, "company") and user.company:
            queryset = queryset.filter(company=user.company)

        return queryset

    @action(detail=False, methods=["get"], url_path="reorder")
    def reorder(self, request):
        queryset = self.get_queryset().filter(active=True)

        items = [
            item for item in queryset
            if item.current_quantity <= item.low_stock_alert
        ]

        serializer = self.get_serializer(items, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=["get"], url_path="stats")
    def stats(self, request):
        queryset = self.get_queryset().filter(active=True)
        now = timezone.now()

        total_items = queryset.count()
        consumables = queryset.filter(item_kind="consumable").count()
        assets = queryset.filter(item_kind="asset").count()

        low_stock = sum(
            1 for item in queryset
            if item.stock_status == "low_stock"
        )

        out_of_stock = sum(
            1 for item in queryset
            if item.stock_status == "out_of_stock"
        )

        inventory_value = sum(
            item.inventory_value for item in queryset
        ) or Decimal("0")

        movements_this_month = InventoryMovement.objects.filter(
            inventory__in=queryset,
            created_at__year=now.year,
            created_at__month=now.month,
        ).count()

        return Response({
            "total_items": total_items,
            "consumables": consumables,
            "assets": assets,
            "low_stock": low_stock,
            "out_of_stock": out_of_stock,
            "inventory_value": inventory_value,
            "movements_this_month": movements_this_month,
        })

    @action(detail=False, methods=["get"], url_path="monthly-consumption")
    def monthly_consumption(self, request):
        queryset = self.get_queryset()
        now = timezone.now()

        data = (
            InventoryMovement.objects.filter(
                inventory__in=queryset,
                movement_type="consumption",
                created_at__year=now.year,
                created_at__month=now.month,
            )
            .values("inventory__category")
            .annotate(total_quantity=Sum("quantity"))
            .order_by("inventory__category")
        )

        result = [
            {
                "category": row["inventory__category"],
                "total_quantity": row["total_quantity"] or Decimal("0"),
            }
            for row in data
        ]

        return Response(result)

    @action(detail=True, methods=["get"], url_path="history")
    def history(self, request, pk=None):
        inventory = self.get_object()

        movements = InventoryMovement.objects.filter(
            inventory=inventory
        ).select_related(
            "inventory",
            "order",
            "created_by",
        ).order_by("-created_at")

        serializer = InventoryMovementSerializer(movements, many=True)
        return Response(serializer.data)


class InventoryMovementViewSet(viewsets.ModelViewSet):
    serializer_class = InventoryMovementSerializer
    permission_classes = [IsAuthenticated]

    filter_backends = [
        DjangoFilterBackend,
        SearchFilter,
        OrderingFilter,
    ]

    filterset_fields = [
        "movement_type",
        "inventory",
    ]

    search_fields = [
        "inventory__name",
        "inventory__sku",
        "reason",
        "notes",
    ]

    ordering_fields = [
        "created_at",
        "quantity",
    ]

    ordering = ["-created_at"]

    def get_queryset(self):
        user = self.request.user

        queryset = InventoryMovement.objects.select_related(
            "inventory",
            "order",
            "created_by",
        )

        if hasattr(user, "company") and user.company:
            queryset = queryset.filter(inventory__company=user.company)

        return queryset

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    def create(self, request, *args, **kwargs):

        inventory_id = request.data.get("inventory")
        idempotency_key = request.data.get("idempotency_key")

        if inventory_id and idempotency_key:
            existing_movement = InventoryMovement.objects.filter(
                inventory_id=inventory_id,
                inventory__company=request.user.company,
                idempotency_key=idempotency_key,
            ).first()

            if existing_movement:
                serializer = self.get_serializer(existing_movement)

                return Response({
                    "success": True,
                    "idempotent": True,
                    "detail": "Este movimiento de inventario ya había sido registrado.",
                    "movement": serializer.data,
                })

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)

        return Response({
            "success": True,
            "idempotent": False,
            "movement": serializer.data,
        }, status=201)