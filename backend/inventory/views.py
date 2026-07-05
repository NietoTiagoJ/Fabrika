from decimal import Decimal

from django.db import transaction
from django.db.models import Sum
from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.filters import SearchFilter, OrderingFilter
from rest_framework.parsers import JSONParser, MultiPartParser, FormParser
from .models import (
    Inventory,
    InventoryMovement,
    InventoryReservation,
    InventoryBatch,
    InventoryUsageLog,
    Supplier,
    SupplierCatalogItem,
    SupplierPriceHistory,
    ServiceCatalog,
    Product,
    ProductImage,
    ProductVariant,
    ProductFile,
    ProductBOM,
    ProductBOMItem,
    ProductStock,
    ProductBundle,
    ProductBundleItem,
    InventoryClaim,
)

from .serializers import (
    InventorySerializer,
    InventoryMovementSerializer,
    InventoryReservationSerializer,
    InventoryBatchSerializer,
    InventoryUsageLogSerializer,
    SupplierSerializer,
    SupplierCatalogItemSerializer,
    SupplierPriceHistorySerializer,
    ServiceCatalogSerializer,
    ProductSerializer,
    ProductImageSerializer,
    ProductVariantSerializer,
    ProductFileSerializer,
    ProductBOMSerializer,
    ProductBOMItemSerializer,
    ProductStockSerializer,
    ProductBundleSerializer,
    ProductBundleItemSerializer,
    InventoryClaimSerializer,
)


# ============================================================
# HELPERS
# ============================================================

def get_user_company(user):
    return getattr(user, "company", None)


class CompanyCreateMixin:
    """
    Si el modelo tiene campo company y el usuario tiene company,
    guarda company automáticamente sin pedirlo al frontend.
    """

    def serializer_model_has_company(self, serializer):
        model = getattr(getattr(serializer, "Meta", None), "model", None)

        if not model:
            return False

        return any(
            field.name == "company"
            for field in model._meta.fields
        )

    def perform_create(self, serializer):
        company = get_user_company(self.request.user)

        if company and self.serializer_model_has_company(serializer):
            serializer.save(company=company)
            return

        serializer.save()

class FileUploadParserMixin:
    parser_classes = [JSONParser, MultiPartParser, FormParser]



OPEN_RESERVATION_STATUSES = [
    "active",
    "partially_consumed",
]


def get_reservation_open_quantity(reservation):
    """
    Cantidad todavía abierta de una reserva.

    open_quantity = quantity_reserved - quantity_consumed - quantity_released
    """

    if not reservation:
        return Decimal("0")

    quantity_reserved = Decimal(str(reservation.quantity_reserved or 0))
    quantity_consumed = Decimal(str(reservation.quantity_consumed or 0))
    quantity_released = Decimal(str(reservation.quantity_released or 0))

    open_quantity = quantity_reserved - quantity_consumed - quantity_released

    if open_quantity < 0:
        return Decimal("0")

    return open_quantity


def recalculate_inventory_reserved_quantity(inventory):
    """
    Recalcula la cantidad reservada real del inventario.

    Antes solo tomaba reservas active.
    Ahora toma reservas abiertas:
    - active
    - partially_consumed

    Esto evita que una reserva parcialmente consumida desaparezca
    del reservado aunque todavía tenga cantidad abierta.
    """

    open_reservations = InventoryReservation.objects.filter(
        inventory=inventory,
        status__in=OPEN_RESERVATION_STATUSES,
    )

    total_reserved = Decimal("0")

    for reservation in open_reservations:
        total_reserved += get_reservation_open_quantity(reservation)

    inventory.reserved_quantity = total_reserved
    inventory.save(update_fields=["reserved_quantity", "updated_at"])

    return inventory


def update_reservation_status_after_change(
    reservation,
    final_status_when_closed,
):
    """
    Actualiza el estado de la reserva después de consumir o liberar.

    Reglas:
    - Si no queda cantidad abierta:
        usa final_status_when_closed.
    - Si queda cantidad abierta y ya hubo consumo:
        partially_consumed.
    - Si queda cantidad abierta y no hubo consumo:
        active.
    """

    open_quantity = get_reservation_open_quantity(reservation)
    quantity_consumed = Decimal(str(reservation.quantity_consumed or 0))

    if open_quantity <= 0:
        reservation.status = final_status_when_closed
        return reservation

    if quantity_consumed > 0:
        reservation.status = "partially_consumed"
        return reservation

    reservation.status = "active"
    return reservation


def consume_inventory_reservation(reservation, quantity):
    """
    Consume una reserva de inventario.

    Permite consumir reservas:
    - active
    - partially_consumed

    Si consume parcialmente, deja status partially_consumed.
    Si consume todo lo abierto, deja status consumed.
    """

    if not reservation:
        return None

    if reservation.status not in OPEN_RESERVATION_STATUSES:
        raise ValueError(
            "Solo se pueden consumir reservas activas o parcialmente consumidas."
        )

    quantity = Decimal(str(quantity or 0))

    if quantity <= 0:
        raise ValueError("La cantidad a consumir debe ser mayor a 0.")

    open_quantity = get_reservation_open_quantity(reservation)

    if quantity > open_quantity:
        raise ValueError(
            "No se puede consumir más que la cantidad abierta de la reserva."
        )

    reservation.quantity_consumed = Decimal(
        str(reservation.quantity_consumed or 0)
    ) + quantity

    update_reservation_status_after_change(
        reservation=reservation,
        final_status_when_closed="consumed",
    )

    if reservation.status == "consumed":
        reservation.consumed_at = timezone.now()

    reservation.save(
        update_fields=[
            "quantity_consumed",
            "status",
            "consumed_at",
        ]
    )

    recalculate_inventory_reserved_quantity(reservation.inventory)

    return reservation


def release_inventory_reservation(reservation, quantity):
    """
    Libera una reserva de inventario.

    Permite liberar reservas:
    - active
    - partially_consumed

    Si se libera todo lo abierto, deja status released.
    Si queda cantidad abierta y ya había consumo, queda partially_consumed.
    Si queda cantidad abierta y no había consumo, queda active.
    """

    if not reservation:
        return None

    if reservation.status not in OPEN_RESERVATION_STATUSES:
        raise ValueError(
            "Solo se pueden liberar reservas activas o parcialmente consumidas."
        )

    quantity = Decimal(str(quantity or 0))

    if quantity <= 0:
        raise ValueError("La cantidad a liberar debe ser mayor a 0.")

    open_quantity = get_reservation_open_quantity(reservation)

    if quantity > open_quantity:
        raise ValueError(
            "No se puede liberar más que la cantidad abierta de la reserva."
        )

    reservation.quantity_released = Decimal(
        str(reservation.quantity_released or 0)
    ) + quantity

    update_reservation_status_after_change(
        reservation=reservation,
        final_status_when_closed="released",
    )

    if reservation.status == "released":
        reservation.released_at = timezone.now()

    reservation.save(
        update_fields=[
            "quantity_released",
            "status",
            "released_at",
        ]
    )

    recalculate_inventory_reserved_quantity(reservation.inventory)

    return reservation
# ============================================================
# SUPPLIERS
# ============================================================

class SupplierViewSet(CompanyCreateMixin, viewsets.ModelViewSet):
    serializer_class = SupplierSerializer
    permission_classes = [IsAuthenticated]

    filter_backends = [
        DjangoFilterBackend,
        SearchFilter,
        OrderingFilter,
    ]

    filterset_fields = [
        "company",
        "active",
    ]

    search_fields = [
        "name",
        "cuit",
        "contact_name",
        "phone",
        "email",
        "address",
        "notes",
    ]

    ordering_fields = [
        "name",
        "created_at",
        "updated_at",
    ]

    ordering = ["name"]

    def get_queryset(self):
        user = self.request.user
        queryset = Supplier.objects.select_related("company")

        company = get_user_company(user)
        if company:
            queryset = queryset.filter(company=company)

        return queryset


class SupplierCatalogItemViewSet(viewsets.ModelViewSet):
    serializer_class = SupplierCatalogItemSerializer
    permission_classes = [IsAuthenticated]

    filter_backends = [
        DjangoFilterBackend,
        SearchFilter,
        OrderingFilter,
    ]

    filterset_fields = [
        "supplier",
        "inventory",
        "category",
        "unit",
        "currency",
        "active",
    ]

    search_fields = [
        "name",
        "supplier_sku",
        "brand",
        "color",
        "notes",
        "supplier__name",
        "inventory__name",
        "inventory__sku",
    ]

    ordering_fields = [
        "name",
        "current_price",
        "last_price_update",
        "created_at",
        "updated_at",
    ]

    ordering = ["supplier__name", "name"]

    def get_queryset(self):
        user = self.request.user

        queryset = SupplierCatalogItem.objects.select_related(
            "supplier",
            "inventory",
        )

        company = get_user_company(user)
        if company:
            queryset = queryset.filter(supplier__company=company)

        return queryset

    @action(detail=True, methods=["post"], url_path="update-price")
    def update_price(self, request, pk=None):
        item = self.get_object()

        new_price = request.data.get("new_price")
        currency = request.data.get("currency") or item.currency
        source = request.data.get("source") or "manual"
        notes = request.data.get("notes") or ""

        if new_price in [None, ""]:
            return Response(
                {"detail": "new_price es obligatorio."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            new_price_decimal = Decimal(str(new_price))
        except Exception:
            return Response(
                {"detail": "new_price debe ser un número válido."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        previous_price = item.current_price

        item.current_price = new_price_decimal
        item.currency = currency
        item.last_price_update = timezone.now().date()
        item.save(
            update_fields=[
                "current_price",
                "currency",
                "last_price_update",
                "updated_at",
            ]
        )

        history = SupplierPriceHistory.objects.create(
            supplier_catalog_item=item,
            previous_price=previous_price,
            new_price=new_price_decimal,
            currency=currency,
            source=source,
            notes=notes,
        )

        return Response({
            "success": True,
            "supplier_catalog_item": SupplierCatalogItemSerializer(item).data,
            "price_history": SupplierPriceHistorySerializer(history).data,
        })


class SupplierPriceHistoryViewSet(viewsets.ModelViewSet):
    serializer_class = SupplierPriceHistorySerializer
    permission_classes = [IsAuthenticated]

    filter_backends = [
        DjangoFilterBackend,
        SearchFilter,
        OrderingFilter,
    ]

    filterset_fields = [
        "supplier_catalog_item",
        "currency",
        "source",
    ]

    search_fields = [
        "supplier_catalog_item__name",
        "supplier_catalog_item__supplier__name",
        "notes",
    ]

    ordering_fields = [
        "created_at",
        "previous_price",
        "new_price",
    ]

    ordering = ["-created_at"]

    def get_queryset(self):
        user = self.request.user

        queryset = SupplierPriceHistory.objects.select_related(
            "supplier_catalog_item",
            "supplier_catalog_item__supplier",
        )

        company = get_user_company(user)
        if company:
            queryset = queryset.filter(
                supplier_catalog_item__supplier__company=company
            )

        return queryset


# ============================================================
# INVENTORY
# ============================================================

class InventoryViewSet(FileUploadParserMixin, CompanyCreateMixin, viewsets.ModelViewSet):
    serializer_class = InventorySerializer
    permission_classes = [IsAuthenticated]

    production_item_kinds = [
        "material",
        "consumable",
        "packaging",
        "spare_part",
    ]

    filter_backends = [
        DjangoFilterBackend,
        SearchFilter,
        OrderingFilter,
    ]

    filterset_fields = [
        "item_kind",
        "category",
        "unit",
        "condition_status",
        "claim_status",
        "active",
        "company",
        "supplier_ref",
    ]

    search_fields = [
        "name",
        "sku",
        "serial_number",
        "brand",
        "supplier",
        "supplier_ref__name",
        "color",
        "location",
        "notes",
    ]

    ordering_fields = [
        "name",
        "current_quantity",
        "reserved_quantity",
        "low_stock_alert",
        "cost_per_unit",
        "replacement_cost",
        "created_at",
        "updated_at",
    ]

    ordering = ["name"]

    def get_queryset(self):
        user = self.request.user

        queryset = Inventory.objects.select_related(
            "company",
            "supplier_ref",
        )

        company = get_user_company(user)
        if company:
            queryset = queryset.filter(company=company)

        return queryset

    @action(detail=False, methods=["get"], url_path="production-materials")
    def production_materials(self, request):
        """
        Devuelve solo ítems físicos válidos para producción/BOM.

        Incluye:
        - material
        - consumable
        - packaging
        - spare_part

        Excluye:
        - tool
        - asset
        - other

        Nota:
        No filtra por stock positivo. Un material con 0 stock puede seguir
        siendo seleccionable para mostrar que falta material, pero el bloqueo
        real de producción se debe hacer al confirmar/reservar materiales.
        """

        queryset = self.get_queryset().filter(
            active=True,
            condition_status="available",
            item_kind__in=self.production_item_kinds,
        )

        queryset = self.filter_queryset(queryset)

        serializer = self.get_serializer(queryset, many=True)

        return Response(serializer.data)

    @action(detail=False, methods=["get"], url_path="reorder")
    def reorder(self, request):
        queryset = self.get_queryset().filter(active=True)

        items = [
            item for item in queryset
            if item.needs_replacement
        ]

        serializer = self.get_serializer(items, many=True)

        return Response(serializer.data)

    @action(detail=False, methods=["get"], url_path="stats")
    def stats(self, request):
        queryset = self.get_queryset().filter(active=True)
        now = timezone.now()

        total_items = queryset.count()

        materials = queryset.filter(item_kind="material").count()
        consumables = queryset.filter(item_kind="consumable").count()
        tools = queryset.filter(item_kind="tool").count()
        spare_parts = queryset.filter(item_kind="spare_part").count()
        packaging = queryset.filter(item_kind="packaging").count()
        assets = queryset.filter(item_kind="asset").count()

        low_stock = sum(
            1 for item in queryset
            if item.stock_status == "low_stock"
        )

        out_of_stock = sum(
            1 for item in queryset
            if item.stock_status == "out_of_stock"
        )

        reserved_items = queryset.filter(reserved_quantity__gt=0).count()

        needs_replacement = sum(
            1 for item in queryset
            if item.needs_replacement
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
            "materials": materials,
            "consumables": consumables,
            "tools": tools,
            "spare_parts": spare_parts,
            "packaging": packaging,
            "assets": assets,
            "low_stock": low_stock,
            "out_of_stock": out_of_stock,
            "reserved_items": reserved_items,
            "needs_replacement": needs_replacement,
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
            "production_job",
            "production_failure",
            "inventory_batch",
            "reservation",
        ).order_by("-created_at")

        serializer = InventoryMovementSerializer(movements, many=True)

        return Response(serializer.data)

    @action(detail=True, methods=["get"], url_path="reservations")
    def reservations(self, request, pk=None):
        inventory = self.get_object()

        reservations = InventoryReservation.objects.filter(
            inventory=inventory
        ).select_related(
            "inventory",
            "order",
            "production_job",
        ).order_by("-reserved_at")

        serializer = InventoryReservationSerializer(reservations, many=True)

        return Response(serializer.data)

    @action(detail=True, methods=["get"], url_path="batches")
    def batches(self, request, pk=None):
        inventory = self.get_object()

        batches = InventoryBatch.objects.filter(
            inventory=inventory
        ).select_related(
            "inventory",
            "supplier",
            "supplier_catalog_item",
        ).order_by("-purchase_date", "-created_at")

        serializer = InventoryBatchSerializer(batches, many=True)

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
        "order",
        "production_job",
        "production_failure",
        "inventory_batch",
        "reservation",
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
            "production_job",
            "production_failure",
            "inventory_batch",
            "reservation",
        )

        company = get_user_company(user)
        if company:
            queryset = queryset.filter(inventory__company=company)

        return queryset

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    def create(self, request, *args, **kwargs):
        inventory_id = request.data.get("inventory")
        idempotency_key = request.data.get("idempotency_key")
        company = get_user_company(request.user)

        if inventory_id and idempotency_key:
            existing_movement = InventoryMovement.objects.filter(
                inventory_id=inventory_id,
                idempotency_key=idempotency_key,
            )

            if company:
                existing_movement = existing_movement.filter(
                    inventory__company=company
                )

            existing_movement = existing_movement.first()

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

        movement_type = serializer.validated_data.get("movement_type")
        inventory = serializer.validated_data.get("inventory")
        reservation = serializer.validated_data.get("reservation")
        quantity = serializer.validated_data.get("quantity")

        if movement_type == "consumption" and reservation:
            if reservation.inventory_id != inventory.id:
                return Response(
                    {
                        "detail": "La reserva no pertenece al mismo ítem de inventario del movimiento.",
                        "reservation_inventory": reservation.inventory_id,
                        "movement_inventory": inventory.id,
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if reservation.status != "active":
                return Response(
                    {
                        "detail": "Solo se pueden consumir reservas activas.",
                        "reservation_status": reservation.status,
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            open_quantity = Decimal(str(reservation.open_quantity or 0))

            if Decimal(str(quantity or 0)) > open_quantity:
                return Response(
                    {
                        "detail": "No se puede consumir más que la cantidad abierta de la reserva.",
                        "open_quantity": open_quantity,
                        "requested_quantity": quantity,
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

        try:
            with transaction.atomic():
                self.perform_create(serializer)
                movement = serializer.instance

                if movement.movement_type == "consumption" and movement.reservation:
                    consume_inventory_reservation(
                        reservation=movement.reservation,
                        quantity=movement.quantity,
                    )
        except ValueError as error:
            return Response(
                {"detail": str(error)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        movement_serializer = self.get_serializer(movement)

        return Response({
            "success": True,
            "idempotent": False,
            "movement": movement_serializer.data,
        }, status=status.HTTP_201_CREATED)



class InventoryReservationViewSet(viewsets.ModelViewSet):
    serializer_class = InventoryReservationSerializer
    permission_classes = [IsAuthenticated]

    filter_backends = [
        DjangoFilterBackend,
        SearchFilter,
        OrderingFilter,
    ]

    filterset_fields = [
        "inventory",
        "order",
        "production_job",
        "status",
    ]

    search_fields = [
        "inventory__name",
        "inventory__sku",
        "notes",
    ]

    ordering_fields = [
        "reserved_at",
        "quantity_reserved",
        "status",
    ]

    ordering = ["-reserved_at"]

    def get_queryset(self):
        user = self.request.user

        queryset = InventoryReservation.objects.select_related(
            "inventory",
            "order",
            "production_job",
        )

        company = get_user_company(user)
        if company:
            queryset = queryset.filter(inventory__company=company)

        return queryset

    def _to_decimal(self, value, field_name):
        if value in [None, ""]:
            return None

        try:
            return Decimal(str(value))
        except Exception:
            raise ValueError(f"{field_name} debe ser un número válido.")

    def perform_create(self, serializer):
        reservation = serializer.save()

        recalculate_inventory_reserved_quantity(
            reservation.inventory
        )

    def perform_update(self, serializer):
        old_inventory_id = getattr(
            serializer.instance,
            "inventory_id",
            None,
        )

        reservation = serializer.save()

        recalculate_inventory_reserved_quantity(
            reservation.inventory
        )

        if (
            old_inventory_id
            and old_inventory_id != reservation.inventory_id
        ):
            old_inventory = Inventory.objects.filter(
                id=old_inventory_id
            ).first()

            if old_inventory:
                recalculate_inventory_reserved_quantity(
                    old_inventory
                )

    def destroy(self, request, *args, **kwargs):
        return Response(
            {
                "detail": (
                    "No se eliminan reservas de inventario para mantener trazabilidad. "
                    "Usá la acción cancel para cancelar una reserva abierta."
                )
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    @action(detail=True, methods=["post"], url_path="consume")
    def consume(self, request, pk=None):
        reservation = self.get_object()

        if reservation.status not in OPEN_RESERVATION_STATUSES:
            return Response(
                {
                    "detail": "Solo se pueden consumir reservas activas o parcialmente consumidas.",
                    "current_status": reservation.status,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            quantity = self._to_decimal(
                request.data.get("quantity"),
                "quantity",
            )
        except ValueError as error:
            return Response(
                {"detail": str(error)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if quantity is None:
            quantity = get_reservation_open_quantity(reservation)

        if quantity <= 0:
            return Response(
                {"detail": "quantity debe ser mayor a 0."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        open_quantity = get_reservation_open_quantity(reservation)

        if quantity > open_quantity:
            return Response(
                {
                    "detail": "No se puede consumir más que la cantidad abierta de la reserva.",
                    "open_quantity": open_quantity,
                    "requested_quantity": quantity,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            with transaction.atomic():
                consume_inventory_reservation(
                    reservation=reservation,
                    quantity=quantity,
                )

                reservation.refresh_from_db()

        except ValueError as error:
            return Response(
                {"detail": str(error)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = self.get_serializer(reservation)

        return Response(
            {
                "success": True,
                "detail": "Reserva consumida correctamente.",
                "reservation": serializer.data,
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"], url_path="release")
    def release(self, request, pk=None):
        reservation = self.get_object()

        if reservation.status not in OPEN_RESERVATION_STATUSES:
            return Response(
                {
                    "detail": "Solo se pueden liberar reservas activas o parcialmente consumidas.",
                    "current_status": reservation.status,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            quantity = self._to_decimal(
                request.data.get("quantity"),
                "quantity",
            )
        except ValueError as error:
            return Response(
                {"detail": str(error)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if quantity is None:
            quantity = get_reservation_open_quantity(reservation)

        if quantity <= 0:
            return Response(
                {"detail": "quantity debe ser mayor a 0."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        open_quantity = get_reservation_open_quantity(reservation)

        if quantity > open_quantity:
            return Response(
                {
                    "detail": "No se puede liberar más que la cantidad abierta de la reserva.",
                    "open_quantity": open_quantity,
                    "requested_quantity": quantity,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            with transaction.atomic():
                release_inventory_reservation(
                    reservation=reservation,
                    quantity=quantity,
                )

                reservation.refresh_from_db()

        except ValueError as error:
            return Response(
                {"detail": str(error)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = self.get_serializer(reservation)

        return Response(
            {
                "success": True,
                "detail": "Reserva liberada correctamente.",
                "reservation": serializer.data,
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"], url_path="cancel")
    def cancel(self, request, pk=None):
        reservation = self.get_object()

        if reservation.status not in OPEN_RESERVATION_STATUSES:
            return Response(
                {
                    "detail": "Solo se pueden cancelar reservas activas o parcialmente consumidas.",
                    "current_status": reservation.status,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        open_quantity = get_reservation_open_quantity(reservation)

        try:
            with transaction.atomic():
                if open_quantity > 0:
                    reservation.quantity_released = Decimal(
                        str(reservation.quantity_released or 0)
                    ) + open_quantity

                reservation.status = "cancelled"
                reservation.released_at = timezone.now()

                reservation.save(
                    update_fields=[
                        "quantity_released",
                        "status",
                        "released_at",
                    ]
                )

                recalculate_inventory_reserved_quantity(
                    reservation.inventory
                )

                reservation.refresh_from_db()

        except ValueError as error:
            return Response(
                {"detail": str(error)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = self.get_serializer(reservation)

        return Response(
            {
                "success": True,
                "detail": "Reserva cancelada correctamente.",
                "reservation": serializer.data,
            },
            status=status.HTTP_200_OK,
        )


class InventoryBatchViewSet(FileUploadParserMixin, viewsets.ModelViewSet):
    serializer_class = InventoryBatchSerializer
    permission_classes = [IsAuthenticated]

    filter_backends = [
        DjangoFilterBackend,
        SearchFilter,
        OrderingFilter,
    ]

    filterset_fields = [
        "inventory",
        "supplier",
        "supplier_catalog_item",
        "purchase_date",
    ]

    search_fields = [
        "inventory__name",
        "inventory__sku",
        "supplier__name",
        "supplier_catalog_item__name",
        "lot_code",
        "invoice_number",
        "notes",
    ]

    ordering_fields = [
        "purchase_date",
        "quantity",
        "unit_cost",
        "total_cost",
        "created_at",
    ]

    ordering = ["-purchase_date", "-created_at"]

    def get_queryset(self):
        user = self.request.user

        queryset = InventoryBatch.objects.select_related(
            "inventory",
            "supplier",
            "supplier_catalog_item",
        )

        company = get_user_company(user)
        if company:
            queryset = queryset.filter(inventory__company=company)

        return queryset


class InventoryUsageLogViewSet(viewsets.ModelViewSet):
    serializer_class = InventoryUsageLogSerializer
    permission_classes = [IsAuthenticated]

    filter_backends = [
        DjangoFilterBackend,
        SearchFilter,
        OrderingFilter,
    ]

    filterset_fields = [
        "inventory",
        "production_job",
        "printer",
    ]

    search_fields = [
        "inventory__name",
        "inventory__sku",
        "reason",
        "notes",
    ]

    ordering_fields = [
        "created_at",
        "quantity_used",
        "life_used_quantity",
    ]

    ordering = ["-created_at"]

    def get_queryset(self):
        user = self.request.user

        queryset = InventoryUsageLog.objects.select_related(
            "inventory",
            "production_job",
            "printer",
            "created_by",
        )

        company = get_user_company(user)
        if company:
            queryset = queryset.filter(inventory__company=company)

        return queryset

    def perform_create(self, serializer):
        usage_log = serializer.save(created_by=self.request.user)

        if usage_log.life_used_quantity:
            usage_log.apply_life_usage(save=True)


# ============================================================
# SERVICES
# ============================================================

class ServiceCatalogViewSet(CompanyCreateMixin, viewsets.ModelViewSet):
    serializer_class = ServiceCatalogSerializer
    permission_classes = [IsAuthenticated]

    filter_backends = [
        DjangoFilterBackend,
        SearchFilter,
        OrderingFilter,
    ]

    filterset_fields = [
        "company",
        "category",
        "visible_in_quotes",
        "visible_in_ecommerce",
        "active",
    ]

    search_fields = [
        "name",
        "description",
        "notes",
    ]

    ordering_fields = [
        "name",
        "base_price",
        "hourly_price",
        "internal_cost",
        "estimated_minutes",
        "created_at",
        "updated_at",
    ]

    ordering = ["name"]

    def get_queryset(self):
        user = self.request.user

        queryset = ServiceCatalog.objects.select_related("company")

        company = get_user_company(user)
        if company:
            queryset = queryset.filter(company=company)

        return queryset


# ============================================================
# PRODUCTS
# ============================================================

class ProductViewSet(FileUploadParserMixin, CompanyCreateMixin, viewsets.ModelViewSet):
    serializer_class = ProductSerializer
    permission_classes = [IsAuthenticated]

    filter_backends = [
        DjangoFilterBackend,
        SearchFilter,
        OrderingFilter,
    ]

    filterset_fields = [
        "company",
        "active",
        "visible_in_ecommerce",
        "ecommerce_status",
        "ecommerce_featured",
        "production_mode",
        "made_to_order",
        "stock_managed",
        "requires_design",
        "requires_postprocess",
        "requires_assembly",
        "requires_painting",
        "category",
    ]

    search_fields = [
        "name",
        "public_name",
        "sku",
        "slug",
        "category",
        "internal_description",
        "public_description",
        "notes",
    ]

    ordering_fields = [
        "name",
        "base_sale_price",
        "ecommerce_price",
        "estimated_cost",
        "current_stock",
        "reserved_stock",
        "created_at",
        "updated_at",
    ]

    ordering = ["name"]

    def get_queryset(self):
        user = self.request.user

        queryset = Product.objects.select_related(
            "company",
        ).prefetch_related(
            "images",
            "variants",
            "boms",
            "boms__items",
            "stock_records",
        )

        company = get_user_company(user)
        if company:
            queryset = queryset.filter(company=company)

        return queryset

    @action(detail=False, methods=["get"], url_path="stats")
    def stats(self, request):
        queryset = self.get_queryset()

        total_products = queryset.count()
        active_products = queryset.filter(active=True).count()

        ecommerce_published = queryset.filter(
            active=True,
            visible_in_ecommerce=True,
            ecommerce_status="published",
        ).count()

        ecommerce_ready = sum(
            1 for product in queryset
            if product.can_publish_to_ecommerce
        )

        with_stock = queryset.filter(current_stock__gt=0).count()

        low_stock = sum(
            1 for product in queryset
            if product.stock_managed
            and product.minimum_stock
            and product.current_stock <= product.minimum_stock
        )

        variants = ProductVariant.objects.filter(
            product__in=queryset,
        ).count()

        boms = ProductBOM.objects.filter(
            product__in=queryset,
        ).count()

        return Response({
            "total_products": total_products,
            "active_products": active_products,
            "ecommerce_ready": ecommerce_ready,
            "ecommerce_published": ecommerce_published,
            "with_stock": with_stock,
            "low_stock": low_stock,
            "variants": variants,
            "boms": boms,
        })

    @action(detail=False, methods=["get"], url_path="ecommerce-ready")
    def ecommerce_ready(self, request):
        queryset = [
            product for product in self.get_queryset()
            if product.can_publish_to_ecommerce
        ]

        serializer = self.get_serializer(queryset, many=True)

        return Response(serializer.data)

    @action(detail=True, methods=["get"], url_path="variants")
    def variants(self, request, pk=None):
        product = self.get_object()

        variants = ProductVariant.objects.filter(
            product=product,
        ).order_by("position", "name")

        serializer = ProductVariantSerializer(variants, many=True)

        return Response(serializer.data)

    @action(detail=True, methods=["get"], url_path="boms")
    def boms(self, request, pk=None):
        product = self.get_object()

        boms = ProductBOM.objects.filter(
            product=product,
        ).prefetch_related(
            "items",
            "compatible_printers",
        ).order_by("-is_default", "version")

        serializer = ProductBOMSerializer(boms, many=True)

        return Response(serializer.data)

    @action(detail=True, methods=["get"], url_path="stock")
    def stock(self, request, pk=None):
        product = self.get_object()

        stock_records = ProductStock.objects.filter(
            product=product,
        ).select_related(
            "product",
            "variant",
            "supplier",
            "supplier_catalog_item",
            "production_job",
            "source_order",
            "reserved_for_order",
        ).order_by("-created_at")

        serializer = ProductStockSerializer(stock_records, many=True)

        return Response(serializer.data)


class ProductImageViewSet(FileUploadParserMixin, viewsets.ModelViewSet):
    serializer_class = ProductImageSerializer
    permission_classes = [IsAuthenticated]

    filter_backends = [
        DjangoFilterBackend,
        SearchFilter,
        OrderingFilter,
    ]

    filterset_fields = [
        "product",
        "is_main",
        "visible_in_ecommerce",
    ]

    search_fields = [
        "product__name",
        "product__public_name",
        "alt_text",
    ]

    ordering_fields = [
        "position",
        "created_at",
    ]

    ordering = ["position", "id"]

    def get_queryset(self):
        user = self.request.user

        queryset = ProductImage.objects.select_related("product")

        company = get_user_company(user)
        if company:
            queryset = queryset.filter(product__company=company)

        return queryset


class ProductVariantViewSet(FileUploadParserMixin, viewsets.ModelViewSet):
    serializer_class = ProductVariantSerializer
    permission_classes = [IsAuthenticated]

    filter_backends = [
        DjangoFilterBackend,
        SearchFilter,
        OrderingFilter,
    ]

    filterset_fields = [
        "product",
        "active",
        "visible_in_ecommerce",
        "stock_managed",
    ]

    search_fields = [
        "product__name",
        "product__public_name",
        "name",
        "sku",
        "notes",
    ]

    ordering_fields = [
        "position",
        "name",
        "base_sale_price",
        "ecommerce_price",
        "estimated_cost",
        "created_at",
        "updated_at",
    ]

    ordering = ["product", "position", "name"]

    def get_queryset(self):
        user = self.request.user

        queryset = ProductVariant.objects.select_related("product")

        company = get_user_company(user)
        if company:
            queryset = queryset.filter(product__company=company)

        return queryset


class ProductFileViewSet(FileUploadParserMixin, viewsets.ModelViewSet):
    serializer_class = ProductFileSerializer
    permission_classes = [IsAuthenticated]

    filter_backends = [
        DjangoFilterBackend,
        SearchFilter,
        OrderingFilter,
    ]

    filterset_fields = [
        "product",
        "variant",
        "file_type",
        "usage_type",
        "active",
        "visible_for_production",
        "visible_for_client",
    ]

    search_fields = [
        "product__name",
        "product__public_name",
        "variant__name",
        "version",
        "notes",
    ]

    ordering_fields = [
        "product",
        "variant",
        "file_type",
        "version",
        "created_at",
    ]

    ordering = ["product", "variant", "file_type", "version"]

    def get_queryset(self):
        user = self.request.user

        queryset = ProductFile.objects.select_related(
            "product",
            "variant",
            "file",
        )

        company = get_user_company(user)
        if company:
            queryset = queryset.filter(product__company=company)

        return queryset


class ProductBOMViewSet(viewsets.ModelViewSet):
    serializer_class = ProductBOMSerializer
    permission_classes = [IsAuthenticated]

    filter_backends = [
        DjangoFilterBackend,
        SearchFilter,
        OrderingFilter,
    ]

    filterset_fields = [
        "product",
        "variant",
        "is_default",
        "active",
    ]

    search_fields = [
        "product__name",
        "product__public_name",
        "variant__name",
        "name",
        "version",
        "notes",
    ]

    ordering_fields = [
        "product",
        "variant",
        "version",
        "estimated_print_time_minutes",
        "estimated_postprocess_minutes",
        "created_at",
        "updated_at",
    ]

    ordering = ["product", "variant", "-is_default", "version"]

    def get_queryset(self):
        user = self.request.user

        queryset = ProductBOM.objects.select_related(
            "product",
            "variant",
        ).prefetch_related(
            "items",
            "compatible_printers",
        )

        company = get_user_company(user)
        if company:
            queryset = queryset.filter(product__company=company)

        return queryset

    @action(detail=True, methods=["get"], url_path="items")
    def items(self, request, pk=None):
        bom = self.get_object()

        items = ProductBOMItem.objects.filter(
            bom=bom,
        ).select_related(
            "bom",
            "bom__product",
            "bom__variant",
            "inventory",
            "service",
        ).order_by("id")

        serializer = ProductBOMItemSerializer(items, many=True)

        return Response(serializer.data)


class ProductBOMItemViewSet(viewsets.ModelViewSet):
    serializer_class = ProductBOMItemSerializer
    permission_classes = [IsAuthenticated]

    filter_backends = [
        DjangoFilterBackend,
        SearchFilter,
        OrderingFilter,
    ]

    filterset_fields = [
        "bom",
        "inventory",
        "service",
        "unit",
        "required",
        "replaceable",
    ]

    search_fields = [
        "bom__product__name",
        "bom__product__public_name",
        "bom__variant__name",
        "inventory__name",
        "inventory__sku",
        "service__name",
        "custom_name",
        "notes",
    ]

    ordering_fields = [
        "id",
        "quantity",
        "unit",
    ]

    ordering = ["bom", "id"]

    def get_queryset(self):
        user = self.request.user

        queryset = ProductBOMItem.objects.select_related(
            "bom",
            "bom__product",
            "bom__variant",
            "inventory",
            "service",
        )

        company = get_user_company(user)
        if company:
            queryset = queryset.filter(bom__product__company=company)

        return queryset


class ProductStockViewSet(CompanyCreateMixin, viewsets.ModelViewSet):
    serializer_class = ProductStockSerializer
    permission_classes = [IsAuthenticated]

    filter_backends = [
        DjangoFilterBackend,
        SearchFilter,
        OrderingFilter,
    ]

    filterset_fields = [
        "company",
        "product",
        "variant",
        "source_type",
        "status",
        "production_job",
        "source_order",
        "reserved_for_order",
        "supplier",
        "supplier_catalog_item",
    ]

    search_fields = [
        "product__name",
        "product__public_name",
        "product__sku",
        "variant__name",
        "variant__sku",
        "supplier__name",
        "location",
        "notes",
    ]

    ordering_fields = [
        "created_at",
        "updated_at",
        "quantity",
        "reserved_quantity",
        "unit_cost",
    ]

    ordering = ["product", "variant", "-created_at"]

    def get_queryset(self):
        user = self.request.user

        queryset = ProductStock.objects.select_related(
            "company",
            "product",
            "variant",
            "production_job",
            "source_order",
            "reserved_for_order",
            "supplier",
            "supplier_catalog_item",
        )

        company = get_user_company(user)
        if company:
            queryset = queryset.filter(company=company)

        return queryset


# ============================================================
# BUNDLES
# ============================================================

class ProductBundleViewSet(FileUploadParserMixin, CompanyCreateMixin, viewsets.ModelViewSet):
    serializer_class = ProductBundleSerializer
    permission_classes = [IsAuthenticated]

    filter_backends = [
        DjangoFilterBackend,
        SearchFilter,
        OrderingFilter,
    ]

    filterset_fields = [
        "company",
        "visible_in_ecommerce",
        "ecommerce_status",
        "active",
    ]

    search_fields = [
        "name",
        "description",
        "notes",
    ]

    ordering_fields = [
        "name",
        "base_sale_price",
        "ecommerce_price",
        "created_at",
        "updated_at",
    ]

    ordering = ["name"]

    def get_queryset(self):
        user = self.request.user

        queryset = ProductBundle.objects.select_related(
            "company",
        ).prefetch_related(
            "items",
        )

        company = get_user_company(user)
        if company:
            queryset = queryset.filter(company=company)

        return queryset


class ProductBundleItemViewSet(viewsets.ModelViewSet):
    serializer_class = ProductBundleItemSerializer
    permission_classes = [IsAuthenticated]

    filter_backends = [
        DjangoFilterBackend,
        SearchFilter,
        OrderingFilter,
    ]

    filterset_fields = [
        "bundle",
        "product",
        "variant",
    ]

    search_fields = [
        "bundle__name",
        "product__name",
        "product__public_name",
        "variant__name",
        "notes",
    ]

    ordering_fields = [
        "bundle",
        "product",
        "quantity",
    ]

    ordering = ["bundle", "product"]

    def get_queryset(self):
        user = self.request.user

        queryset = ProductBundleItem.objects.select_related(
            "bundle",
            "product",
            "variant",
        )

        company = get_user_company(user)
        if company:
            queryset = queryset.filter(bundle__company=company)

        return queryset


# ============================================================
# CLAIMS
# ============================================================

class InventoryClaimViewSet(FileUploadParserMixin, CompanyCreateMixin, viewsets.ModelViewSet):
    serializer_class = InventoryClaimSerializer
    permission_classes = [IsAuthenticated]

    filter_backends = [
        DjangoFilterBackend,
        SearchFilter,
        OrderingFilter,
    ]

    filterset_fields = [
        "company",
        "claim_type",
        "status",
        "supplier",
        "client",
        "inventory",
        "inventory_batch",
        "order",
        "product",
        "product_variant",
        "production_job",
        "production_failure",
    ]

    search_fields = [
        "reason",
        "description",
        "resolution",
        "notes",
        "supplier__name",
        "inventory__name",
        "inventory__sku",
        "product__name",
        "product__public_name",
        "product_variant__name",
    ]

    ordering_fields = [
        "opened_at",
        "closed_at",
        "quantity_affected",
        "estimated_cost",
        "status",
    ]

    ordering = ["-opened_at"]

    def get_queryset(self):
        user = self.request.user

        queryset = InventoryClaim.objects.select_related(
            "company",
            "supplier",
            "client",
            "inventory",
            "inventory_batch",
            "order",
            "product",
            "product_variant",
            "production_job",
            "production_failure",
            "created_by",
        )

        company = get_user_company(user)
        if company:
            queryset = queryset.filter(company=company)

        return queryset

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)