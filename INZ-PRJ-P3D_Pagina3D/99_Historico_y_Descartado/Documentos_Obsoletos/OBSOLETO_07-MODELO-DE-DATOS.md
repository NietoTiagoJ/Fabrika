# Modelo de datos y máquinas de estado

**Versión:** 1.0
**Fecha:** 25/08/2026
**Fuente:** introspección del proyecto en ejecución (no lectura manual). 80 modelos en 18 apps.

Los diagramas están en Mermaid: se renderizan en GitHub, en VS Code con la extensión Mermaid, y en el informe visual publicado.

---

## 1. Panorama

| | Cantidad |
|---|---|
| Modelos totales | **80** |
| Con `company` propio | **49** |
| Que derivan el tenant de un padre | **28** |
| Sin ninguna ruta al tenant (huérfanos) | **3** |
| Con campo de estado | 28 |
| **Sin ningún índice declarado** | **70 de 80** |

Los tres huérfanos son `tenants.Company` (correcto, es la raíz), `documents.DocumentSequence` y `sequencing.DocumentType`. Los dos últimos son el problema de numeración global descrito en A-07: **la secuencia de documentos se comparte entre todas las empresas**.

---

## 2. Núcleo de identidad y SaaS

Estado actual en gris conceptual, lo que se agrega en el módulo SaaS marcado como `NUEVO`.

```mermaid
erDiagram
    Company ||--o{ Membership : "tiene"
    User    ||--o{ Membership : "pertenece a"
    Company ||--|| CompanySettings : "configura"
    Company ||--|| Subscription : "suscribe"
    Plan    ||--o{ Subscription : "define"
    Subscription ||--o{ Invoice : "factura"
    Company ||--o{ UsageCounter : "consume"
    Company ||--o{ AuditLog : "registra"
    User    ||--o{ AuditLog : "ejecuta"
    Company ||--o{ Sequence : "numera"
    Company ||--o{ Invitation : "invita"

    Company {
        string name
        bool   active
        string slug "NUEVO"
        string status "NUEVO trial/active/suspended"
    }
    Membership {
        int  user_id "NUEVO"
        int  company_id "NUEVO"
        enum role "NUEVO owner/admin/finance/sales/production/operator/viewer"
        bool is_active "NUEVO"
    }
    Plan {
        string code "NUEVO"
        int    max_users "NUEVO"
        int    max_orders_per_month "NUEVO"
        int    max_storage_mb "NUEVO"
        json   features "NUEVO"
    }
    Subscription {
        enum   status "NUEVO trialing/active/past_due/suspended/cancelled"
        date   trial_ends_at "NUEVO"
        date   current_period_end "NUEVO"
        string external_subscription_id "NUEVO"
    }
    UsageCounter {
        string period "NUEVO YYYY-MM"
        int    orders_created "NUEVO"
        int    active_users "NUEVO"
        bigint storage_bytes "NUEVO"
    }
    AuditLog {
        string action "NUEVO"
        string object_type "NUEVO"
        json   changes "NUEVO"
        inet   ip_address "NUEVO"
    }
```

**Cambio estructural:** hoy `accounts.User` tiene un FK directo a `Company`. Se reemplaza por `Membership`, que además transporta el rol. Esto habilita que un usuario pertenezca a más de una empresa —gestorías, franquicias, el propio equipo de soporte— y es el prerrequisito de todo el modelo de permisos.

---

## 3. Circuito comercial

```mermaid
erDiagram
    Company ||--o{ Client : ""
    Company ||--o{ Quote : ""
    Company ||--o{ Order : ""
    Client  ||--o{ Quote : ""
    Client  ||--o{ Order : ""
    Quote   ||--o| Order : "se convierte en"
    Quote   ||--o{ QuoteExtra : ""
    Quote   ||--o{ QuoteVersion : ""
    Quote   ||--o{ QuoteAttachment : ""
    Order   ||--o{ OrderItem : ""
    Order   ||--o{ OrderExtra : ""
    Order   ||--o{ OrderPayment : ""
    Order   ||--o{ OrderStatusHistory : ""
    Order   ||--o{ OrderAttachment : ""
    Client  ||--o{ ClientContact : ""
    OrderItem ||--o{ ProductionQueue : "dispara"
    OrderPayment ||--o| FinancialMovement : "sincroniza"

    Order {
        string order_number "unique GLOBAL - debe pasar a per-tenant"
        enum   status "draft/pending/approved/in_production/ready/delivered/cancelled"
        enum   payment_status "pending/partial/paid/overdue/cancelled"
        dec    final_price
        dec    paid_amount
        string idempotency_key
    }
    OrderItem {
        enum status "pending/approved/production_pending/in_production/ready/delivered/cancelled"
        bool requires_production
    }
```

**Puntos de atención:**

- `Order.order_number` es `unique=True` global. Con dos empresas, la numeración se entrelaza. Pasa a `UniqueConstraint(["company","order_number"])`.
- `OrderItem`, `OrderExtra`, `OrderPayment`, `OrderStatusHistory` y `OrderAttachment` no tienen `company`: lo derivan de `Order`. Funciona en Python, pero impide poner un constraint de base por empresa y obliga a un join para el Row Level Security.

---

## 4. Producción

Es el subsistema mejor diseñado del proyecto y el que hay que tocar con más cuidado.

```mermaid
erDiagram
    Company ||--o{ ProductionQueue : ""
    Order   ||--o{ ProductionQueue : ""
    ProductionQueue ||--o{ ProductionJob : ""
    ProductionQueue ||--o{ ProductionEvent : "bitácora"
    ProductionQueue ||--o{ QualityCheck : ""
    ProductionQueue ||--o{ ProductionConsumption : ""
    ProductionQueue ||--o{ ProductionFailure : ""
    ProductionQueue ||--o| ProductionQueue : "reimpresión de"
    ProductionJob ||--o{ ProductionMaterialReservation : ""
    ProductionJob ||--o{ ProductionFailure : ""
    ProductionJob ||--o| ProductionJob : "depende de"
    ProductionMaterialReservation ||--o{ ProductionConsumption : ""
    Inventory ||--o{ ProductionMaterialReservation : "reserva"
    Inventory ||--o{ ProductionConsumption : "consume"
    Printer   ||--o{ ProductionJob : "ejecuta"
    ProductBOM ||--o{ ProductionQueue : "receta"

    ProductionQueue {
        string code
        enum   status "12 estados"
        dec    quantity_planned
        dec    total_real_cost
        string idempotency_key
    }
    ProductionJob {
        enum status "12 estados"
        enum job_type "print/design/postprocess/..."
        int  actual_print_minutes
        dec  wasted_material_quantity
    }
```

**Cadena de guardados en cascada.** Cada vez que se guarda un `ProductionJob`, un `ProductionConsumption` o un `ProductionFailure`, se dispara `ProductionQueue.recalculate_totals()`, que a su vez guarda la cola, que a su vez ejecuta `full_clean()` completo con sus consultas de unicidad. Una operación de usuario puede disparar decenas de validaciones completas. Es la causa principal de lentitud del módulo.

---

## 5. Inventario y catálogo

El subsistema más grande: 19 modelos, 2.367 líneas en un solo archivo.

```mermaid
erDiagram
    Company ||--o{ Inventory : ""
    Company ||--o{ Product : ""
    Company ||--o{ Supplier : ""
    Company ||--o{ ServiceCatalog : ""
    Inventory ||--o{ InventoryMovement : "kardex"
    Inventory ||--o{ InventoryReservation : ""
    Inventory ||--o{ InventoryBatch : "lotes"
    Inventory ||--o{ InventoryUsageLog : "vida útil"
    Supplier  ||--o{ SupplierCatalogItem : ""
    SupplierCatalogItem ||--o{ SupplierPriceHistory : ""
    SupplierCatalogItem }o--|| Inventory : ""
    Product ||--o{ ProductVariant : ""
    Product ||--o{ ProductBOM : "receta"
    Product ||--o{ ProductImage : ""
    Product ||--o{ ProductFile : ""
    ProductBOM ||--o{ ProductBOMItem : ""
    ProductBOMItem }o--o| Inventory : "material"
    ProductBOMItem }o--o| ServiceCatalog : "servicio"
    Company ||--o{ ProductStock : ""
    Company ||--o{ ProductBundle : ""
    ProductBundle ||--o{ ProductBundleItem : ""

    Inventory {
        dec current_quantity "recalculado releyendo TODO el historial"
        dec reserved_quantity "idem"
        dec cost_per_unit
    }
    InventoryMovement {
        enum movement_type "12 tipos - adjustment REINICIA el acumulado"
        dec  quantity
        dec  unit_cost_snapshot
        string idempotency_key
    }
```

**El problema central del módulo:** `Inventory.current_quantity` no se actualiza de forma incremental. Se recalcula recorriendo todos los `InventoryMovement` del ítem en Python, en cada alta. Además, el tipo `adjustment` hace `stock = quantity`, o sea reinicia el acumulado: un movimiento con fecha retroactiva cambia el resultado de todo el historial posterior.

---

## 6. Finanzas y costos

```mermaid
erDiagram
    Company ||--o{ FinancialAccount : ""
    Company ||--o{ FinancialMovement : ""
    Company ||--o{ FinancialPeriod : ""
    Company ||--o{ FinancialCategory : ""
    Company ||--o{ PaymentMethod : ""
    Company ||--o{ ReserveFund : ""
    Company ||--o{ Cost : ""
    Company ||--o{ EmployeeCost : ""
    Company ||--o{ ProfitDistribution : ""
    FinancialAccount ||--o{ FinancialMovement : "saldo"
    FinancialCategory ||--o{ FinancialMovement : ""
    ReserveFund ||--o{ ReserveFundTransaction : ""
    Cost ||--o| FinancialMovement : "sincroniza"
    EmployeeCost ||--o| FinancialMovement : "sincroniza"
    OrderPayment ||--o| FinancialMovement : "sincroniza"
    Employee ||--o{ EmployeeCost : ""
    CommercialContact ||--o{ FinancialMovement : ""

    FinancialMovement {
        enum movement_type "income/expense/transfer/adjustment"
        enum status "pending/completed/cancelled/failed"
        enum origin "10 orígenes"
        dec  amount
    }
    FinancialAccount {
        dec current_balance "recalculado por agregación, sin bloqueo"
    }
```

**Riesgo contable:** `FinancialMovement` se expone por un `ModelViewSet` completo, con `PATCH` y `DELETE` habilitados. Un libro contable con movimientos editables y borrables no es un libro contable. Debería ser append-only, con contra-asientos en vez de borrados —el mismo criterio que ya aplicaron bien en `ProductionMaterialReservation`, cuyo `destroy` devuelve un 405 con un mensaje que obliga a usar una acción trazable.

---

## 7. Máquinas de estado

Ninguna de estas transiciones está implementada hoy. Los estados existen, las acciones validan, pero el `PATCH` genérico del `ModelViewSet` las esquiva: se puede pasar de cualquier estado a cualquier otro. Estos diagramas son **la especificación a implementar**.

### 7.1 Order

```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> pending : enviar
    draft --> cancelled
    pending --> approved : aprobar
    pending --> cancelled
    approved --> in_production : enviar a producción
    approved --> ready : sin producción requerida
    approved --> cancelled
    in_production --> ready : todas las producciones cerradas
    in_production --> cancelled : requiere motivo
    ready --> delivered : entregar
    ready --> cancelled : requiere motivo
    delivered --> [*]
    cancelled --> [*]

    note right of ready
        Bloqueo: no se puede pasar a ready
        si queda alguna ProductionQueue abierta
    end note
    note right of delivered
        Estado terminal. Sin marcha atrás.
        El pago sincroniza finanzas.
    end note
```

### 7.2 OrderItem

```mermaid
stateDiagram-v2
    [*] --> pending
    pending --> approved : con la aprobación del pedido
    pending --> cancelled
    approved --> production_pending : requires_production
    approved --> ready : sin producción
    approved --> cancelled
    production_pending --> in_production : la cola arranca
    in_production --> ready : la cola cierra
    in_production --> cancelled
    ready --> delivered
    ready --> cancelled
    delivered --> [*]
    cancelled --> [*]
```

### 7.3 ProductionQueue

Los 12 estados actuales. **`draft`, `on_hold` y `partially_finished` no están en `AGENTS.md`; `blocked` y `quality_approved` sí están documentados pero no existen en el código.** Hay que decidir la lista definitiva antes de implementar.

```mermaid
stateDiagram-v2
    [*] --> pending
    pending --> planned : confirmar planificación
    pending --> cancelled
    planned --> materials_reserved : confirmar materiales
    planned --> cancelled
    materials_reserved --> in_progress : iniciar
    materials_reserved --> cancelled
    in_progress --> on_hold : pausar
    on_hold --> in_progress : reanudar
    in_progress --> postprocess : si aplica
    in_progress --> quality_check
    in_progress --> failed
    postprocess --> quality_check
    quality_check --> finished : calidad aprobada
    quality_check --> partially_finished : parcial
    quality_check --> failed : calidad rechazada
    partially_finished --> finished
    failed --> [*]
    finished --> [*]
    cancelled --> [*]

    note right of finished
        Reglas de cierre:
        1. QualityCheck con result=approved
        2. Sin jobs abiertos
        3. Sin reservas de material abiertas
    end note
```

### 7.4 ProductionJob

```mermaid
stateDiagram-v2
    [*] --> pending
    pending --> scheduled : programar
    scheduled --> assigned : asignar operario
    assigned --> ready : dependencias cumplidas
    ready --> in_progress : iniciar
    in_progress --> paused : pausar
    paused --> in_progress : reanudar
    in_progress --> blocked : bloquear con motivo
    blocked --> in_progress : desbloquear
    in_progress --> waiting_material
    waiting_material --> in_progress
    in_progress --> waiting_approval
    waiting_approval --> in_progress
    in_progress --> finished
    in_progress --> failed : reportar falla
    failed --> [*]
    finished --> [*]
    pending --> cancelled
    cancelled --> [*]

    note right of in_progress
        Un job de tipo print exige impresora asignada.
        No puede iniciar con dependencias sin finalizar.
    end note
```

### 7.5 Quote

```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> sent : enviar al cliente
    draft --> cancelled
    sent --> viewed : el cliente abre
    sent --> expired : vence la validez
    sent --> approved
    sent --> rejected
    viewed --> approved
    viewed --> rejected
    viewed --> expired
    approved --> converted : genera pedido
    rejected --> [*]
    expired --> [*]
    converted --> [*]
    cancelled --> [*]
```

### 7.6 Reservas de material

Mismo diagrama para `ProductionMaterialReservation` e `InventoryReservation`.

```mermaid
stateDiagram-v2
    [*] --> active : reservar
    active --> partially_consumed : consumo parcial
    partially_consumed --> consumed : consumo total
    active --> consumed
    active --> released : liberar
    partially_consumed --> released : liberar el resto
    active --> cancelled
    consumed --> [*]
    released --> [*]
    cancelled --> [*]

    note right of active
        consumed + released nunca puede
        superar reserved_quantity
    end note
```

### 7.7 Subscription — nuevo

```mermaid
stateDiagram-v2
    [*] --> trialing : alta, 14 días
    trialing --> active : carga medio de pago
    trialing --> cancelled : vence sin convertir
    active --> past_due : falla el cobro
    past_due --> active : cobro recuperado
    past_due --> suspended : día 10 sin pago
    suspended --> active : regulariza
    suspended --> cancelled : día 70
    active --> cancelled : baja voluntaria
    cancelled --> [*]

    note right of suspended
        Solo lectura. Los datos siguen
        intactos y exportables.
        Nunca se retienen como rehén.
    end note
```

---

## 8. Índices faltantes

70 de los 80 modelos no declaran ningún índice. Los que hay que crear sí o sí antes de tener volumen:

| Modelo | Índice |
|---|---|
| `orders.Order` | `(company, status, -created_at)` · `(company, client)` |
| `orders.OrderItem` | `(order, status)` |
| `production.ProductionQueue` | `(company, status, -created_at)` · `(company, promised_date)` |
| `production.ProductionJob` | `(queue, status)` · `(printer, status)` |
| `inventory.Inventory` | `(company, active)` |
| `inventory.InventoryMovement` | `(inventory, -created_at)` · `(inventory, movement_type)` |
| `finance.FinancialMovement` | `(company, status, -date)` · `(account, status)` |
| `quotes.Quote` | `(company, status, -created_at)` |
| `printers.Printer` | `(company, status)` |
| `AuditLog` (nuevo) | `(company, -created_at)` · `(company, object_type, object_id)` |

`clients`, `commercial_contacts`, `employees`, `calendarapp` y `costs` sí tienen índices declarados. El resto no.
