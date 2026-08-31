"""
Prueba de concepto de las vulnerabilidades multi-tenant de Pagina3D.
Ver docs/01-AUDITORIA-BACKEND.md — hallazgos C-01, C-02, C-03, C-05, A-01, A-03.

Uso (sobre una copia desechable del backend, con ENGINE=sqlite3 y ALLOWED_HOSTS=['*']):

    python manage.py migrate
    python manage.py shell < docs/poc_multitenant.py

Este archivo debe migrarse a la suite de tests como regresión permanente.
Mientras estos escenarios sigan devolviendo 200/201, el sistema no sale a producción.
"""

from rest_framework.test import APIClient
from django.contrib.auth import get_user_model

from tenants.models import Company
from clients.models import Client
from orders.models import Order
from commercial_contacts.models import CommercialContact
from inventory.models import Inventory, InventoryMovement
from production.models import ProductionQueue

U = get_user_model()

# ---------------------------------------------------------------- escenario
A = Company.objects.create(name="Taller A")
B = Company.objects.create(name="Taller B - VICTIMA")

ua = U.objects.create_user("poc_ua", password="x", company=A)
ub = U.objects.create_user("poc_ub", password="x", company=B)

CommercialContact.objects.create(company=B, name="Proveedor secreto de B")
Client.objects.create(company=A, first_name="Cliente", last_name="de A")
cb = Client.objects.create(company=B, first_name="Cliente", last_name="de B (privado)")
ob = Order.objects.create(company=B, client=cb)
qb = ProductionQueue.objects.create(
    company=B, order=ob, origin_type="order", created_by=ub
)


def login(username):
    c = APIClient()
    token = c.post(
        "/api/auth/login/", {"username": username, "password": "x"}, format="json"
    ).json()["access"]
    c.credentials(HTTP_AUTHORIZATION="Bearer " + token)
    return c


c = login("poc_ua")

# ------------------------------------------------- C-01 lectura cruzada
print("\n### C-01 — Lectura cruzada de contactos comerciales")
r = c.get("/api/commercial-contacts/contacts/")
print("   status", r.status_code)
print("   ve:", [x["name"] for x in r.json()])
print("   ESPERADO tras el fix: lista vacía (ningún contacto de B)")

# ------------------------------------------------- C-02 escritura cruzada
print("\n### C-02 — Escritura dentro de la produccion de otra empresa")
r = c.post(
    "/api/production/jobs/",
    {"queue": qb.id, "name": "Job inyectado por A", "job_type": "other"},
    format="json",
)
print("   status", r.status_code, "(ESPERADO tras el fix: 400)")

# ------------------------------------------------- C-03 secuestro de tenant
print("\n### C-03 — Mover un registro propio al tenant de otra empresa")
q = ProductionQueue.objects.create(company=A, origin_type="manual", quantity_planned=1)
r = c.patch(f"/api/production/queues/{q.id}/", {"company": B.id}, format="json")
q.refresh_from_db()
print("   status", r.status_code, "| company ahora:", q.company.name)
print("   ESPERADO tras el fix: sigue en 'Taller A' (campo company read-only)")

# ------------------------------------------------- C-05 bypass is_superuser
print("\n### C-05 — Bypass de tenant por is_superuser")
su = U.objects.create_superuser("poc_admin_a", password="x")
su.company = A
su.save()
r = login("poc_admin_a").get("/api/clients/")
print("   superuser de A ve:", [f"{x['first_name']} {x['last_name']}" for x in r.json()])
print("   ESPERADO tras el fix: solo clientes de A")

# ------------------------------------------------- A-01 sin paginacion
print("\n### A-01 — Ausencia de paginacion")
Client.objects.bulk_create(
    [Client(company=A, first_name=f"C{i}", last_name="A") for i in range(300)]
)
r = c.get("/api/clients/")
d = r.json()
print(
    "   tipo:", type(d).__name__,
    "| items:", len(d) if isinstance(d, list) else d.get("count"),
    "| bytes:", len(r.content),
)
print("   ESPERADO tras el fix: dict paginado con 'count' y 'results' de 25-50 items")

# ------------------------------------------------- A-03 error 500
print("\n### A-03 — ValidationError de Django sin traducir -> HTTP 500")
inv = Inventory.objects.create(
    company=A, name="PLA Negro", initial_quantity=10, current_quantity=10, unit="g"
)
try:
    r = c.post(
        "/api/inventory/movements/",
        {"inventory": inv.id, "movement_type": "consumption", "quantity": "999"},
        format="json",
    )
    print("   status", r.status_code)
except Exception as exc:
    print("   EXCEPCION NO MANEJADA (=> HTTP 500):", type(exc).__name__, exc)
print("   ESPERADO tras el fix: 400 con el mensaje de validacion en el body")
