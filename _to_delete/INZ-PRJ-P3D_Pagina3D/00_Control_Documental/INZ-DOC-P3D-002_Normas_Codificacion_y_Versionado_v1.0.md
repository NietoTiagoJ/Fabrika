---
codigo: INZ-DOC-P3D-002
titulo: Normas_Codificacion_y_Versionado
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-DOC-P3D-002 · Normas_Codificacion_y_Versionado

| | |
|---|---|
| **Código** | `INZ-DOC-P3D-002` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

## 1. Norma aplicable

Este proyecto se rige íntegramente por **`INZ-DOC-STD-001 v1.0`**, incorporada como copia controlada en `00_Control_Documental/Copias_Controladas/`.

Este documento registra **únicamente las particularidades del proyecto P3D** que complementan la norma. No la reemplaza ni la reinterpreta.

## 2. Clave de proyecto

`P3D`, asignada en la sección 12 de la norma. Todos los documentos usan la sintaxis `INZ-<AREA>-P3D-<NNN>_<Titulo_Descriptivo>`.

## 3. Códigos de área en uso

| Área | Uso en P3D |
|---|---|
| DOC | Control documental |
| PRJ | Ficha, historial, plan, informe de situación |
| DEC · RSK · ISS · CHG | Decisiones, riesgos, problemas, cambios |
| PROD · SCP · REQ | Producto, alcance, requisitos |
| FUN · FLW · STA · RUL | Funcional, flujos, estados, reglas |
| ARC · ADR · INT · DAT | Arquitectura, decisiones, interfaces, datos |
| DEV · CFG | Desarrollo, configuración |
| INF | Infraestructura |
| SEC | Seguridad, privacidad y cumplimiento |
| TST · EVD | Pruebas y evidencias |
| OPS · USR · ADM · SOP · MAN | Operación y manuales |
| COM · FIN | Comercial y financiero |
| LEG | Legal |
| REL · DEL · TRF | Release, entrega, transferencia |
| MNT · RDM | Mantenimiento y roadmap |
| REF | Referencias externas |

**Áreas no utilizadas todavía:** ninguna área se declara inaplicable. Las que aún no tienen documento están registradas como pendientes en `INZ-DOC-P3D-001`.

## 4. Particularidades del proyecto

### 4.1 Secuencias que exceden la enumeración de la norma
La norma enumera documentos de referencia por área. En P3D se emitieron los siguientes documentos adicionales dentro de su área, conforme a la regla de secuencia independiente por combinación área + proyecto:

| Código | Motivo |
|---|---|
| `INZ-PRJ-P3D-004` | Informe de situación para dirección. No previsto en la enumeración de referencia, necesario por el perfil no técnico del destinatario. |
| `INZ-DAT-P3D-003` | Matriz de adecuación multiempresa. Complementa el modelo y el diccionario de datos con los requisitos de tenencia por modelo. |
| `INZ-SEC-P3D-007` | Módulo de auditoría. La enumeración de referencia llega a SEC-006; la auditoría es un componente propio del proyecto. |

### 4.2 Especializaciones tecnológicas creadas en `05_Ingenieria_y_Desarrollo`

| Subcarpeta | Estado |
|---|---|
| `00_Comun` | Creada |
| `Frontend` | Creada — rediseño en curso |
| `Backend_y_API` | Creada |
| `Automatizacion_e_IA` | Creada — vacía por ahora |
| `Aplicaciones_Moviles` · `Hardware` · `Firmware` · `Protocolos` · `Otros_Componentes` | **No creadas.** No aplican a un producto exclusivamente web. `Protocolos` se creará si se retoma la integración con impresoras. |

### 4.3 Formato de los documentos
Markdown con encabezado de control en la primera sección y bloque de metadatos al inicio del archivo. La versión se agrega al nombre del archivo con el sufijo `_vX.Y`, sin modificar el código documental.

### 4.4 Diagramas
Los diagramas se conservan como anexos con código propio, en dos formatos:

- **Mermaid** (`.mermaid`) para diagramas de entidad-relación y de estados. Se renderizan en el visor del repositorio.
- **SVG** (`.svg`) para diagramas de mecanismo con maquetación específica.

Ambos siguen la sintaxis de anexo de la norma: `INZ-<AREA>-P3D-<NNN>-A<NN>_<Titulo>_v<Mayor.Menor>`.

## 5. Versionado

Se aplica el esquema Mayor.Menor de la norma sin modificaciones:

| Versión | Uso |
|---|---|
| 0.1 | Primer borrador |
| 0.2 a 0.9 | Borradores revisados |
| 1.0 | Primera versión aprobada |
| 1.1, 1.2… | Cambios menores |
| 2.0, 3.0… | Cambios mayores |

## 6. Estados

Se aplican los estados de la norma: **Vigente**, **En elaboración**, **Pendiente**, **No aplicable**, **Obsoleto o reemplazado**.

Se agrega un estado de uso interno para este proyecto:

| Estado | Significado |
|---|---|
| **DIFERIDO** | Documento completo y válido, cuyo objeto fue retirado del alcance vigente por decisión registrada. No es obsoleto: se retoma sin revisión mayor. Único caso a la fecha: `INZ-INT-P3D-001`, por decisión D-004. |

Esta divergencia respecto de los estados de la norma se registra en `INZ-DOC-P3D-006`.

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
