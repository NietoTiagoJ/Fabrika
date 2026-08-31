---
codigo: INZ-PROD-P3D-001
titulo: Vision_del_Producto
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-PROD-P3D-001 · Vision_del_Producto

| | |
|---|---|
| **Código** | `INZ-PROD-P3D-001` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

## 1. Problema

Un taller de impresión 3D opera con planillas de cálculo, cuadernos y mensajería. El resultado sistemático es el mismo: **no sabe cuánto le cuesta realmente cada trabajo**. El costo del filamento se estima, las horas de máquina se olvidan, las fallas no se registran, y el precio de venta termina siendo un múltiplo del material más una intuición.

Cuando el taller crece —más de una impresora, más de una persona, más de veinte pedidos por mes— la planilla deja de alcanzar y no hay una escalera intermedia entre eso y un sistema industrial que no está pensado para este rubro.

## 2. A quién

**Usuario principal:** taller o empresa de impresión 3D de entre 1 y 20 personas, con entre 2 y 20 máquinas, que vende trabajos a medida, productos propios o ambos.

**Roles dentro del taller:** el titular, que necesita saber si gana plata; el vendedor, que necesita cotizar rápido y bien; el encargado de producción, que necesita saber qué imprimir y en qué máquina; el operario, que necesita saber qué hacer ahora y registrar lo que pasó.

## 3. Propuesta de valor

**Que el taller sepa cuánto gana en cada trabajo, y por qué.**

No es un sistema de pedidos con un módulo de costos pegado. El modelo de datos está construido alrededor del costeo: cada producción registra material estimado contra material consumido, tiempo estimado contra tiempo real, y el costo de las fallas —que en impresión 3D no son un caso raro sino parte del proceso.

## 4. Principio de diseño

> **Menos métricas bonitas. Más información accionable.**

Cada pantalla responde a una pregunta que alguien se hace de verdad en el taller: qué imprimo ahora, qué máquina está libre, qué material me falta, cuánto me costó este pedido, cuánto me debe este cliente. Lo que no responde a una pregunta operativa no va.

## 5. Qué lo diferencia

| | |
|---|---|
| **Costeo real, no estimado** | El sistema distingue lo que se planificó de lo que efectivamente pasó, y calcula la diferencia |
| **Las fallas se contabilizan** | Material perdido, horas perdidas y costo de oportunidad se registran y suman al costo del trabajo |
| **Recetas de producto** | Un producto tiene una lista de materiales y servicios, y de ahí sale el costo |
| **Producción separada del pedido** | El pedido es comercial; la producción es operativa. No se mezclan. |
| **Trazabilidad completa** | Bitácora de eventos por producción: qué pasó, cuándo y quién |

## 6. Dirección del producto

| Horizonte | Foco |
|---|---|
| **Ahora** | Que el sistema pueda operar varias empresas de forma segura, con roles y trazabilidad |
| **Semana 6** | Validación con talleres reales sobre el circuito completo |
| **Semana 10** | Producto comercializable con planes y cobro |
| **Después** | Integración con impresoras: que las máquinas reporten horas y consumo reales sin carga manual. Es el diferencial competitivo mayor, hoy diferido. |
| **Más adelante** | Operación multisede · reportes avanzados · API pública |

## 7. Lo que el producto no es

- No es un laminador ni reemplaza al software de preparación de impresión.
- No es un sistema contable: convive con la contabilidad, no la sustituye.
- No es una tienda en línea, aunque el catálogo pueda alimentarla.
- No es un sistema industrial genérico adaptado: está construido para este rubro.

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
