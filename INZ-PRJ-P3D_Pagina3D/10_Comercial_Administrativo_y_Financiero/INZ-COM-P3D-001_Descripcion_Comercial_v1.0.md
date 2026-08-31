---
codigo: INZ-COM-P3D-001
titulo: Descripcion_Comercial
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-COM-P3D-001 · Descripcion_Comercial

| | |
|---|---|
| **Código** | `INZ-COM-P3D-001` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

> **Propósito.** Estructura comercial del producto: a quién se le vende, cómo se empaqueta y cómo se limita.
>
> **Vigencia condicionada.** Durante el programa de validación (semanas 6 a 10) **no se aplica ningún límite**: todas las funciones quedan habilitadas y sin tope de volumen, con los contadores midiendo. Ver decisión D-006. Los topes de esta tabla se activan en la apertura comercial y se calibran con el consumo real medido durante la validación.

## 1. Modalidad

Software como servicio, con suscripción mensual o anual por empresa. Sin costo de instalación. Sin permanencia mínima.

## 2. Estrategia de limitación

Se limita **por volumen y por funciones** (decisión D-005).

**Por volumen** —usuarios, impresoras, pedidos, almacenamiento— porque el taller crece de forma natural en esas dimensiones y el plan crece con él sin que haya que venderle nada.

**Por funciones** —reportes avanzados, API pública, anexo de tratamiento de datos— porque son valor para el cliente grande y no le hacen falta al chico. El costo es que cada vista con función premium debe consultar el plan.

## 3. Estructura de planes

### 3.1 Por qué límites y no por funciones

Dos formas de armar planes: limitar **funciones** (el plan chico no tiene finanzas) o limitar **volumen** (el plan chico tiene hasta 3 usuarios y 5 impresoras).

**Recomendación: limitar volumen, no funciones.** Razones:

1. Un taller chico que no puede usar finanzas no ve el valor del sistema y se va. Uno que la usa con 3 usuarios crece y paga más.
2. Limitar funciones multiplica la complejidad del código: cada viewset tiene que preguntar por el plan. Limitar volumen se resuelve en un solo lugar.
3. El taller crece de forma natural en usuarios e impresoras. El plan crece con él sin que haya que venderle nada.

Excepción razonable: reportes avanzados y API pública sí como función premium, porque son valor para el cliente grande y no le hacen falta al chico.

### 3.2 Los tres planes

| | **Taller** | **Estudio** | **Fábrica** |
|---|---|---|---|
| *Para quién* | 1–3 personas, empezando | Taller establecido | Producción seria o multi-sede |
| Usuarios | 3 | 10 | ilimitado |
| Impresoras | 5 | 20 | ilimitado |
| Pedidos/mes | 100 | 500 | ilimitado |
| Almacenamiento | 5 GB | 25 GB | 100 GB |
| Historial | 12 meses | 36 meses | completo |
| Reportes avanzados | — | ✓ | ✓ |
| API pública | — | — | ✓ |
| Anexo de datos | — | — | ✓ |
| Soporte | email, 48 h | email, 24 h | canal directo, 8 h |

### 3.3 Cómo se comportan los límites

| Límite | Comportamiento | Por qué |
|---|---|---|
| Usuarios, impresoras | **Duro.** No se crea el número 4 en el plan Taller. | Es el momento natural de vender el upgrade |
| Pedidos/mes | **Blando al 80%** (aviso), **duro al 100%** | Que un taller no pueda facturar un martes a la tarde es motivo de baja. El aviso al 80% da tiempo. |
| Almacenamiento | Blando al 90%, duro al 100% | |
| Historial | **Filtro, nunca bloqueo.** Los datos siguen ahí y se exportan. | Retener datos es indefendible |
| Suscripción vencida | **Solo lectura.** Nunca se bloquea leer ni exportar. | Igual |

**La regla que sostiene todo esto:** los límites empujan a crecer, no castigan. Un límite que hace perder trabajo genera una baja y una mala reseña, que cuestan más que la diferencia de plan.

### 3.4 Precios — cómo pensarlos

Los define el administrador. Tres referencias para la conversación:

**Piso.** Con USD 350 de infraestructura en el escenario B y 25 clientes, el costo directo es USD 14 por cliente. Un precio sano está entre 5 y 10 veces ese número: el resto paga desarrollo, soporte y margen.

**Techo.** El plan Taller compite contra la planilla de cálculo que el taller usa hoy, que es gratis. Tiene que ser lo bastante barato para que la decisión sea fácil, y lo bastante caro para que el cliente lo tome en serio. Un precio muy bajo atrae clientes que consumen soporte y se van.

**Escalera.** Estudio conviene entre 2,5 y 3 veces Taller. Menos y nadie sube; más y el salto asusta. Fábrica puede ser "a convenir" al principio: los clientes grandes negocian igual, y así no se fija un precio antes de entender el costo de atenderlos.

**Descuento anual.** Dos meses gratis pagando el año. Mejora el flujo de caja y baja la rotación, que en el primer año es lo más valioso.

### 3.5 Qué medir desde el primer cliente

| Indicador | Por qué importa |
|---|---|
| Conversión de prueba a pago | Si es baja, el problema está en el onboarding, no en el precio |
| Rotación mensual | Arriba del 5% mensual, el producto no retiene y crecer no sirve |
| Ingreso promedio por cliente | Dice si la escalera de planes funciona |
| Distribución por plan | Si nadie sube de Taller, los límites están mal calibrados |
| Consultas de soporte por cliente | Predice cuándo hace falta contratar |
| Uso de cada módulo | El módulo que nadie usa se deja de mantener |
| Costo de infraestructura por cliente | Debe bajar al crecer. Si sube, hay un problema de arquitectura. |

**El más revelador es el uso por módulo.** Este sistema tiene 21 módulos. Es muy probable que dos o tres concentren casi todo el uso. Saber cuáles cambia qué se rediseña, qué se documenta y qué se vende.

---

---

## 6. Programa de validación

| | |
|---|---|
| **Participantes** | Talleres validadores, ya identificados. Son alumnos. |
| **Duración** | Desde la semana 6 hasta la apertura comercial |
| **Costo** | Sin cargo |
| **Límites** | **Ninguno.** Todas las funciones habilitadas, sin tope de volumen. |
| **Contadores** | Activos y midiendo, sin bloquear |
| **Qué se obtiene** | Consumo real con el que calibrar los topes · defectos en uso real · fricción en el recorrido de alta · qué módulos se usan y cuáles no |
| **Qué se entrega** | Sistema operativo, guía de primeros pasos, canal de soporte |
| **Qué no se garantiza** | Disponibilidad, ausencia de errores, conservación de datos, continuidad |
| **Instrumentos previos** | Confidencialidad, consentimiento de tratamiento y condiciones del programa, firmados antes de entregar credenciales |

**El dato más valioso que se busca en la validación no son los defectos: es el uso por módulo.** El sistema tiene 21 módulos y es muy probable que dos o tres concentren casi todo el uso. Saber cuáles cambia qué se rediseña, qué se documenta y qué se vende.

## 7. Precios

Se definen en el sprint 4, con el consumo real medido durante la validación. Tres referencias para esa conversación:

**Piso.** Con la infraestructura del escenario de tracción y 25 clientes, el costo directo es de unos USD 14 por cliente. Un precio sano está entre 5 y 10 veces ese número: el resto paga desarrollo, soporte y margen.

**Techo.** El plan de entrada compite contra la planilla de cálculo que el taller usa hoy, que es gratis. Tiene que ser lo bastante barato para que la decisión sea fácil, y lo bastante caro para que el cliente lo tome en serio. Un precio muy bajo atrae clientes que consumen soporte y se van.

**Escalera.** El plan intermedio conviene entre 2,5 y 3 veces el de entrada. Menos y nadie sube; más y el salto asusta. El plan mayor puede ser "a convenir" al principio: los clientes grandes negocian igual, y así no se fija un precio antes de entender el costo de atenderlos.

**Descuento anual.** Dos meses bonificados pagando el año. Mejora el flujo de caja y baja la rotación, que en el primer año es lo más valioso.

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
