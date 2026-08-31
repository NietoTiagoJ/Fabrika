---
codigo: INZ-RDM-P3D-001
titulo: Roadmap_de_Producto
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-RDM-P3D-001 · Roadmap_de_Producto

| | |
|---|---|
| **Código** | `INZ-RDM-P3D-001` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

> El roadmap expresa intención futura. Cada elemento implementado debe reflejarse después en arquitectura, desarrollo, pruebas y release.

## Ahora — semanas 1 a 10

| Objetivo | Documento |
|---|---|
| Aislamiento multiempresa verificado | `INZ-ARC-P3D-002` · `INZ-DAT-P3D-003` |
| Control de acceso por rol | `INZ-SEC-P3D-003` |
| Trazabilidad completa | `INZ-SEC-P3D-007` |
| Rediseño del circuito comercial y de producción | `03_Dominio_Funcional_y_Experiencia` |
| Planes, límites y cobro | `INZ-COM-P3D-001` |

## Siguiente — después de la semana 10

| # | Elemento | Valor | Motivo del orden |
|---|---|---|---|
| 1 | **Integración con impresoras** | El mayor diferencial competitivo del producto: elimina la carga manual de horas y consumo, y convierte el costeo real en un dato de máquina en lugar de una declaración | Diferido por D-004. Se retoma primero por su impacto. **Empezar por Klipper/Moonraker**, que tiene API abierta y estable, y después Bambu Lab. Especificación completa en `INZ-INT-P3D-001`. |
| 2 | Alta autoservicio y asistente de configuración inicial | Elimina el cuello de botella del alta manual | Necesario a partir de ~15 clientes |
| 3 | Panel de operador propio | Métricas de negocio, soporte, impersonación auditada | Hoy se cubre con el administrador de Django |
| 4 | Rediseño de las pantallas secundarias | Finanzas, costos, empleados, calendario, reportes | Hoy heredan la identidad sin rehacerse |
| 5 | Segundo factor de autenticación | Obligatorio para titulares y administradores | Fuera del horizonte de diez semanas |

## Después

| Elemento | Condición para abordarlo |
|---|---|
| Reportes avanzados | Función premium del plan mayor. Definir con el uso real medido en la validación. |
| API pública | Función premium. Requiere el esquema de API corregido primero. |
| Operación multisede | Ante el primer cliente que lo pida. Hoy no hay demanda. **Conviene no cerrar la puerta en el modelo de datos.** |
| Cola de impresión automática | Depende de la integración con impresoras |
| Aplicación móvil para el operario | Evaluar contra una interfaz web adaptada a tableta, que es mucho más barata |
| Detección de fallas por visión artificial | Depende de la integración con impresoras y de cámara |

## Lo que se decidió no hacer

| Elemento | Motivo |
|---|---|
| Integración fiscal propia | Semanas de trabajo y mantenimiento permanente ante cambios normativos. Se usa proveedor externo. |
| Envío de trabajos a la impresora desde el sistema | Requiere laminado y gestión de perfiles. Fuera del alcance incluso al retomar la integración. |
| Reemplazar la contabilidad del taller | El producto convive con la contabilidad, no la sustituye |

## Trámite en curso

**Solicitud de SDK / acuerdo con Bambu Lab.** Iniciada por decisión D-004 pese al diferimiento. Es un trámite comercial largo; tenerlo resuelto cuando se retome el elemento 1 ahorra semanas. Responsable: ADM.

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
