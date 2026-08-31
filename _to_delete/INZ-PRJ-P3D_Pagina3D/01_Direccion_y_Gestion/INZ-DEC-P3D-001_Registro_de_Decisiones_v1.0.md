---
codigo: INZ-DEC-P3D-001
titulo: Registro_de_Decisiones
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-DEC-P3D-001 · Registro_de_Decisiones

| | |
|---|---|
| **Código** | `INZ-DEC-P3D-001` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

Decisiones funcionales, técnicas, comerciales y operativas del proyecto, con su contexto, alternativas y consecuencias.

---

### D-001 · Endurecer multiempresa antes de cualquier apertura
**Fecha:** 25/08/2026 · **Tipo:** Técnica · **Estado:** Adoptada · **Responsable:** ADM

**Contexto.** Se comprobó ejecutando el sistema que una empresa lee, escribe y reasigna datos de otra.
**Alternativas.** (a) Abrir a validadores con el riesgo asumido. (b) Corregir antes de abrir cuentas.
**Decisión.** (b). No se abren cuentas a terceros hasta que los seis escenarios de `poc_multitenant.py` fallen.
**Consecuencia.** Las dos primeras semanas se dedican íntegramente a corrección crítica. Ninguna funcionalidad nueva entra en ese período.

---

### D-002 · Corrección estructural, no parche por endpoint
**Fecha:** 25/08/2026 · **Tipo:** Arquitectura · **Estado:** Adoptada · **Responsable:** D1

**Contexto.** El aislamiento entre empresas es una convención reimplementada a mano en 67 `get_queryset()`, en cuatro dialectos distintos.
**Alternativas.** (a) Agregar el filtro faltante en cada vista. (b) Construir un mecanismo: modelo base, manager, middleware, serializer base y Row Level Security.
**Decisión.** (b), más un test que recorre el router automáticamente.
**Consecuencia.** Mayor costo inicial. A cambio, un endpoint nuevo queda protegido por defecto y el problema no reaparece al agregar la aplicación número 22.
**Referencia.** `INZ-ARC-P3D-002` §2.

---

### D-003 · Eliminar `is_superuser` como vía de acceso multiempresa
**Fecha:** 25/08/2026 · **Tipo:** Seguridad · **Estado:** Adoptada · **Responsable:** D1

**Contexto.** Seis vistas devuelven la tabla completa cuando el usuario es superusuario. Es la causa del síntoma reportado.
**Decisión.** Se eliminan las seis ramas. El acceso transversal del operador de la plataforma pasa por impersonación auditada, con motivo obligatorio y notificación al titular de la empresa.
**Consecuencia.** El personal de Inzentia deja de ver datos de clientes sin dejar rastro.

---

### D-004 · Diferir la integración con impresoras
**Fecha:** 25/08/2026 · **Tipo:** Alcance · **Estado:** Adoptada · **Responsable:** ADM

**Contexto.** La integración ocupaba tres sprints del plan original y no es necesaria para validar ni para vender: los talleres hoy ya cargan horas y consumo a mano.
**Alternativas.** (a) Mantenerla en el camino crítico. (b) Diferirla al backlog.
**Decisión.** (b). El documento técnico se conserva completo como backlog.
**Consecuencia.** El costeo real sigue dependiendo de carga manual. Es una limitación conocida y aceptada.
**Excepción.** Se inicia igual el trámite de SDK con Bambu Lab: es un trámite comercial largo y no consume días de desarrollo.
**Referencia.** `INZ-RDM-P3D-001`.

---

### D-005 · Limitar por volumen y por funciones
**Fecha:** 25/08/2026 · **Tipo:** Comercial · **Estado:** Adoptada · **Responsable:** ADM

**Contexto.** Se evaluó limitar solo por volumen (usuarios, impresoras, pedidos) para simplificar la implementación.
**Decisión.** Se limitan **ambos**: volumen y funciones.
**Consecuencia.** Cada vista con función premium consulta el plan. Mayor complejidad, a cambio de una escalera comercial más definida.
**Referencia.** `INZ-COM-P3D-001`.

---

### D-006 · Sin límites durante la validación
**Fecha:** 25/08/2026 · **Tipo:** Comercial · **Estado:** Adoptada · **Responsable:** ADM

**Contexto.** Los talleres validadores son alumnos y su función es ejercitar el sistema completo, no un plan.
**Decisión.** Durante la validación todas las funciones quedan habilitadas y sin tope de volumen. El motor de límites se construye igual, con los planes cargados y los contadores midiendo, pero sin bloquear.
**Consecuencia.** Se obtienen datos de consumo real con los que calibrar los topes antes de fijarlos. Al abrir comercialmente se activa el bloqueo.
**Riesgo.** Si el motor no se prueba con bloqueo activo antes de la semana 10, el primer cliente pago es el primer caso de prueba. Mitigación: activar los límites en un entorno de prueba durante la semana 8.

---

### D-007 · Incorporación de un diseñador
**Fecha:** 25/08/2026 · **Tipo:** Organizativa · **Estado:** Adoptada · **Responsable:** ADM

**Decisión.** Se suma un diseñador. El rediseño del front va en paralelo al backend desde la primera semana.
**Consecuencia.** El diseñador debe ir una semana adelante del desarrollo, con las pantallas completas y sus estados.

---

### D-008 · El diseño existente es el plan de contingencia
**Fecha:** 25/08/2026 · **Tipo:** Alcance · **Estado:** Adoptada · **Responsable:** ADM

**Contexto.** El diseñador es el cuello de botella del cronograma. Ya existe un diseño funcionando.
**Decisión.** Si el diseñador no llega con las pantallas nuevas, se abre a los validadores con el diseño actual. **La fecha no se mueve por diseño.**
**Consecuencia.** El rediseño deja de ser bloqueante y pasa a ser mejora incremental. Elimina el riesgo principal del cronograma.

---

### D-009 · Dos hitos separados: validación y cobro
**Fecha:** 25/08/2026 · **Tipo:** Comercial · **Estado:** Adoptada · **Responsable:** ADM

**Contexto.** Seis semanas son 90 días-desarrollador. El trabajo completo hasta cobrar supera esa capacidad.
**Decisión.** Semana 6: apertura de cuentas a talleres validadores, sin cobro y sin límites. Semana 10: primeros clientes pagos con límites activos.
**Consecuencia.** La fecha de validación se cumple sin comprometer calidad. El cobro se construye con datos de uso real.

---

### D-010 · Confidencialidad y tratamiento de datos antes de abrir cuentas
**Fecha:** 25/08/2026 · **Tipo:** Legal · **Estado:** Adoptada · **Responsable:** ADM

**Contexto.** Los validadores son alumnos que van a cargar datos, propios o de ejercicio, en un sistema de terceros.
**Decisión.** Antes de entregar credenciales se firman: acuerdo de confidencialidad, consentimiento de tratamiento de datos y condiciones de uso del programa de validación.
**Consecuencia.** Los instrumentos deben estar redactados y revisados antes de la semana 5.
**Referencia.** `INZ-LEG-P3D-004`, `11_Legal_y_Contractual/NDA/`.

---

### D-011 · Denormalizar `company` en los doce modelos de riesgo alto
**Fecha:** 25/08/2026 · **Tipo:** Datos · **Estado:** Adoptada · **Responsable:** D2

**Contexto.** 28 de los 80 modelos derivan la empresa de un padre. Doce afectan precio, stock o contabilidad, y dos necesitan dos saltos para llegar a la empresa.
**Alternativas.** (a) Validar solo en el serializer. (b) Denormalizar `company` con verificación contra el padre en la base.
**Decisión.** (b) para los doce de riesgo alto; (a) para los dieciséis restantes.
**Consecuencia.** Duplicación deliberada de un campo, con integridad garantizada por la base. Habilita restricciones por empresa, Row Level Security sin uniones e índices compuestos.
**Referencia.** `INZ-DAT-P3D-002` §2.

---

### D-012 · Adopción de la norma documental corporativa
**Fecha:** 25/08/2026 · **Tipo:** Organizativa · **Estado:** Adoptada · **Responsable:** ADM

**Decisión.** El proyecto adopta `INZ-DOC-STD-001 v1.0`. Se abre el expediente `INZ-PRJ-P3D_Pagina3D` y se migran los documentos producidos antes de la adopción conforme a la sección 11.4 de la norma.
**Consecuencia.** Toda documentación posterior sigue la codificación `INZ-<AREA>-P3D-<NNN>`. La migración se registra en `INZ-DOC-P3D-007`.

---

### D-013 · Libro contable y kardex de solo agregado
**Fecha:** 25/08/2026 · **Tipo:** Datos · **Estado:** Propuesta · **Responsable:** D2

**Contexto.** `FinancialMovement` e `InventoryMovement` se exponen con modificación y borrado habilitados.
**Decisión propuesta.** Ambos pasan a solo agregado: las correcciones se hacen con contra-asiento, no editando ni borrando.
**Estado.** Pendiente de confirmación por ADM, porque cambia la operación diaria de quien carga los movimientos.

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
