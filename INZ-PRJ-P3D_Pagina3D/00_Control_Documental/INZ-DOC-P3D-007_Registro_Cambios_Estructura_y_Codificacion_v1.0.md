---
codigo: INZ-DOC-P3D-007
titulo: Registro_Cambios_Estructura_y_Codificacion
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-DOC-P3D-007 · Registro_Cambios_Estructura_y_Codificacion

| | |
|---|---|
| **Código** | `INZ-DOC-P3D-007` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

Conserva código anterior y nuevo, motivo, impacto, documentos afectados, ejecutor, revisor de la justificación, aprobador y verificación de cierre. Conforme a las secciones 8.6 y 11.4 de la norma.

---

## CE-001 · Migración de la documentación previa a la norma

| Campo | Contenido |
|---|---|
| **Fecha** | 25/08/2026 |
| **Tipo** | Migración manual de estructura existente (norma §11.4) |
| **Motivo** | Adopción de `INZ-DOC-STD-001 v1.0` por decisión D-012. La documentación producida el 25/08/2026 es anterior a la adopción y no seguía la codificación corporativa. |
| **Alcance** | Once documentos y un guion de prueba, más los diagramas derivados. |
| **Solicitante** | ADM |
| **Ejecutor** | Inzentia |
| **Revisor de la justificación** | ADM |
| **Aprobador** | Inzentia / Fundador |
| **Estado** | **Ejecutado** |

### Matriz de equivalencias

| Ubicación anterior | Código nuevo | Ubicación nueva | Tratamiento |
|---|---|---|---|
| `docs/01-AUDITORIA-BACKEND.md` | `INZ-SEC-P3D-001` | 07 | Contenido íntegro + encabezado de control |
| `docs/02-ARQUITECTURA-SAAS.md` | `INZ-ARC-P3D-002` | 04 | Contenido íntegro + encabezado |
| `docs/03-INTEGRACION-IMPRESORAS.md` | `INZ-INT-P3D-001` | 04 | Contenido íntegro + encabezado. Estado **DIFERIDO** (DIV-001) |
| `docs/04-PLAN-FASES-SPRINTS.md` v1.0 (24 semanas) | — | `99_Historico_y_Descartado/Documentos_Obsoletos/` | **Reemplazado** por `INZ-PRJ-P3D-003` |
| `docs/04-PLAN-FASES-SPRINTS.md` v2.0 (6 semanas) | — | `99_Historico_y_Descartado/Documentos_Obsoletos/` | **Reemplazado** por `INZ-PRJ-P3D-003` |
| `docs/05-GUIA-ADMINISTRADOR.md` | `INZ-PRJ-P3D-004` | 01 | Contenido íntegro + nota de vigencia |
| `docs/06-ESTANDARES-EQUIPO.md` | `INZ-DEV-P3D-001` | 05/00_Comun | Contenido íntegro + encabezado |
| `docs/07-MODELO-DE-DATOS.md` | `INZ-DAT-P3D-001` **+** `INZ-STA-P3D-001` | 04 y 03 | **Dividido.** Secciones 1–6 y 8 al modelo de datos; sección 7 a estados y transiciones. |
| `docs/08-MATRIZ-SAAS-POR-MODELO.md` | `INZ-DAT-P3D-003` | 04 | Contenido íntegro + encabezado |
| `docs/09-MODULO-AUDITORIA.md` | `INZ-SEC-P3D-007` | 07 | Contenido íntegro + encabezado |
| `docs/10-POLITICAS-SEGURIDAD-Y-LEGAL.md` | `INZ-SEC-P3D-005`, `INZ-SEC-P3D-006`, `INZ-LEG-P3D-001`, `INZ-LEG-P3D-004` | 07 y 11 | **Dividido y reescrito** en cuatro documentos con alcance propio. El original pasa al histórico. |
| `docs/11-ESCALAMIENTO-Y-PLANES.md` | `INZ-RDM-P3D-002` **+** `INZ-COM-P3D-001` | 13 y 10 | **Dividido.** Análisis técnico de escalamiento al roadmap técnico; estructura de planes a descripción comercial. |
| `docs/poc_multitenant.py` | `INZ-EVD-P3D-001-A01` | 08/Anexos | Anexo de evidencia. Sin cambios en el contenido. |

### Verificación de cierre

- [x] No quedan códigos duplicados
- [x] No quedan anexos huérfanos
- [x] Todos los archivos están registrados en `INZ-DOC-P3D-001`
- [x] Se conserva inventario de la estructura anterior en este documento
- [ ] Los documentos reemplazados se trasladan a `99_Historico_y_Descartado` — **pendiente: la carpeta `docs/` original se conserva hasta verificar el resultado, conforme a la disposición transitoria 5**
- [x] Historial maestro actualizado

---

## CE-002 · Creación de la subcarpeta `Anexos` en 08

| Campo | Contenido |
|---|---|
| **Fecha** | 25/08/2026 |
| **Tipo** | Ampliación de estructura |
| **Motivo** | La norma define para `08_Calidad_Pruebas_y_Evidencias` las subcarpetas `Logs`, `Capturas`, `Fotos` y `Videos`. El guion de prueba de aislamiento es un artefacto ejecutable que no encaja en ninguna. |
| **Solución adoptada** | Subcarpeta `Anexos/` para artefactos de prueba, conforme a la regla de la sección 4.5.4 que ubica los anexos junto al documento principal. |
| **Impacto** | Nulo sobre la estructura fija. No altera el significado de las carpetas numeradas. |
| **Estado** | **Ejecutado** |

---

## CE-003 · Creación de subcarpetas `Diagramas` en 04

| Campo | Contenido |
|---|---|
| **Fecha** | 25/08/2026 |
| **Tipo** | Ampliación de estructura |
| **Motivo** | La norma define `Diagramas/` dentro de `03_Dominio_Funcional_y_Experiencia`. Los diagramas de entidad-relación y el diagrama de mecanismo de aislamiento son anexos de documentos de `04_Arquitectura_Interfaces_y_Datos`, y la sección 4.5.4 exige que los anexos se guarden junto a su documento principal. |
| **Solución adoptada** | Subcarpeta `Diagramas/` también en `04`. Los diagramas de estados permanecen en `03`, junto a `INZ-STA-P3D-001`. |
| **Impacto** | Nulo sobre la estructura fija. |
| **Estado** | **Ejecutado** |

---

## Cambios pendientes

| ID | Cambio | Estado |
|---|---|---|
| — | Ninguno | — |

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
