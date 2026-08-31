from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.http import JsonResponse
from django.urls import path, include

from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularSwaggerView,
)

from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)


def home(request):
    return JsonResponse({
        "message": "API Pagina3D funcionando correctamente",
        "docs": "/api/docs/",
        "admin": "/admin/",
    })


urlpatterns = [
    path("", home),
    path("admin/", admin.site.urls),

    # Auth
    path(
        "api/auth/login/",
        TokenObtainPairView.as_view(),
        name="token_obtain_pair",
    ),
    path(
        "api/commercial-contacts/",
        include("commercial_contacts.urls")
    ),
    path(
        "api/auth/refresh/",
        TokenRefreshView.as_view(),
        name="token_refresh",
    ),

    # Core
    path("api/clients/", include("clients.urls")),
    path("api/files/", include("filesmanager.urls")),
    path("api/dashboard/", include("dashboard.urls")),

    # Commercial
    path("api/quotes/", include("quotes.urls")),
    path("api/orders/", include("orders.urls")),


    # Operations
    path("api/inventory/", include("inventory.urls")),
    path("api/printers/", include("printers.urls")),
    path("api/production/", include("production.urls")),

    # Notifications
    path("api/notifications/", include("notifications.urls")),

    # Costs / Finance
    path("api/costs/", include("costs.urls")),
    path("api/finance/", include("finance.urls")),

    # Calendar / Employees / Reports
    path("api/calendar/", include("calendarapp.urls")),
    path("api/employees/", include("employees.urls")),
    path("api/reports/", include("reports.urls")),

    # Schema / Swagger
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path(
        "api/docs/",
        SpectacularSwaggerView.as_view(url_name="schema"),
        name="swagger-ui",
    ),

    path("api/settings/", include("configuration.urls")),
]


if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)