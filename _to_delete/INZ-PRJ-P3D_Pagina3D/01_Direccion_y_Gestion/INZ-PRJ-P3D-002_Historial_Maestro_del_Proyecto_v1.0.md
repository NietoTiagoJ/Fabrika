---
codigo: INZ-PRJ-P3D-002
titulo: Historial_Maestro_del_Proyecto
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-PRJ-P3D-002 · Historial_Maestro_del_Proyecto

| | |
|---|---|
| **Código** | `INZ-PRJ-P3D-002` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

Reconstrucción cronológica de hechos, hitos y decisiones. Cada entrada referencia su registro fuente.

## 2026 · Antes del expediente

| Fecha | Hecho | Fuente |
|---|---|---|
| ~Jun 2026 | Inicio del desarrollo del MVP. Primer commit del backend. | Repositorio |
| Jun–Ago 2026 | Construcción de las 21 aplicaciones: comercial, producción, inventario, finanzas, costos, empleados, calendario. | Repositorio |
| 14/07/2026 | Entra en vigencia `INZ-DOC-STD-001 v1.0`, la norma documental de Inzentia. Asigna la clave **P3D** a este proyecto. | INZ-DOC-STD-001 §12 |
| Ago 2026 | Se detecta operativamente que los clientes se comparten entre usuarios. Causa identificada más tarde como C-05. | Observación del titular |

## 2026-08-25 · Auditoría y apertura del expediente

| Hecho | Registro |
|---|---|
| Auditoría completa del backend. Lectura de los 80 modelos, serializers, vistas y señales, más ejecución real del sistema con pruebas de concepto de las vulnerabilidades. | `INZ-SEC-P3D-001` |
| Se confirman ejecutando el sistema: lectura cruzada entre empresas, escritura cruzada y reasignación de tenant. | `INZ-TST-P3D-003` |
| Se identifica la causa del síntoma reportado: seis vistas contienen una rama `is_superuser` que devuelve la tabla completa. | `INZ-SEC-P3D-001`, hallazgo C-05 |
| Se registran 44 hallazgos: 9 críticos, 12 altos, 14 medios, 9 bajos. | `INZ-ISS-P3D-001` |
| Primer plan: 24 semanas, 12 sprints, con integración de impresoras. | 99_Historico — plan v1.0 |
| Se difiere la integración con impresoras y se replantea a 6 semanas. | Decisión D-004 |
| Se incorpora un diseñador al equipo. | Decisión D-007 |
| Se define el objetivo definitivo: semana 6 apertura a validadores, semana 10 primeros clientes pagos. | Decisión D-009 |
| Se adopta `INZ-DOC-STD-001 v1.0` y se abre este expediente. | Decisión D-012 |

## Próximos hitos

| Semana | Hito | Verificación |
|---|---|---|
| 2 | Los seis escenarios de la prueba de ataque fallan | `INZ-TST-P3D-003` |
| 4 | Auditoría operativa y los 80 modelos migrados | `INZ-EVD-P3D-001` |
| 6 | **Apertura de cuentas a los talleres validadores** | `INZ-DEL-P3D-002` |
| 8 | Planes, límites y cobro operativos | `INZ-TST-P3D-005` |
| 10 | **Primeros clientes pagos** | `INZ-DEL-P3D-003` |

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
