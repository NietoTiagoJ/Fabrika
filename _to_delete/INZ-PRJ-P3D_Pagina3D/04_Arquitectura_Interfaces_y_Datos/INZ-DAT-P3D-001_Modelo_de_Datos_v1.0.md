---
codigo: INZ-DAT-P3D-001
titulo: Modelo_de_Datos
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-DAT-P3D-001 · Modelo_de_Datos

| | |
|---|---|
| **Código** | `INZ-DAT-P3D-001` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

> **Propósito.** Estructura de datos real del sistema: 80 modelos en 18 aplicaciones, sus relaciones y su forma de resolver la pertenencia a una empresa. Obtenido por introspección del proyecto en ejecución, no por lectura manual del código.
>
> Las máquinas de estado se documentan por separado en `INZ-STA-P3D-001`. Los requisitos de adecuación multiempresa de cada modelo, en `INZ-DAT-P3D-003`.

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

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Emisión inicial. Modelo obtenido por introspección del proyecto en ejecución el 25/08/2026. |
