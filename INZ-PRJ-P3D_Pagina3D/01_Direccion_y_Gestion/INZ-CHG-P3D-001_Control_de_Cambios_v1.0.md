---
codigo: INZ-CHG-P3D-001
titulo: Control_de_Cambios
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-CHG-P3D-001 · Control_de_Cambios

| | |
|---|---|
| **Código** | `INZ-CHG-P3D-001` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

Registra toda solicitud que altere alcance, costo, plazo, arquitectura o condiciones de entrega.

## Cambios registrados

### CHG-001 · Diferir la integración con impresoras
| | |
|---|---|
| **Fecha** | 25/08/2026 |
| **Solicitante** | ADM |
| **Tipo** | Alcance |
| **Descripción** | Retirar la integración con impresoras Bambu Lab y Klipper/Moonraker del camino a la primera venta. |
| **Motivo** | Ocupaba tres sprints y no es necesaria para validar ni para vender. |
| **Impacto en alcance** | Se retiran el agente local, los controladores y la reconciliación con producción. |
| **Impacto en plazo** | Reduce el horizonte de 24 a 10 semanas. |
| **Impacto en costo** | Reduce aproximadamente 40 días-desarrollador. |
| **Riesgo asumido** | El costeo real sigue dependiendo de carga manual. Registrado como L-01. |
| **Estado** | **Aprobado** — decisión D-004 |

### CHG-002 · Incorporación de un diseñador y paralelización del front
| | |
|---|---|
| **Fecha** | 25/08/2026 |
| **Solicitante** | ADM |
| **Tipo** | Organización y plazo |
| **Descripción** | Sumar un diseñador y ejecutar el rediseño en paralelo al backend desde la primera semana. |
| **Impacto en plazo** | Permite comprimir el cronograma sin sacrificar el rediseño. |
| **Riesgo introducido** | El diseñador pasa a ser cuello de botella. Mitigado por CHG-003. |
| **Estado** | **Aprobado** — decisión D-007 |

### CHG-003 · El diseño existente como contingencia
| | |
|---|---|
| **Fecha** | 25/08/2026 |
| **Solicitante** | ADM |
| **Tipo** | Alcance |
| **Descripción** | Si el diseñador no llega con las pantallas nuevas, se abre a validadores con el diseño actual. |
| **Impacto** | El rediseño deja de ser bloqueante y pasa a mejora incremental. Elimina el riesgo principal del cronograma. |
| **Estado** | **Aprobado** — decisión D-008 |

### CHG-004 · Separar validación de comercialización
| | |
|---|---|
| **Fecha** | 25/08/2026 |
| **Solicitante** | ADM |
| **Tipo** | Alcance y plazo |
| **Descripción** | Dos hitos: semana 6 apertura de cuentas a talleres validadores sin cobro ni límites; semana 10 primeros clientes pagos con límites activos. |
| **Motivo** | Seis semanas son 90 días-desarrollador y el trabajo hasta cobrar supera esa capacidad. |
| **Impacto en alcance** | Los límites de plan se construyen midiendo sin bloquear en el sprint 3, y se activan en el sprint 5. |
| **Impacto en plazo** | Horizonte final de 10 semanas. |
| **Estado** | **Aprobado** — decisión D-009 |

### CHG-005 · Limitar por volumen y por funciones
| | |
|---|---|
| **Fecha** | 25/08/2026 |
| **Solicitante** | ADM |
| **Tipo** | Alcance |
| **Descripción** | La propuesta técnica original limitaba solo por volumen. Se incorpora también límite por funciones. |
| **Impacto en alcance** | Cada vista con función premium debe consultar el plan. Aproximadamente 2 días adicionales. |
| **Estado** | **Aprobado** — decisión D-005 |

### CHG-006 · Adopción de la norma documental corporativa
| | |
|---|---|
| **Fecha** | 25/08/2026 |
| **Solicitante** | ADM |
| **Tipo** | Organización |
| **Descripción** | Adoptar `INZ-DOC-STD-001 v1.0` y migrar la documentación producida antes de la adopción. |
| **Impacto** | Recodificación de once documentos y del guion de prueba. Sin impacto en plazo de desarrollo. |
| **Estado** | **Aprobado** — decisión D-012. Ejecución registrada en `INZ-DOC-P3D-007`. |

---

## Solicitudes pendientes de evaluación

| ID | Solicitud | Origen | Estado |
|---|---|---|---|
| — | Ninguna | | |

> **Regla vigente.** El alcance funcional está congelado hasta la semana 10. Todo pedido nuevo surgido de la validación se registra aquí y se evalúa después de esa fecha.

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
