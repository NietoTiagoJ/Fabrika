---
codigo: INZ-REF-P3D-001
titulo: Registro_de_Referencias
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-REF-P3D-001 · Registro_de_Referencias

| | |
|---|---|
| **Código** | `INZ-REF-P3D-001` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

Fuentes externas, normas y documentos no producidos dentro del proyecto.

| ID | Título | Origen | Versión | Fecha | Vigencia | Uso dentro del proyecto | Ubicación |
|---|---|---|---|---|---|---|---|
| REF-001 | **INZ-DOC-STD-001 · Estructura documental unificada para proyectos** | Inzentia (corporativo) | 1.0 | 14/07/2026 | Vigente | **Norma que rige este expediente.** Copia controlada. Asigna la clave P3D. | `00_Control_Documental/Copias_Controladas/` |
| REF-002 | SIGGI | Inzentia (corporativo) | — | — | Por incorporar | Estados documentales, autoridades y reglas de gobierno. Extracto controlado pendiente. | Pendiente |
| REF-003 | `AGENTS.md` — contexto y arquitectura del proyecto | Interno, previo a la norma | — | 30/06/2026 | **Desincronizado** | Define flujo y estados de producción. **No coincide con el código** (hallazgo A-09). Se corrige en el sprint 3 y se migra a `INZ-FUN-P3D-001`. | Raíz del repositorio |
| REF-004 | Informe visual de auditoría y plan | Producido en el proyecto | 2 | 25/08/2026 | Vigente | Presentación del diagnóstico y del plan para el equipo | https://claude.ai/code/artifact/0ebf1464-1df7-4764-b857-a81e9d9d2fc0 |
| REF-005 | Documentación de Django 6.0 | Django Software Foundation | 6.0 | 2026 | Vigente | Marco del backend | https://docs.djangoproject.com/en/6.0/ |
| REF-006 | Documentación de Django REST Framework | Encode | 3.17 | 2026 | Vigente | Capa de API | https://www.django-rest-framework.org/ |
| REF-007 | Lista de verificación de despliegue de Django | Django Software Foundation | 6.0 | 2026 | Vigente | Criterio de `INZ-SEC-P3D-001` y de la definición de terminado | https://docs.djangoproject.com/en/6.0/howto/deployment/checklist/ |
| REF-008 | Ley 25.326 de Protección de los Datos Personales | Argentina | — | — | **Verificar marco vigente con el abogado** | Base de `INZ-SEC-P3D-005` y `INZ-LEG-P3D-004` | Pendiente de incorporar |
| REF-009 | Documentación de integración de terceros de Bambu Lab | Bambu Lab | — | 2026 | Vigente | Base del análisis de `INZ-INT-P3D-001`. **Diferido.** | https://wiki.bambulab.com/en/software/third-party-integration |
| REF-010 | Modo desarrollador de Bambu Lab | Bambu Lab | — | 2026 | Vigente | Idem. Diferido. | https://wiki.bambulab.com/en/knowledge-sharing/enable-developer-mode |
| REF-011 | API de administración de impresora de Moonraker | Proyecto Moonraker | — | 2026 | Vigente | Idem. Diferido. | https://moonraker.readthedocs.io/en/latest/external_api/printer/ |
| REF-012 | Documentación de la pasarela de pago | *A definir* | — | — | Pendiente | Cobro recurrente. Se incorpora al elegir proveedor, semana 8. | Pendiente |

## Criterio de aplicación

Los originales se conservan sin modificación. Las interpretaciones o decisiones derivadas se registran en documentos propios del proyecto y citan la referencia utilizada.

**Nota sobre REF-003.** `AGENTS.md` es documentación interna previa a la adopción de la norma y está desincronizada del código: define estados de producción que el sistema no implementa e implementa estados que el documento no declara. Se resuelve en el sprint 3 y su contenido se migra a `INZ-FUN-P3D-001` y `INZ-STA-P3D-001`. Hasta entonces **no debe usarse como fuente de verdad**.

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
