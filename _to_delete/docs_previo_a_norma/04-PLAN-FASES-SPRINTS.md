# Plan de fases y sprints — Pagina3D

**Versión:** 2.0 · reemplaza la v1.0 del 25/08/2026
**Fecha:** 25/08/2026
**Equipo:** 3 desarrolladores + 1 diseñador + 1 administrador
**Cadencia:** sprints de 2 semanas
**Objetivo:** **poder vender en 6 semanas**

### Qué cambió respecto de la v1.0

| | v1.0 | v2.0 |
|---|---|---|
| Horizonte | 24 semanas | **6 semanas a venta, 10 a apertura pública** |
| Integración de impresoras | Fases 4, sprints 6–8 | **Diferida.** El documento 03 queda como backlog |
| Front | Secuencial, después del backend | **En paralelo desde el día 1**, con diseñador dedicado |
| Auditoría | Una tarea dentro del sprint 2 | **Módulo propio con dev asignado** (documento 09) |
| Equipo | 3 devs + admin | 3 devs + **diseñador** + admin |

---

## 1. La respuesta honesta sobre las 6 semanas

Seis semanas son 90 días-desarrollador entre los tres. El trabajo mínimo para vender sin riesgo suma aproximadamente:

| Bloque | Días-dev |
|---|---|
| Blindaje multi-tenant, roles y seguridad | 43 |
| Backend esencial: paginación, índices, integridad, numeración, estados | 18 |
| Módulo SaaS con cobro automático completo | 17 |
| Rediseño de front completo | 40+ |
| **Total** | **118+** |

No entra. Con 90 días hay que elegir, y la elección correcta no es apurar todo mal: es **separar "poder vender" de "estar automatizado"**.

### Lo que sí entra en 6 semanas

Un producto que se puede vender con acompañamiento: multi-tenancy sólido y verificado, roles funcionando, auditoría completa, front nuevo en todo el circuito comercial, y planes con límites aplicados y cobro por link de Mercado Pago.

### Lo que queda para las semanas 7 a 10

- **Automatización del cobro:** suscripción recurrente, webhooks, gestión de impago. Para los primeros clientes el alta la hace el administrador y el cobro sale por link de pago. Así arranca la mayoría de los SaaS B2B, y no es una concesión: es lo que permite corregir el modelo comercial con clientes reales antes de automatizarlo.
- **Alta self-service.** Hasta entonces el administrador crea el tenant. Con menos de diez clientes, el alta manual es además una oportunidad de venta.
- **Back-office propio.** Se usa el admin de Django, restringido por IP.
- **Rediseño de las pantallas secundarias** —finanzas, costos, empleados, calendario, reportes— que heredan el nuevo sistema visual sin ser reconstruidas.
- **Refactor de stock incremental** y la migración de numeración histórica.

### La condición

Vender a **3 a 5 talleres acompañados**, no abrir el registro público. Con cinco clientes, un problema se resuelve por teléfono. Con cincuenta, se convierte en una crisis. La apertura pública va en la semana 10, con el cobro ya automatizado.

---

## 2. Equipo

| | Rol | Dominio | Responde por |
|---|---|---|---|
| **D1** | Plataforma | Tenancy, roles, seguridad, auditoría, planes y límites | Que ningún dato cruce entre empresas |
| **D2** | Dominio | Migración de los 80 modelos, integridad, rendimiento, estados, numeración | Que los números del sistema sean correctos |
| **D3** | Front | Sistema de diseño en código, pantallas, cliente de API | Que lo que ve el cliente esté terminado |
| **DIS** | Diseño | Identidad visual, componentes, pantallas, onboarding | Ir una semana adelante de D3, siempre |
| **ADM** | Administración | Precios, legal, políticas, clientes piloto | Que nadie se frene esperando una decisión |

**La regla del diseñador:** entrega la pantalla completa —estados vacío, carga, error y con datos— antes de que D3 la programe. Una pantalla a medio definir cuesta el doble en código que en Figma.

### Ceremonias

| Cuándo | Qué | Duración |
|---|---|---|
| Lunes | Planificación | 60 min |
| Diario 9:30 | Sincronización | 15 min |
| Miércoles | DIS presenta a D3 lo de la semana siguiente | 30 min |
| Viernes | Demo + retrospectiva | 45 min |

---

## 3. Mapa de las 6 semanas

```
        SEM 1     SEM 2     SEM 3     SEM 4     SEM 5     SEM 6
D1    ├─ tenancy + roles ─┤├─ auditoría + auth ┤├─ planes + cobro ─┤
D2    ├─ migración modelos ──────────┤├─ numeración + estados ────┤
D3    ├─ design system ──┤├─ pedidos · clientes ┤├─ producción · stock ┤
DIS   ├ identidad ┤├ comercial ┤├ producción ┤├ config · plan ┤├ ajustes ┤
ADM   ├ precios · legal ─────────┤├ talleres piloto ─┤├ onboarding ─┤
                                                              ▲
                                                    Semana 6: se vende
```

---

## SPRINT A · Semanas 1–2 — Blindaje

> **En este sprint no entra ninguna funcionalidad nueva de negocio.** Es la única regla del plan sin excepciones.

### D1 · Plataforma

| Tarea | Ref. | Días |
|---|---|---|
| Settings partidos, secretos por entorno, **rotar `SECRET_KEY` y contraseña de base**, `DEBUG=False`, cabeceras de seguridad, `ATOMIC_REQUESTS`, logging | C-07 | 2 |
| `TenantScopedModel` + `TenantManager` + `TenantMiddleware` con contexto de request extendido | C-04 | 3 |
| `TenantScopedSerializer` + `TenantViewSetMixin` — cierra la escritura cruzada y el campo `company` editable | C-02, C-03 | 3 |
| `Membership` + roles + migración desde `User.company` + selector de empresa | C-06 | 2 |

### D2 · Dominio

| Tarea | Ref. | Días |
|---|---|---|
| Bloque 2: `commercial_contacts` — es la fuga total confirmada | C-01 | 1 |
| Bloque 3: producción — `ProductionQueue` + los 6 derivados, con `company` denormalizado y CHECK | C-02 | 3 |
| Bloque 4: comercial — `Order`, `OrderItem`, `OrderExtra`, `OrderPayment`, `Quote`, `QuoteExtra` | C-04 | 3 |
| Paginación por defecto + serializers de listado livianos | A-01 | 2 |
| Índices compuestos en los 10 modelos de la sección 8 del documento 07 | A-06 | 1 |

### D3 · Front

| Tarea | Días |
|---|---|
| Proyecto nuevo, cliente de API generado desde el schema OpenAPI, autenticación, manejo de errores | 3 |
| Sistema de diseño en código: tokens, tipografía, botones, formularios, tablas, drawers, estados vacíos | 4 |
| Shell de aplicación: navegación, selector de empresa, perfil, notificaciones | 3 |

### DIS · Diseño

Identidad visual y sistema de componentes. Pantallas de login y onboarding. Layout general. Al final de la semana 2, entregadas las pantallas de **clientes, presupuestos y pedidos**.

### ADM

Precios de los tres planes. Contacto con abogado por términos, condiciones y política de privacidad. Definición de la política de retención de datos.

**Criterio de cierre del sprint A:** `poc_multitenant.py` falla en C-01, C-02, C-03 y C-05. El CI corre en cada PR. El sistema de diseño está en código.

---

## SPRINT B · Semanas 3–4 — Auditoría, dominio y circuito comercial

### D1 · Plataforma

| Tarea | Ref. | Días |
|---|---|---|
| **Módulo de auditoría completo** (documento 09) | C-06 | 6 |
| Blacklist de JWT, access token a 30 min, logout, throttling por scope, bloqueo por fallos | C-08, C-09 | 2 |
| `HasRolePermission` declarativo aplicado a los 60+ viewsets | C-06 | 2 |

### D2 · Dominio

| Tarea | Ref. | Días |
|---|---|---|
| Bloques 5 y 6: inventario y finanzas | C-04 | 4 |
| Bloque 7: clientes, empleados, impresoras, configuración, calendario, archivos, notificaciones | C-04 | 2 |
| Numeración per-tenant: consolidar en `sequencing`, `(company, order_number)`, migración con `legacy_number` | A-07 | 3 |
| Handler de excepciones: `ValidationError` de Django a 400 | A-03 | 1 |

### D3 · Front

Clientes, presupuestos y pedidos, completos: listado, detalle, alta, edición, acciones de estado. Es el circuito que el cliente ve primero en una demo.

### DIS · Diseño

Pantallas de **producción e inventario**. Al cierre, las de **configuración y plan/facturación**.

### ADM

Cerrar los 3 a 5 talleres del piloto. Checklist legal. Política de seguridad de datos (documento 10).

**Criterio de cierre del sprint B:** los 80 modelos migrados, sin `company_id IS NULL`. Auditoría registrando los 14 eventos. Circuito comercial navegable en el front nuevo.

---

## SPRINT C · Semanas 5–6 — Planes, cobro y salida

### D1 · Plataforma

| Tarea | Días |
|---|---|
| `Plan`, `Subscription`, `UsageCounter`, `Invoice` + `PlanLimitEnforcer` con las respuestas 402 | 4 |
| Aplicación de los 6 límites en los puntos de creación (documento 08, sección 4) | 2 |
| Cobro por link de Mercado Pago + registro manual de pago + pantalla de plan y consumo | 3 |
| Alta de tenant desde el back-office (admin de Django restringido por IP) | 1 |

### D2 · Dominio

| Tarea | Ref. | Días |
|---|---|---|
| Máquina de estados de `Order` y `ProductionQueue`: transiciones centralizadas, `status` read-only | A-08 | 4 |
| Alinear estados con `AGENTS.md` y publicar los enums en el schema | A-09 | 1 |
| `select_for_update` en pagos y saldos + tests de concurrencia | A-04 | 2 |
| Pruebas de carga con datos sintéticos de volumen realista + corrección de lo que aparezca | A-06 | 3 |

### D3 · Front

Producción e inventario. Pantalla de plan y consumo. Configuración. Sistema visual aplicado globalmente para que las pantallas que no se rehicieron —finanzas, costos, empleados, calendario, reportes— hereden la identidad nueva.

### DIS · Diseño

Ajustes sobre lo implementado. Materiales de venta: capturas, video corto de demo, landing.

### ADM

Onboarding de los primeros talleres. Cobro del primer cliente.

**Criterio de cierre del sprint C — y del plan:**

- [ ] Los 6 escenarios de `poc_multitenant.py` fallan
- [ ] `manage.py check --deploy` sin advertencias
- [ ] Un operario no accede a finanzas ni a sueldos
- [ ] Auditoría operativa y consultable por el owner
- [ ] Los límites de plan se aplican y avisan
- [ ] Backups automáticos **con una restauración probada de verdad**
- [ ] Términos, condiciones y política de privacidad publicados
- [ ] Un taller real operando y pagando

---

## 4. Semanas 7 a 10 — De vendible a escalable

No es "la fase que quedó afuera". Es la que se hace **con clientes reales usando el sistema**, que es cuando se entiende qué automatizar.

| Semana | Contenido |
|---|---|
| 7–8 | Suscripción recurrente en Mercado Pago, webhooks con firma e idempotencia, gestión de impago, facturación fiscal |
| 7–8 | Refactor de stock incremental con `F()` y bloqueos — el que más riesgo tiene, se hace con calma y con tests |
| 9 | Alta self-service, asistente de configuración inicial, exportación de datos |
| 9–10 | Back-office propio, impersonación auditada, métricas de negocio |
| 9–10 | Rediseño de las pantallas secundarias |
| 10 | **Apertura pública** |

---

## 5. Riesgos de este plan

Un plan de 6 semanas tiene menos margen que uno de 24. Estos son los puntos donde puede romperse.

| Riesgo | Prob. | Impacto | Mitigación |
|---|---|---|---|
| **El diseñador no llega a ir una semana adelante de D3** | Alta | Alto | Es el cuello de botella real. Priorizar el circuito comercial y aceptar que las pantallas secundarias solo hereden el sistema visual. |
| La migración de los 80 modelos se extiende | Media | Alto | Está ordenada por dependencia (documento 08, sección 5). Si se atrasa, se corta en el bloque 7: los modelos de bajo riesgo pueden ir en la semana 7. |
| Aparece funcionalidad nueva durante el sprint A | Alta | Alto | Regla explícita. La sostiene el administrador, no el equipo. |
| La migración de numeración corrompe datos | Media | Alto | `legacy_number`, ensayo en copia de la base real, backup verificado antes |
| El cobro manual no escala más allá de 5 clientes | Alta | Medio | Es esperado y está contemplado: por eso la apertura pública es en la semana 10, no en la 6 |
| Los tres devs se pisan en los mismos archivos | Media | Medio | D1 en `core/`, D2 en las apps de dominio, D3 en el repo de front. Ramas cortas, integración diaria. |
| Un taller piloto reporta un problema de datos en la semana 6 | Media | Alto | Auditoría y logs ya operativos desde la semana 4: se puede investigar en vez de adivinar |

---

## 6. Definición de terminado

1. En `main` y desplegado en staging.
2. Con tests del camino feliz y de al menos dos casos de error.
3. **Si toca un modelo con `company`: con test de aislamiento entre tenants.**
4. Si toca un endpoint: con permiso declarado y test de autorización.
5. Revisado por otro desarrollador. Los PR de tenancy, serializers o permisos, por D1.
6. CI en verde: tests, ruff, `makemigrations --check`, `check --deploy`.
7. Si es migración de datos, ensayada sobre copia de la base real.

Sin el punto 3, ninguna tarea de los sprints A y B se considera terminada.
