import calendar
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from .models import (
    FinancialPeriod,
    FinancialAccount,
    PaymentMethod,
    FinancialCategory,
    FinancialMovement,
)


# ============================================================
# DEFAULT FINANCE DATA
# ============================================================

DEFAULT_ACCOUNTS = [
    {
        "name": "Caja efectivo",
        "account_type": "cash",
        "currency": "ARS",
        "initial_balance": Decimal("0.00"),
        "current_balance": Decimal("0.00"),
        "include_in_cashflow": True,
        "is_default": True,
        "description": "Caja principal en efectivo.",
    },
    {
        "name": "Banco",
        "account_type": "bank",
        "currency": "ARS",
        "initial_balance": Decimal("0.00"),
        "current_balance": Decimal("0.00"),
        "include_in_cashflow": True,
        "is_default": False,
        "description": "Cuenta bancaria principal.",
    },
    {
        "name": "Mercado Pago",
        "account_type": "mercadopago",
        "currency": "ARS",
        "initial_balance": Decimal("0.00"),
        "current_balance": Decimal("0.00"),
        "include_in_cashflow": True,
        "is_default": False,
        "description": "Cuenta de Mercado Pago o billetera virtual.",
    },
]


DEFAULT_PAYMENT_METHODS = [
    {
        "name": "Efectivo",
        "method_type": "cash",
        "fee_percent": Decimal("0.00"),
        "fixed_fee": Decimal("0.00"),
        "notes": "Cobro o pago en efectivo.",
    },
    {
        "name": "Transferencia",
        "method_type": "bank_transfer",
        "fee_percent": Decimal("0.00"),
        "fixed_fee": Decimal("0.00"),
        "notes": "Transferencia bancaria.",
    },
    {
        "name": "Mercado Pago",
        "method_type": "mercadopago",
        "fee_percent": Decimal("0.00"),
        "fixed_fee": Decimal("0.00"),
        "notes": "Cobro por Mercado Pago. La comisión puede configurarse después.",
    },
    {
        "name": "Tarjeta de débito",
        "method_type": "debit_card",
        "fee_percent": Decimal("0.00"),
        "fixed_fee": Decimal("0.00"),
        "notes": "Pago con tarjeta de débito.",
    },
    {
        "name": "Tarjeta de crédito",
        "method_type": "credit_card",
        "fee_percent": Decimal("0.00"),
        "fixed_fee": Decimal("0.00"),
        "notes": "Pago con tarjeta de crédito.",
    },
    {
        "name": "Cuenta corriente",
        "method_type": "account_credit",
        "fee_percent": Decimal("0.00"),
        "fixed_fee": Decimal("0.00"),
        "notes": "Operaciones a cuenta corriente.",
    },
]


DEFAULT_FINANCIAL_CATEGORIES = [
    # Ingresos
    {
        "name": "Cobro de ventas",
        "category_type": "income",
        "description": "Ingresos por cobros de pedidos o ventas.",
    },
    {
        "name": "Señas de clientes",
        "category_type": "income",
        "description": "Ingresos por señas o anticipos de clientes.",
    },
    {
        "name": "Otros ingresos",
        "category_type": "income",
        "description": "Ingresos no clasificados.",
    },

    # Egresos
    {
        "name": "Compra de materiales",
        "category_type": "expense",
        "description": "Compra de filamento, resina, insumos o materiales.",
    },
    {
        "name": "Sueldos",
        "category_type": "expense",
        "description": "Pago de sueldos, adelantos, bonos o comisiones.",
    },
    {
        "name": "Alquiler",
        "category_type": "expense",
        "description": "Pago de alquiler.",
    },
    {
        "name": "Servicios",
        "category_type": "expense",
        "description": "Luz, agua, internet, gas u otros servicios.",
    },
    {
        "name": "Marketing",
        "category_type": "expense",
        "description": "Publicidad, redes sociales, campañas o diseño comercial.",
    },
    {
        "name": "Mantenimiento",
        "category_type": "expense",
        "description": "Mantenimiento de impresoras, herramientas o máquinas.",
    },
    {
        "name": "Impuestos",
        "category_type": "expense",
        "description": "Impuestos, monotributo, tasas o cargas fiscales.",
    },
    {
        "name": "Packaging",
        "category_type": "expense",
        "description": "Bolsas, cajas, etiquetas y embalajes.",
    },
    {
        "name": "Distribución de ganancia",
        "category_type": "expense",
        "description": "Retiros, pagos a socios o distribución interna.",
    },
    {
        "name": "Otros egresos",
        "category_type": "expense",
        "description": "Egresos no clasificados.",
    },

    # Transferencias / ajustes
    {
        "name": "Fondo de reserva",
        "category_type": "transfer",
        "description": "Movimientos destinados a fondos de reserva.",
    },
    {
        "name": "Transferencia entre cuentas",
        "category_type": "transfer",
        "description": "Movimiento entre cuentas propias.",
    },
    {
        "name": "Ajuste de caja",
        "category_type": "adjustment",
        "description": "Correcciones manuales de saldo.",
    },
]


def get_current_month_period_data():
    today = timezone.localdate()
    last_day = calendar.monthrange(today.year, today.month)[1]

    start_date = today.replace(day=1)
    end_date = today.replace(day=last_day)

    name = f"{today.year}-{today.month:02d}"

    return {
        "name": name,
        "period_type": "monthly",
        "start_date": start_date,
        "end_date": end_date,
        "status": "open",
    }


@transaction.atomic
def ensure_default_finance_data(company):
    """
    Crea datos financieros base para una empresa.

    Es seguro ejecutarlo más de una vez:
    - No duplica cuentas.
    - No duplica métodos de pago.
    - No duplica categorías.
    - No duplica el período actual.
    """

    created = {
        "accounts": 0,
        "payment_methods": 0,
        "categories": 0,
        "periods": 0,
    }

    existing_default_account = FinancialAccount.objects.filter(
        company=company,
        is_default=True,
    ).first()

    for account_data in DEFAULT_ACCOUNTS:
        is_default = account_data.get("is_default", False)

        if existing_default_account and is_default:
            is_default = False

        account, was_created = FinancialAccount.objects.get_or_create(
            company=company,
            name=account_data["name"],
            defaults={
                "account_type": account_data["account_type"],
                "currency": account_data["currency"],
                "initial_balance": account_data["initial_balance"],
                "current_balance": account_data["current_balance"],
                "include_in_cashflow": account_data["include_in_cashflow"],
                "is_default": is_default,
                "description": account_data["description"],
                "active": True,
            },
        )

        if was_created:
            created["accounts"] += 1

        if not existing_default_account and account.name == "Caja efectivo":
            account.is_default = True
            account.save(update_fields=["is_default", "updated_at"])
            existing_default_account = account

    for method_data in DEFAULT_PAYMENT_METHODS:
        _, was_created = PaymentMethod.objects.get_or_create(
            company=company,
            name=method_data["name"],
            defaults={
                "method_type": method_data["method_type"],
                "fee_percent": method_data["fee_percent"],
                "fixed_fee": method_data["fixed_fee"],
                "notes": method_data["notes"],
                "active": True,
            },
        )

        if was_created:
            created["payment_methods"] += 1

    for category_data in DEFAULT_FINANCIAL_CATEGORIES:
        _, was_created = FinancialCategory.objects.get_or_create(
            company=company,
            name=category_data["name"],
            defaults={
                "category_type": category_data["category_type"],
                "description": category_data["description"],
                "active": True,
            },
        )

        if was_created:
            created["categories"] += 1

    period_data = get_current_month_period_data()

    _, was_created = FinancialPeriod.objects.get_or_create(
        company=company,
        start_date=period_data["start_date"],
        end_date=period_data["end_date"],
        defaults={
            "name": period_data["name"],
            "period_type": period_data["period_type"],
            "status": period_data["status"],
        },
    )

    if was_created:
        created["periods"] += 1

    return {
        "success": True,
        "created": created,
    }

# ============================================================
# ORDER PAYMENT → FINANCIAL MOVEMENT
# ============================================================

def normalize_text(value):
    return (value or "").strip().lower()


def get_account_for_order_payment(company, payment_method_name=""):
    """
    Elige una cuenta financiera según el texto del método de pago.
    Si no puede inferir, usa la cuenta default o Caja efectivo.
    """

    method = normalize_text(payment_method_name)

    if "mercado" in method or "mp" in method:
        account = FinancialAccount.objects.filter(
            company=company,
            name__iexact="Mercado Pago",
            active=True,
        ).first()

        if account:
            return account

    if "transfer" in method or "banco" in method or "bank" in method:
        account = FinancialAccount.objects.filter(
            company=company,
            name__iexact="Banco",
            active=True,
        ).first()

        if account:
            return account

    if "tarjeta" in method or "debito" in method or "crédito" in method or "credito" in method:
        account = FinancialAccount.objects.filter(
            company=company,
            name__iexact="Banco",
            active=True,
        ).first()

        if account:
            return account

    account = FinancialAccount.objects.filter(
        company=company,
        is_default=True,
        active=True,
    ).first()

    if account:
        return account

    account = FinancialAccount.objects.filter(
        company=company,
        name__iexact="Caja efectivo",
        active=True,
    ).first()

    if account:
        return account

    account = FinancialAccount.objects.filter(
        company=company,
        active=True,
    ).first()

    return account


def get_payment_method_for_order_payment(company, payment_method_name=""):
    """
    Intenta asociar el string de OrderPayment.payment_method
    con un PaymentMethod real de finance.
    """

    method = normalize_text(payment_method_name)

    if not method:
        return PaymentMethod.objects.filter(
            company=company,
            name__iexact="Efectivo",
            active=True,
        ).first()

    if "mercado" in method or "mp" in method:
        payment_method = PaymentMethod.objects.filter(
            company=company,
            name__iexact="Mercado Pago",
            active=True,
        ).first()

        if payment_method:
            return payment_method

    if "transfer" in method or "banco" in method or "bank" in method:
        payment_method = PaymentMethod.objects.filter(
            company=company,
            name__iexact="Transferencia",
            active=True,
        ).first()

        if payment_method:
            return payment_method

    if "efectivo" in method or "cash" in method:
        payment_method = PaymentMethod.objects.filter(
            company=company,
            name__iexact="Efectivo",
            active=True,
        ).first()

        if payment_method:
            return payment_method

    payment_method = PaymentMethod.objects.filter(
        company=company,
        name__iexact=payment_method_name,
        active=True,
    ).first()

    if payment_method:
        return payment_method

    payment_method, _ = PaymentMethod.objects.get_or_create(
        company=company,
        name=payment_method_name or "Otro",
        defaults={
            "method_type": "other",
            "fee_percent": Decimal("0.00"),
            "fixed_fee": Decimal("0.00"),
            "active": True,
            "notes": "Método creado automáticamente desde un pago de pedido.",
        },
    )

    return payment_method


def get_sale_payment_category(company):
    category, _ = FinancialCategory.objects.get_or_create(
        company=company,
        name="Cobro de ventas",
        defaults={
            "category_type": "income",
            "description": "Ingresos por cobros de pedidos o ventas.",
            "active": True,
        },
    )

    return category


@transaction.atomic
def sync_financial_movement_for_order_payment(order_payment, user=None):
    """
    Crea o actualiza el movimiento financiero asociado a un pago de pedido.

    Es idempotente:
    - Si el movimiento ya existe, lo actualiza.
    - Si no existe, lo crea.
    """

    order = order_payment.order
    company = order.company

    ensure_default_finance_data(company)

    account = get_account_for_order_payment(
        company=company,
        payment_method_name=order_payment.payment_method,
    )

    if not account:
        raise ValueError("No existe una cuenta financiera activa para registrar el cobro.")

    payment_method = get_payment_method_for_order_payment(
        company=company,
        payment_method_name=order_payment.payment_method,
    )

    category = get_sale_payment_category(company)

    fee_amount = Decimal("0.00")

    if payment_method:
        fee_amount = payment_method.calculate_fee(order_payment.amount)

    existing_movement = FinancialMovement.objects.filter(
        company=company,
        order_payment=order_payment,
    ).first()

    old_account = None
    old_destination_account = None

    if existing_movement:
        old_account = existing_movement.account
        old_destination_account = existing_movement.destination_account

    description = f"Cobro de pedido {order.order_number or order.id}"

    movement_defaults = {
        "period": None,
        "account": account,
        "destination_account": None,
        "movement_type": "income",
        "status": "completed",
        "origin": "order_payment",
        "category": category,
        "payment_method": payment_method,
        "amount": order_payment.amount,
        "fee_amount": fee_amount,
        "currency": account.currency,
        "transaction_date": order_payment.payment_date,
        "paid_date": order_payment.payment_date,
        "adjustment_direction": None,
        "affects_balance": True,
        "description": description,
        "notes": order_payment.notes,
        "reference_number": order_payment.idempotency_key or "",
        "receipt_number": "",
        "client": order.client,
        "order": order,
        "cost": None,
        "employee_cost": None,
        "inventory_item": None,
        "inventory_movement": None,
        "reserve_fund": None,
        "profit_distribution": None,
    }

    if existing_movement:
        for field, value in movement_defaults.items():
            setattr(existing_movement, field, value)

        if user and not existing_movement.created_by_id:
            existing_movement.created_by = user

        existing_movement.save()
        movement = existing_movement
        created = False

    else:
        movement = FinancialMovement.objects.create(
            company=company,
            order_payment=order_payment,
            created_by=user or order_payment.created_by,
            **movement_defaults,
        )
        created = True

    affected_accounts = {}

    if old_account:
        affected_accounts[old_account.id] = old_account

    if old_destination_account:
        affected_accounts[old_destination_account.id] = old_destination_account

    if movement.account:
        affected_accounts[movement.account.id] = movement.account

    if movement.destination_account:
        affected_accounts[movement.destination_account.id] = movement.destination_account

    for affected_account in affected_accounts.values():
        affected_account.recalculate_balance()

    return movement, created


@transaction.atomic
def cancel_financial_movement_for_order_payment(order_payment, reason="Pago de pedido eliminado."):
    """
    Cancela el movimiento financiero asociado a un pago eliminado.
    No lo borra, para conservar trazabilidad.
    """

    movement = FinancialMovement.objects.filter(
        order_payment=order_payment,
    ).first()

    if not movement:
        return None

    affected_accounts = {}

    if movement.account:
        affected_accounts[movement.account.id] = movement.account

    if movement.destination_account:
        affected_accounts[movement.destination_account.id] = movement.destination_account

    movement.cancel(reason=reason)

    for affected_account in affected_accounts.values():
        affected_account.recalculate_balance()

    return movement

# ============================================================
# GENERIC PAYMENT HELPERS
# ============================================================

def get_financial_account_for_payment_text(company, payment_method_name=""):
    """
    Elige cuenta financiera según el texto o código del método de pago.
    Sirve para cobros y pagos.
    """

    method = normalize_text(payment_method_name)

    if "mercado" in method or "mercadopago" in method or "mp" in method:
        account = FinancialAccount.objects.filter(
            company=company,
            name__iexact="Mercado Pago",
            active=True,
        ).first()

        if account:
            return account

    if "transfer" in method or "banco" in method or "bank" in method:
        account = FinancialAccount.objects.filter(
            company=company,
            name__iexact="Banco",
            active=True,
        ).first()

        if account:
            return account

    if (
        "tarjeta" in method
        or "debito" in method
        or "debit" in method
        or "crédito" in method
        or "credito" in method
        or "credit" in method
    ):
        account = FinancialAccount.objects.filter(
            company=company,
            name__iexact="Banco",
            active=True,
        ).first()

        if account:
            return account

    account = FinancialAccount.objects.filter(
        company=company,
        is_default=True,
        active=True,
    ).first()

    if account:
        return account

    account = FinancialAccount.objects.filter(
        company=company,
        name__iexact="Caja efectivo",
        active=True,
    ).first()

    if account:
        return account

    return FinancialAccount.objects.filter(
        company=company,
        active=True,
    ).first()


def get_financial_payment_method_for_text(company, payment_method_name=""):
    """
    Busca o crea un PaymentMethod a partir de un texto/código.
    """

    method = normalize_text(payment_method_name)

    if not method:
        return PaymentMethod.objects.filter(
            company=company,
            name__iexact="Efectivo",
            active=True,
        ).first()

    if "mercado" in method or "mercadopago" in method or "mp" in method:
        payment_method = PaymentMethod.objects.filter(
            company=company,
            name__iexact="Mercado Pago",
            active=True,
        ).first()

        if payment_method:
            return payment_method

    if "transfer" in method or "banco" in method or "bank" in method:
        payment_method = PaymentMethod.objects.filter(
            company=company,
            name__iexact="Transferencia",
            active=True,
        ).first()

        if payment_method:
            return payment_method

    if "efectivo" in method or "cash" in method:
        payment_method = PaymentMethod.objects.filter(
            company=company,
            name__iexact="Efectivo",
            active=True,
        ).first()

        if payment_method:
            return payment_method

    if "debit" in method or "debito" in method or "débito" in method:
        payment_method = PaymentMethod.objects.filter(
            company=company,
            name__iexact="Tarjeta de débito",
            active=True,
        ).first()

        if payment_method:
            return payment_method

    if "credit" in method or "credito" in method or "crédito" in method:
        payment_method = PaymentMethod.objects.filter(
            company=company,
            name__iexact="Tarjeta de crédito",
            active=True,
        ).first()

        if payment_method:
            return payment_method

    payment_method = PaymentMethod.objects.filter(
        company=company,
        name__iexact=payment_method_name,
        active=True,
    ).first()

    if payment_method:
        return payment_method

    payment_method, _ = PaymentMethod.objects.get_or_create(
        company=company,
        name=payment_method_name or "Otro",
        defaults={
            "method_type": "other",
            "fee_percent": Decimal("0.00"),
            "fixed_fee": Decimal("0.00"),
            "active": True,
            "notes": "Método creado automáticamente desde un movimiento financiero.",
        },
    )

    return payment_method


def get_expense_category_for_cost(company, cost):
    """
    Usa la categoría de Cost si existe.
    Si no existe, usa Otros egresos.
    """

    if cost.category:
        category, _ = FinancialCategory.objects.get_or_create(
            company=company,
            name=cost.category.name,
            defaults={
                "category_type": "expense",
                "description": "Categoría financiera creada desde una categoría de costo.",
                "active": True,
            },
        )

        return category

    category, _ = FinancialCategory.objects.get_or_create(
        company=company,
        name="Otros egresos",
        defaults={
            "category_type": "expense",
            "description": "Egresos no clasificados.",
            "active": True,
        },
    )

    return category


def get_expense_category_for_employee_cost(company, employee_cost):
    """
    Categoriza costos de empleado.
    """

    if employee_cost.cost_type == "commission":
        name = "Comisiones"
    else:
        name = "Sueldos"

    category, _ = FinancialCategory.objects.get_or_create(
        company=company,
        name=name,
        defaults={
            "category_type": "expense",
            "description": "Egresos asociados a empleados.",
            "active": True,
        },
    )

    return category


# ============================================================
# COST → FINANCIAL MOVEMENT
# ============================================================

@transaction.atomic
def sync_financial_movement_for_cost(cost, user=None):
    """
    Crea o actualiza el movimiento financiero asociado a un costo pagado.

    Cost = obligación / gasto esperado.
    FinancialMovement = salida real de plata.
    """

    company = cost.company

    ensure_default_finance_data(company)

    amount = cost.paid_amount if cost.paid_amount > 0 else cost.amount

    if amount <= 0:
        raise ValueError("No se puede crear un movimiento financiero con monto cero.")

    account = get_financial_account_for_payment_text(
        company=company,
        payment_method_name=cost.payment_method,
    )

    if not account:
        raise ValueError("No existe una cuenta financiera activa para registrar el pago.")

    payment_method = get_financial_payment_method_for_text(
        company=company,
        payment_method_name=cost.payment_method,
    )

    category = get_expense_category_for_cost(company, cost)

    existing_movement = FinancialMovement.objects.filter(
        company=company,
        cost=cost,
        origin="cost",
    ).first()

    old_account = None
    old_destination_account = None

    if existing_movement:
        old_account = existing_movement.account
        old_destination_account = existing_movement.destination_account

    paid_date = cost.paid_date or timezone.localdate()

    description = f"Pago de costo: {cost.name}"

    movement_defaults = {
        "period": None,
        "account": account,
        "destination_account": None,
        "movement_type": "expense",
        "status": "completed",
        "origin": "cost",
        "category": category,
        "payment_method": payment_method,
        "amount": amount,
        "fee_amount": Decimal("0.00"),
        "currency": account.currency,
        "transaction_date": paid_date,
        "due_date": cost.due_date,
        "paid_date": paid_date,
        "adjustment_direction": None,
        "affects_balance": True,
        "description": description,
        "notes": cost.notes,
        "reference_number": cost.reference_number or "",
        "receipt_number": cost.invoice_number or "",
        "client": None,
        "order": None,
        "order_payment": None,
        "employee_cost": None,
        "inventory_item": None,
        "inventory_movement": None,
        "reserve_fund": None,
        "profit_distribution": None,
    }

    if existing_movement:
        for field, value in movement_defaults.items():
            setattr(existing_movement, field, value)

        if user and not existing_movement.created_by_id:
            existing_movement.created_by = user

        existing_movement.save()
        movement = existing_movement
        created = False

    else:
        movement = FinancialMovement.objects.create(
            company=company,
            cost=cost,
            created_by=user or cost.created_by,
            **movement_defaults,
        )
        created = True

    affected_accounts = {}

    if old_account:
        affected_accounts[old_account.id] = old_account

    if old_destination_account:
        affected_accounts[old_destination_account.id] = old_destination_account

    if movement.account:
        affected_accounts[movement.account.id] = movement.account

    if movement.destination_account:
        affected_accounts[movement.destination_account.id] = movement.destination_account

    for affected_account in affected_accounts.values():
        affected_account.recalculate_balance()

    return movement, created


@transaction.atomic
def cancel_financial_movement_for_cost(cost, reason="Costo cancelado."):
    movement = FinancialMovement.objects.filter(
        cost=cost,
        origin="cost",
    ).first()

    if not movement:
        return None

    affected_accounts = {}

    if movement.account:
        affected_accounts[movement.account.id] = movement.account

    if movement.destination_account:
        affected_accounts[movement.destination_account.id] = movement.destination_account

    movement.cancel(reason=reason)

    for affected_account in affected_accounts.values():
        affected_account.recalculate_balance()

    return movement


# ============================================================
# EMPLOYEE COST → FINANCIAL MOVEMENT
# ============================================================

@transaction.atomic
def sync_financial_movement_for_employee_cost(employee_cost, user=None):
    """
    Crea o actualiza el movimiento financiero asociado a un costo de empleado pagado.
    """

    company = employee_cost.company

    ensure_default_finance_data(company)

    amount = employee_cost.paid_amount if employee_cost.paid_amount > 0 else employee_cost.amount

    if amount <= 0:
        raise ValueError("No se puede crear un movimiento financiero con monto cero.")

    account = get_financial_account_for_payment_text(
        company=company,
        payment_method_name=employee_cost.payment_method,
    )

    if not account:
        raise ValueError("No existe una cuenta financiera activa para registrar el pago.")

    payment_method = get_financial_payment_method_for_text(
        company=company,
        payment_method_name=employee_cost.payment_method,
    )

    category = get_expense_category_for_employee_cost(company, employee_cost)

    existing_movement = FinancialMovement.objects.filter(
        company=company,
        employee_cost=employee_cost,
        origin="employee_cost",
    ).first()

    old_account = None
    old_destination_account = None

    if existing_movement:
        old_account = existing_movement.account
        old_destination_account = existing_movement.destination_account

    paid_date = employee_cost.paid_date or timezone.localdate()

    description = (
        f"Pago empleado: {employee_cost.employee_name} "
        f"- {employee_cost.get_cost_type_display()}"
    )

    related_order = employee_cost.order
    related_client = related_order.client if related_order else None

    movement_defaults = {
        "period": None,
        "account": account,
        "destination_account": None,
        "movement_type": "expense",
        "status": "completed",
        "origin": "employee_cost",
        "category": category,
        "payment_method": payment_method,
        "amount": amount,
        "fee_amount": Decimal("0.00"),
        "currency": account.currency,
        "transaction_date": paid_date,
        "due_date": employee_cost.due_date,
        "paid_date": paid_date,
        "adjustment_direction": None,
        "affects_balance": True,
        "description": description,
        "notes": employee_cost.notes,
        "reference_number": employee_cost.reference_number or "",
        "receipt_number": "",
        "client": related_client,
        "order": related_order,
        "order_payment": None,
        "cost": None,
        "inventory_item": None,
        "inventory_movement": None,
        "reserve_fund": None,
        "profit_distribution": None,
    }

    if existing_movement:
        for field, value in movement_defaults.items():
            setattr(existing_movement, field, value)

        if user and not existing_movement.created_by_id:
            existing_movement.created_by = user

        existing_movement.save()
        movement = existing_movement
        created = False

    else:
        movement = FinancialMovement.objects.create(
            company=company,
            employee_cost=employee_cost,
            created_by=user or employee_cost.created_by,
            **movement_defaults,
        )
        created = True

    affected_accounts = {}

    if old_account:
        affected_accounts[old_account.id] = old_account

    if old_destination_account:
        affected_accounts[old_destination_account.id] = old_destination_account

    if movement.account:
        affected_accounts[movement.account.id] = movement.account

    if movement.destination_account:
        affected_accounts[movement.destination_account.id] = movement.destination_account

    for affected_account in affected_accounts.values():
        affected_account.recalculate_balance()

    return movement, created


@transaction.atomic
def cancel_financial_movement_for_employee_cost(
    employee_cost,
    reason="Costo de empleado cancelado.",
):
    movement = FinancialMovement.objects.filter(
        employee_cost=employee_cost,
        origin="employee_cost",
    ).first()

    if not movement:
        return None

    affected_accounts = {}

    if movement.account:
        affected_accounts[movement.account.id] = movement.account

    if movement.destination_account:
        affected_accounts[movement.destination_account.id] = movement.destination_account

    movement.cancel(reason=reason)

    for affected_account in affected_accounts.values():
        affected_account.recalculate_balance()

    return movement

# ============================================================
# HISTORICAL FINANCE SYNC
# ============================================================

def sync_existing_financial_movements(company, user=None):
    """
    Sincroniza datos ya existentes con movimientos financieros.

    Sirve para cuando el sistema ya tenía:
    - pagos de pedidos,
    - costos pagados,
    - costos de empleados pagados,

    antes de haber conectado finance.

    Es idempotente:
    - Si el movimiento ya existe, lo actualiza.
    - Si no existe, lo crea.
    """

    from orders.models import OrderPayment
    from costs.models import Cost, EmployeeCost

    ensure_default_finance_data(company)

    result = {
        "success": True,
        "order_payments": {
            "processed": 0,
            "created": 0,
            "updated": 0,
            "errors": [],
        },
        "costs": {
            "processed": 0,
            "created": 0,
            "updated": 0,
            "errors": [],
        },
        "employee_costs": {
            "processed": 0,
            "created": 0,
            "updated": 0,
            "errors": [],
        },
    }

    order_payments = (
        OrderPayment.objects
        .filter(order__company=company)
        .exclude(order__status="cancelled")
        .select_related("order", "order__company", "order__client")
    )

    for payment in order_payments:
        try:
            _, created = sync_financial_movement_for_order_payment(
                payment,
                user=user,
            )

            result["order_payments"]["processed"] += 1

            if created:
                result["order_payments"]["created"] += 1
            else:
                result["order_payments"]["updated"] += 1

        except Exception as exc:
            result["order_payments"]["errors"].append({
                "payment_id": payment.id,
                "order_id": payment.order_id,
                "error": str(exc),
            })

    costs = (
        Cost.objects
        .filter(
            company=company,
            active=True,
            payment_status__in=[
                "paid",
                "partial",
            ],
        )
        .select_related("company", "category", "created_by")
    )

    for cost in costs:
        try:
            _, created = sync_financial_movement_for_cost(
                cost,
                user=user,
            )

            result["costs"]["processed"] += 1

            if created:
                result["costs"]["created"] += 1
            else:
                result["costs"]["updated"] += 1

        except Exception as exc:
            result["costs"]["errors"].append({
                "cost_id": cost.id,
                "name": cost.name,
                "error": str(exc),
            })

    employee_costs = (
        EmployeeCost.objects
        .filter(
            company=company,
            payment_status__in=[
                "paid",
                "partial",
            ],
        )
        .select_related("company", "order", "order__client", "created_by")
    )

    for employee_cost in employee_costs:
        try:
            _, created = sync_financial_movement_for_employee_cost(
                employee_cost,
                user=user,
            )

            result["employee_costs"]["processed"] += 1

            if created:
                result["employee_costs"]["created"] += 1
            else:
                result["employee_costs"]["updated"] += 1

        except Exception as exc:
            result["employee_costs"]["errors"].append({
                "employee_cost_id": employee_cost.id,
                "employee_name": employee_cost.employee_name,
                "error": str(exc),
            })

    accounts = FinancialAccount.objects.filter(
        company=company,
        active=True,
    )

    for account in accounts:
        account.recalculate_balance()

    return result