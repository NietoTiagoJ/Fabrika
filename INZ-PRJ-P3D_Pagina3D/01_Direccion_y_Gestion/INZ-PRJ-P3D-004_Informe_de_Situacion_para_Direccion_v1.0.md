---
codigo: INZ-PRJ-P3D-004
titulo: Informe_de_Situacion_para_Direccion
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-PRJ-P3D-004 · Informe_de_Situacion_para_Direccion

| | |
|---|---|
| **Código** | `INZ-PRJ-P3D-004` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

> **Propósito.** Explicar en lenguaje llano en qué estado está el producto, qué riesgo de negocio implica, cuánto cuesta operarlo y qué decisiones dependen de la dirección. No requiere conocimientos técnicos.
>
> **Nota de vigencia.** Los plazos de este informe corresponden al plan de 6 semanas. **El plan vigente es de 10 semanas** con dos hitos: apertura a validadores en la semana 6 y primeros clientes pagos en la semana 10. Ver `INZ-PRJ-P3D-003`. El diagnóstico y el análisis de riesgo se mantienen íntegramente válidos.

## 1. Dónde estamos

El MVP está mucho más completo de lo que suele estar un MVP. Hay 21 módulos funcionando: pedidos, presupuestos, producción con control de calidad, inventario con recetas, finanzas, costos, empleados, calendario, reportes y notificaciones. El modelo de producción —cómo el sistema entiende una cola de trabajo, una falla, una reserva de material— está pensado con criterio de taller real, no de manual. Eso es capital acumulado y no se toca.

El problema no es lo que falta de funcionalidad. Es que **el sistema fue construido para una empresa y se lo quiere vender a muchas.** Y esas dos cosas son técnicamente muy distintas.

### Qué encontramos, en criollo

Hicimos algo más que leer código: levantamos el sistema y lo atacamos como lo haría un cliente curioso. Estos son los resultados reales, no hipótesis:

**1. Una empresa puede ver los datos de otra.** Creamos dos talleres, "A" y "B". Desde una cuenta común del taller A pedimos la lista de contactos comerciales y el sistema devolvió los proveedores del taller B, con nombre, CUIT y teléfono. En un producto donde tus clientes son competidores entre sí, esto es lo peor que puede pasar.

**2. Una empresa puede escribir dentro de la producción de otra.** Desde el taller A insertamos un trabajo dentro de una orden de producción del taller B. El sistema lo aceptó sin objetar.

**3. Una empresa puede mudar sus registros al taller de otra.** Con una sola llamada movimos un registro del taller A a la contabilidad del taller B.

**4. El síntoma que ya habías notado tiene explicación.** Los clientes se comparten entre usuarios porque cualquier cuenta marcada como "superusuario" de Django ve los datos de todas las empresas. Lo comprobamos: un usuario normal del taller A ve solo sus clientes; el mismo usuario con la casilla de superusuario tildada ve también los del taller B. Es un atajo que quedó del desarrollo y hoy es una puerta abierta.

**5. Todos los usuarios pueden todo.** No existe el concepto de rol. El operario que carga las horas de una impresora puede entrar a finanzas, ver la caja, consultar los sueldos de sus compañeros y borrar pedidos. No porque sea malintencionado: porque el sistema no distingue.

**6. La configuración es de desarrollo, no de producción.** La clave maestra del sistema y la contraseña de la base de datos están escritas dentro del código y guardadas en el repositorio. El modo de depuración está encendido: ante cualquier error, el sistema le muestra al usuario el código fuente y las contraseñas. Hay que rotar esas claves, no solo esconderlas: ya están en el historial.

**7. Nadie limita cuántas veces se puede probar una contraseña.** Se pueden intentar millones de contraseñas sin bloqueo, sin CAPTCHA y sin alerta.

**8. Prácticamente no hay pruebas automáticas.** Cinco, sobre 34.000 líneas de código. Es como tener una fábrica sin control de calidad: todo puede estar bien, pero no hay forma de saberlo, y cada cambio es una apuesta.

**9. El sistema no está preparado para volumen.** Ningún listado tiene paginación: pedir la lista de clientes con 570 registros devuelve casi medio megabyte de una sola vez. Y cada vez que se registra un consumo de material, el sistema relee todo el historial de movimientos de ese material para recalcular el stock. Con 50.000 movimientos, eso son 50.000 registros procesados en cada carga. Funciona hoy con pocos datos; se cae solo con el uso.

**10. Las impresoras no están conectadas a nada.** Todo el estado se carga a mano, así que los costos "reales" que el sistema calcula con tanto detalle están alimentados por lo que un operario se acordó de anotar. *Es una limitación conocida y aceptada para esta etapa: la integración quedó diferida y no bloquea la venta, porque hoy los talleres ya trabajan así.*

### Traducción a riesgo de negocio

| Si salís hoy al mercado | Qué pasa |
|---|---|
| Dos clientes competidores en la plataforma | Uno ve la cartera de proveedores del otro. Es motivo de demanda y de cierre del negocio. |
| Un empleado descontento | Accede a sueldos, márgenes y caja de su empleador desde su propio usuario. |
| Un cliente crece a 500 pedidos por mes | El sistema se vuelve lento hasta ser inusable. |
| Un incidente de seguridad | No hay logs, no hay auditoría, no hay forma de saber qué pasó ni qué se llevaron. |
| Un cliente pide sus datos o quiere irse | No hay exportación. |

**Recomendación clara: no vender ni ofrecer pruebas con datos reales hasta terminar la Fase 1 (4 semanas).** No es una precaución exagerada; es la diferencia entre lanzar un producto y lanzar un pasivo.

---

## 2. Cuánto falta

**Seis semanas hasta poder vender.** No hasta abrir el registro al público: hasta poder cobrarle a tres o cinco talleres acompañados de cerca.

Esa distinción es lo que hace que la fecha se pueda cumplir. Seis semanas son 90 días-desarrollador entre los tres, y el trabajo completo —blindaje, backend, SaaS automatizado y front nuevo— suma más de 118. No entra. Lo que sí entra es un producto vendible, con el cobro y el alta hechos a mano para los primeros clientes.

| Semanas | Etapa | Qué se consigue |
|---|---|---|
| **1–2** | Blindaje | Los datos dejan de filtrarse entre empresas. Roles funcionando. Sistema de diseño en código. |
| **3–4** | Auditoría y dominio | Trazabilidad completa. Los 80 modelos migrados. Circuito comercial en el front nuevo. |
| **5–6** | Planes y salida | Límites por plan aplicados, cobro por link de pago, producción e inventario en el front. **Se vende.** |
| 7–10 | Automatización | Cobro recurrente, alta self-service, back-office, refactor de inventario. **Apertura pública.** |

### Lo que en la semana 6 todavía se hace a mano

- **El alta de un cliente.** La hace el administrador. Con menos de diez clientes eso es una ventaja: cada alta es una conversación de venta.
- **El cobro.** Link de pago de Mercado Pago generado a mano y registro manual del pago. La suscripción recurrente automática llega en la semana 7–8.
- **El soporte y la facturación.** Directo, por teléfono o email.

Así arranca la mayoría de los SaaS B2B. No es una concesión: es lo que permite corregir el modelo comercial con clientes reales **antes** de automatizarlo. Automatizar un cobro que todavía no sabés si está bien planteado es trabajo perdido.

### La condición que hace posible la fecha

**Tres a cinco talleres acompañados, no registro abierto.** Con cinco clientes, un problema se resuelve por teléfono en una tarde. Con cincuenta, es una crisis. La apertura pública va en la semana 10.

### Lo que se decidió no hacer ahora

La **integración con impresoras** queda diferida. Era la mitad del plan anterior y no es necesaria para vender: el sistema ya gestiona todo el circuito, con la carga de horas y consumo hecha a mano como hasta ahora. Se retoma después de la apertura pública. Lo único que conviene hacer ya, porque no cuesta días de desarrollo, es **iniciar el trámite de SDK con Bambu Lab**: es largo y que esté en marcha ahorra semanas cuando se retome.

## 3. Decisiones que dependen de vos

Con seis semanas hay mucho menos margen que con veinticuatro. Estas fechas no son sugerencias: pasada esa semana, la decisión frena trabajo del equipo.

| # | Decisión | Semana | Por qué frena |
|---|---|---|---|
| 1 | **Primer contacto con el abogado**: términos, condiciones y política de privacidad | **1** | Sin textos publicados no se puede cobrar. Es el plazo más largo de todos y el que más se subestima. |
| 2 | **Precios de los tres planes** | **2** | Sin precios no se configuran los límites ni el cobro |
| 3 | Región de alojamiento y proveedor de infraestructura | 3 | Hay que declararla en la política de privacidad |
| 4 | Política de retención de datos | 3 | Va en los textos legales |
| 5 | **Condición fiscal y proveedor de factura electrónica** | **4** | No se puede cobrar sin emitir comprobante. El punto de venta electrónico es un trámite con demora. |
| 6 | **Los 3 a 5 talleres del piloto** | **4** | Tienen que estar operando en la semana 6 |
| 7 | Plan de respuesta a incidentes escrito, con contactos | 4 | Improvisarlo durante un incidente es la peor forma de manejarlo |
| 8 | Quién atiende el soporte y con qué compromiso de respuesta | 5 | Es parte de lo que se vende |
| 9 | Iniciar el trámite de SDK con Bambu Lab | 2 | No frena nada ahora, pero es largo. Empezarlo cuesta cero. |

El detalle de cada decisión, con los borradores de política ya redactados, está en `10-POLITICAS-SEGURIDAD-Y-LEGAL.md`.

### Una advertencia sobre el diseñador

El diseñador que se acaba de sumar es el **cuello de botella real** de este plan, no los desarrolladores. La regla es que entregue cada pantalla completa —con sus estados vacío, de carga, de error y con datos— **una semana antes** de que se programe. Una pantalla a medio definir cuesta el doble en código que en diseño, y a este ritmo no hay margen para rehacer.

## 4. Costos de operación

Estimación mensual en dólares, sin sueldos. El análisis completo por escenario de crecimiento está en `11-ESCALAMIENTO-Y-PLANES.md`.

| Etapa | Infraestructura | Ingresos estimados | Margen de infra |
|---|---|---|---|
| **Desarrollo** (semanas 1–6) | USD 80–190/mes | — | — |
| **Piloto** · 5 talleres | USD 80–120/mes | ~USD 250/mes | delgado |
| **Tracción** · 25 talleres | USD 300–450/mes | ~USD 1.400/mes | ~28% |
| **Escala** · 100 talleres | USD 900–1.400/mes | ~USD 6.000/mes | ~18% |

**Punto de equilibrio de infraestructura: alrededor de 8 talleres pagos.**

El gasto que más se posterga y más caro sale no es de infraestructura: **alrededor de los 20 clientes hace falta alguien dedicado a soporte**, aunque sea medio tiempo. El soporte no es algo que el equipo de desarrollo absorba "mientras tanto"; es lo que impide que el equipo avance en cualquier otra cosa.

## 5. Cómo saber si el equipo va bien

No hace falta entender el código. Estos seis indicadores se piden en cada demo quincenal y cuentan la historia completa.

| Indicador | Cómo se ve | Qué esperar |
|---|---|---|
| **Escenarios de la prueba de ataque** | El equipo corre `poc_multitenant.py` y muestra la salida | **Semana 2: los 6 escenarios deben fallar** |
| **Cobertura de pruebas** | Un porcentaje que reporta el sistema de integración continua | Sem 2: 25% · Sem 4: 45% · Sem 6: 60% |
| **Integración continua en verde** | Un tilde verde en cada cambio | Siempre. Un rojo que dura más de un día es una señal de alarma |
| **`check --deploy` sin advertencias** | Un comando que el equipo ejecuta en pantalla | Verde desde la semana 2 |
| **Tareas terminadas vs. comprometidas** | Se cuenta en la demo | > 80% de forma sostenida |
| **Deuda técnica pendiente** | Cantidad de hallazgos de la auditoría sin cerrar | Debe bajar cada sprint, nunca subir |

### Preguntas útiles para la demo quincenal

- *"¿Podés correr la prueba de ataque y mostrarme la salida?"* — es la más importante de todas.
- *"¿Qué quedó afuera de este sprint y por qué?"*
- *"¿Esto tiene pruebas automáticas? ¿Me las mostrás corriendo?"*
- *"Si esto falla el sábado a la noche, ¿cómo nos enteramos?"*
- *"¿Qué decisión mía te está frenando?"*

### Señales de alarma

- Se agrega funcionalidad nueva durante las semanas 1 y 2. **El sprint de blindaje es intocable.**
- La cobertura de pruebas no sube dos sprints seguidos.
- Una tarea aparece "casi lista" en tres sprints consecutivos.
- Alguien propone "eso lo arreglamos después del lanzamiento" sobre un hallazgo crítico.
- El diseñador deja de ir una semana adelante del desarrollo. Es la primera señal de que la fecha se corre.
- Alguien propone volver a meter la integración de impresoras en estas 6 semanas.

---

## 6. Los dos checklists

Son dos momentos distintos con exigencias distintas. Confundirlos es lo que lleva a abrir el registro antes de tiempo.

### Semana 6 — antes de cobrarle al primer taller

Ninguno de estos puntos es opcional, ni siquiera para un piloto de cinco clientes acompañados.

**Seguridad**
- [ ] Los 6 escenarios de `poc_multitenant.py` fallan
- [ ] `SECRET_KEY` y contraseña de base **rotadas** y fuera del código
- [ ] `DEBUG=False` y `check --deploy` sin advertencias
- [ ] Roles funcionando: un operario no ve finanzas ni sueldos
- [ ] Límite de intentos de login activo
- [ ] Auditoría operativa y consultable por el dueño del taller
- [ ] HTTPS forzado en todo el sistema

**Operación**
- [ ] Backups automáticos **con una restauración probada de verdad, al menos una vez**
- [ ] Detección de errores en producción configurada
- [ ] Alertas de caída llegando a un canal que alguien mira
- [ ] Plan de respuesta a incidentes escrito, con responsables y teléfonos

**Comercial y legal**
- [ ] Precios definidos y cargados
- [ ] Términos, condiciones y política de privacidad **publicados y revisados por un abogado**
- [ ] La aceptación queda registrada con fecha, versión e IP
- [ ] Emisión de comprobante fiscal resuelta
- [ ] Cobro por link de pago probado con una tarjeta real
- [ ] Proceso de baja y exportación de datos definido

**Producto**
- [ ] Front nuevo en todo el circuito comercial y de producción
- [ ] Onboarding probado con alguien ajeno al equipo, sin ayuda
- [ ] Límites de plan aplicándose y avisando

### Semana 10 — antes de abrir el registro al público

Todo lo anterior, más:

- [ ] Cobro recurrente automático probado de punta a punta
- [ ] Gestión de impago (dunning) probada, incluida la suspensión en solo lectura
- [ ] Alta self-service funcionando sin intervención del administrador
- [ ] Back-office propio, con impersonación auditada y notificación al cliente
- [ ] Refactor de inventario terminado — es el límite que empeora solo
- [ ] Almacenamiento de archivos en S3
- [ ] Documentación de usuario publicada
- [ ] Feedback del piloto incorporado
- [ ] Decidido quién atiende soporte y con qué compromiso de respuesta

---

## 7. Documentos del proyecto

| Documento | Para quién | De qué trata |
|---|---|---|
| `01-AUDITORIA-BACKEND.md` | Desarrolladores | Los 44 hallazgos con ubicación exacta y cómo corregirlos |
| `02-ARQUITECTURA-SAAS.md` | Desarrolladores | Multi-tenancy, roles, planes, cobro, ciclo de vida del cliente |
| `03-INTEGRACION-IMPRESORAS.md` | Backlog | **Diferido.** Se retoma después de la apertura pública |
| `04-PLAN-FASES-SPRINTS.md` | Todos | Los 3 sprints de 6 semanas, tarea por tarea, con responsable |
| `05-GUIA-ADMINISTRADOR.md` | Administración | Este documento |
| `06-ESTANDARES-EQUIPO.md` | Desarrolladores | Revisión de código, definición de terminado, reglas de multi-tenancy |
| `07-MODELO-DE-DATOS.md` | Desarrolladores | Diagramas de los 80 modelos y de las 7 máquinas de estado |
| `08-MATRIZ-SAAS-POR-MODELO.md` | Desarrolladores | Qué le falta a cada modelo para funcionar en multi-empresa |
| `09-MODULO-AUDITORIA.md` | Desarrolladores | Especificación del módulo de trazabilidad, 6 días de trabajo |
| `10-POLITICAS-SEGURIDAD-Y-LEGAL.md` | Administración | Clasificación de datos, políticas, incidentes, legales, fiscal |
| `11-ESCALAMIENTO-Y-PLANES.md` | Administración | Dónde se rompe el sistema, escenarios de crecimiento, estructura de planes |
| `poc_multitenant.py` | Todos | El programa que demuestra las vulnerabilidades. Se corre en cada demo. |

## 8. Lo esencial en cinco líneas

1. El producto tiene mucho más construido de lo que suele tener un MVP, y eso es una ventaja real.
2. Tiene tres agujeros por los que una empresa ve y modifica los datos de otra. Están comprobados ejecutando el sistema, no son teoría.
3. **Dos semanas de trabajo enfocado los cierran. En esas dos semanas no se agrega nada nuevo.**
4. Seis semanas hasta poder vender a tres o cinco talleres acompañados. Diez hasta abrir el registro al público.
5. La consulta con el abogado y la definición de precios son tuyas, y son lo primero: sin textos publicados no se puede cobrar, y sin precios no se configura nada.

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Migración a la norma. Se agrega nota de vigencia: el plan vigente es INZ-PRJ-P3D-003 de 10 semanas. |
