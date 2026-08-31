---
codigo: INZ-PRJ-P3D-006
titulo: Backlog_y_Tablero_de_Sprint
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-PRJ-P3D-006 · Backlog_y_Tablero_de_Sprint

| | |
|---|---|
| **Código** | `INZ-PRJ-P3D-006` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

> **Herramienta viva.** El tablero se opera en el artefacto publicado, que guarda el estado al mover una tarjeta. Este documento fija las reglas; el tablero muestra la situación. Ante una diferencia, manda el tablero.
>
> Tablero: https://claude.ai/code/artifact/138cbc1e-a66d-4060-aa15-88d6830dbdf4
> Backlog importable: `INZ-PRJ-P3D-006-A01_Backlog_Importable_v1.0.csv`

## 1. Composición

| | Historias | Puntos |
|---|---|---|
| Sprint 1 · semanas 1–2 | 30 | 112 |
| Sprint 2 · semanas 3–4 | 21 | 94 |
| Sprint 3 · semanas 5–6 | 17 | 71 |
| Sprint 4 · semanas 7–8 | 12 | 73 |
| Sprint 5 · semanas 9–10 | 11 | 39 |
| Backlog · después de la semana 10 | 9 | 83 |
| **Total** | **100** | **472** |

### Por área

| Área | Historias | Qué agrupa |
|---|---|---|
| **Seguridad** | 19 | Multiempresa, autenticación, roles, secretos, auditoría, impersonación |
| **Backend** | 25 | Lógica de dominio, API, planes, cobro |
| **Datos** | 13 | Modelos, migraciones, índices, numeración, stock |
| **Frontend** | 14 | Sistema de diseño en código y pantallas |
| **Diseño** | 5 | Identidad, componentes, pantallas, materiales |
| **Infraestructura** | 5 | Entornos, despliegue, copias, monitoreo, integración continua |
| **Calidad** | 5 | Suites de prueba, carga, permisos, límites |
| **Legal** | 8 | Instrumentos de validación, términos, privacidad, fiscal |
| **Gestión** | 6 | Validadores, soporte, apertura, cobro, expediente |

## 2. Estados del tablero

| Columna | Qué significa | Condición para entrar |
|---|---|---|
| **Por hacer** | Comprometida para el sprint | Cumple la definición de preparada (sección 4) |
| **En curso** | Alguien la está haciendo ahora | Tiene responsable y respeta el límite de trabajo en curso |
| **En prueba** | Código terminado, pruebas corriendo, revisado por otra persona | **Desde acá ya destraba a las que dependen de ella** |
| **Desplegado** | En el entorno de prueba con la integración continua en verde | Cumple la definición de terminada (sección 5) |

**Por qué «En prueba» ya destraba.** Esperar al despliegue para liberar a las dependientes serializa el trabajo sin necesidad: cuando el código está completo y revisado, quien depende de él puede empezar. Si después falla la verificación, la dependiente se pausa — es un costo menor que tener a tres personas esperando.

## 3. Correlatividades

Cada historia declara de cuáles depende. El tablero calcula dos cosas a partir de eso:

- **Espera N** — cuántas dependencias todavía no llegaron a «En prueba». Una historia con espera no se toma.
- **↑N** — a cuántas historias destraba, contando la cadena completa. Es el número que ordena la selección.

### Las que más destraban

| Historia | Puntos | Destraba | Por qué |
|---|---|---|---|
| `P3D-005` Modelo base y manager con alcance de empresa | 5 | **51** | Es la base de todo el aislamiento multiempresa |
| `P3D-006` Middleware de empresa activa con contexto de request | 3 | **50** | Fija la empresa activa en cada petición |
| `P3D-007` Serializer base: campo empresa de solo lectura y cla | 5 | **43** | Cierra la escritura cruzada y el campo empresa editable |
| `P3D-008` Conjunto de vistas base con alta y modificación forz | 3 | **42** | Fuerza la empresa en alta y modificación |
| `P3D-031` Modelo de pertenencia usuario-empresa-rol y migració | 5 | **25** | Sin pertenencia no hay roles, ni permisos, ni panel de operador |
| `P3D-026` Primer contacto con el abogado y encargo de instrume | 2 | **20** | Los instrumentos legales bloquean la apertura de la semana 6 |
| `P3D-018` Base de pruebas: pytest, fábricas y escenario de dos | 3 | **14** | Sin base de pruebas no se puede verificar nada |
| `P3D-051` Definir región de alojamiento y política de retenció | 2 | **12** | La región de alojamiento va declarada en los textos legales |

**El patrón que importa.** Las cuatro primeras suman 16 puntos y destraban 51, 50, 43 y 42 historias. Son la base de multiempresa y van encadenadas: `005 → 006 → 007 → 008`. **Hasta que esa cadena no esté en «En prueba», casi todo el resto del proyecto está bloqueado.** Es el primer trabajo del sprint 1 y no admite reordenamiento.

## 4. Definición de preparada

Una historia entra a «Por hacer» cuando:

1. Se entiende qué hay que construir sin preguntarle a quien la escribió.
2. Tiene criterio de aceptación observable.
3. Tiene responsable y estimación.
4. Sus dependencias están declaradas.
5. Si toca modelos, dice cuáles.
6. Si es de diseño, la pantalla está completa con sus estados vacío, de carga y de error.

## 5. Definición de terminada

1. En la rama principal y desplegada en el entorno de prueba.
2. Con pruebas del camino correcto y de al menos dos casos de error.
3. **Si toca un modelo con empresa: con prueba de aislamiento entre empresas.**
4. Si toca un endpoint: con permiso declarado y prueba de autorización.
5. Revisada por otra persona. Lo que toca multiempresa, serializers o permisos, por D1.
6. Integración continua en verde.
7. Si es migración de datos, ensayada sobre copia de la base real.

**Sin el punto 3 no hay historia terminada en los sprints 1 y 2.** Es la regla que impide que la auditoría se repita dentro de un año.

## 6. Cómo se elige, en este orden

1. **Nunca se toma una historia bloqueada.** Disponible = todas sus dependencias en «En prueba» o «Desplegado».
2. **Primero lo que marca un hito.** Son las que fijan las fechas de la semana 6 y la semana 10.
3. **Después lo marcado SEG.** Ninguna cuenta se abre a un tercero con seguridad pendiente.
4. **Entre las que quedan, la que más destraba.** Una de 5 puntos que destraba 51 vale más que tres de 8 que no destraban nada.
5. **A igualdad, la más chica primero.** Cerrar temprano da señal real de velocidad.

### Límite de trabajo en curso
**Dos historias por persona en «En curso».** Una tercera significa que hay algo trabado; conviene destrabarlo antes de empezar otra cosa.

### Qué se corta si no se llega

| Marca | Significado |
|---|---|
| **HITO** | No se mueve. Si no entra, lo que se mueve es la fecha, y se avisa el mismo día que se sabe. |
| **Núcleo** | Condiciona el cierre del sprint. Se mueve solo con decisión registrada en `INZ-CHG-P3D-001`. |
| **Flexible** | Puede pasar al sprint siguiente sin consecuencia sobre los hitos. |

Reparto: 10 de hito, 42 de núcleo, 48 flexibles.

## 7. Capacidad y compromiso

Referencia: **22 puntos por persona y sprint de dos semanas** — un punto es medio día efectivo, ya descontadas ceremonias e interrupciones.

| Sprint | D1 | D2 | D3 | DIS | ADM |
|---|---|---|---|---|---|
| 1 | **31** | **30** | **29** | 11 | 11 |
| 2 | **32** | **26** | **24** | 8 | 4 |
| 3 | **23** | 19 | 19 | 3 | 7 |
| 4 | **24** | **26** | 10 | 0 | 13 |
| 5 | 11 | 11 | 8 | 3 | 6 |

**Los sprints 1 y 2 están comprometidos por encima de la referencia**, entre un 30 y un 45 % en los tres carriles de desarrollo. No es un error de planificación: es la consecuencia de tener diez semanas y un trabajo que, medido con honestidad, pide más.

Qué significa en la práctica:

- Si la velocidad real es la de referencia, **al final del sprint 1 quedan sin cerrar entre 8 y 10 puntos por persona**. Lo que se corre es lo flexible: la migración de calendario, la corrección del conjunto de vistas de contactos, los índices y la paginación pasan al sprint 2.
- **Lo que no se corre** es la cadena `005 → 006 → 007 → 008 → 011`, la configuración y los secretos, y la suite de aislamiento. Sin eso el sprint 1 no cierra y la apertura de la semana 6 se mueve.
- La primera medición real de velocidad se hace al cierre del sprint 1. **A partir de ahí los números de esta tabla se reemplazan por la velocidad medida**, no se discuten.

## 8. Ceremonias

| Cuándo | Qué | Duración |
|---|---|---|
| Lunes de inicio | Planificación: se llena «Por hacer» aplicando las reglas de la sección 6 | 60 min |
| Diario 9:30 | Sincronización: qué me traba, no qué hice | 15 min |
| Miércoles | El diseñador presenta a D3 lo de la semana siguiente | 30 min |
| Viernes de cierre | Demostración y retrospectiva. **Se corre `poc_multitenant.py` y se muestra la salida.** | 45 min |

## 9. Backlog

Historias posteriores a la semana 10. No entran en ningún sprint hasta que se abra el comercial.

| ID | Historia | Área | Quién | Pts | Depende de | Desbl. | Marca |
|---|---|---|---|---|---|---|---|
| `P3D-092` | Agente local para integración con impresoras | Backend | — | 21 | — | 2 | flexible |
| `P3D-093` | Controlador Moonraker con suscripción por websocket | Backend | — | 8 | 092 | — | flexible |
| `P3D-094` | Controlador Bambu por MQTT con lectura de multimaterial | Backend | — | 13 | 092 | — | flexible |
| `P3D-095` | Alta autoservicio y asistente de configuración inicial | Backend | — | 8 | 081 | — | flexible |
| `P3D-096` | Segundo factor de autenticación | Seguridad | — | 5 | 031 | — | SEG |
| `P3D-097` | Rediseño de las pantallas secundarias | Frontend | — | 13 | 064 | — | flexible |
| `P3D-098` | Capa de servicios en producción e inventario | Backend | — | 8 | 052 | — | flexible |
| `P3D-099` | Corregir las 201 advertencias del esquema de la API | Backend | — | 5 | — | — | flexible |
| `P3D-100` | Vincular empleados con cuentas de usuario | Datos | — | 2 | 042 | — | flexible |

---

## 10. Historias por sprint

### Sprint 1 · semanas 1–2 · Crítico y autenticación

**30 historias · 112 puntos**

| ID | Historia | Área | Quién | Pts | Depende de | Desbl. | Marca |
|---|---|---|---|---|---|---|---|
| `P3D-001` | Rotar SECRET_KEY y contraseña de base de datos | Seguridad | D1 | 2 | — | 5 | SEG |
| `P3D-002` | Partir la configuración por entorno y sacar los secretos a variables | Seguridad | D1 | 3 | 001 | 4 | SEG |
| `P3D-003` | DEBUG en falso, hosts permitidos, cabeceras de seguridad y HTTPS forzado | Seguridad | D1 | 2 | 002 | — | SEG |
| `P3D-004` | Activar transacción por request y registro de eventos estructurado | Backend | D1 | 2 | 002 | — | flexible |
| `P3D-005` | Modelo base y manager con alcance de empresa | Datos | D1 | 5 | — | 51 | SEG |
| `P3D-006` | Middleware de empresa activa con contexto de request | Backend | D1 | 3 | 005 | 50 | SEG |
| `P3D-007` | Serializer base: campo empresa de solo lectura y claves foráneas acotadas | Seguridad | D1 | 5 | 006 | 43 | SEG |
| `P3D-008` | Conjunto de vistas base con alta y modificación forzadas a la empresa | Seguridad | D1 | 3 | 007 | 42 | SEG |
| `P3D-009` | Lista negra de tokens, expiración a 30 minutos y cierre de sesión | Seguridad | D1 | 3 | 002 | — | SEG |
| `P3D-010` | Límite de peticiones por ámbito y bloqueo por intentos fallidos | Seguridad | D1 | 3 | 002 | — | SEG |
| `P3D-011` | Migrar contactos comerciales: cierra la fuga total entre empresas | Seguridad | D2 | 3 | 008 | 1 | SEG |
| `P3D-012` | Corregir el conjunto de vistas de personas de contacto (modelo incorrecto) | Backend | D2 | 1 | 011 | — | flexible |
| `P3D-013` | Migrar producción: cola y sus seis derivados con empresa denormalizada | Datos | D2 | 8 | 008 | 2 | SEG |
| `P3D-014` | Migrar pedidos y presupuestos con sus derivados | Datos | D2 | 8 | 008 | 2 | SEG |
| `P3D-015` | Paginación por defecto y serializers de listado livianos | Backend | D2 | 5 | — | — | flexible |
| `P3D-016` | Índices compuestos en los diez modelos de mayor volumen | Datos | D2 | 3 | 013, 014 | 1 | flexible |
| `P3D-017` | Generar y revisar a mano la migración faltante de calendario | Datos | D2 | 2 | — | — | flexible |
| `P3D-018` | Base de pruebas: pytest, fábricas y escenario de dos empresas | Calidad | D3 | 3 | — | 14 | — |
| `P3D-019` | Suite de aislamiento que recorre el router automáticamente | Calidad | D3 | 5 | 018, 008 | 8 | SEG |
| `P3D-020` | Integración continua: pruebas, linter, migraciones y verificación de despliegue | Infraestructura | D3 | 3 | 018 | 12 | — |
| `P3D-021` | Proyecto de front nuevo y cliente de API generado desde el esquema | Frontend | D3 | 5 | — | — | flexible |
| `P3D-022` | Sistema de diseño en código: tokens, tipografía y componentes | Frontend | D3 | 8 | 023 | 9 | flexible |
| `P3D-023` | Identidad visual y librería de componentes | Diseño | DIS | 8 | — | 12 | flexible |
| `P3D-024` | Diseño de ingreso y estructura de navegación | Diseño | DIS | 3 | 023 | 8 | flexible |
| `P3D-025` | Estructura de aplicación: navegación, perfil y selector de empresa | Frontend | D3 | 5 | 022, 024 | 6 | flexible |
| `P3D-026` | Primer contacto con el abogado y encargo de instrumentos | Legal | ADM | 2 | — | 20 | **HITO** |
| `P3D-027` | Redactar el acuerdo de confidencialidad para validadores | Legal | ADM | 3 | 026 | 9 | — |
| `P3D-028` | Redactar el consentimiento de tratamiento de datos | Legal | ADM | 3 | 026 | 9 | — |
| `P3D-029` | Redactar las condiciones del programa de validación | Legal | ADM | 2 | 026 | 9 | — |
| `P3D-030` | Incorporar la copia controlada de la norma al expediente | Gestión | ADM | 1 | — | — | flexible |

### Sprint 2 · semanas 3–4 · Roles, auditoría y migración

**21 historias · 94 puntos**

| ID | Historia | Área | Quién | Pts | Depende de | Desbl. | Marca |
|---|---|---|---|---|---|---|---|
| `P3D-031` | Modelo de pertenencia usuario-empresa-rol y migración desde el vínculo actual | Seguridad | D1 | 5 | 008 | 25 | SEG |
| `P3D-032` | Permisos declarativos aplicados a los más de sesenta conjuntos de vistas | Seguridad | D1 | 8 | 031 | 9 | SEG |
| `P3D-033` | Eliminar las seis vías de acceso por superusuario | Seguridad | D1 | 2 | 031 | — | SEG |
| `P3D-034` | Invitaciones de usuario por correo y gestión de miembros | Backend | D1 | 3 | 031 | — | flexible |
| `P3D-035` | Modelo de auditoría con índices y particionado | Seguridad | D1 | 3 | 006 | 7 | SEG |
| `P3D-036` | Servicio de auditoría con diferencias y enmascarado de datos sensibles | Seguridad | D1 | 3 | 035 | 5 | SEG |
| `P3D-037` | Auditoría automática en los conjuntos de vistas de escritura | Seguridad | D1 | 3 | 036 | 4 | SEG |
| `P3D-038` | Auditoría de acciones de negocio: estados, pagos y ajustes de stock | Seguridad | D1 | 3 | 037 | 3 | SEG |
| `P3D-039` | Señales de autenticación y endpoints de consulta de auditoría | Seguridad | D1 | 2 | 038 | — | SEG |
| `P3D-040` | Migrar inventario y finanzas a la base de empresa | Datos | D2 | 8 | 008 | 7 | SEG |
| `P3D-041` | Migrar clientes, empleados, impresoras, configuración, calendario, archivos y avisos | Datos | D2 | 5 | 008 | 7 | SEG |
| `P3D-042` | Resolver registros sin empresa y volver el campo obligatorio | Datos | D2 | 3 | 040, 041 | 6 | SEG |
| `P3D-043` | Numeración por empresa: consolidar en secuencias y migrar con número heredado | Datos | D2 | 8 | 042 | 3 | flexible |
| `P3D-044` | Traductor de excepciones: error de validación devuelve 400 | Backend | D2 | 2 | — | — | flexible |
| `P3D-045` | Pruebas de permisos por rol para cada conjunto de vistas | Calidad | D3 | 3 | 032 | 8 | SEG |
| `P3D-046` | Pantallas de clientes | Frontend | D3 | 5 | 025 | — | flexible |
| `P3D-047` | Pantallas de presupuestos | Frontend | D3 | 8 | 025 | — | flexible |
| `P3D-048` | Pantallas de pedidos | Frontend | D3 | 8 | 025 | 3 | flexible |
| `P3D-049` | Diseño de producción e inventario | Diseño | DIS | 8 | 024 | 3 | flexible |
| `P3D-050` | Confirmar los talleres validadores y cerrar el listado | Gestión | ADM | 2 | — | 9 | — |
| `P3D-051` | Definir región de alojamiento y política de retención | Infraestructura | ADM | 2 | 026 | 12 | — |

### Sprint 3 · semanas 5–6 · Apertura a validadores

**17 historias · 71 puntos**

| ID | Historia | Área | Quién | Pts | Depende de | Desbl. | Marca |
|---|---|---|---|---|---|---|---|
| `P3D-052` | Máquina de estados de pedido y de producción | Backend | D2 | 8 | 043 | 2 | flexible |
| `P3D-053` | Alinear estados con la documentación y publicar los enumerados en el esquema | Backend | D2 | 3 | 052 | — | flexible |
| `P3D-054` | Bloqueos de concurrencia en pagos y saldos con pruebas | Backend | D2 | 5 | — | 2 | flexible |
| `P3D-055` | Pruebas de carga con volumen sintético realista | Calidad | D2 | 3 | 016 | — | flexible |
| `P3D-056` | Alta de empresa desde el panel de operador | Backend | D1 | 3 | 031 | 10 | — |
| `P3D-057` | Modelos de plan, suscripción y contadores, midiendo sin bloquear | Backend | D1 | 5 | 031 | 11 | — |
| `P3D-058` | Desplegar los entornos de prueba y de producción | Infraestructura | D1 | 5 | 020, 051 | 11 | — |
| `P3D-059` | Copias de seguridad automáticas con restauración probada de verdad | Infraestructura | D1 | 3 | 058 | 8 | **HITO** |
| `P3D-060` | Detección de errores en producción y alertas de caída | Infraestructura | D1 | 2 | 058 | — | flexible |
| `P3D-061` | Archivos con control de acceso y validación de subida | Seguridad | D1 | 5 | 058 | — | SEG |
| `P3D-062` | Pantallas de producción | Frontend | D3 | 8 | 048, 049 | 1 | flexible |
| `P3D-063` | Pantallas de inventario | Frontend | D3 | 8 | 048, 049 | — | flexible |
| `P3D-064` | Sistema visual aplicado a las pantallas que no se rehacen | Frontend | D3 | 3 | 022 | 1 | flexible |
| `P3D-065` | Guía de primeros pasos para los validadores | Diseño | DIS | 3 | 062 | — | flexible |
| `P3D-066` | Firma de confidencialidad y consentimiento con cada validador | Legal | ADM | 3 | 027, 028, 029, 050 | 8 | **HITO** |
| `P3D-067` | Alta de cuentas y sesión de apertura del programa | Gestión | ADM | 2 | 056, 066, 019, 045, 059 | 7 | **HITO** |
| `P3D-068` | Canal de soporte definido y comunicado | Gestión | ADM | 2 | — | — | flexible |

### Sprint 4 · semanas 7–8 · Planes, límites y cobro

**12 historias · 73 puntos**

| ID | Historia | Área | Quién | Pts | Depende de | Desbl. | Marca |
|---|---|---|---|---|---|---|---|
| `P3D-069` | Motor de límites de volumen y de funciones con respuestas accionables | Backend | D1 | 8 | 057 | 8 | — |
| `P3D-070` | Probar los límites con bloqueo activo en entorno de prueba | Calidad | D1 | 3 | 069 | 3 | **HITO** |
| `P3D-071` | Suscripción recurrente y webhooks con firma e idempotencia | Backend | D1 | 8 | 057 | 4 | SEG |
| `P3D-072` | Gestión de impago: aviso, suspensión en solo lectura, sin retener datos | Backend | D1 | 5 | 071 | — | flexible |
| `P3D-073` | Stock incremental con expresiones de base y bloqueos | Datos | D2 | 13 | 054 | 1 | **HITO** |
| `P3D-074` | Exportación completa de los datos de la empresa | Backend | D2 | 5 | 042 | — | flexible |
| `P3D-075` | Corrección sobre el feedback de la validación | Backend | D2 | 8 | 067 | 1 | flexible |
| `P3D-076` | Pantalla de plan y consumo | Frontend | D3 | 5 | 069 | 3 | flexible |
| `P3D-077` | Corrección de front sobre el feedback de la validación | Frontend | D3 | 5 | 067 | — | flexible |
| `P3D-078` | Definir los precios de los tres planes con el consumo medido | Gestión | ADM | 3 | 067 | 3 | — |
| `P3D-079` | Condición fiscal y proveedor de comprobante electrónico | Legal | ADM | 5 | 026 | 1 | **HITO** |
| `P3D-080` | Términos, condiciones y política de privacidad | Legal | ADM | 5 | 026 | 2 | **HITO** |

### Sprint 5 · semanas 9–10 · Apertura comercial

**11 historias · 39 puntos**

| ID | Historia | Área | Quién | Pts | Depende de | Desbl. | Marca |
|---|---|---|---|---|---|---|---|
| `P3D-081` | Activar los límites en producción | Backend | D1 | 3 | 070, 078 | 2 | — |
| `P3D-082` | Panel de operador con impersonación auditada y aviso al titular | Seguridad | D1 | 5 | 038, 056 | 1 | SEG |
| `P3D-083` | Métricas de negocio en el panel de operador | Backend | D1 | 3 | 082 | — | flexible |
| `P3D-084` | Saldos incrementales en finanzas | Datos | D2 | 5 | 073 | — | flexible |
| `P3D-085` | Particionado de la tabla de auditoría | Datos | D2 | 3 | 035 | — | flexible |
| `P3D-086` | Ajuste de rendimiento sobre datos reales | Backend | D2 | 3 | 075 | — | flexible |
| `P3D-087` | Facturación y suscripción en la interfaz | Frontend | D3 | 5 | 076, 071 | 2 | flexible |
| `P3D-088` | Recorrido de alta comercial | Frontend | D3 | 3 | 087 | 1 | flexible |
| `P3D-089` | Materiales de venta: capturas y video de demostración | Diseño | DIS | 3 | 088 | — | flexible |
| `P3D-090` | Publicar los textos legales y registrar la aceptación | Legal | ADM | 3 | 080 | 1 | **HITO** |
| `P3D-091` | Alta y cobro de los primeros clientes | Gestión | ADM | 3 | 081, 090, 079 | — | **HITO** |

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Apertura del backlog: 100 historias derivadas de la auditoría, el módulo SaaS, la auditoría de trazabilidad, el frente legal, el diseño y la infraestructura. |
