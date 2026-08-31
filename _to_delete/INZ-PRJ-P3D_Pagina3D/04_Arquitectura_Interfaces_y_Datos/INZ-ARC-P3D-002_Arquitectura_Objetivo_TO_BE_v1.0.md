---
codigo: INZ-ARC-P3D-002
titulo: Arquitectura_Objetivo_TO_BE
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-ARC-P3D-002 · Arquitectura_Objetivo_TO_BE

| | |
|---|---|
| **Código** | `INZ-ARC-P3D-002` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

> **Propósito.** Arquitectura prevista del módulo SaaS: aislamiento multiempresa, control de acceso, planes, cobro, panel de operador y ciclo de vida del cliente. Describe el estado objetivo, no el existente.

---

## 1. Qué significa "convertirlo en SaaS"

Hoy Pagina3D es un sistema de gestión que *tiene* un campo `company`. Un SaaS necesita cinco capas que hoy no existen:

| Capa | Estado hoy | Qué hay que construir |
|---|---|---|
| **Aislamiento** | Convención repetida en 67 querysets, con fugas comprobadas | Mecanismo estructural: manager, middleware, serializer base y RLS |
| **Autorización** | `IsAuthenticated` y nada más | Roles, permisos por acción, invitaciones, auditoría |
| **Comercial** | No existe | Planes, límites, trial, suscripción, cobro, dunning |
| **Operación** | No existe | Back-office del operador, métricas, impersonación auditada, soporte |
| **Ciclo de vida** | No existe | Alta self-service, suspensión, baja, exportación y borrado de datos |

Este documento especifica las cinco.

---

## 2. Aislamiento multi-tenant

### 2.1 Principio

**El aislamiento no puede depender de que un desarrollador se acuerde de filtrar.** Tiene que fallar cerrado: si alguien escribe un queryset sin pensar en el tenant, el resultado debe ser vacío, no la tabla completa.

Cuatro capas superpuestas, cada una capaz de detener la fuga por sí sola:

```
┌─────────────────────────────────────────────────────┐
│ 1. TenantMiddleware      → fija el tenant del request│
│ 2. TenantManager         → filtra por defecto        │
│ 3. TenantSerializer      → company read-only + FKs   │
│    TenantViewSetMixin      restringidos al tenant    │
│ 4. PostgreSQL RLS        → el motor rechaza el cruce │
└─────────────────────────────────────────────────────┘
```

### 2.2 Contexto de tenant

```python
# core/tenancy.py
import contextvars

_current_company = contextvars.ContextVar("current_company", default=None)

def get_current_company():
    return _current_company.get()

def set_current_company(company):
    return _current_company.set(company)

class TenantMiddleware:
    """Fija el tenant a partir del usuario autenticado y lo limpia al terminar."""
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        token = set_current_company(getattr(request.user, "company", None))
        try:
            return self.get_response(request)
        finally:
            _current_company.reset(token)
```

`ContextVar` (no thread-local) porque es correcto tanto en WSGI como en ASGI y en tareas asíncronas.

### 2.3 Modelo y manager base

```python
class TenantQuerySet(models.QuerySet):
    def for_current_tenant(self):
        company = get_current_company()
        if company is None:
            return self.none()          # falla cerrado
        return self.filter(company=company)

class TenantManager(models.Manager.from_queryset(TenantQuerySet)):
    def get_queryset(self):
        return super().get_queryset().for_current_tenant()

class TenantScopedModel(models.Model):
    company = models.ForeignKey("tenants.Company", on_delete=models.CASCADE)

    objects = TenantManager()          # por defecto: siempre filtrado
    all_objects = models.Manager()     # explícito: sin filtro, para back-office y comandos

    class Meta:
        abstract = True
```

> **Regla de equipo:** todo uso de `all_objects` requiere un comentario justificándolo y pasa por revisión de un segundo desarrollador. El linter marca los usos no comentados.

### 2.4 Serializer base — cierra C-02 y C-03

Este es el punto que hoy provoca la escritura cruzada. `fields = "__all__"` hace que DRF genere `PrimaryKeyRelatedField` con queryset `Model.objects.all()`.

```python
class TenantScopedSerializer(serializers.ModelSerializer):
    def build_relational_field(self, field_name, relation_info):
        field_class, kwargs = super().build_relational_field(field_name, relation_info)
        model = relation_info.related_model
        if issubclass(model, TenantScopedModel):
            kwargs["queryset"] = model.objects.all()   # el TenantManager ya filtra
        return field_class, kwargs

    def get_fields(self):
        fields = super().get_fields()
        if "company" in fields:
            fields["company"].read_only = True         # cierra C-03
        return fields
```

Para modelos que derivan el tenant de un padre (`ProductionJob → queue`), se agrega validación explícita:

```python
def validate_queue(self, value):
    if value.company_id != get_current_company().id:
        raise serializers.ValidationError("La producción no pertenece a tu empresa.")
    return value
```

### 2.5 Viewset base

```python
class TenantViewSetMixin:
    permission_classes = [IsAuthenticated, HasRolePermission]

    def get_queryset(self):
        return self.queryset.model.objects.all()   # ya filtrado por el manager

    def perform_create(self, serializer):
        serializer.save(company=get_current_company())

    def perform_update(self, serializer):
        serializer.save(company=serializer.instance.company)   # inmutable
```

### 2.6 Row Level Security en PostgreSQL

Segunda barrera, independiente del código de aplicación. Protege incluso de un bug futuro en la capa Django.

```sql
ALTER TABLE orders_order ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON orders_order
    USING (company_id = current_setting('app.current_company_id')::int);
```

El middleware ejecuta `SET LOCAL app.current_company_id = %s` al abrir la transacción. Se aplica a las tablas con datos sensibles: `orders`, `finance`, `clients`, `costs`, `employees`, `commercial_contacts`, `quotes`.

### 2.7 Test de regresión obligatorio

```python
@pytest.mark.parametrize("url,method", discover_all_api_routes())
def test_ningun_endpoint_filtra_datos_entre_tenants(url, method, tenant_a, tenant_b):
    """Recorre el router automáticamente. Cualquier endpoint nuevo queda cubierto."""
    ...
```

Este test se ejecuta en cada PR y bloquea el merge. Es la única garantía de que C-01 no vuelve al agregar la app número 22.

### 2.8 Migración de datos existentes

- Detectar y resolver registros con `company_id IS NULL` (los genera hoy `inventory/views.py:84-91` cuando el usuario no tiene empresa).
- Volver `company` no-nulo en todos los modelos que lo tengan opcional.
- Renumerar documentos por empresa (ver A-07 y sección 6).

---

## 3. Roles y permisos

### 3.1 Matriz de roles

| Rol | Pedidos | Producción | Inventario | Presupuestos | Clientes | Finanzas | Costos | Empleados | Configuración | Usuarios |
|---|---|---|---|---|---|---|---|---|---|---|
| **owner** | RW | RW | RW | RW | RW | RW | RW | RW | RW | RW |
| **admin** | RW | RW | RW | RW | RW | RW | RW | RW | RW | RW* |
| **finance** | R | R | R | R | R | RW | RW | R | — | — |
| **sales** | RW | R | R | RW | RW | R‡ | — | — | — | — |
| **production** | R | RW | RW | — | R | — | — | — | — | — |
| **operator** | — | RW† | R | — | — | — | — | — | — | — |
| **viewer** | R | R | R | R | R | — | — | — | — | — |

\* `admin` no puede modificar ni eliminar al `owner`.
† `operator` solo actúa sobre jobs asignados a sí mismo: iniciar, pausar, finalizar, reportar falla.
‡ `sales` ve el estado de pago de sus pedidos, no la caja de la empresa.

**Sobre `is_superuser`:** deja de usarse para acceso de tenant. Queda reservado para el personal de la plataforma y solo habilita el back-office (sección 5), nunca la API de tenants.

### 3.2 Modelo

```python
class Membership(models.Model):
    """Un usuario puede pertenecer a más de una empresa (gestorías, franquicias)."""
    user    = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    company = models.ForeignKey("tenants.Company", on_delete=models.CASCADE)
    role    = models.CharField(max_length=20, choices=ROLES)
    is_active = models.BooleanField(default=True)
    invited_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, ...)
    accepted_at = models.DateTimeField(null=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["user", "company"], name="unique_membership")]
```

`accounts.User.company` se deprecia en favor de `Membership`; el tenant activo pasa a resolverse por sesión con un selector de empresa. Migración: crear un `Membership(role="owner")` por cada `User.company` existente.

### 3.3 Aplicación

Permisos declarativos, no dispersos en el código:

```python
class OrderViewSet(TenantViewSetMixin, ModelViewSet):
    required_permissions = {
        "list": "orders.view", "retrieve": "orders.view",
        "create": "orders.change", "update": "orders.change",
        "destroy": "orders.delete",
        "approve": "orders.approve", "cancel": "orders.cancel",
    }
```

Un test recorre todos los viewsets y falla si alguna acción no declara su permiso. Sin excepciones.

### 3.4 Auditoría

`ProductionEvent` ya demuestra que el equipo sabe hacer bitácora. Se generaliza:

```python
class AuditLog(models.Model):
    company, user, action, object_type, object_id
    changes = models.JSONField()   # {campo: [antes, después]}
    ip_address, user_agent, created_at
```

Se registra automáticamente en: cambios de estado de pedidos y producciones, movimientos financieros, ajustes de inventario, cambios de rol, alta y baja de usuarios, cambios de configuración de costos, y todo acceso del back-office a datos de un tenant. Retención mínima 12 meses.

---

## 4. Planes, límites y facturación

### 4.1 Planes

| | **Taller** | **Estudio** | **Fábrica** |
|---|---|---|---|
| Usuarios activos | 3 | 10 | ilimitado |
| Impresoras | 5 | 20 | ilimitado |
| Pedidos / mes | 100 | 500 | ilimitado |
| Almacenamiento archivos | 5 GB | 25 GB | 100 GB |
| Integración impresoras | 2 conectadas | todas | todas |
| Reportes avanzados | — | ✓ | ✓ |
| API pública | — | — | ✓ |
| Historial | 12 meses | 36 meses | completo |
| Soporte | email | email prioritario | dedicado |

Los precios los define el administrador; la estructura de límites es lo que condiciona la implementación. **Trial de 14 días sin tarjeta**, con todos los límites del plan Estudio.

### 4.2 Modelo

```python
class Plan(models.Model):
    code, name, price_monthly, price_yearly, currency
    max_users, max_printers, max_orders_per_month, max_storage_mb
    max_connected_printers
    features = models.JSONField(default=dict)   # {"advanced_reports": true, "api": false}
    is_public = models.BooleanField(default=True)

class Subscription(models.Model):
    company = models.OneToOneField("tenants.Company", ...)
    plan, status                # trialing | active | past_due | suspended | cancelled
    billing_cycle               # monthly | yearly
    trial_ends_at
    current_period_start, current_period_end
    cancel_at_period_end = models.BooleanField(default=False)
    external_customer_id, external_subscription_id   # id en la pasarela

class UsageCounter(models.Model):
    """Contadores denormalizados. Consultar el límite no puede costar un COUNT(*)."""
    company, period               # 'YYYY-MM'
    orders_created, storage_bytes, active_users, connected_printers

class Invoice(models.Model):
    company, subscription, number, period_start, period_end
    subtotal, tax, total, currency, status, paid_at
    external_invoice_id, pdf_file
```

### 4.3 Aplicación de límites

```python
class PlanLimitEnforcer:
    def check(self, company, resource, amount=1):
        """Lanza PlanLimitExceeded con el código del límite y el plan sugerido."""
```

Tres momentos de aplicación:

1. **Bloqueo duro** al crear un recurso por encima del límite (usuarios, impresoras) → 402 con mensaje accionable y link de upgrade.
2. **Aviso blando** al 80% del límite mensual de pedidos → notificación in-app, no bloquea.
3. **Bloqueo al superar** el límite mensual → se permite terminar lo que está en curso; no se crean pedidos nuevos.

Nunca se bloquea la lectura ni la exportación de datos propios, ni siquiera con la suscripción vencida. Es una decisión de producto: retener datos como rehén genera reseñas destructivas y en varios marcos regulatorios es indefendible.

### 4.4 Pasarela de pago

**Recomendación: Mercado Pago como principal, Stripe como secundaria.**

Razonamiento: el mercado inicial es Argentina; Mercado Pago tiene suscripciones recurrentes (`preapproval`), acepta tarjetas locales, débito automático y dinero en cuenta, y es el medio que el cliente objetivo ya usa. Stripe se suma cuando aparezcan clientes fuera del país, y su modelo de suscripciones es más limpio para facturación internacional.

Abstracción obligatoria desde el día uno:

```python
class PaymentGateway(ABC):
    def create_customer(self, company) -> str: ...
    def create_subscription(self, company, plan, cycle) -> Subscription: ...
    def cancel_subscription(self, subscription): ...
    def change_plan(self, subscription, new_plan): ...
    def handle_webhook(self, payload, signature) -> Event: ...
```

Sin esta capa, cambiar de pasarela más adelante cuesta semanas.

**Webhooks — no negociables:**

- Verificación de firma en toda petición entrante.
- Idempotencia por `event_id` (el patrón ya usado en `InventoryMovement` se replica aquí).
- Procesamiento asíncrono: el webhook encola y responde 200 en menos de un segundo.
- Reintentos con backoff exponencial y cola de mensajes fallidos revisable desde el back-office.

**Dunning (gestión de impago):**

| Momento | Acción |
|---|---|
| Día 0 | Falla el cobro → estado `past_due`, email al owner, banner en la app |
| Día 3 | Segundo intento de cobro + recordatorio |
| Día 7 | Tercer intento + aviso de suspensión |
| Día 10 | Estado `suspended`: la app pasa a **solo lectura**. Los datos siguen intactos y exportables. |
| Día 40 | Aviso de eliminación programada |
| Día 70 | Baja definitiva, previa exportación automática enviada al owner |

### 4.5 Facturación fiscal

Fuera del alcance de la ingeniería inicial, pero **el administrador tiene que resolverlo antes del lanzamiento**: la emisión de comprobantes AFIP (factura A/B/C, CAE) requiere definir condición fiscal, punto de venta y proveedor de facturación electrónica. Ver `05-GUIA-ADMINISTRADOR.md`, sección de pendientes.

Recomendación técnica: no construir la integración AFIP dentro del producto en esta etapa. Usar un servicio de facturación externo y guardar únicamente la referencia del comprobante en `Invoice`.

---

## 5. Back-office del operador

Aplicación separada (`platform/`), con su propio dominio, su propia autenticación y acceso restringido por IP.

**Funciones:**

- Listado de tenants: plan, estado, uso, MRR, fecha de alta, última actividad.
- Alta manual de tenant y cambio de plan (ventas asistidas).
- Suspensión y reactivación manual.
- **Impersonación auditada**: entrar como un tenant para dar soporte. Cada sesión de impersonación se registra en `AuditLog` con motivo obligatorio, tiene duración máxima, y **el owner del tenant recibe una notificación**. Esta es la única forma legítima de acceso cruzado; los bypasses de `is_superuser` (C-05) se eliminan.
- Métricas del negocio: MRR, ARR, churn, conversión de trial, tenants activos, uso por plan.
- Cola de webhooks fallidos y estado de las integraciones.
- Registro de errores (Sentry) y salud de los agentes de impresora.

---

## 6. Ciclo de vida del tenant

### 6.1 Alta self-service

```
Registro (email + password)
   → verificación de email
   → creación de Company + Membership(owner) + Subscription(trialing, 14 días)
   → asistente de configuración inicial
        · datos de la empresa y logo
        · moneda, zona horaria (America/Argentina/Buenos_Aires por defecto)
        · costo de electricidad kWh y costo de mano de obra
        · alta de la primera impresora
        · alta del primer material
   → datos de ejemplo opcionales (borrables de un clic)
```

El asistente resuelve además M-05 y M-13 de la auditoría: hoy la configuración está duplicada entre `tenants.Company` y `configuration.CompanySettings`, y el sistema arranca en UTC/en-us. **`configuration.CompanySettings` queda como fuente de verdad única**; los campos equivalentes de `Company` se migran y eliminan.

### 6.2 Numeración por tenant

Consolidación de los tres sistemas actuales (A-07):

- `sequencing.Sequence` es el único mecanismo. Ya es per-tenant, ya usa `select_for_update`, ya está bien implementado.
- Los prefijos se leen de `configuration.DocumentSettings`.
- `documents.DocumentSequence` se deprecia y sus datos se migran.
- `Order.order_number` deja de ser `unique=True` global y pasa a `UniqueConstraint(["company", "order_number"])`.
- **Migración de datos:** renumerar los pedidos y presupuestos existentes por empresa, preservando el orden cronológico, y guardar el número anterior en un campo `legacy_number` para trazabilidad.

### 6.3 Exportación y borrado

- **Exportación**: el owner puede pedir un ZIP con todos sus datos (CSV por entidad + archivos). Se genera asíncronamente y se entrega por link firmado con vencimiento.
- **Borrado**: solicitud del owner con confirmación, retención de 30 días reversible, y luego borrado definitivo. Se conservan únicamente los datos fiscales que la ley obligue a retener.

---

## 7. Infraestructura mínima que hoy falta

| Componente | Para qué | Estado |
|---|---|---|
| **Redis** | Caché, sesiones, broker de Celery, rate limiting | No existe |
| **Celery + Beat** | Motor de notificaciones (hoy solo corre por llamada manual, M-07), webhooks, cobros, polling de impresoras, exportaciones, reportes pesados | No existe |
| **S3 / object storage** | Archivos STL, GCODE e imágenes. Hoy van a disco local sin control de acceso (M-09) | No existe |
| **Sentry** | Detección de errores en producción | No existe |
| **Backups automatizados** | PITR de PostgreSQL, verificación de restauración mensual | No existe |
| **CI/CD** | Tests, linter, `makemigrations --check`, `check --deploy`, deploy | No existe |
| **Staging** | Entorno espejo para validar migraciones antes de producción | No existe |

Sin Celery no hay integración de impresoras posible (ver `03-INTEGRACION-IMPRESORAS.md`), no hay cobros automáticos y no hay alertas de stock. Es la dependencia más bloqueante de todo el plan.

---

## 8. Modelos nuevos — resumen

| App | Modelo | Propósito |
|---|---|---|
| `tenants` | `Membership` | Usuario ↔ empresa ↔ rol |
| `tenants` | `Invitation` | Invitar usuarios por email |
| `billing` | `Plan` | Definición de planes y límites |
| `billing` | `Subscription` | Suscripción del tenant |
| `billing` | `Invoice` | Comprobantes de la plataforma |
| `billing` | `UsageCounter` | Contadores de uso denormalizados |
| `billing` | `WebhookEvent` | Idempotencia y reintentos |
| `core` | `AuditLog` | Auditoría transversal |
| `platform` | `ImpersonationSession` | Trazabilidad del soporte |

Se modifican: `accounts.User` (deprecar `company`), `tenants.Company` (mover configuración a `CompanySettings`), `orders.Order` (numeración por tenant), y todos los modelos con `company` pasan a heredar de `TenantScopedModel`.

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Migración a la norma INZ-DOC-STD-001 del documento producido el 25/08/2026 antes de la adopción. Contenido sin cambios; se agrega encabezado de control. |
