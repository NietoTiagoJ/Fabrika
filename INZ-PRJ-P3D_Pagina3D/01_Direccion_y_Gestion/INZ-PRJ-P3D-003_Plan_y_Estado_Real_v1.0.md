---
codigo: INZ-PRJ-P3D-003
titulo: Plan_y_Estado_Real
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-PRJ-P3D-003 · Plan_y_Estado_Real

| | |
|---|---|
| **Código** | `INZ-PRJ-P3D-003` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

> Este documento separa lo planificado de lo realmente ejecutado. Se actualiza al cierre de cada sprint. Reemplaza a los planes de 24 y de 6 semanas, conservados en `99_Historico_y_Descartado/`.

## 1. Objetivo y hitos

| Hito | Semana | Qué significa |
|---|---|---|
| **H1 · Deja de filtrar datos** | 2 | Los seis escenarios de la prueba de ataque fallan. El sistema puede mostrarse sin riesgo. |
| **H2 · Trazable y con roles** | 4 | Auditoría operativa, roles aplicados, los 80 modelos migrados. |
| **H3 · Apertura a validadores** | **6** | Se abren cuentas a los talleres validadores. Sin cobro, sin límites, todas las funciones habilitadas. |
| **H4 · Cobrable** | 8 | Planes, límites y cobro construidos y probados en entorno de prueba. |
| **H5 · Primeros clientes pagos** | **10** | Límites activos, legales publicados, cobro real. |

## 2. Equipo y carriles

| | Rol | Responde por |
|---|---|---|
| **D1** | Plataforma | Multiempresa, autenticación, roles, auditoría, planes y límites |
| **D2** | Dominio | Los 80 modelos, integridad, rendimiento, estados, numeración |
| **D3** | Frontend | Sistema de diseño en código, pantallas, cliente de API |
| **DIS** | Diseño | Pantallas completas, una semana adelante de D3 |
| **ADM** | Administración | Precios, legal, fiscal, validadores, soporte |

**Regla de contingencia (D-008).** Si DIS no llega con las pantallas, se abre a los validadores con el diseño actual. **La fecha no se mueve por diseño.**

## 3. Mapa

```
      SEM 1    SEM 2    SEM 3    SEM 4    SEM 5    SEM 6    SEM 7    SEM 8    SEM 9   SEM 10
D1   ├ crítico + auth ─┤├ roles + auditoría ┤├ soporte apertura ┤├ planes + límites ┤├ cobro ┤
D2   ├ tenancy modelos ────────────┤├ numeración + estados ─┤├ rendimiento ┤├ ajustes ┤
D3   ├ design system ──┤├ circuito comercial ┤├ producción/stock ┤├ feedback ┤├ plan/facturación ┤
DIS  ├ identidad ┤├ comercial ┤├ producción ┤├ config ┤├ ajustes sobre feedback ────────┤
ADM  ├ legal validación ──────┤├ alta validadores ┤├ precios + fiscal ┤├ legal comercial ┤
                                          ▲                                        ▲
                                    H3 validadores                          H5 clientes pagos
```

---

## SPRINT 1 · Semanas 1–2 — Crítico y autenticación

> **No entra ninguna funcionalidad nueva.** Única regla del plan sin excepciones.

### D1 — Plataforma

| Tarea | Ref. | Días |
|---|---|---|
| Configuración partida por entorno, secretos fuera del código, **rotación de `SECRET_KEY` y contraseña de base**, `DEBUG=False`, cabeceras de seguridad, `ATOMIC_REQUESTS`, registro de eventos | C-07 | 2 |
| `TenantScopedModel` + `TenantManager` + middleware con contexto de petición extendido | C-04 | 3 |
| `TenantScopedSerializer` + `TenantViewSetMixin` — cierra la escritura cruzada y el campo `company` editable | C-02, C-03 | 3 |
| **Autenticación:** lista negra de tokens, expiración a 30 min, cierre de sesión, limitación de intentos, bloqueo progresivo | C-08, C-09 | 2 |

### D2 — Dominio

| Tarea | Ref. | Días |
|---|---|---|
| Bloque 2: `commercial_contacts` — la fuga total confirmada | C-01 | 1 |
| Bloque 3: producción — cola y los seis derivados, con `company` denormalizado | C-02, D-011 | 3 |
| Bloque 4: comercial — pedidos, ítems, extras, pagos, presupuestos | C-04 | 3 |
| Paginación por defecto y serializers de listado livianos | A-01 | 2 |
| Índices compuestos en los diez modelos de mayor volumen | A-06 | 1 |

### D3 — Frontend
Proyecto nuevo, cliente de API generado desde el esquema, autenticación, manejo de errores (3 d). Sistema de diseño en código (4 d). Estructura de navegación y selector de empresa (3 d).

### DIS — Diseño
Identidad y componentes. Ingreso y alta. Al cierre: pantallas de clientes, presupuestos y pedidos.

### ADM
Contacto con el abogado. Redacción de acuerdo de confidencialidad, consentimiento de tratamiento de datos y condiciones del programa de validación.

**Cierre del sprint:** los seis escenarios de `poc_multitenant.py` fallan · integración continua en verde · `check --deploy` sin advertencias.

---

## SPRINT 2 · Semanas 3–4 — Roles, auditoría y migración

### D1 — Plataforma

| Tarea | Ref. | Días |
|---|---|---|
| `Membership` + roles + migración desde `User.company` + selector de empresa | C-06 | 3 |
| `HasRolePermission` declarativo aplicado a los más de 60 conjuntos de vistas | C-06 | 3 |
| **Módulo de auditoría completo** | C-06 | 4 |

### D2 — Dominio

| Tarea | Ref. | Días |
|---|---|---|
| Bloques 5 y 6: inventario y finanzas | C-04 | 4 |
| Bloque 7: clientes, empleados, impresoras, configuración, calendario, archivos, notificaciones | C-04 | 2 |
| Numeración por empresa: consolidar en `sequencing`, restricción `(company, order_number)`, migración con `legacy_number` | A-07 | 3 |
| Traductor de excepciones: error de validación de Django a respuesta 400 | A-03 | 1 |

### D3 — Frontend
Clientes, presupuestos y pedidos completos: listado, detalle, alta, edición y acciones de estado.

### DIS — Diseño
Producción e inventario. Al cierre: configuración.

### ADM
Instrumentos legales de validación revisados. Confirmación de los talleres validadores y de sus datos de contacto.

**Cierre del sprint:** los 80 modelos migrados, sin registros con empresa nula · auditoría registrando los catorce eventos obligatorios · roles verificados por prueba automática.

---

## SPRINT 3 · Semanas 5–6 — Apertura a validadores

### D1 — Plataforma

| Tarea | Días |
|---|---|
| Alta de empresa desde el panel de operador, con datos iniciales y usuario titular | 2 |
| Invitaciones de usuario por correo y gestión de miembros | 2 |
| Modelos `Plan`, `Subscription`, `UsageCounter` — **con contadores midiendo y sin bloquear** (D-006) | 3 |
| Copia de seguridad automática y **prueba real de restauración** | 1 |
| Detección de errores en producción y alertas | 1 |

### D2 — Dominio

| Tarea | Ref. | Días |
|---|---|---|
| Máquina de estados de pedido y producción: transiciones centralizadas, estado de solo lectura | A-08 | 4 |
| Alinear estados con la especificación funcional y publicar los enumerados en el esquema | A-09 | 1 |
| Bloqueos en pagos y saldos, con pruebas de concurrencia | A-04 | 2 |
| Pruebas de carga con volumen sintético realista | A-06 | 2 |

### D3 — Frontend
Producción e inventario. Sistema visual aplicado globalmente para que las pantallas no rehechas hereden la identidad.

### DIS — Diseño
Ajustes sobre lo implementado. Guía de primeros pasos para los validadores.

### ADM
Firma de confidencialidad y consentimiento con cada validador. Alta de las cuentas. Sesión de apertura.

**H3 · Cierre del sprint — condiciones para abrir cuentas:**

- [ ] Los seis escenarios de la prueba de ataque fallan
- [ ] Un operario no accede a finanzas ni a sueldos
- [ ] Auditoría operativa y consultable
- [ ] Copia de seguridad restaurada con éxito al menos una vez
- [ ] Confidencialidad y consentimiento firmados por cada validador
- [ ] Condiciones del programa de validación aceptadas y registradas
- [ ] Canal de soporte definido y comunicado

---

## SPRINT 4 · Semanas 7–8 — Planes, límites y cobro

### D1 — Plataforma

| Tarea | Días |
|---|---|
| `PlanLimitEnforcer`: límites de volumen y de funciones, con respuestas accionables | 4 |
| Suscripción recurrente en la pasarela + webhooks con firma e idempotencia | 4 |
| Gestión de impago: aviso, suspensión en solo lectura, sin retener datos | 2 |

### D2 — Dominio

| Tarea | Ref. | Días |
|---|---|---|
| **Refactor de stock incremental** con expresiones de base y bloqueos | A-02 | 4 |
| Corrección de lo que aparezca en la validación | — | 4 |
| Exportación de datos de la empresa | — | 2 |

### D3 — Frontend
Corrección sobre el feedback de los validadores. Pantalla de plan y consumo.

### ADM
Precios definitivos, calibrados con el consumo real medido durante la validación. Condición fiscal y proveedor de comprobante electrónico.

**Cierre del sprint:** límites probados **con bloqueo activo en entorno de prueba** · cobro probado de punta a punta con una tarjeta real.

---

## SPRINT 5 · Semanas 9–10 — Apertura comercial

| Carril | Contenido |
|---|---|
| **D1** | Activación de límites en producción · panel de operador con impersonación auditada · métricas de negocio |
| **D2** | Rendimiento sobre datos reales · saldos incrementales · particionado de auditoría |
| **D3** | Facturación y suscripción en la interfaz · onboarding comercial |
| **DIS** | Materiales de venta: capturas, video de demostración |
| **ADM** | Términos, condiciones y privacidad publicados · alta y cobro de los primeros clientes |

**H5 · Condiciones para cobrar:** ver la lista completa en `INZ-PRJ-P3D-003`, sección 5.

---

## 4. Estado real

> Se completa al cierre de cada sprint. Lo planificado no se presenta como ejecutado.

| Sprint | Comprometido | Ejecutado | Pendiente | Bloqueado | Observaciones |
|---|---|---|---|---|---|
| 1 | — | — | — | — | No iniciado |
| 2 | — | — | — | — | No iniciado |
| 3 | — | — | — | — | No iniciado |
| 4 | — | — | — | — | No iniciado |
| 5 | — | — | — | — | No iniciado |

**Siguiente paso:** iniciar el sprint 1. Tarea de arranque: rotación de `SECRET_KEY` y de la contraseña de base de datos.

## 5. Condiciones de cierre por hito

### H3 — Apertura a validadores (semana 6)
Ver la lista del sprint 3.

### H5 — Primeros clientes pagos (semana 10)

**Seguridad y operación**
- [ ] Todo lo exigido en H3, verificado nuevamente
- [ ] Límites de volumen y de funciones activos y probados
- [ ] Impersonación auditada, con notificación al titular
- [ ] Restauración de copia de seguridad probada por segunda vez

**Comercial y legal**
- [ ] Precios cargados, calibrados con el consumo medido en la validación
- [ ] Términos, condiciones y política de privacidad publicados y revisados por abogado
- [ ] Aceptación registrada con fecha, versión y dirección de origen
- [ ] Emisión de comprobante fiscal resuelta
- [ ] Cobro recurrente probado de punta a punta
- [ ] Gestión de impago probada
- [ ] Exportación y baja de cliente funcionando

**Producto**
- [ ] Feedback de la validación incorporado o registrado como deuda aceptada
- [ ] Manual de usuario publicado
- [ ] Canal y compromiso de soporte definidos

## 6. Definición de terminado

1. En la rama principal y desplegado en el entorno de prueba.
2. Con pruebas del camino correcto y de al menos dos casos de error.
3. **Si toca un modelo con `company`: con prueba de aislamiento entre empresas.**
4. Si toca un endpoint: con permiso declarado y prueba de autorización.
5. Revisado por otro desarrollador. Lo que toca multiempresa, serializers o permisos, por D1.
6. Integración continua en verde.
7. Si es migración de datos, ensayada sobre copia de la base real.

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Plan de 10 semanas: apertura a validadores en la semana 6 y primeros clientes pagos en la semana 10. Reemplaza a los planes de 24 y 6 semanas, trasladados a 99_Historico_y_Descartado. |
