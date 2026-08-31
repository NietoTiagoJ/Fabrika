---
codigo: INZ-DAT-P3D-003
titulo: Matriz_de_Adecuacion_Multiempresa
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-DAT-P3D-003 · Matriz_de_Adecuacion_Multiempresa

| | |
|---|---|
| **Código** | `INZ-DAT-P3D-003` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

> **Propósito.** Qué necesita cada uno de los 80 modelos para operar en multiempresa: tenant, límite de plan, auditoría, unicidad y exportación. Incluye el orden de migración.

Este documento es la lista de trabajo concreta de la migración a multi-tenancy. Cada fila dice exactamente qué le falta a ese modelo.

---

## 1. Las cinco dimensiones

Para que un modelo funcione dentro de un SaaS multi-empresa necesita responder cinco preguntas. Ninguna es opcional.

| Dimensión | Pregunta | Cómo se implementa |
|---|---|---|
| **T · Tenant** | ¿A qué empresa pertenece este registro? | `TenantScopedModel` con `company` no-nulo, o ruta derivada validada |
| **L · Límite** | ¿Cuenta contra la cuota del plan? | Contador en `UsageCounter` + chequeo en `PlanLimitEnforcer` |
| **A · Auditoría** | ¿Un cambio acá tiene que quedar registrado? | Señal o servicio que escribe en `AuditLog` |
| **U · Unicidad** | ¿Sus claves únicas son globales cuando deberían ser por empresa? | `UniqueConstraint(["company", ...])` |
| **E · Exportación** | ¿Va en la exportación de datos del cliente? | Serializer de export + inclusión en el ZIP |

---

## 2. Clasificación de los 80 modelos

### 2.1 Raíces de tenant — 49 modelos

Tienen `company` propio. La migración es mecánica: heredar de `TenantScopedModel` y volver `company` no-nulo.

`accounts.User`* · `calendarapp.CalendarEvent` · `clients.Client` · `clients.ClientContact` · `commercial_contacts.CommercialContact` · `configuration.AutomationSetting` · `configuration.CompanySettings` · `configuration.CurrencySetting` · `configuration.DocumentSettings` · `configuration.IntegrationSetting` · `configuration.NotificationPreference` · `configuration.TaxSetting` · `configuration.WarehouseSetting` · `costs.Cost` · `costs.CostCategory` · `costs.CostSetting` · `costs.EmployeeCost` · `employees.Employee` · `employees.EmployeeEvent` · `filesmanager.FileFolder` · `filesmanager.FileLibrary` · `finance.FinancialAccount` · `finance.FinancialAttachment` · `finance.FinancialCategory` · `finance.FinancialGoal` · `finance.FinancialMovement` · `finance.FinancialPeriod` · `finance.PaymentMethod` · `finance.ProfitDistribution` · `finance.ReserveFund` · `finance.ReserveFundTransaction` · `inventory.Inventory` · `inventory.InventoryClaim` · `inventory.Product` · `inventory.ProductBundle` · `inventory.ProductStock` · `inventory.ServiceCatalog` · `inventory.Supplier` · `notifications.Notification` · `notifications.NotificationRule` · `orders.Order` · `printers.Printer` · `printers.PrinterMaintenance` · `printers.PrinterModel` · `printers.PrinterStatusLog` · `printers.PrinterUsageLog` · `production.ProductionQueue` · `quotes.Quote` · `sequencing.Sequence`

\* `accounts.User` es el caso especial: su FK a `Company` se reemplaza por `Membership`.

### 2.2 Derivados — 28 modelos

Heredan el tenant de un padre. Funciona en Python, pero **no hay nada en la base que lo garantice**: una fila puede apuntar a un padre de otra empresa y la base la acepta.

| Modelo | Ruta al tenant | Riesgo |
|---|---|---|
| `commercial_contacts.CommercialContactPerson` | `commercial_contact` | Medio |
| `inventory.InventoryBatch` | `inventory` | Medio |
| `inventory.InventoryMovement` | `inventory` | **Alto** — es el kardex |
| `inventory.InventoryReservation` | `inventory` | **Alto** |
| `inventory.InventoryUsageLog` | `inventory` | Bajo |
| `inventory.ProductImage` | `product` | Bajo |
| `inventory.ProductVariant` | `product` | Medio |
| `inventory.ProductFile` | `product` | Medio |
| `inventory.ProductBOM` | `product` | **Alto** — define costos |
| `inventory.ProductBOMItem` | `bom → product` (2 saltos) | **Alto** |
| `inventory.ProductBundleItem` | `bundle` | Bajo |
| `inventory.SupplierCatalogItem` | `supplier` | Medio |
| `inventory.SupplierPriceHistory` | `supplier_catalog_item → supplier` (2 saltos) | Medio |
| `notifications.NotificationRecipient` | `rule` | Bajo |
| `orders.OrderItem` | `order` | **Alto** |
| `orders.OrderExtra` | `order` | **Alto** — afecta el precio |
| `orders.OrderPayment` | `order` | **Alto** — afecta finanzas |
| `orders.OrderStatusHistory` | `order` | Medio |
| `orders.OrderAttachment` | `order` | Medio |
| `production.ProductionJob` | `queue` | **Alto** — vulnerabilidad C-02 confirmada |
| `production.ProductionMaterialReservation` | `queue` | **Alto** |
| `production.ProductionConsumption` | `queue` | **Alto** |
| `production.ProductionFailure` | `queue` | **Alto** |
| `production.QualityCheck` | `queue` | **Alto** |
| `production.ProductionEvent` | `queue` | Medio |
| `quotes.QuoteExtra` | `quote` | **Alto** — afecta el precio |
| `quotes.QuoteVersion` | `quote` | Medio |
| `quotes.QuoteAttachment` | `quote` | Medio |

**Decisión recomendada: agregar `company` denormalizado a los 12 marcados como Alto.** Razones concretas:

1. Permite `UniqueConstraint` y `CHECK` por empresa a nivel de base.
2. Hace viable el Row Level Security de PostgreSQL sin joins en cada consulta.
3. Elimina los saltos de dos niveles en `ProductBOMItem` y `SupplierPriceHistory`, que hoy obligan a un join doble en cada filtro.
4. Los índices `(company, ...)` pasan a ser posibles.

Se mantiene consistente con un `CHECK` que valide `company_id = padre.company_id`, y se rellena en `save()` desde el padre. Es duplicación deliberada, con la integridad garantizada por la base.

Para los 16 restantes (riesgo Medio y Bajo), alcanza con la validación en el serializer.

### 2.3 Huérfanos — 3 modelos

| Modelo | Situación | Acción |
|---|---|---|
| `tenants.Company` | Es la raíz. Correcto. | Agregar `slug` y `status` |
| `documents.DocumentSequence` | **Secuencia global compartida entre empresas.** El taller A ve OT-000001 y el B recibe OT-000002. | Deprecar. Migrar a `sequencing.Sequence` |
| `sequencing.DocumentType` | Catálogo global de tipos de documento. Aceptable como tabla de sistema. | Dejar global, documentarlo |

---

## 3. Matriz de trabajo por modelo

Solo los modelos que requieren algo más que heredar de `TenantScopedModel`.

| Modelo | T | L | A | U | E | Trabajo concreto |
|---|---|---|---|---|---|---|
| `accounts.User` | ⚠ | ✔ | ✔ | | ✔ | Reemplazar FK `company` por `Membership`. Cuenta contra `max_users`. Auditar alta, baja y cambio de rol. |
| `tenants.Company` | — | | ✔ | | | Agregar `slug` único y `status`. Es la raíz. |
| `orders.Order` | ✔ | ✔ | ✔ | ⚠ | ✔ | **`order_number` es `unique=True` global → pasa a `(company, order_number)`.** Cuenta contra `max_orders_per_month`. Auditar cambios de estado y de precio. |
| `orders.OrderItem` | ⚠ | | ✔ | | ✔ | Denormalizar `company` + CHECK contra el padre. Auditar cambios de estado. |
| `orders.OrderExtra` | ⚠ | | ✔ | | ✔ | Denormalizar `company`. Afecta el precio final: auditar. |
| `orders.OrderPayment` | ⚠ | | ✔ | | ✔ | Denormalizar `company`. **Toda alta y baja se audita** — impacta finanzas. |
| `quotes.Quote` | ✔ | | ✔ | ⚠ | ✔ | `quote_number` con la misma numeración global. Migrar a `Sequence` per-tenant. |
| `quotes.QuoteExtra` | ⚠ | | ✔ | | ✔ | Denormalizar `company`. Afecta el precio. |
| `production.ProductionQueue` | ✔ | | ✔ | ✔ | ✔ | El `UniqueConstraint` ya es per-company. Auditar transiciones de estado. |
| `production.ProductionJob` | ⚠ | | ✔ | ⚠ | ✔ | **Vulnerabilidad C-02 confirmada acá.** Denormalizar `company`. Validar que `printer`, `assigned_to` y `file` sean del mismo tenant. |
| `production.ProductionMaterialReservation` | ⚠ | | ✔ | | ✔ | Denormalizar `company`. Validar que `inventory` sea del tenant. |
| `production.ProductionConsumption` | ⚠ | | ✔ | | ✔ | Denormalizar `company`. Auditar: mueve stock y costo. |
| `production.ProductionFailure` | ⚠ | | ✔ | | ✔ | Denormalizar `company`. Auditar. |
| `production.QualityCheck` | ⚠ | | ✔ | | ✔ | Denormalizar `company`. **Auditar siempre: habilita el cierre de producción.** |
| `production.ProductionEvent` | ⚠ | | — | ✔ | ✔ | Ya es la bitácora del módulo. No se audita a sí misma. |
| `inventory.Inventory` | ✔ | ✔ | ✔ | ✔ | ✔ | Cuenta contra el límite de ítems si el plan lo define. Auditar ajustes de stock. |
| `inventory.InventoryMovement` | ⚠ | | ✔ | ⚠ | ✔ | Denormalizar `company`. Su `UniqueConstraint` de idempotencia es por `inventory`: correcto. **Pasar a append-only.** |
| `inventory.InventoryReservation` | ⚠ | | ✔ | | ✔ | Denormalizar `company`. |
| `inventory.Product` | ✔ | ✔ | ✔ | ✔ | ✔ | Cuenta contra `max_products` si se define. |
| `inventory.ProductBOM` | ⚠ | | ✔ | | ✔ | Denormalizar `company`. Define costos: auditar. |
| `inventory.ProductBOMItem` | ⚠ | | ✔ | | ✔ | Denormalizar `company` — hoy son **dos saltos** para llegar al tenant. |
| `inventory.SupplierPriceHistory` | ⚠ | | | | ✔ | Denormalizar `company` — también dos saltos. |
| `finance.FinancialMovement` | ✔ | | ✔ | | ✔ | **Append-only.** Sin `PATCH` ni `DELETE`: contra-asientos. Auditar todo. |
| `finance.FinancialAccount` | ✔ | | ✔ | ✔ | ✔ | Auditar cambios de saldo inicial. |
| `costs.Cost` / `costs.EmployeeCost` | ✔ | | ✔ | | ✔ | Auditar altas, bajas y cambio de estado de pago. |
| `employees.Employee` | ✔ | | ✔ | ✔ | ✔ | **Agregar FK opcional a `User`.** Hoy no se puede saber qué persona está detrás de una cuenta. Datos sensibles: auditar todo acceso. |
| `clients.Client` | ✔ | ✔ | ✔ | ✔ | ✔ | Cuenta contra `max_clients` si se define. Contiene datos personales: entra en la política de privacidad. |
| `filesmanager.FileLibrary` | ✔ | ✔ | ✔ | | ✔ | **Cuenta contra `max_storage_mb`.** Requiere sumar bytes en `UsageCounter` al subir y al borrar. |
| `printers.Printer` | ✔ | ✔ | ✔ | ✔ | ✔ | **Cuenta contra `max_printers`.** |
| `configuration.CompanySettings` | ✔ | | ✔ | ✔ | ✔ | Fuente de verdad única de configuración. Hoy duplica campos de `tenants.Company`: migrar y eliminar los de `Company`. |
| `sequencing.Sequence` | ✔ | | | ✔ | | Pasa a ser el único mecanismo de numeración. |
| `documents.DocumentSequence` | ✖ | | | | | **Deprecar.** Migrar datos a `sequencing.Sequence`. |

**Leyenda:** ✔ ya está o es mecánico · ⚠ requiere trabajo específico · ✖ se elimina · — no aplica

---

## 4. Recursos que cuentan contra el plan

Solo estos seis se cuentan. Todo lo demás es ilimitado dentro del plan.

| Recurso | Modelo | Tipo de control | Cuándo se verifica |
|---|---|---|---|
| Usuarios activos | `Membership(is_active=True)` | Duro | Al invitar o reactivar |
| Impresoras | `printers.Printer(active=True)` | Duro | Al crear o reactivar |
| Pedidos del mes | `orders.Order` creadas en el período | Blando al 80%, duro al 100% | Al crear |
| Almacenamiento | suma de `FileLibrary` + adjuntos | Blando al 90%, duro al 100% | Al subir |
| Meses de historial | filtro de consulta según el plan | Filtro, no bloqueo | Al listar |
| Funciones premium | `Plan.features` | Permiso | En el viewset |

**Regla que no se negocia:** ningún límite bloquea la lectura ni la exportación de datos propios, ni siquiera con la suscripción vencida.

### Contadores

`UsageCounter` es denormalizado a propósito: verificar un límite no puede costar un `COUNT(*)` sobre la tabla de pedidos en cada request.

```python
class UsageCounter(models.Model):
    company, period            # 'YYYY-MM'
    orders_created  = models.IntegerField(default=0)
    storage_bytes   = models.BigIntegerField(default=0)
    active_users    = models.IntegerField(default=0)
    active_printers = models.IntegerField(default=0)
    class Meta:
        constraints = [UniqueConstraint(fields=["company","period"], name="unique_usage_period")]
```

Se actualiza con `F()` para evitar carreras, y una tarea nocturna lo reconcilia contra la realidad. Si el contador y la realidad divergen, gana la realidad y queda registrado en el log.

---

## 5. Orden de migración

Por dependencia, no por tamaño. Cada bloque se termina y se prueba antes de arrancar el siguiente.

| # | Bloque | Modelos | Por qué en este orden |
|---|---|---|---|
| 1 | Base | `TenantScopedModel`, `Membership`, `AuditLog`, middleware, serializer y viewset base | Sin esto, todo lo demás es un parche |
| 2 | Fuga confirmada | `commercial_contacts` (2) | Es la fuga total. Se cierra primero. |
| 3 | Producción | `ProductionQueue` + los 6 derivados | Es donde está la escritura cruzada confirmada |
| 4 | Comercial | `Order`, `OrderItem`, `OrderExtra`, `OrderPayment`, `Quote`, `QuoteExtra` | Alto impacto contable |
| 5 | Inventario | `Inventory`, `InventoryMovement`, `Product`, `ProductBOM`, `BOMItem` | El módulo más grande |
| 6 | Finanzas y costos | 13 modelos | Casi todos ya tienen `company` propio: mecánico |
| 7 | Resto | `clients`, `employees`, `printers`, `configuration`, `calendarapp`, `filesmanager`, `notifications` | Bajo riesgo |
| 8 | Numeración | `sequencing`, deprecar `documents` | Requiere migración de datos: va al final |

---

## 6. Verificación

Cada bloque no está terminado hasta que estos cuatro chequeos pasen:

1. **Test de aislamiento** — el tenant A no lee ni escribe registros de B. Generado automáticamente recorriendo el router.
2. **Test de FK cruzado** — crear un registro apuntando a un padre de otra empresa devuelve 400, no 201.
3. **Constraint de base** — intentar insertar la fila cruzada directamente por SQL falla.
4. **Sin `company_id IS NULL`** — consulta de verificación sobre cada tabla migrada.

El punto 3 es el que convierte el aislamiento en una garantía en vez de una convención.

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Migración a la norma INZ-DOC-STD-001 del documento producido el 25/08/2026 antes de la adopción. Contenido sin cambios; se agrega encabezado de control. |
