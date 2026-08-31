---
codigo: INZ-STA-P3D-001
titulo: Estados_y_Transiciones
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-STA-P3D-001 · Estados_y_Transiciones

| | |
|---|---|
| **Código** | `INZ-STA-P3D-001` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

> **Propósito.** Estados válidos, eventos de cambio, restricciones y responsables de cada transición.
>
> **Advertencia sobre el estado actual.** Ninguna de estas transiciones está implementada. Los estados existen y las acciones específicas validan, pero el `PATCH` genérico del conjunto de vistas las esquiva: hoy se puede pasar de cualquier estado a cualquier otro. **Este documento es la especificación a implementar**, no una descripción de lo que el sistema hace. Ver hallazgo A-08 en `INZ-SEC-P3D-001`.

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

---

## 8. Reglas de implementación

1. El campo `status` pasa a ser de solo lectura en todos los serializers.
2. Las transiciones se ejecutan exclusivamente por acciones nombradas, nunca por modificación directa del campo.
3. La tabla de transiciones válidas se centraliza en un único lugar por modelo y se valida antes de guardar.
4. Toda transición queda registrada en la auditoría con estado anterior, estado nuevo, autor y momento.
5. Las transiciones que exigen motivo —cancelaciones desde un estado avanzado— lo validan como obligatorio.
6. Los enumerados se publican en el esquema de la API para que el frontend no los duplique.
7. Las divergencias entre esta especificación y los estados del código se resuelven **antes** de implementar. Ver hallazgo A-09.

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Emisión inicial. Siete máquinas de estado especificadas a partir de los estados existentes en el código y de las reglas de negocio documentadas. |
