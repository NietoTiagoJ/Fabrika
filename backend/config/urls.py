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
        "admin": "/admin/"
    })


urlpatterns = [
    path("", home),
    path("admin/", admin.site.urls),

    path("api/auth/login/", TokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("api/auth/refresh/", TokenRefreshView.as_view(), name="token_refresh"),

    path("api/clients/", include("clients.urls")),
    path("api/inventory/", include("inventory.urls")),
    path("api/printers/", include("printers.urls")),
    path("api/files/", include("filesmanager.urls")),
    path("api/quotes/", include("quotes.urls")),
    path("api/orders/", include("orders.urls")),
    path("api/dashboard/", include("dashboard.urls")),

    # Lo dejamos temporalmente hasta migrar packaging a inventory
    path("api/packaging/", include("packaging.urls")),

    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path(
        "api/docs/",
        SpectacularSwaggerView.as_view(url_name="schema"),
        name="swagger-ui"
    ),
]