from django.utils import timezone

from inventory.models import Inventory
from orders.models import Order
from quotes.models import Quote
from costs.models import Cost

from .models import Notification


class NotificationEngine:

    def __init__(self, company):
        self.company = company
        self.today = timezone.now().date()

    def create_notification(
        self,
        *,
        title,
        message,
        notification_type="info",
        source="system",
        object_type="",
        object_id=None,
        action_url="",
        event_key=None,
    ):
        if event_key:
            existing = Notification.objects.filter(
                company=self.company,
                event_key=event_key,
            ).first()

            if existing:
                return existing, False

        notification = Notification.objects.create(
            company=self.company,
            title=title,
            message=message,
            notification_type=notification_type,
            source=source,
            object_type=object_type,
            object_id=object_id,
            action_url=action_url,
            event_key=event_key,
        )

        return notification, True

    def check_inventory(self):
        created = 0

        items = Inventory.objects.filter(
            company=self.company,
            active=True,
        )

        for item in items:

            if item.stock_status == "out_of_stock":
                _, was_created = self.create_notification(
                    title=f"{item.name} sin stock",
                    message=f"El ítem {item.name} está agotado.",
                    notification_type="danger",
                    source="inventory",
                    object_type="Inventory",
                    object_id=item.id,
                    action_url=f"/inventory/{item.id}",
                    event_key=f"inventory-out-of-stock-{item.id}",
                )

                if was_created:
                    created += 1

            elif item.stock_status == "low_stock":
                _, was_created = self.create_notification(
                    title=f"{item.name} con bajo stock",
                    message=(
                        f"El ítem {item.name} está por debajo del stock mínimo. "
                        f"Stock actual: {item.current_quantity} {item.unit}."
                    ),
                    notification_type="warning",
                    source="inventory",
                    object_type="Inventory",
                    object_id=item.id,
                    action_url=f"/inventory/{item.id}",
                    event_key=f"inventory-low-stock-{item.id}",
                )

                if was_created:
                    created += 1

        return created

    def check_orders(self):
        created = 0

        orders = Order.objects.filter(
            company=self.company,
            active=True,
        ).exclude(
            status__in=["delivered", "cancelled"]
        )

        for order in orders:

            if order.is_overdue:
                _, was_created = self.create_notification(
                    title=f"Pedido atrasado {order.order_number}",
                    message=(
                        f"El pedido {order.order_number} está atrasado. "
                        f"Fecha límite: {order.due_date}."
                    ),
                    notification_type="danger",
                    source="orders",
                    object_type="Order",
                    object_id=order.id,
                    action_url=f"/orders/{order.id}",
                    event_key=f"order-overdue-{order.id}",
                )

                if was_created:
                    created += 1

            elif order.due_date == self.today:
                _, was_created = self.create_notification(
                    title=f"Pedido vence hoy {order.order_number}",
                    message=f"El pedido {order.order_number} vence hoy.",
                    notification_type="warning",
                    source="orders",
                    object_type="Order",
                    object_id=order.id,
                    action_url=f"/orders/{order.id}",
                    event_key=f"order-due-today-{order.id}",
                )

                if was_created:
                    created += 1

        return created

    def check_quotes(self):
        created = 0

        quotes = Quote.objects.filter(
            company=self.company,
            active=True,
            status__in=["draft", "sent", "viewed", "approved"],
            valid_until__isnull=False,
        )

        for quote in quotes:

            if quote.valid_until < self.today:
                _, was_created = self.create_notification(
                    title=f"Presupuesto vencido {quote.quote_number}",
                    message=(
                        f"El presupuesto {quote.quote_number} venció el "
                        f"{quote.valid_until}."
                    ),
                    notification_type="warning",
                    source="quotes",
                    object_type="Quote",
                    object_id=quote.id,
                    action_url=f"/quotes/{quote.id}",
                    event_key=f"quote-expired-{quote.id}",
                )

                if was_created:
                    created += 1

            elif quote.valid_until == self.today:
                _, was_created = self.create_notification(
                    title=f"Presupuesto vence hoy {quote.quote_number}",
                    message=f"El presupuesto {quote.quote_number} vence hoy.",
                    notification_type="info",
                    source="quotes",
                    object_type="Quote",
                    object_id=quote.id,
                    action_url=f"/quotes/{quote.id}",
                    event_key=f"quote-due-today-{quote.id}",
                )

                if was_created:
                    created += 1

        return created

    def check_finance(self):
        created = 0

        costs = Cost.objects.filter(
            company=self.company,
            active=True,
            payment_status__in=["pending", "partial", "overdue"],
            due_date__isnull=False,
        )

        for cost in costs:

            if cost.due_date < self.today:
                _, was_created = self.create_notification(
                    title=f"Costo vencido: {cost.name}",
                    message=(
                        f"El costo {cost.name} venció el {cost.due_date}. "
                        f"Monto: ${cost.amount}."
                    ),
                    notification_type="danger",
                    source="finance",
                    object_type="Cost",
                    object_id=cost.id,
                    action_url=f"/finance/costs/{cost.id}",
                    event_key=f"cost-overdue-{cost.id}",
                )

                if was_created:
                    created += 1

            elif cost.due_date == self.today:
                _, was_created = self.create_notification(
                    title=f"Costo vence hoy: {cost.name}",
                    message=(
                        f"El costo {cost.name} vence hoy. "
                        f"Monto: ${cost.amount}."
                    ),
                    notification_type="warning",
                    source="finance",
                    object_type="Cost",
                    object_id=cost.id,
                    action_url=f"/finance/costs/{cost.id}",
                    event_key=f"cost-due-today-{cost.id}",
                )

                if was_created:
                    created += 1

        return created

    def run(self):
        return {
            "inventory": self.check_inventory(),
            "orders": self.check_orders(),
            "quotes": self.check_quotes(),
            "finance": self.check_finance(),
        }