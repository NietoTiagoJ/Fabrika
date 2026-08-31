---
codigo: INZ-DOC-P3D-003
titulo: Matriz_Distribucion_y_Acceso
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-DOC-P3D-003 · Matriz_Distribucion_y_Acceso

| | |
|---|---|
| **Código** | `INZ-DOC-P3D-003` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

## 1. Perfiles

| Perfil | Quién |
|---|---|
| **ADM** | Dirección y administración del proyecto |
| **D1 · D2 · D3** | Desarrolladores |
| **DIS** | Diseñador |
| **VAL** | Talleres validadores (externos) |
| **LEG** | Asesoramiento legal externo |
| **EXT** | Terceros con acceso puntual autorizado |

**Niveles:** L = consulta · M = modificación · A = aprobación · — = sin acceso

## 2. Matriz

| Familia | ADM | D1 | D2 | D3 | DIS | VAL | LEG |
|---|---|---|---|---|---|---|---|
| `00_Control_Documental` | A | M | L | L | L | — | — |
| `01_Direccion_y_Gestion` | A | M | M | M | L | — | — |
| `01` · Informe de situación (PRJ-004) | A | L | L | L | L | — | — |
| `02_Producto_Alcance_y_Requisitos` | A | M | M | M | M | — | — |
| `03_Dominio_Funcional_y_Experiencia` | A | M | M | M | **M** | — | — |
| `04_Arquitectura_Interfaces_y_Datos` | L | **A** | M | L | — | — | — |
| `05_Ingenieria_y_Desarrollo` | L | **A** | M | M | — | — | — |
| `06_Infraestructura_y_Despliegue` | L | **A** | L | — | — | — | — |
| **`07_Seguridad_Privacidad_y_Cumplimiento`** | **A** | **M** | L | L | — | — | **L** |
| `08_Calidad_Pruebas_y_Evidencias` | L | M | M | M | — | — | — |
| `09_Operacion_Soporte_y_Manuales` | A | M | M | M | L | **L** | — |
| **`10_Comercial_Administrativo_y_Financiero`** | **A** | — | — | — | — | — | L |
| **`11_Legal_y_Contractual`** | **A** | L | — | — | — | — | **M** |
| `12_Entrega_Aceptacion_y_Cierre` | A | M | M | M | — | — | L |
| `13_Mantenimiento_y_Evolucion` | A | M | M | L | L | — | — |
| `98_Referencias_Externas` | A | M | M | M | M | — | L |
| `99_Historico_y_Descartado` | A | L | L | L | L | — | — |

## 3. Restricciones especiales

| Familia | Restricción |
|---|---|
| `INZ-SEC-P3D-004` Secretos y credenciales | **No contiene secretos.** Define su gestión. Los valores viven en el gestor de secretos, fuera del expediente. |
| `10_Comercial` · Facturas y comprobantes | Solo ADM. Los originales permanecen bajo custodia corporativa. |
| `11_Legal` · Instrumentos firmados | Solo ADM y LEG. Contienen datos identificatorios de terceros. |
| `08` · Evidencias con datos personales | Anonimizadas antes de archivar. |
| Documentos de auditoría de un tenant | Nunca salen del expediente ni se comparten con otro tenant. |

## 4. Acceso de terceros

**Talleres validadores (VAL).** No acceden al expediente documental. Reciben únicamente: guía de primeros pasos, condiciones del programa y canal de soporte. Se entregan como documentos de operación, no como parte del expediente.

**Asesoramiento legal (LEG).** Acceso de modificación sobre `11_Legal_y_Contractual` y de consulta sobre `07_Seguridad` y `10_Comercial`, para redactar los instrumentos con conocimiento del tratamiento real de datos.

## 5. Repositorio y control

Conforme a la sección 10.8 de la norma, la herramienta corporativa definitiva no está designada. Hasta su selección, el expediente se conserva en el repositorio autorizado del proyecto, con acceso privado y permisos acordes a esta matriz.

| Control exigido | Estado |
|---|---|
| Acceso privado con permisos por perfil | Por implementar |
| Historial de versiones recuperable | Cubierto por control de versiones |
| Identificación del archivo canónico y prevención de duplicados | Cubierto por la codificación |
| Registro de hashes cuando la integridad sea relevante | Por implementar |
| Copias de seguridad y exportación independientes del proveedor | Por implementar |
| Revisión trimestral de copias controladas | Primera revisión: 25/11/2026 |

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
