# INZ-PRJ-P3D — Pagina3D

Expediente documental del proyecto **Pagina3D**, conforme a la norma **`INZ-DOC-STD-001 v1.0`** de Inzentia.

| | |
|---|---|
| **Clave de proyecto** | `P3D` |
| **Apertura del expediente** | 25/08/2026 |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 (14/07/2026) |

## Por dónde empezar

| Si sos… | Leé primero |
|---|---|
| **Nuevo en el proyecto** | `01_Direccion_y_Gestion/INZ-PRJ-P3D-001` — Ficha maestra |
| **Dirección** | `01_Direccion_y_Gestion/INZ-PRJ-P3D-004` — Informe de situación |
| **Desarrollador** | `07_.../INZ-SEC-P3D-001` (auditoría) → `04_.../INZ-DAT-P3D-003` (qué migrar) → `05_.../INZ-DEV-P3D-001` (cómo trabajamos) |
| **Buscando un documento** | `00_Control_Documental/INZ-DOC-P3D-001` — **Registro Maestro Documental** |

## Codificación

```
INZ-<AREA>-P3D-<NNN>_<Titulo_Descriptivo>_v<Mayor.Menor>.<ext>
Anexos:  INZ-<AREA>-P3D-<NNN>-A<NN>_<Titulo>_v<Mayor.Menor>.<ext>
```

El identificador **no cambia** cuando el documento se revisa, aprueba o reemplaza. La versión se agrega al nombre del archivo y no forma parte del código.

## Estructura

| Carpeta | Contenido |
|---|---|
| `00_Control_Documental` | Registro maestro, matrices de acceso y de documentos corporativos, copias controladas, divergencias, cambios de codificación |
| `01_Direccion_y_Gestion` | Ficha maestra, historial, plan y estado real, decisiones, riesgos, problemas, cambios |
| `02_Producto_Alcance_y_Requisitos` | Visión, alcance, requisitos, criterios de aceptación, trazabilidad |
| `03_Dominio_Funcional_y_Experiencia` | Funcional, flujos, **estados y transiciones**, reglas, UX, mockups, **diagramas** |
| `04_Arquitectura_Interfaces_y_Datos` | Arquitectura actual y objetivo, interfaces, **modelo de datos**, matriz multiempresa, **diagramas** |
| `05_Ingenieria_y_Desarrollo` | Estándares, repositorios, dependencias, y especializaciones por tecnología |
| `06_Infraestructura_y_Despliegue` | Entornos, configuración, instalación, contenedores, despliegue |
| `07_Seguridad_Privacidad_y_Cumplimiento` | **Línea base de seguridad**, autenticación, roles, secretos, datos sensibles, incidentes, auditoría |
| `08_Calidad_Pruebas_y_Evidencias` | Plan y casos de prueba, **resultados**, errores, aceptación, **registro de evidencias** |
| `09_Operacion_Soporte_y_Manuales` | Runbook, backup, monitoreo y manuales por destinatario |
| `10_Comercial_Administrativo_y_Financiero` | **Descripción comercial y planes**, propuesta, presupuesto, resumen económico |
| `11_Legal_y_Contractual` | **Matriz legal**, **tratamiento de datos**, propiedad intelectual, términos, NDA |
| `12_Entrega_Aceptacion_y_Cierre` | Release, inventarios, actas, transferencia |
| `13_Mantenimiento_y_Evolucion` | Mantenimiento, soporte, **roadmap de producto y técnico** |
| `98_Referencias_Externas` | Registro de referencias y material recibido de terceros |
| `99_Historico_y_Descartado` | Documentos obsoletos, decisiones reemplazadas, entregas anteriores |

## Reglas que no se negocian

1. **Todo archivo se registra en `INZ-DOC-P3D-001` antes de distribuirse o usarse como fuente.**
2. Una categoría necesaria está documentada **o declarada expresamente como no aplicable**, con motivo y responsable. No hay documentos vacíos.
3. La planificación no se presenta como implementación, y la implementación no se presenta como probada sin evidencia.
4. **No se guardan contraseñas, claves privadas ni secretos reales dentro del expediente.**
5. Lo reemplazado se conserva en `99_Historico_y_Descartado` con su motivo y la referencia a la versión vigente.
6. Las copias controladas se revisan **como máximo cada tres meses** y ante release, auditoría, renovación contractual, transferencia o cambio legal relevante.
7. Ninguna divergencia respecto de una norma corporativa es implícita: se registra en `INZ-DOC-P3D-006`.

## Pendiente inmediato

| Acción | Plazo | Responsable | Registro |
|---|---|---|---|
| Incorporar la copia controlada de `INZ-DOC-STD-001` | Semana 1 | ADM | DIV-003 |
| Incorporar el extracto controlado del SIGGI | Semana 2 | ADM | `INZ-DOC-P3D-005` |
| Confirmar la interpretación de secuencias documentales | 25/11/2026 | Fundador | DIV-002 |
