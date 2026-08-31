---
codigo: INZ-RDM-P3D-002
titulo: Roadmap_Tecnico
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-RDM-P3D-002 · Roadmap_Tecnico

| | |
|---|---|
| **Código** | `INZ-RDM-P3D-002` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

> **Propósito.** Dónde se rompe el sistema al crecer, en qué orden, y qué inversión técnica corresponde a cada escala. Ordena refactorizaciones, migraciones, seguridad, infraestructura y deuda técnica.

## 1. Dónde se rompe el sistema, en orden

No se rompe todo junto. Se rompe en un orden previsible, y conviene conocerlo para no invertir en el problema equivocado.

| # | Límite | Aparece cerca de | Síntoma | Solución |
|---|---|---|---|---|
| 1 | **Historial de movimientos de inventario** | ~5.000 movimientos en un ítem | Cargar un consumo tarda segundos. Empeora todos los días. | Stock incremental con `F()`. Semana 7–8. |
| 2 | **Serializers anidados de producción** | ~300 producciones por tenant | El listado de producción tarda y consume mucha memoria | Serializers de listado livianos. Ya está en el sprint A. |
| 3 | **Consultas sin índice** | ~50.000 filas por tabla | Los listados se degradan de golpe | Índices. Ya está en el sprint A. |
| 4 | **Una sola instancia de aplicación** | ~30 tenants activos | Latencia irregular, caídas por picos | Segunda instancia + balanceador |
| 5 | **Recálculo de saldos financieros** | ~20.000 movimientos por cuenta | La caja tarda en abrir | Saldo incremental con bloqueo |
| 6 | **Conexiones a la base** | ~50 tenants | Errores de conexión agotada | PgBouncer |
| 7 | **Almacenamiento de archivos en disco local** | ~50 GB | Se llena el disco y cae todo | S3. Semana 9. |
| 8 | **Base de datos única** | ~200 tenants | Contención de escritura | Réplica de lectura, particionado |
| 9 | **Auditoría** | ~10 millones de filas | Consultas lentas | Particionado mensual. Contemplado en el diseño. |

**Los tres primeros son los que van a aparecer primero y ya están en el plan.** Del cuarto en adelante hay tiempo.

### Los dos que hay que vigilar de cerca

**Inventario (#1).** El recálculo completo del historial en cada movimiento es el único límite que empeora solo, sin que crezca la cantidad de clientes. Un taller con un año de operación llega ahí sin ayuda de nadie. Es la razón por la que el refactor está en la semana 7–8 y no más tarde.

**Producción (#2).** `ProductionQueueSerializer` anida seis relaciones, y `ProductionJobSerializer` anida otras cuatro. Un tenant con historia genera respuestas enormes en un endpoint que cualquier usuario puede golpear en bucle. La paginación mitiga; los serializers de listado resuelven.

---

## 2. Escenarios

Cuatro escenarios de crecimiento con lo que hay que tener listo en cada uno.

### Escenario A — Piloto · 5 talleres · semana 6

| | |
|---|---|
| Volumen | ~50 pedidos/mes por taller, ~15 usuarios totales, <5 GB |
| Infraestructura | 1 instancia chica, PostgreSQL gestionado, Redis chico |
| Costo | USD 80–120/mes |
| Ingresos | ~USD 250/mes |
| **Margen** | Positivo pero delgado. **No es donde se gana plata: es donde se aprende.** |
| Lo que tiene que estar | Multi-tenancy blindado, roles, auditoría, backups probados, legales publicados |
| Lo que puede ser manual | Alta de tenant, cobro, soporte, facturación |
| **Riesgo real** | Que un problema del piloto se resuelva a mano y no se corrija en el código |

### Escenario B — Tracción · 25 talleres · mes 4–6

| | |
|---|---|
| Volumen | ~2.000 pedidos/mes, ~80 usuarios, 30 GB, 500k filas de auditoría/mes |
| Infraestructura | 2 instancias + balanceador, base con réplica, Redis, S3, Sentry |
| Costo | USD 300–450/mes |
| Ingresos | ~USD 1.400/mes |
| **Margen de infraestructura** | ~28%. Ajustado pero sano en esta etapa. |
| Lo que tiene que estar | Cobro automático, dunning, self-service, back-office, stock incremental, S3 |
| **Riesgo real** | El soporte. 25 clientes generan más consultas de las que una persona atiende entre otras tareas. |

Es el escenario donde **el cuello de botella deja de ser técnico y pasa a ser humano.** Conviene tener decidido antes de llegar quién atiende soporte y con qué compromiso de respuesta.

### Escenario C — Escala · 100 talleres · mes 12–18

| | |
|---|---|
| Volumen | ~10.000 pedidos/mes, ~350 usuarios, 150 GB, 5M filas de auditoría/mes |
| Infraestructura | 3–4 instancias, base grande con réplica, PgBouncer, S3 con CDN, monitoreo |
| Costo | USD 900–1.400/mes |
| Ingresos | ~USD 6.000/mes |
| **Margen de infraestructura** | ~18%. Sano. |
| Lo que tiene que estar | Auditoría particionada, saldos incrementales, caché de reportes, entorno de staging permanente, despliegue sin caída |
| **Riesgo real** | La deuda técnica que se dejó pasar en el escenario A. A esta escala, un refactor de inventario ya no se hace "con calma". |

### Escenario D — El cliente grande

Un taller con 20 impresoras y 15 empleados que solo vale por 3 o 4 de los chicos, pero genera el volumen de 20.

| | |
|---|---|
| Volumen | 1.500 pedidos/mes él solo, 200.000 movimientos de inventario/año |
| Problema | Rompe los límites del escenario B **estando solo** |
| Qué exige | Stock incremental **sí o sí**, índices, paginación, y probablemente reportes precalculados |
| Qué exige comercialmente | Anexo de tratamiento de datos, compromiso de disponibilidad, soporte con nombre y apellido |

**Es el escenario más peligroso porque parece una buena noticia.** Un cliente grande temprano puede consumir todo el equipo y dejar el producto sin avanzar. Si aparece antes del mes 6, conviene tomarlo con precio diferenciado y con el alcance de soporte escrito.

---

---

## 4. Cuándo invertir en cada cosa

Para no gastar antes de tiempo ni tarde.

| Cuándo | Qué | Costo aproximado |
|---|---|---|
| Semana 6 (5 clientes) | Backups probados, Sentry, monitoreo básico | Incluido |
| 10 clientes | Segunda instancia, réplica de base | +USD 100/mes |
| 15 clientes | Cobro automático, self-service | 2 semanas de desarrollo |
| 20 clientes | **Alguien dedicado a soporte**, aunque sea medio tiempo | Sueldo |
| 25 clientes | S3, stock incremental, saldos incrementales | 2 semanas de desarrollo |
| 40 clientes | PgBouncer, caché de reportes | 1 semana |
| 60 clientes | Staging permanente, despliegue sin caída | 1 semana |
| 100 clientes | Particionado de auditoría, réplica de lectura, monitoreo por tenant | 2 semanas |

**El renglón de los 20 clientes es el que más se posterga y el que más caro sale.** El soporte no es una tarea que el equipo de desarrollo absorba "mientras tanto": es lo que impide que el equipo avance en cualquier otra cosa.

---

## 5. Tres decisiones estructurales que conviene tomar temprano

**Una base o una por cliente.** Recomendación: **una sola base con `company_id`**, que es lo que ya hay. Una base por cliente da aislamiento perfecto pero multiplica el costo de operación y de migraciones por la cantidad de clientes. Con Row Level Security de PostgreSQL, el aislamiento de una sola base es suficientemente fuerte. Si algún día aparece un cliente que exige base propia, se resuelve para ese caso, no para todos.

**Región de alojamiento.** Alojar en Argentina reduce la latencia y simplifica el discurso de privacidad; alojar en Estados Unidos suele ser más barato y más confiable. **Declararlo en la política de privacidad en cualquier caso.** Si el mercado se limita a Argentina y los clientes preguntan, la región local es un argumento de venta.

**Multi-sede.** El modelo actual asume una empresa, un taller. Un cliente con dos locales hoy no tiene forma de separar stock ni producción por sede. `configuration.WarehouseSetting` existe pero está desconectado del resto. No es necesario resolverlo ahora, pero **conviene no cerrar la puerta**: cuando aparezca, agregar `location` a inventario y producción va a ser mucho más caro si el modelo se endureció sin preverlo.

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
