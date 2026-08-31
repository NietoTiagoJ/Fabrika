---
codigo: INZ-TST-P3D-004
titulo: Errores_e_Incidentes
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-TST-P3D-004 · Errores_e_Incidentes

| | |
|---|---|
| **Código** | `INZ-TST-P3D-004` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

Defectos detectados durante la verificación, con prioridad, diagnóstico, corrección y revalidación. Los hallazgos de la auditoría se detallan en `INZ-SEC-P3D-001`; aquí se registra su ciclo de vida.

## 1. Estado

| Severidad | Detectados | Corregidos | Revalidados | Abiertos |
|---|---|---|---|---|
| Crítico | 9 | 0 | 0 | 9 |
| Alto | 12 | 0 | 0 | 12 |
| Medio | 14 | 0 | 0 | 14 |
| Bajo | 9 | 0 | 0 | 9 |
| **Total** | **44** | **0** | **0** | **44** |

## 2. Defectos críticos

| ID | Defecto | Detección | Prioridad | Estado | Sprint | Revalidación |
|---|---|---|---|---|---|---|
| C-01 | Fuga total de contactos comerciales entre empresas | E-01 | P1 | Abierto | 1 | E-01 debe fallar |
| C-02 | Escritura cruzada por clave foránea sin validar | E-02 | P1 | Abierto | 1 | E-02 debe fallar |
| C-03 | Campo `company` editable | E-03 | P1 | Abierto | 1 | E-03 debe fallar |
| C-04 | Aislamiento por convención, no por mecanismo | Auditoría | P1 | Abierto | 1–2 | Suite completa |
| C-05 | `is_superuser` como vía de acceso multiempresa | E-04 | P1 | Abierto | 2 | E-04 debe fallar |
| C-06 | Sin modelo de roles ni permisos | Auditoría | P1 | Abierto | 2 | Prueba por rol |
| C-07 | Configuración de desarrollo en producción | Auditoría | P1 | Abierto | 1 | `check --deploy` |
| C-08 | Rotación de tokens inefectiva | Auditoría | P1 | Abierto | 1 | Prueba de revocación |
| C-09 | Sin límite de intentos de ingreso | Auditoría | P1 | Abierto | 1 | Prueba de bloqueo |

## 3. Defectos altos

| ID | Defecto | Detección | Estado | Sprint |
|---|---|---|---|---|
| A-01 | Sin paginación | E-05 | Abierto | 1 |
| A-02 | Stock recalculado sobre todo el historial | Auditoría | Abierto | 4 |
| A-03 | Error de validación devuelve 500 | E-06 | Abierto | 2 |
| A-04 | Sin bloqueos de concurrencia | Auditoría | Abierto | 3 |
| A-05 | Cobertura de pruebas nula | `manage.py test` | Abierto | Continuo |
| A-06 | 70 de 80 modelos sin índices | Introspección | Abierto | 1 |
| A-07 | Numeración global compartida entre empresas | Auditoría | Abierto | 2 |
| A-08 | Sin máquina de estados | Auditoría | Abierto | 3 |
| A-09 | Estados del código divergentes de los documentados | Auditoría | Abierto | 3 |
| A-10 | Migración faltante en `calendarapp` | `makemigrations --check` | Abierto | 1 |
| A-11 | Señales con excepciones silenciadas | Auditoría | Abierto | 3 |
| A-12 | `full_clean()` inconsistente | Auditoría | Abierto | 3 |

## 4. Registro de incidentes de producción

> Se completa a partir de la apertura a validadores. Ningún incidente registrado a la fecha: el sistema no tiene usuarios externos.

| ID | Fecha | Clasificación | Alcance | Causa raíz | Corrección | Comunicado |
|---|---|---|---|---|---|---|
| — | — | — | — | — | — | — |

## 5. Procedimiento

1. Todo defecto se registra con identificador, forma de reproducirlo, severidad y evidencia.
2. Los P1 detienen el trabajo en curso.
3. La corrección incluye una prueba automática que reproduce el defecto y pasa con el arreglo.
4. No se cierra sin revalidación registrada.
5. Los defectos detectados por un validador se comunican al validador cuando se corrigen.

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
