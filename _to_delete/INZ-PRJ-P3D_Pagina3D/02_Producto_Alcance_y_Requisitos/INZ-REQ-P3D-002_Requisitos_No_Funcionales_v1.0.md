---
codigo: INZ-REQ-P3D-002
titulo: Requisitos_No_Funcionales
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-REQ-P3D-002 · Requisitos_No_Funcionales

| | |
|---|---|
| **Código** | `INZ-REQ-P3D-002` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

Los requisitos funcionales del producto ya construido se documentan en `INZ-FUN-P3D-001`. Este documento define lo que el sistema debe cumplir **como servicio multiempresa**, que es donde está el trabajo de este proyecto.

## RNF-01 · Aislamiento entre empresas

| | |
|---|---|
| **Requisito** | Ningún usuario puede leer, crear, modificar ni eliminar datos de una empresa a la que no pertenece, por ninguna vía. |
| **Verificación** | La suite recorre automáticamente los 269 endpoints. Para cada uno intenta lectura y escritura cruzada entre dos empresas. |
| **Criterio de cumplimiento** | Cero accesos exitosos. La prueba corre en cada integración y bloquea la incorporación de código. |
| **Estado** | **No cumplido.** Tres vías confirmadas. Ver `INZ-TST-P3D-003`. |

## RNF-02 · Mínimo privilegio

| | |
|---|---|
| **Requisito** | Cada rol accede únicamente a lo que su función necesita. Un operario no accede a finanzas, costos ni datos de empleados. |
| **Verificación** | Prueba automática por rol y por endpoint. Toda acción declara su permiso. |
| **Criterio** | Ninguna acción sin permiso declarado. |
| **Estado** | **No cumplido.** No existe modelo de roles. |

## RNF-03 · Trazabilidad

| | |
|---|---|
| **Requisito** | Toda operación sensible queda registrada de forma inmutable, con autor, momento, origen y valores anterior y nuevo. |
| **Alcance** | Catorce clases de evento definidas en `INZ-SEC-P3D-001`. |
| **Criterio** | Ante un reclamo, se puede reconstruir qué pasó con cualquier registro. El registro no se puede modificar ni borrar por ninguna vía. |
| **Estado** | **No cumplido.** Existe bitácora parcial solo en producción y pedidos. |

## RNF-04 · Rendimiento

| Operación | Objetivo | Condición |
|---|---|---|
| Listado paginado | < 300 ms | 100.000 registros en la tabla |
| Detalle de un registro | < 200 ms | |
| Alta de movimiento de inventario | < 300 ms | **independiente del tamaño del historial** |
| Registro de pago | < 400 ms | |
| Generación de reporte | < 3 s | un año de datos |

**Estado.** No cumplido. Sin paginación, con 70 de 80 modelos sin índices, y con el stock recalculándose sobre todo el historial en cada movimiento.

## RNF-05 · Concurrencia

| | |
|---|---|
| **Requisito** | Dos operaciones simultáneas sobre el mismo stock, saldo o contador no producen resultados incorrectos ni pérdida de escritura. |
| **Verificación** | Pruebas de concurrencia con operaciones en paralelo sobre el mismo registro. |
| **Criterio** | El resultado es el mismo que ejecutando en serie. Restricción de base que impide cantidades negativas. |
| **Estado** | **No cumplido.** Sin bloqueos en inventario ni finanzas. |

## RNF-06 · Disponibilidad y recuperación

| | |
|---|---|
| **Objetivo de disponibilidad** | No se compromete un porcentaje que no se pueda medir. Se declara ventana de mantenimiento y canal de aviso. |
| **Copia de seguridad** | Diaria, retención 30 días, recuperación a punto en el tiempo de 7 días. |
| **Prueba de restauración** | **Mensual, ejecutada realmente y registrada.** |
| **Pérdida máxima admisible** | 1 hora |
| **Tiempo máximo de recuperación** | 4 horas |
| **Estado** | **No cumplido.** No hay copias automatizadas. |

## RNF-07 · Protección de datos

| | |
|---|---|
| **Requisito** | Cifrado en tránsito forzado. Contraseñas con función de derivación. Credenciales nunca en claro ni expuestas por la interfaz. Datos de salarios y financieros accesibles solo por rol autorizado y con acceso auditado. |
| **Criterio** | `check --deploy` sin advertencias. Ningún secreto en el repositorio. |
| **Estado** | **No cumplido.** Clave maestra y contraseña de base versionadas, depuración activa. |

## RNF-08 · Portabilidad de los datos del cliente

| | |
|---|---|
| **Requisito** | El titular puede exportar la totalidad de los datos de su empresa en formato abierto, en cualquier momento, incluso con la suscripción vencida. |
| **Criterio** | Ningún límite ni estado de suscripción bloquea la lectura ni la exportación de datos propios. |
| **Estado** | No implementado. Sprint 4. |

## RNF-09 · Escalabilidad

| | |
|---|---|
| **Requisito** | El costo de infraestructura por empresa debe descender al crecer la cantidad de empresas. |
| **Criterio** | Ninguna operación cuyo costo crezca con el historial acumulado de un registro. |
| **Estado** | **No cumplido.** El recálculo de stock crece linealmente y sin techo. |

## RNF-10 · Usabilidad

| | |
|---|---|
| **Requisito** | Un titular de taller sin acompañamiento completa la configuración inicial y carga su primer pedido. |
| **Verificación** | Prueba con una persona ajena al equipo, sin ayuda, con observación. |
| **Criterio** | Completa el recorrido sin intervención. |
| **Estado** | Por verificar en la validación. |

## RNF-11 · Compatibilidad

Navegadores en sus dos últimas versiones mayores. Interfaz utilizable en tableta —el operario en el taller no usa computadora de escritorio.

## RNF-12 · Mantenibilidad

| | |
|---|---|
| **Cobertura de pruebas** | Semana 2: 25% · semana 4: 45% · semana 6: 60% · semana 10: 70% en dominio |
| **Criterio de incorporación de código** | Integración continua en verde: pruebas, linter, verificación de migraciones y verificación de despliegue |
| **Límite de tamaño** | Ningún archivo nuevo supera las 800 líneas |
| **Estado** | **No cumplido.** Cinco pruebas en total. |

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
