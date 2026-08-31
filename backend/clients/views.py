from decimal import Decimal

from django.db.models import Q, Sum
from django.utils import timezone

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied
from .models import Client, ClientContact
from .serializers import (
    ClientSerializer,
    ClientListSerializer,
    ClientProfileSerializer,
    ClientContactSerializer,
)
from quotes.models import Quote
from orders.models import Order


# ============================================================
# HELPERS
# ============================================================

def decimal_or_zero(value):
    return value or Decimal("0")


def parse_bool(value):
    if value is None:
        return None

    return str(value).strip().lower() in ["1", "true", "yes", "y", "si", "sí"]


# ============================================================
# CLIENTS
# ============================================================

class ClientViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]

    def get_company(self):
        company = getattr(self.request.user, "company", None)

        if not company:
            raise PermissionDenied(
                "Tu usuario no tiene una empresa asignada."
            )

        return company

    def get_queryset(self):
        user = self.request.user

        if user.is_superuser:
            queryset = Client.objects.all()
        else:
            queryset = Client.objects.filter(company=user.company)

        queryset = queryset.prefetch_related("contacts")

        search = self.request.query_params.get("search")
        active = self.request.query_params.get("active")
        entity_type = self.request.query_params.get("entity_type")
        document_type = self.request.query_params.get("document_type")
        client_type = self.request.query_params.get("client_type")
        default_sale_type = self.request.query_params.get("default_sale_type")
        price_list_type = self.request.query_params.get("price_list_type")
        city = self.request.query_params.get("city")
        province = self.request.query_params.get("province")
        has_pending_debt = self.request.query_params.get("has_pending_debt")
        risk = self.request.query_params.get("risk")
        ordering = self.request.query_params.get("ordering")

        if search:
            queryset = queryset.filter(
                Q(first_name__icontains=search) |
                Q(last_name__icontains=search) |
                Q(business_name__icontains=search) |
                Q(dni_cuit__icontains=search) |
                Q(email__icontains=search) |
                Q(phone__icontains=search) |
                Q(instagram__icontains=search) |
                Q(city__icontains=search) |
                Q(province__icontains=search) |
                Q(contacts__name__icontains=search) |
                Q(contacts__email__icontains=search) |
                Q(contacts__phone__icontains=search) |
                Q(contacts__whatsapp__icontains=search)
            ).distinct()

        if active is not None:
            queryset = queryset.filter(active=parse_bool(active))

        if entity_type:
            queryset = queryset.filter(entity_type=entity_type)

        if document_type:
            queryset = queryset.filter(document_type=document_type)

        if client_type:
            queryset = queryset.filter(client_type=client_type)

        if default_sale_type:
            queryset = queryset.filter(default_sale_type=default_sale_type)

        if price_list_type:
            queryset = queryset.filter(price_list_type=price_list_type)

        if city:
            queryset = queryset.filter(city__icontains=city)

        if province:
            queryset = queryset.filter(province__icontains=province)

        if has_pending_debt is not None:
            client_ids = (
                Order.objects
                .filter(company=self.get_company(), pending_amount__gt=0)
                .values_list("client_id", flat=True)
                .distinct()
            )

            if parse_bool(has_pending_debt):
                queryset = queryset.filter(id__in=client_ids)
            else:
                queryset = queryset.exclude(id__in=client_ids)

        if risk is not None and parse_bool(risk):
            overdue_client_ids = (
                Order.objects
                .filter(
                    company=self.get_company(),
                    pending_amount__gt=0,
                    due_date__lt=timezone.localdate(),
                )
                .values_list("client_id", flat=True)
                .distinct()
            )

            queryset = queryset.filter(
                Q(active=False) |
                Q(id__in=overdue_client_ids)
            )

        allowed_ordering = {
            "created_at",
            "-created_at",
            "updated_at",
            "-updated_at",
            "first_name",
            "-first_name",
            "business_name",
            "-business_name",
            "client_type",
            "-client_type",
        }

        if ordering in allowed_ordering:
            queryset = queryset.order_by(ordering)
        else:
            queryset = queryset.order_by("-created_at")

        return queryset

    def get_serializer_class(self):
        if self.action == "list":
            return ClientListSerializer

        if self.action in ["profile"]:
            return ClientProfileSerializer

        return ClientSerializer

    def perform_create(self, serializer):
        serializer.save(company=self.get_company())

    # ------------------------------------------------------------
    # PROFILE / DETAIL AGGREGATES
    # ------------------------------------------------------------

    @action(detail=True, methods=["get"])
    def profile(self, request, pk=None):
        client = self.get_object()
        serializer = self.get_serializer(client)
        return Response(serializer.data)

    @action(detail=True, methods=["get"])
    def timeline(self, request, pk=None):
        client = self.get_object()
        serializer = ClientProfileSerializer(client, context={"request": request})
        return Response(serializer.data.get("timeline", []))

    # ------------------------------------------------------------
    # STATS / RISK
    # ------------------------------------------------------------

    @action(detail=False, methods=["get"])
    def stats(self, request):
        company = self.get_company()
        today = timezone.localdate()
        month_start = today.replace(day=1)

        queryset = Client.objects.filter(company=company)
        orders = Order.objects.filter(company=company).exclude(status="cancelled")
        quotes = Quote.objects.filter(company=company)

        pending_orders = orders.filter(pending_amount__gt=0)
        overdue_orders = pending_orders.filter(due_date__lt=today)

        clients_with_pending_debt = pending_orders.values("client_id").distinct().count()
        clients_with_overdue_debt = overdue_orders.values("client_id").distinct().count()

        total_pending = decimal_or_zero(
            pending_orders.aggregate(total=Sum("pending_amount"))["total"]
        )
        overdue_pending = decimal_or_zero(
            overdue_orders.aggregate(total=Sum("pending_amount"))["total"]
        )

        return Response({
            "total_clients": queryset.count(),
            "active_clients": queryset.filter(active=True).count(),
            "inactive_clients": queryset.filter(active=False).count(),
            "new_this_month": queryset.filter(created_at__date__gte=month_start).count(),
            "persons": queryset.filter(entity_type="person").count(),
            "companies": queryset.filter(entity_type="company").count(),
            "final_consumers": queryset.filter(client_type="final_consumer").count(),
            "resellers": queryset.filter(client_type="reseller").count(),
            "business_clients": queryset.filter(client_type="business").count(),
            "clients_with_pending_debt": clients_with_pending_debt,
            "clients_with_overdue_debt": clients_with_overdue_debt,
            "total_pending": total_pending,
            "overdue_pending": overdue_pending,
            "quotes_total": quotes.count(),
            "orders_total": orders.count(),
        })

    @action(detail=False, methods=["get"])
    def risk(self, request):
        company = self.get_company()
        today = timezone.localdate()

        overdue_client_ids = (
            Order.objects
            .filter(company=company, pending_amount__gt=0, due_date__lt=today)
            .values_list("client_id", flat=True)
            .distinct()
        )

        queryset = (
            Client.objects
            .filter(company=company)
            .filter(Q(active=False) | Q(id__in=overdue_client_ids))
            .order_by("-updated_at")
        )

        serializer = ClientListSerializer(
            queryset,
            many=True,
            context={"request": request},
        )
        return Response(serializer.data)

    # ------------------------------------------------------------
    # STATUS ACTIONS
    # ------------------------------------------------------------

    @action(detail=True, methods=["post"])
    def activate(self, request, pk=None):
        client = self.get_object()
        client.active = True
        client.save(update_fields=["active", "updated_at"])
        serializer = ClientSerializer(client, context={"request": request})
        return Response(serializer.data)

    @action(detail=True, methods=["post"])
    def deactivate(self, request, pk=None):
        client = self.get_object()
        client.active = False
        client.save(update_fields=["active", "updated_at"])
        serializer = ClientSerializer(client, context={"request": request})
        return Response(serializer.data)

    # ------------------------------------------------------------
    # CONTACTS NESTED ACTIONS
    # ------------------------------------------------------------

    @action(detail=True, methods=["get", "post"])
    def contacts(self, request, pk=None):
        client = self.get_object()

        if request.method == "GET":
            contacts = client.contacts.all().order_by("-is_primary", "name")
            serializer = ClientContactSerializer(
                contacts,
                many=True,
                context={"request": request},
            )
            return Response(serializer.data)

        serializer = ClientContactSerializer(
            data={**request.data, "client": client.id},
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        serializer.save(company=client.company, client=client)

        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(
        detail=True,
        methods=["patch", "delete"],
        url_path=r"contacts/(?P<contact_id>[^/.]+)",
    )
    def contact_detail(self, request, pk=None, contact_id=None):
        client = self.get_object()
        contact = ClientContact.objects.filter(
            company=client.company,
            client=client,
            id=contact_id,
        ).first()

        if not contact:
            return Response(
                {"detail": "Contacto no encontrado."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if request.method == "DELETE":
            contact.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)

        serializer = ClientContactSerializer(
            contact,
            data=request.data,
            partial=True,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        serializer.save(company=client.company, client=client)

        return Response(serializer.data)
