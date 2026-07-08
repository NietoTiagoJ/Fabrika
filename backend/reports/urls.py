from django.urls import path

from .views import (
    ReportsDashboardView,
    ReportsSalesView,
    ReportsFinanceView,
    ReportsClientsView,
    ReportsInventoryView,
    ReportsProductionView,
    ReportsEmployeesView,
    ReportsExportCsvView,
)

urlpatterns = [
    path("", ReportsDashboardView.as_view(), name="reports-dashboard-root"),
    path("dashboard/", ReportsDashboardView.as_view(), name="reports-dashboard"),

    path("sales/", ReportsSalesView.as_view(), name="reports-sales"),
    path("finance/", ReportsFinanceView.as_view(), name="reports-finance"),
    path("clients/", ReportsClientsView.as_view(), name="reports-clients"),
    path("inventory/", ReportsInventoryView.as_view(), name="reports-inventory"),
    path("production/", ReportsProductionView.as_view(), name="reports-production"),
    path("employees/", ReportsEmployeesView.as_view(), name="reports-employees"),

    path("export-csv/", ReportsExportCsvView.as_view(), name="reports-export-csv"),
]
