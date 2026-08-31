---
codigo: INZ-SEC-P3D-001
titulo: Linea_Base_de_Seguridad
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-SEC-P3D-001 · Linea_Base_de_Seguridad

| | |
|---|---|
| **Código** | `INZ-SEC-P3D-001` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

> **Propósito.** Auditoría completa del backend con los 44 hallazgos, su evidencia y su remediación. Constituye la línea base de seguridad del proyecto.

**Fuera de alcance:** `frontend/` (se rehace).
**Método:** lectura completa de modelos, serializers, vistas, señales y configuración + ejecución real del proyecto (Django 6.0.5 sobre SQLite) con pruebas de concepto de las vulnerabilidades encontradas.

---

## 1. Resumen ejecutivo

El MVP es funcionalmente ambicioso y está bien pensado a nivel de dominio: el modelo de producción (colas, jobs, reservas, consumos, fallas, calidad, eventos) es sofisticado y captura correctamente cómo funciona un taller de impresión 3D real. Hay trazabilidad, claves de idempotencia y costeo real vs. estimado. Ese trabajo es capital y no hay que tirarlo.

El problema es que **el sistema está construido como una aplicación mono-empresa a la que se le agregó un campo `company`**, no como un SaaS multi-tenant. El aislamiento entre empresas depende de que cada `get_queryset()` se acuerde de filtrar, y de que cada `perform_create()` se acuerde de forzar la empresa. En 269 endpoints, eso falla. Lo verificamos ejecutando el sistema: **una empresa puede leer datos de otra, escribir dentro de la producción de otra, y mover sus propios registros al tenant de otra.**

A esto se suma que no existe ningún concepto de rol o permiso: cualquier usuario autenticado tiene CRUD completo sobre finanzas, costos, sueldos de empleados y clientes.

**Veredicto:** el sistema no es comercializable en su estado actual. No por falta de funcionalidad —está sobradamente completa— sino porque el aislamiento de datos, el control de acceso y la configuración de producción no existen. Son entre 8 y 10 semanas de trabajo de 3 desarrolladores antes de poder abrir un beta pago.

### Tablero de hallazgos

| Sev. | Cant. | Áreas |
|---|---|---|
| 🔴 Crítico | 9 | Aislamiento multi-tenant, control de acceso, configuración de producción |
| 🟠 Alto | 12 | Integridad de datos, concurrencia, rendimiento, consistencia de modelo |
| 🟡 Medio | 14 | Diseño de modelo, validaciones, deuda técnica |
| 🔵 Bajo | 9 | Higiene de código, documentación, DX |

---

## 2. Hallazgos críticos

### C-01 — Fuga total de datos entre empresas en `commercial_contacts` 🔴

**Archivo:** `backend/commercial_contacts/views.py:51`

`CommercialContactViewSet.get_queryset()` no filtra por empresa:

```python
def get_queryset(self):
    queryset = CommercialContact.objects.annotate(
        people_count=Count("people", filter=Q(people__active=True))
    )
    # ... solo filtros de query params, ningún filtro de company
    return queryset
```

Cualquier usuario autenticado de cualquier empresa lee, edita y borra los proveedores, clientes comerciales y contactos de **todas** las empresas de la plataforma, incluyendo CUIT, emails, teléfonos y notas internas.

**Prueba de concepto ejecutada** (usuario de "Taller A" consultando el endpoint):

```
GET /api/commercial-contacts/contacts/   →  200
[{"id": 1, "name": "Proveedor secreto de B", "primary_type": "supplier", ...}]
```

**Impacto:** exposición de cartera comercial completa entre competidores directos. En un SaaS del rubro, los tenants **son** competidores entre sí. Es el peor escenario posible.

**Remediación:** filtrar por `company=self.request.user.company`. Ver también C-04, que ataca la causa raíz.

---

### C-02 — Escritura cruzada entre empresas por FK sin validar 🔴

**Archivos:** `backend/production/views.py:1376`, `backend/production/serializers.py:141-162`, y ~40 serializers más.

`ProductionJobSerializer` declara `fields = "__all__"`. DRF genera entonces un `PrimaryKeyRelatedField` para `queue`, `printer`, `assigned_to`, `file` e `inventory_item` cuyo queryset por defecto es `Model.objects.all()` — **sin filtrar por empresa**. Y `perform_create` no valida la pertenencia:

```python
def perform_create(self, serializer):
    serializer.save(created_by=self.request.user)   # nadie verifica que queue sea de mi empresa
```

**Prueba de concepto ejecutada:**

```
POST /api/production/jobs/  {"queue": <id de cola de Taller B>, "name": "Job inyectado por A"}
→ 201 Created
   job id: 1 | queue: 1 (pertenece a "Taller B - VICTIMA")
```

Un usuario de la empresa A inserta trabajos dentro de la producción de la empresa B. Lo mismo aplica a `QualityCheckViewSet`, `ProductionConsumptionViewSet`, `ProductionMaterialReservationViewSet`, `ProductionEventViewSet` y todos los viewsets cuyos modelos derivan la empresa de un padre.

**Impacto:** corrupción de datos productivos de otro tenant, contaminación de costeo, ejecución de acciones en su nombre.

---

### C-03 — Secuestro de tenant: mover registros propios a otra empresa 🔴

**Archivos:** todos los serializers con `fields = "__all__"` donde `company` es un campo del modelo (42 serializers; solo `configuration/serializers.py` marca `company` como `read_only`).

`perform_create` fuerza la empresa en la creación, pero **ningún viewset sobrescribe `perform_update`**. Un `PATCH` con `{"company": <otro_id>}` reasigna el registro.

**Prueba de concepto ejecutada:**

```
PATCH /api/production/queues/<id propio>/  {"company": <id de Taller B>}
→ 200 OK | company ahora: "Taller B - VICTIMA"
```

**Impacto:** un tenant puede inyectar registros arbitrarios (pedidos, movimientos financieros, costos) dentro de la contabilidad de otro. También permite auto-exfiltrar: mover un registro al tenant víctima, y viceversa.

---

### C-04 — El aislamiento multi-tenant es una convención, no un mecanismo 🔴

**Archivos:** 67 métodos `get_queryset()` distribuidos en 15 apps.

No existe middleware de tenant, ni manager por defecto con scope, ni `TenantModel` base, ni constraint de base de datos que impida cruces. Cada viewset reimplementa el filtro a mano, y hay al menos **cuatro dialectos distintos** conviviendo:

| Patrón | Ubicación |
|---|---|
| `CompanyQuerysetMixin` con `self.request.user.company` | `orders`, `finance`, `costs`, `quotes`, `notifications` |
| `CompanyScopedViewSetMixin` con `get_company()` | `production` |
| `get_user_company(user)` como función libre | `inventory` |
| `if user.is_superuser: ...all()` | `clients`, `employees`, `filesmanager`, `calendarapp`, `configuration` |
| Sin filtro | `commercial_contacts` (C-01) |

Con 269 endpoints y 4 convenciones, la probabilidad de que aparezcan nuevos C-01 al agregar código es prácticamente 1.

**Remediación estructural (obligatoria antes de vender):**

1. `TenantScopedModel` abstracto con `company` obligatorio + `TenantManager`.
2. Middleware que fija el tenant activo en un `ContextVar` por request.
3. `TenantScopedSerializer` base que marca `company` como read-only y **reescribe el queryset de todo `PrimaryKeyRelatedField` para filtrarlo por el tenant activo**.
4. `TenantViewSetMixin` que aplica el filtro en `get_queryset`, `perform_create` y `perform_update`.
5. Test de regresión automático que recorre el router, y para cada endpoint verifica que un usuario del tenant A no puede leer ni escribir objetos del tenant B. Sin este test, el problema vuelve.
6. Row Level Security en PostgreSQL como segunda barrera (defensa en profundidad).

---

### C-05 — `is_superuser` como bypass de tenant: "los clientes se comparten entre usuarios" 🔴

**Archivos:** `backend/clients/views.py:57`, `employees/views.py:27`, `configuration/views.py:50`, `filesmanager/views.py:24,41`, `calendarapp/views.py:24`

```python
if user.is_superuser:
    queryset = Client.objects.all()
else:
    queryset = Client.objects.filter(company=user.company)
```

**Esta es la causa concreta del síntoma que ya observaste.** Cualquier usuario creado con `createsuperuser` —o cualquiera al que se le tilde "superusuario" en el admin de Django— ve los datos de todas las empresas, aunque tenga una empresa asignada.

**Prueba de concepto ejecutada:**

```
usuario normal de A      →  ['Cliente de A']
SUPERUSER asignado a A   →  ['Cliente de B (privado)', 'Cliente de A']   ← fuga
usuario sin empresa      →  []
```

En un SaaS, "superusuario de Django" y "administrador de la empresa" son dos cosas distintas y hoy están fusionadas. El operador de la plataforma necesita un back-office separado; el dueño del taller nunca debe tener `is_superuser`.

**Remediación:** eliminar los seis bypasses. El acceso multi-tenant del operador va por un back-office aparte, con su propio modelo de permisos y registro de auditoría de cada acceso.

---

### C-06 — No existe modelo de roles ni permisos 🔴

**Archivos:** `backend/config/settings.py:186-188`, todos los viewsets.

```python
"DEFAULT_PERMISSION_CLASSES": ("rest_framework.permissions.IsAuthenticated",)
```

Es la única regla de autorización del sistema. No hay `role` en `accounts.User`, no hay grupos, no hay `has_perm`, no hay permisos por objeto. Consecuencias reales dentro de un mismo taller:

- Un operario de impresora puede leer y modificar **todos los movimientos financieros** de la empresa.
- Puede consultar `employees` — que incluye salarios y datos de contrato.
- Puede borrar pedidos, clientes y presupuestos.
- Puede cambiar la configuración de costos que determina los precios de venta.

`Employee` tampoco tiene relación con `User`, así que ni siquiera se puede saber qué persona física está detrás de una cuenta.

**Remediación:** modelo de roles (`owner`, `admin`, `finance`, `sales`, `production`, `operator`, `viewer`), permisos declarativos por viewset y acción, vínculo `Employee ↔ User`, y registro de auditoría para acciones sensibles.

---

### C-07 — Configuración de producción insegura 🔴

**Archivo:** `backend/config/settings.py`

| Línea | Problema | Consecuencia |
|---|---|---|
| 24 | `SECRET_KEY` hardcodeada y versionada en git | Falsificación de tokens de sesión, de reseteo de password y de firma. Está en el historial del repo: hay que **rotarla**, no solo moverla. |
| 27 | `DEBUG = True` | Ante cualquier excepción, Django devuelve el traceback completo con código fuente y **el contenido de settings**, incluida la contraseña de la base. |
| 29 | `ALLOWED_HOSTS = []` | Con `DEBUG=True` acepta cualquier host → Host header poisoning. |
| 113 | Credenciales de PostgreSQL en claro (`postgres`/`admin`) | Credenciales versionadas. |
| — | Sin `SECURE_SSL_REDIRECT`, `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE`, `SECURE_HSTS_SECONDS`, `SECURE_PROXY_SSL_HEADER` | Sin forzado de HTTPS ni cookies seguras. |
| — | Sin `LOGGING` configurado | No hay logs estructurados ni forma de investigar un incidente. |
| — | Sin `ATOMIC_REQUESTS` | Ver A-03. |
| — | `python-decouple` está en `requirements.txt` pero no se usa | La solución ya está instalada, falta aplicarla. |

**Remediación:** settings partidos en `base/dev/prod`, todos los secretos por variable de entorno, rotación de `SECRET_KEY` y credenciales de base, `manage.py check --deploy` en verde como criterio de merge.

---

### C-08 — Rotación de refresh tokens rota silenciosamente 🔴

**Archivo:** `backend/config/settings.py:193-199`

```python
"ACCESS_TOKEN_LIFETIME": timedelta(days=1),
"REFRESH_TOKEN_LIFETIME": timedelta(days=7),
"ROTATE_REFRESH_TOKENS": True,
"BLACKLIST_AFTER_ROTATION": True,
```

`BLACKLIST_AFTER_ROTATION` requiere que `rest_framework_simplejwt.token_blacklist` esté en `INSTALLED_APPS`. **No lo está.** El blacklist no funciona: los refresh tokens rotados siguen siendo válidos hasta su expiración natural.

Además, un access token de **24 horas** es excesivo: no hay revocación posible. Si se filtra, el atacante tiene un día completo. Y no existe endpoint de logout.

**Remediación:** agregar la app de blacklist, bajar el access token a 15–30 minutos, implementar logout que invalide el refresh, y considerar refresh token en cookie `HttpOnly`.

---

### C-09 — Sin límite de tasa ni protección de fuerza bruta 🔴

**Archivo:** `backend/config/settings.py`

No hay `DEFAULT_THROTTLE_CLASSES` ni `DEFAULT_THROTTLE_RATES`. El endpoint `/api/auth/login/` acepta intentos ilimitados. Sin CAPTCHA, sin bloqueo por IP, sin bloqueo por cuenta, sin alerta. Combinado con C-06 (cualquier cuenta ve todo dentro de su tenant), una sola contraseña débil compromete a toda una empresa.

**Remediación:** throttling por scope (login mucho más restrictivo que el resto), bloqueo progresivo tras N fallos, y 2FA opcional para roles `owner`/`admin`.

---

## 3. Hallazgos altos

### A-01 — Sin paginación en 269 endpoints 🟠

`REST_FRAMEWORK` no define `DEFAULT_PAGINATION_CLASS`. Todo listado devuelve la tabla completa.

**Medición real** (570 clientes cargados en un tenant):

```
GET /api/clients/  →  200 | items = 570 | 471.545 bytes en una sola respuesta
```

Es especialmente grave en `production`: `ProductionQueueSerializer` anida `jobs`, `events`, `failures`, `material_reservations`, `consumptions` y `quality_checks`, y `ProductionJobSerializer` a su vez anida otros cuatro niveles. Un tenant con 500 producciones históricas genera una respuesta de decenas de MB y varios segundos de CPU, en un endpoint que cualquier usuario autenticado puede golpear en bucle.

**Remediación:** paginación por defecto (`PageNumberPagination`, 25–50), serializers *list* livianos separados de los *detail*, y filtros obligatorios de rango de fecha en los listados históricos.

---

### A-02 — El stock se recalcula releyendo todo el historial en cada movimiento 🟠

**Archivos:** `backend/inventory/models.py:522-565`, `1089`

```python
def calculate_stock_from_movements(self):
    stock = self.initial_quantity or Decimal("0")
    for movement in self.movements.all().order_by("created_at", "id"):
        ...
    return stock
```

Se ejecuta dentro de `InventoryMovement.save()`, es decir **en cada alta de movimiento**. Con 50.000 movimientos en un ítem, cada nuevo consumo trae 50.000 filas a memoria y las recorre en Python. El costo crece linealmente y para siempre.

Hay un problema de diseño además del de rendimiento: el tipo `adjustment` hace `stock = quantity`, o sea reinicia el acumulado. Un movimiento con fecha retroactiva reordena el fold y **cambia el resultado de todo el historial posterior**.

**Remediación:** stock incremental con `F()` expressions y `select_for_update`; el recálculo completo pasa a ser un comando de mantenimiento explícito, no algo que corre en cada POST. Movimientos inmutables (append-only) y snapshots periódicos de saldo.

---

### A-03 — Excepción no manejada deja la API en 500 y arriesga datos huérfanos 🟠

**Archivo:** `backend/inventory/models.py:552-560`

`recalculate_stock()` lanza `django.core.exceptions.ValidationError` **después** de que `super().save()` ya insertó la fila del movimiento. DRF no traduce esa excepción (solo maneja `rest_framework.exceptions.ValidationError`), así que sale por el manejador genérico.

**Prueba de concepto ejecutada:**

```
POST /api/inventory/movements/  {"quantity": 999}  sobre un ítem con stock 10
→ EXCEPCION NO MANEJADA (HTTP 500): ValidationError
   ['El movimiento deja el stock en negativo. Revisá la cantidad.']
```

El usuario ve un error 500 genérico en vez de un 400 con el mensaje. Y como **`ATOMIC_REQUESTS` no está activado**, cualquier flujo equivalente que no esté envuelto a mano en `transaction.atomic()` deja escrituras parciales confirmadas. Contamos 32 bloques `transaction.atomic` en todo el backend contra 269 endpoints: la mayoría de las escrituras no son atómicas.

**Remediación:** `ATOMIC_REQUESTS = True`, handler de excepciones que traduzca `ValidationError` de Django a 400, y validación previa a la escritura.

---

### A-04 — Condiciones de carrera en inventario y finanzas 🟠

`select_for_update` aparece 14 veces, todas en `production` (10), `quotes` (1), `sequencing` (2) y `documents` (1). **Cero en `inventory` y cero en `finance`.**

Escenarios concretos:

- Dos operarios consumen material del mismo rollo simultáneamente: ambos leen stock 100, ambos recalculan, el último gana. Stock físico ≠ stock sistema.
- Dos pagos concurrentes sobre el mismo pedido: `Order.recalculate_totals()` suma pagos y guarda; se pierde uno. `paid_amount` queda mal y el `payment_status` también.
- `FinancialAccount.recalculate_balance()` sin bloqueo: saldo de caja incorrecto.

En un taller con 5 operarios y una tablet cada uno, esto pasa varias veces por semana.

**Remediación:** `select_for_update()` sobre el agregado antes de mutarlo, actualizaciones con `F()` en vez de leer-modificar-escribir, y constraints de base (`CHECK quantity >= 0`) como red final.

---

### A-05 — Cero cobertura de tests reales 🟠

```
Found 5 test(s).  Ran 5 tests in 0.001s  OK
```

Cinco tests, todos `SimpleTestCase` con objetos falsos (`FakeQuerySet`, `SimpleNamespace`), que verifican métodos auxiliares de un serializer. **Ninguno toca la base de datos, ninguno ejerce un endpoint, ninguno valida una regla de negocio.** Sobre 34.150 líneas y 269 endpoints, la cobertura efectiva es 0%.

El resto de las apps tienen el `tests.py` vacío que genera `startapp`.

**Impacto:** no hay forma de refactorizar con seguridad. Cualquier corrección de las anteriores es una apuesta. Y sin tests de aislamiento multi-tenant, C-01 a C-05 volverán.

**Remediación:** pytest + factory_boy; suite de aislamiento multi-tenant que recorre el router automáticamente; tests de máquina de estados de `Order` y `ProductionQueue`; tests de concurrencia de stock; cobertura mínima 70% en `production`, `inventory`, `finance` y `orders`; CI que bloquea el merge.

---

### A-06 — Sin índices en las tablas que más crecen 🟠

Solo 10 modelos declaran `Meta.indexes`, y ninguno de los grandes. **`inventory`, `production`, `orders`, `printers`, `quotes` y `finance` no declaran ni un índice**, pese a que todas sus consultas filtran por `company` + `status` y ordenan por `created_at`.

Cada listado hace un *seq scan* con *sort* sobre la tabla completa. Con 20 tenants y un año de historia esto se degrada de forma abrupta.

**Remediación:** índices compuestos `(company, status, -created_at)` en `Order`, `ProductionQueue`, `ProductionJob`, `InventoryMovement`, `FinancialMovement`, `Quote`; índice `(inventory, created_at)` en `InventoryMovement`; revisar con `EXPLAIN ANALYZE` sobre datos sintéticos de volumen realista.

---

### A-07 — Tres sistemas de numeración de documentos conviviendo 🟠

| Sistema | Alcance | Uso |
|---|---|---|
| `documents.DocumentSequence` | **Global**, sin `company` | `orders/models.py:375`, `quotes/models.py:55` |
| `sequencing.Sequence` | Por empresa (correcto) | Solo importado por `quotes`, prácticamente sin uso; ni siquiera está ruteado en `config/urls.py` |
| `configuration.DocumentSettings` | Prefijos por empresa | No conectado a ninguno de los dos anteriores |

Consecuencias en modo SaaS:

- La numeración es **compartida entre empresas**: el taller A ve `OT-000001`, el B recibe `OT-000002`. Cada tenant puede inferir el volumen de operación de los demás.
- `Order.order_number` es `unique=True` **global** (`orders/models.py:95`), no `unique_together` con `company`. Un tenant literalmente consume el espacio de numeración de los otros.
- En Argentina la numeración de comprobantes tiene requisitos formales por contribuyente; una secuencia global no es aceptable.

**Remediación:** consolidar en `sequencing` (per-tenant, con `select_for_update`, ya está bien implementado), alimentar los prefijos desde `configuration.DocumentSettings`, deprecar `documents`, y migrar los números existentes.

---

### A-08 — Sin máquina de estados: cualquier transición es legal 🟠

`AGENTS.md` define un flujo preciso (`draft → pending → approved → in_production → ready → delivered`), pero **no está implementado en ninguna parte**. `Order.save()` (`orders/models.py:341-384`) solo estampa timestamps; no valida el origen de la transición.

Vía `PATCH /api/orders/<id>/ {"status": "delivered"}` se pasa de `draft` a `delivered` sin pasar por producción, sin control de calidad y sin cobro. Las acciones (`approve`, `mark-ready`, `mark-delivered`) sí validan, pero conviven con el `PATCH` genérico del `ModelViewSet` que las esquiva.

Lo mismo en `ProductionQueue`: se puede saltar directo a `finished` sin calidad aprobada, violando la regla explícita del proyecto.

**Remediación:** `status` como read-only en los serializers, transiciones exclusivamente por acciones, y tabla de transiciones válidas centralizada con validación en `clean()`.

---

### A-09 — Estados divergentes entre la documentación y el código 🟠

`AGENTS.md` declara los estados deseados de `ProductionQueue`; `production/models.py:17-30` implementa otros:

| `AGENTS.md` | Código | |
|---|---|---|
| `materials_ready` | `materials_reserved` | renombrado |
| `blocked` | — | falta |
| `quality_approved` | — | falta |
| — | `draft`, `on_hold`, `partially_finished` | agregados |

`ProductionJob` sí tiene `blocked`, `ProductionQueue` no. La regla "no cerrar sin calidad aprobada" se resuelve consultando `quality_checks` en el serializer, no con un estado. La documentación de arquitectura está desincronizada del código, que es exactamente el insumo con el que el nuevo front va a trabajar.

**Remediación:** decidir la lista definitiva, actualizar `AGENTS.md`, y publicarla como enum único consumible por el front vía el schema OpenAPI.

---

### A-10 — Migración faltante: modelos y base desincronizados 🟠

```
$ python manage.py makemigrations --check --dry-run
Migrations for 'calendarapp':
  calendarapp/migrations/0002_alter_calendarevent_options_and_more.py
    - Remove field cancelled_at from calendarevent
    - Remove field completed_at from calendarevent
    ~ Alter field event_type, status, subtitle, target_path
    + Create index calendarapp_company_ebbe1c_idx
```

Los modelos de `calendarapp` cambiaron sin generar la migración. Cualquier despliegue nuevo produce un esquema distinto al de la base actual. Nótese que incluye un **borrado de dos columnas** — se pierden datos si se aplica sin más.

**Remediación:** generar y revisar la migración a mano, y agregar `makemigrations --check` al CI.

---

### A-11 — Señales frágiles con excepciones silenciadas 🟠

**Archivo:** `backend/production/signals.py:52-124`

```python
reservation = ProductionMaterialReservation.objects.filter(
    job=instance.job, status__in=["active", "partially_consumed"],
).first()          # ← elige una reserva arbitraria si hay varias materiales
...
try:
    ProductionConsumption.objects.create(...)
except Exception:
    pass           # ← se traga cualquier error
```

Tres problemas: se elige una reserva sin criterio cuando el job usa varios materiales; el `except Exception: pass` oculta fallos reales (el comentario justifica una migración vieja que ya no aplica); y el movimiento de inventario se crea **fuera de transacción** respecto de la falla que lo origina.

Además, las señales corren efectos secundarios con escritura sobre inventario, lo que hace muy difícil razonar sobre el flujo. `AGENTS.md` ya advierte "no duplicar colas de producción desde signals" — la advertencia existe porque el problema ya se manifestó.

**Remediación:** mover la lógica a servicios explícitos invocados desde las acciones, envolver en `transaction.atomic`, no silenciar excepciones, y decidir la reserva por el material del BOM correspondiente.

---

### A-12 — `full_clean()` aplicado de forma inconsistente 🟠

20 modelos llaman `self.full_clean()` en `save()`; **`printers`, `finance` y `costs` definen `clean()` pero nunca lo invocan**. Las validaciones de `printers/models.py` (`el modelo de impresora pertenece a otra empresa`, `las horas de mantenimiento no pueden superar las totales`) **nunca se ejecutan** a través de la API.

En el lado opuesto, `ProductionQueue.save()` llama `full_clean()` en cada guardado, y `recalculate_totals()` dispara ese guardado en cada alta de job, consumo o falla — validación completa con consultas de unicidad, decenas de veces por operación.

**Remediación:** decidir una sola política. Recomendado: validar en los serializers (capa API) y usar constraints de base para las invariantes duras; reservar `clean()` para el admin.

---

## 4. Hallazgos medios

| ID | Hallazgo | Ubicación |
|---|---|---|
| M-01 | `ordering = ["-priority", ...]` ordena alfabéticamente sobre un `CharField` → resulta `urgent, normal, low, high`. La prioridad de la cola de producción está mal ordenada. Necesita `IntegerField` o `Case/When`. | `production/models.py:731` |
| M-02 | Decorador `@action` duplicado sobre `mark_planned` (dos líneas idénticas). No rompe el ruteo pero delata falta de revisión. | `production/views.py:742-743` |
| M-03 | `import queue` (módulo estándar) en un archivo donde `queue` es el nombre de variable local más usado. Bomba de tiempo. | `production/views.py:2` |
| M-04 | `ProductionJob` no tiene `company`; se deriva de `queue`. Impide constraints de base por tenant e imposibilita RLS sin joins. | `production/models.py:536` |
| M-05 | Datos de configuración duplicados: `electricity_price_kwh` está en `tenants.Company` **y** en `configuration.CompanySettings`; el margen por defecto en `Company` y en `costs.CostSetting`; validez de presupuesto en ambos. Sin fuente de verdad definida. | `tenants/models.py`, `configuration/models.py:54` |
| M-06 | `Employee` no está vinculado a `User`. No se puede saber qué persona ejecutó una acción ni asignar trabajos a personas reales. | `employees/models.py:8` |
| M-07 | El motor de notificaciones solo corre por llamada HTTP manual (`/api/notifications/run-engine/`). No hay scheduler ni tareas asíncronas — no hay Celery ni equivalente en `requirements.txt`. Alertas de stock y vencimientos no se generan solas. | `notifications/engine.py:241`, `notifications/views.py:144` |
| M-08 | `CommercialContactPersonViewSet.get_queryset()` devuelve `CommercialContact` mientras el `serializer_class` es `CommercialContactPersonSerializer`. Modelo incorrecto; el filtro `commercial_contact_id` lanza `FieldError`. | `commercial_contacts/views.py:141` |
| M-09 | Subida de archivos sin validación: `FileLibrary` acepta cualquier extensión, sin límite de tamaño, sin verificación de tipo MIME, sin escaneo. Se sirve desde `MEDIA_ROOT` sin control de acceso — las URLs de archivos de un tenant son adivinables por otro. | `filesmanager/models.py:100-130`, `config/urls.py:83` |
| M-10 | `apply_bom` y `save_planning` en `production/views.py` superan las 150 líneas cada uno, con lógica de negocio dentro de la vista. `production/views.py` tiene 1.982 líneas; `inventory/views.py`, 2.055. Sin capa de servicios. | `production/views.py`, `inventory/views.py` |
| M-11 | 201 advertencias de `drf-spectacular`. El schema OpenAPI tipa como `string` decenas de campos decimales y no resuelve los parámetros de path. El nuevo front va a generar clientes con tipos incorrectos. | schema generado |
| M-12 | `sequencing` y `documents` no están en `config/urls.py`; `dashboard` y `reports` no tienen migraciones (correcto, no tienen modelos, pero conviene documentarlo). `accounts` no expone endpoints — no hay registro, cambio de contraseña ni perfil. | `config/urls.py` |
| M-13 | `TIME_ZONE = "UTC"` y `LANGUAGE_CODE = "en-us"` en un producto argentino con fechas operativas (`promised_date`, `due_date`) que se calculan con `timezone.now().date()`. Los vencimientos se corren de día. | `config/settings.py:158-160` |
| M-14 | `CORS_ALLOWED_ORIGINS` fijo a `localhost:4200`. Sin configuración por entorno, el deploy no funciona sin editar código. | `config/settings.py:176` |

---

## 5. Hallazgos bajos

| ID | Hallazgo |
|---|---|
| B-01 | `backup_antes_limpieza.patch` (461 KB) versionado en la raíz. |
| B-02 | Dos entornos virtuales (`.venv`, `.venv-1`) y un tercero (`backend/venv`) dentro del repo. |
| B-03 | `requirements.txt` sin separar dev/prod; falta `gunicorn`, `whitenoise`, `django-storages`, `sentry-sdk`. |
| B-04 | Sin `Dockerfile`, `docker-compose.yml` ni `.env.example`. Onboarding de un dev nuevo = configuración manual. |
| B-05 | Sin linter ni formateador configurados (ruff/black). Estilo inconsistente entre apps. |
| B-06 | Sin `pre-commit` ni pipeline de CI. |
| B-07 | Idioma mezclado: modelos y comentarios en español, nombres de campos en inglés, mensajes de error en español rioplatense. Definir convención. |
| B-08 | `accounts/views.py`, `accounts/admin.py`, `tenants/views.py`, `documents/views.py`, `sequencing/views.py` son los archivos vacíos de `startapp`. |
| B-09 | Sin `README` de backend: cómo levantar el proyecto, cómo cargar datos de prueba, cómo correr los tests. |

---

## 6. Lo que está bien y hay que preservar

No todo son hallazgos. Estas decisiones son buenas y conviene protegerlas al refactorizar:

- **Modelo de dominio de producción.** La separación cola / job / reserva / consumo / falla / calidad / evento es correcta y poco común de ver bien resuelta. Captura el costeo real vs. estimado, la merma y el costo de las fallas.
- **Claves de idempotencia con `UniqueConstraint` condicional** en `ProductionQueue`, `ProductionJob`, `InventoryMovement`, `Order`, `ProductionFailure`. Es un patrón maduro; muchos sistemas comerciales no lo tienen.
- **`ProductionEvent` como bitácora de trazabilidad** — base perfecta para el registro de auditoría que exige el SaaS.
- **`unit_cost_snapshot`** en consumos y movimientos: congela el costo al momento del hecho en vez de recalcularlo. Correcto contablemente.
- **`select_for_update` en `sequencing.generate_code` y `documents.generate_document_number`**: la concurrencia de numeración sí está bien resuelta.
- **`ProductionMaterialReservationViewSet.destroy` bloqueado** con un 405 y un mensaje que obliga a usar una acción trazable. Excelente criterio; debería replicarse.
- **Separación de responsabilidades entre `orders` y `production`** tal como la define `AGENTS.md`. Se respeta en el código.
- **`printers.PrinterModel` vs. `printers.Printer`** (perfil técnico vs. máquina física): es exactamente la abstracción que necesita el módulo de integración.

---

## 7. Reproducir las pruebas de concepto

Las PoC se ejecutaron sobre el código tal cual está, con SQLite para no tocar la base de desarrollo:

```bash
# entorno aislado
python3.12 -m venv /tmp/venv312 && /tmp/venv312/bin/pip install -r backend/requirements.txt

# en una copia del backend: ENGINE → sqlite3, ALLOWED_HOSTS → ['*']
python manage.py migrate
python manage.py shell < docs/poc_multitenant.py
```

El script de PoC está en `docs/poc_multitenant.py`. Crea dos empresas, un usuario en cada una, y ejecuta los cinco escenarios documentados en C-01, C-02, C-03, C-05 y A-01/A-03.

**Este script debe convertirse en test de regresión permanente.** Mientras siga pasando (es decir, mientras las vulnerabilidades sigan reproduciéndose), el sistema no puede salir a producción.

---

## 8. Orden de ataque recomendado

El orden importa: hay dependencias entre las correcciones.

1. **C-07 primero** (configuración). Es una tarde de trabajo y es el prerrequisito de todo lo demás. Rotar `SECRET_KEY` y credenciales.
2. **C-04 después** (infraestructura de tenancy). Es la base sobre la que se corrigen C-01, C-02, C-03 y C-05 de forma sistemática en vez de parche por parche.
3. **A-05 en paralelo** (tests). Sin la suite de aislamiento, no hay forma de saber si C-01 a C-05 quedaron efectivamente cerrados.
4. **C-05, C-06** (roles y back-office). Requiere decisión de producto sobre la matriz de roles.
5. **C-08, C-09** (autenticación). Independientes, pueden ir en paralelo.
6. **A-01, A-06** (paginación e índices). Rápidos, alto impacto, bajo riesgo.
7. **A-02, A-03, A-04** (integridad y concurrencia). Los más delicados: tocan el núcleo de inventario y finanzas, y necesitan tests antes de tocar nada.
8. **A-07, A-08, A-09** (numeración y estados). Requieren migración de datos existentes.

El detalle sprint por sprint está en `04-PLAN-FASES-SPRINTS.md`.

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Migración a la norma INZ-DOC-STD-001 del documento producido el 25/08/2026 antes de la adopción. Contenido sin cambios; se agrega encabezado de control. |
