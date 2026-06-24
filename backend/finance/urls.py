from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    FinancialPeriodViewSet,
    FinancialAccountViewSet,
    PaymentMethodViewSet,
    FinancialCategoryViewSet,
    FinancialMovementViewSet,
    ReserveFundViewSet,
    ReserveFundTransactionViewSet,
    FinancialGoalViewSet,
    ProfitDistributionViewSet,
    FinancialAttachmentViewSet,
    FinanceDashboardView,
    FinanceCollectionsView,
    FinanceProfitabilityOrdersView,
    FinanceProfitabilityClientsView,
    FinanceBreakEvenView,
    FinanceSetupDefaultsView,
    FinanceSyncExistingDataView,
)


router = DefaultRouter()

router.register(
    r"periods",
    FinancialPeriodViewSet,
    basename="finance-period",
)

router.register(
    r"accounts",
    FinancialAccountViewSet,
    basename="finance-account",
)

router.register(
    r"payment-methods",
    PaymentMethodViewSet,
    basename="finance-payment-method",
)

router.register(
    r"categories",
    FinancialCategoryViewSet,
    basename="finance-category",
)

router.register(
    r"movements",
    FinancialMovementViewSet,
    basename="finance-movement",
)

router.register(
    r"reserve-funds",
    ReserveFundViewSet,
    basename="finance-reserve-fund",
)

router.register(
    r"reserve-fund-transactions",
    ReserveFundTransactionViewSet,
    basename="finance-reserve-fund-transaction",
)

router.register(
    r"goals",
    FinancialGoalViewSet,
    basename="finance-goal",
)

router.register(
    r"profit-distributions",
    ProfitDistributionViewSet,
    basename="finance-profit-distribution",
)

router.register(
    r"attachments",
    FinancialAttachmentViewSet,
    basename="finance-attachment",
)


urlpatterns = [
    # Dashboard financiero principal
    path(
        "dashboard/",
        FinanceDashboardView.as_view(),
        name="finance-dashboard",
    ),

    # Sincronizar datos existentes
    path(
        "sync-existing-data/",
        FinanceSyncExistingDataView.as_view(),
        name="finance-sync-existing-data",
    ),
    
    # Centro de cobranzas
    path(
        "collections/",
        FinanceCollectionsView.as_view(),
        name="finance-collections",
    ),

    # Rentabilidad por pedido
    path(
        "profitability/orders/",
        FinanceProfitabilityOrdersView.as_view(),
        name="finance-profitability-orders",
    ),

    # Rentabilidad por cliente
    path(
        "profitability/clients/",
        FinanceProfitabilityClientsView.as_view(),
        name="finance-profitability-clients",
    ),

    path(
        "setup-defaults/",
        FinanceSetupDefaultsView.as_view(),
        name="finance-setup-defaults",
    ),

    # Punto de equilibrio
    path(
        "break-even/",
        FinanceBreakEvenView.as_view(),
        name="finance-break-even",
    ),

    # ViewSets
    path("", include(router.urls)),
]