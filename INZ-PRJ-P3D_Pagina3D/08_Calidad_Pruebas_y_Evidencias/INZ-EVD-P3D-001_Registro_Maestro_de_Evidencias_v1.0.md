---
codigo: INZ-EVD-P3D-001
titulo: Registro_Maestro_de_Evidencias
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-EVD-P3D-001 · Registro_Maestro_de_Evidencias

| | |
|---|---|
| **Código** | `INZ-EVD-P3D-001` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

Índice trazable de las evidencias que respaldan hechos, pruebas y decisiones del proyecto.

## 1. Evidencias registradas

| ID | Evidencia | Tipo | Respalda | Fecha | Ubicación |
|---|---|---|---|---|---|
| EV-001 | Guion de prueba de aislamiento multiempresa | Código | E-01 a E-06 · C-01, C-02, C-03, C-05 · A-01, A-03 | 25/08/2026 | `08_Calidad_Pruebas_y_Evidencias/Anexos/INZ-EVD-P3D-001-A01_Guion_Prueba_Multiempresa_v1.0.py` |
| EV-002 | Salida de la ejecución de los seis escenarios | Registro | `INZ-TST-P3D-003` §2 | 25/08/2026 | Transcrita en `INZ-TST-P3D-003` |
| EV-003 | Salida de `makemigrations --check --dry-run` | Registro | A-10 | 25/08/2026 | Transcrita en `INZ-TST-P3D-003` §3 |
| EV-004 | Salida de `manage.py test` | Registro | A-05 | 25/08/2026 | Transcrita en `INZ-TST-P3D-003` §3 |
| EV-005 | Recuento de advertencias del generador de esquema | Registro | M-11 | 25/08/2026 | Transcrita en `INZ-TST-P3D-003` §3 |
| EV-006 | Introspección de los 80 modelos: pertenencia, restricciones, índices, estados | Datos | `INZ-DAT-P3D-001` · `INZ-DAT-P3D-003` | 25/08/2026 | Resultado consolidado en `INZ-DAT-P3D-001` |
| EV-007 | Diagramas de modelo de datos (5) | Diagrama | `INZ-DAT-P3D-001` | 25/08/2026 | `04_Arquitectura_Interfaces_y_Datos/Diagramas/` |
| EV-008 | Diagramas de máquinas de estado (7) | Diagrama | `INZ-STA-P3D-001` | 25/08/2026 | `03_Dominio_Funcional_y_Experiencia/Diagramas/` |
| EV-009 | Diagrama del mecanismo de aislamiento multiempresa | Diagrama | `INZ-ARC-P3D-002` §2 | 25/08/2026 | `04_Arquitectura_Interfaces_y_Datos/Diagramas/INZ-ARC-P3D-002-A01_...svg` |
| EV-010 | Diagrama de la máquina de estados de pedido, versión de presentación | Diagrama | `INZ-STA-P3D-001` §7.1 | 25/08/2026 | `03_Dominio_Funcional_y_Experiencia/Diagramas/INZ-STA-P3D-001-A08_...svg` |
| EV-011 | Informe visual de auditoría y plan, publicado | Página web | `INZ-SEC-P3D-001` · `INZ-PRJ-P3D-003` | 25/08/2026 | Referencia REF-004 en `INZ-REF-P3D-001` |

## 2. Evidencias pendientes de generar

| Cuándo | Evidencia | Respaldará |
|---|---|---|
| Cierre del sprint 1 | Segunda ejecución del guion, con los seis escenarios fallando | Cierre de C-01, C-02, C-03 |
| Cierre del sprint 2 | Salida de las pruebas de rol: `operator` recibe 403 en finanzas | Cierre de C-06 |
| Cierre del sprint 2 | Consulta de auditoría mostrando los catorce eventos registrados | RNF-03 |
| Sprint 3 | **Registro de la prueba real de restauración de copia de seguridad** | RNF-06 · condición de apertura |
| Sprint 3 | Salida de las pruebas de carga con volumen sintético | RNF-04 |
| Sprint 3 | Actas de firma de confidencialidad y consentimiento de cada validador | Condición de apertura |
| Sprint 4 | Registro del cobro de prueba de punta a punta | H4 |
| Sprint 4 | Registro de los límites bloqueando en entorno de prueba | R-08 |

## 3. Reglas

1. Toda evidencia recibe identificador y queda indexada en este registro.
2. Se registran fecha, ambiente, ejecutor y versión del sistema sobre el que se obtuvo.
3. Las evidencias no se editan. Una corrección genera una evidencia nueva.
4. Las evidencias que contengan datos personales se anonimizan antes de archivarse.
5. Una función implementada **no se considera probada** si no existe evidencia suficiente que lo sostenga.

## 4. Subcarpetas

| Carpeta | Contenido |
|---|---|
| `Logs/` | Salidas de ejecución y registros de sistema |
| `Capturas/` | Capturas de pantalla vinculadas a una prueba |
| `Fotos/` | No aplica: proyecto sin componente físico |
| `Videos/` | Grabaciones de recorridos y demostraciones |
| `Anexos/` | Guiones y artefactos de prueba |

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
