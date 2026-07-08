from decimal import Decimal

from django.utils import timezone
from rest_framework import serializers

from .models import Client, ClientContact
from quotes.models import Quote
from orders.models import Order


# ============================================================
# HELPERS
# ============================================================

def decimal_or_zero(value):
    return value or Decimal("0")


def get_client_orders(client):
    return Order.objects.filter(client=client)


def get_client_quotes(client):
    return Quote.objects.filter(client=client)


# ============================================================
# CONTACTS
# ============================================================

class ClientContactSerializer(serializers.ModelSerializer):
    role_label = serializers.CharField(
        source="get_role_display",
        read_only=True,
    )

    class Meta:
        model = ClientContact
        fields = "__all__"
        read_only_fields = (
            "company",
            "role_label",
            "created_at",
            "updated_at",
        )

    def validate(self, attrs):
        request = self.context.get("request")
        company = getattr(request.user, "company", None) if request else None

        client = attrs.get("client", getattr(self.instance, "client", None))

        if client and company and client.company_id != company.id:
            raise serializers.ValidationError({
                "client": "El cliente seleccionado pertenece a otra empresa."
            })

        email = attrs.get("email", getattr(self.instance, "email", ""))
        phone = attrs.get("phone", getattr(self.instance, "phone", ""))
        whatsapp = attrs.get("whatsapp", getattr(self.instance, "whatsapp", ""))

        if not email and not phone and not whatsapp:
            raise serializers.ValidationError(
                "El contacto necesita al menos email, teléfono o WhatsApp."
            )

        return attrs


# ============================================================
# CLIENT BASE / LIST
# ============================================================

class ClientSerializer(serializers.ModelSerializer):
    full_name_display = serializers.SerializerMethodField()
    entity_type_label = serializers.CharField(source="get_entity_type_display", read_only=True)
    document_type_label = serializers.CharField(source="get_document_type_display", read_only=True)
    client_type_label = serializers.CharField(source="get_client_type_display", read_only=True)
    price_list_type_label = serializers.CharField(source="get_price_list_type_display", read_only=True)
    default_sale_type_label = serializers.CharField(source="get_default_sale_type_display", read_only=True)

    class Meta:
        model = Client
        fields = "__all__"
        read_only_fields = (
            "company",
            "full_name_display",
            "entity_type_label",
            "document_type_label",
            "client_type_label",
            "price_list_type_label",
            "default_sale_type_label",
            "created_at",
            "updated_at",
        )

    def get_full_name_display(self, obj):
        return obj.full_name()


class ClientListSerializer(ClientSerializer):
    total_orders = serializers.SerializerMethodField()
    total_quotes = serializers.SerializerMethodField()
    total_billed = serializers.SerializerMethodField()
    total_paid = serializers.SerializerMethodField()
    total_pending = serializers.SerializerMethodField()
    last_order_date = serializers.SerializerMethodField()
    last_quote_date = serializers.SerializerMethodField()
    has_pending_debt = serializers.SerializerMethodField()
    has_overdue_debt = serializers.SerializerMethodField()
    is_risk = serializers.SerializerMethodField()
    primary_contact = serializers.SerializerMethodField()

    class Meta(ClientSerializer.Meta):
        fields = ClientSerializer.Meta.fields

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data.update({
            "total_orders": self.get_total_orders(instance),
            "total_quotes": self.get_total_quotes(instance),
            "total_billed": self.get_total_billed(instance),
            "total_paid": self.get_total_paid(instance),
            "total_pending": self.get_total_pending(instance),
            "last_order_date": self.get_last_order_date(instance),
            "last_quote_date": self.get_last_quote_date(instance),
            "has_pending_debt": self.get_has_pending_debt(instance),
            "has_overdue_debt": self.get_has_overdue_debt(instance),
            "is_risk": self.get_is_risk(instance),
            "primary_contact": self.get_primary_contact(instance),
        })
        return data

    def get_total_orders(self, obj):
        return get_client_orders(obj).count()

    def get_total_quotes(self, obj):
        return get_client_quotes(obj).count()

    def get_total_billed(self, obj):
        return sum(decimal_or_zero(order.final_price) for order in get_client_orders(obj))

    def get_total_paid(self, obj):
        return sum(decimal_or_zero(order.paid_amount) for order in get_client_orders(obj))

    def get_total_pending(self, obj):
        return sum(decimal_or_zero(order.pending_amount) for order in get_client_orders(obj))

    def get_last_order_date(self, obj):
        order = get_client_orders(obj).order_by("-created_at").first()
        return order.created_at if order else None

    def get_last_quote_date(self, obj):
        quote = get_client_quotes(obj).order_by("-created_at").first()
        return quote.created_at if quote else None

    def get_has_pending_debt(self, obj):
        return get_client_orders(obj).filter(pending_amount__gt=0).exists()

    def get_has_overdue_debt(self, obj):
        return get_client_orders(obj).filter(pending_amount__gt=0, due_date__lt=timezone.localdate()).exists()

    def get_is_risk(self, obj):
        if not obj.active:
            return True

        if self.get_has_overdue_debt(obj):
            return True

        total_quotes = self.get_total_quotes(obj)
        if total_quotes >= 3:
            rejected_quotes = get_client_quotes(obj).filter(status="rejected").count()
            if rejected_quotes >= total_quotes:
                return True

        return False

    def get_primary_contact(self, obj):
        contact = obj.contacts.filter(active=True, is_primary=True).first()

        if not contact:
            contact = obj.contacts.filter(active=True).first()

        if not contact:
            return None

        return ClientContactSerializer(contact).data


# ============================================================
# CLIENT PROFILE
# ============================================================

class ClientProfileQuoteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Quote
        fields = (
            "id",
            "quote_number",
            "status",
            "final_price",
            "expected_profit",
            "created_at",
            "valid_until",
        )


class ClientProfileOrderSerializer(serializers.ModelSerializer):
    progress_percent = serializers.ReadOnlyField()
    is_overdue = serializers.ReadOnlyField()

    class Meta:
        model = Order
        fields = (
            "id",
            "order_number",
            "status",
            "payment_status",
            "priority",
            "final_price",
            "paid_amount",
            "pending_amount",
            "estimated_profit",
            "real_profit",
            "progress_percent",
            "is_overdue",
            "due_date",
            "created_at",
            "delivered_at",
        )


class ClientProfileSerializer(serializers.ModelSerializer):
    full_name_display = serializers.SerializerMethodField()
    entity_type_label = serializers.CharField(source="get_entity_type_display", read_only=True)
    document_type_label = serializers.CharField(source="get_document_type_display", read_only=True)
    client_type_label = serializers.CharField(source="get_client_type_display", read_only=True)
    price_list_type_label = serializers.CharField(source="get_price_list_type_display", read_only=True)
    default_sale_type_label = serializers.CharField(source="get_default_sale_type_display", read_only=True)
    contacts = serializers.SerializerMethodField()
    quotes = serializers.SerializerMethodField()
    orders = serializers.SerializerMethodField()
    summary = serializers.SerializerMethodField()
    timeline = serializers.SerializerMethodField()

    class Meta:
        model = Client
        fields = (
            "id",
            "company",
            "entity_type",
            "entity_type_label",
            "document_type",
            "document_type_label",
            "first_name",
            "last_name",
            "business_name",
            "full_name_display",
            "dni_cuit",
            "email",
            "phone",
            "instagram",
            "address",
            "city",
            "province",
            "client_type",
            "client_type_label",
            "default_sale_type",
            "default_sale_type_label",
            "price_list_type",
            "price_list_type_label",
            "notes",
            "active",
            "created_at",
            "updated_at",
            "summary",
            "contacts",
            "quotes",
            "orders",
            "timeline",
        )

        read_only_fields = (
            "company",
            "created_at",
            "updated_at",
            "summary",
            "contacts",
            "quotes",
            "orders",
            "timeline",
        )

    def get_full_name_display(self, obj):
        return obj.full_name()

    def get_contacts(self, obj):
        contacts = obj.contacts.filter(active=True).order_by("-is_primary", "name")
        return ClientContactSerializer(contacts, many=True).data

    def get_quotes(self, obj):
        quotes = Quote.objects.filter(client=obj).order_by("-created_at")[:10]
        return ClientProfileQuoteSerializer(quotes, many=True).data

    def get_orders(self, obj):
        orders = Order.objects.filter(client=obj).order_by("-created_at")[:10]
        return ClientProfileOrderSerializer(orders, many=True).data

    def get_summary(self, obj):
        orders = Order.objects.filter(client=obj)
        quotes = Quote.objects.filter(client=obj)

        total_orders = orders.count()
        total_quotes = quotes.count()

        total_billed = sum(decimal_or_zero(order.final_price) for order in orders)
        total_paid = sum(decimal_or_zero(order.paid_amount) for order in orders)
        total_pending = sum(decimal_or_zero(order.pending_amount) for order in orders)
        total_real_profit = sum(decimal_or_zero(order.real_profit) for order in orders)

        active_orders = orders.exclude(status__in=["delivered", "cancelled"]).count()
        delivered_orders = orders.filter(status="delivered").count()
        overdue_orders = orders.filter(pending_amount__gt=0, due_date__lt=timezone.localdate()).count()

        approved_quotes = quotes.filter(status__in=["approved", "converted"]).count()
        rejected_quotes = quotes.filter(status="rejected").count()

        conversion_rate = Decimal("0")
        if total_quotes > 0:
            conversion_rate = (Decimal(approved_quotes) / Decimal(total_quotes)) * Decimal("100")

        last_order = orders.order_by("-created_at").first()
        last_quote = quotes.order_by("-created_at").first()

        return {
            "total_orders": total_orders,
            "total_quotes": total_quotes,
            "approved_quotes": approved_quotes,
            "rejected_quotes": rejected_quotes,
            "conversion_rate": round(conversion_rate, 2),
            "active_orders": active_orders,
            "delivered_orders": delivered_orders,
            "overdue_orders": overdue_orders,
            "total_billed": total_billed,
            "total_paid": total_paid,
            "total_pending": total_pending,
            "total_real_profit": total_real_profit,
            "last_order_date": last_order.created_at if last_order else None,
            "last_quote_date": last_quote.created_at if last_quote else None,
        }

    def get_timeline(self, obj):
        items = []

        quotes = Quote.objects.filter(client=obj).order_by("-created_at")[:10]
        for quote in quotes:
            items.append({
                "type": "quote",
                "label": "Presupuesto",
                "title": quote.quote_number or f"Presupuesto #{quote.id}",
                "status": quote.status,
                "amount": quote.final_price,
                "date": quote.created_at,
                "object_id": quote.id,
            })

        orders = Order.objects.filter(client=obj).order_by("-created_at")[:10]
        for order in orders:
            items.append({
                "type": "order",
                "label": "Pedido",
                "title": order.order_number or f"Pedido #{order.id}",
                "status": order.status,
                "amount": order.final_price,
                "date": order.created_at,
                "object_id": order.id,
            })

        try:
            from finance.models import FinancialMovement

            movements = FinancialMovement.objects.filter(client=obj).order_by("-transaction_date", "-created_at")[:10]
            for movement in movements:
                items.append({
                    "type": "finance",
                    "label": "Movimiento financiero",
                    "title": movement.description,
                    "status": movement.status,
                    "amount": movement.amount,
                    "date": movement.created_at,
                    "object_id": movement.id,
                })
        except Exception:
            pass

        items = sorted(items, key=lambda item: item["date"], reverse=True)
        return items[:20]
