---
codigo: INZ-RSK-P3D-001
titulo: Registro_de_Riesgos
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-RSK-P3D-001 · Registro_de_Riesgos

| | |
|---|---|
| **Código** | `INZ-RSK-P3D-001` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

**Escalas.** Probabilidad y impacto: Bajo / Medio / Alto. Exposición = probabilidad × impacto.

| ID | Riesgo | Prob. | Imp. | Medida | Responsable | Estado |
|---|---|---|---|---|---|---|
| R-01 | Se abre a validadores antes de cerrar los hallazgos críticos y una empresa ve datos de otra | Media | **Alto** | La apertura está condicionada a que los seis escenarios de la prueba de ataque fallen. La condición es verificable y se ejecuta en la demo. | ADM | Abierto |
| R-02 | El refactor de multiempresa rompe funcionalidad existente | Alta | Alto | Suite de pruebas **antes** de refactorizar. Migración por bloques ordenados por dependencia. Entorno de prueba. | D1 | Abierto |
| R-03 | Entra funcionalidad nueva durante las semanas 1 y 2 | Alta | Alto | Regla explícita en el plan. La sostiene ADM, no el equipo. | ADM | Abierto |
| R-04 | La migración de numeración corrompe datos históricos | Media | Alto | Campo `legacy_number`, ensayo sobre copia de la base real, copia de seguridad verificada antes de ejecutar. | D2 | Abierto |
| R-05 | El refactor de stock incremental introduce errores de cálculo | Media | Alto | Se difiere al sprint 4, con pruebas de concurrencia y un comando de reconciliación. | D2 | Abierto |
| R-06 | El diseñador no llega con las pantallas | Alta | ~~Alto~~ **Bajo** | **Mitigado por decisión D-008:** si no llega, se abre con el diseño actual. La fecha no se mueve por diseño. | ADM | Mitigado |
| R-07 | Un validador carga datos personales reales de terceros sin base legal | Media | **Alto** | Consentimiento y confidencialidad firmados antes de entregar credenciales. Las condiciones del programa recomiendan datos de ejercicio. | ADM | Abierto |
| R-08 | Los límites de plan se activan por primera vez con un cliente pago | Media | Alto | El motor se construye en el sprint 3 midiendo sin bloquear, y se prueba **con bloqueo activo en entorno de prueba** durante el sprint 4. | D1 | Abierto |
| R-09 | Los textos legales no están listos para la semana 10 | Media | **Alto** | El contacto con el abogado es tarea de la semana 1. Sin textos publicados no se puede cobrar. | ADM | Abierto |
| R-10 | Los precios se fijan sin dato de consumo real | Media | Medio | Los contadores miden durante toda la validación. Los precios se definen en el sprint 4, con esos datos. | ADM | Abierto |
| R-11 | El soporte a los validadores consume al equipo de desarrollo | Alta | Medio | Canal único, horario acotado y una persona designada. Los alumnos generan más consultas que un taller profesional. | ADM | Abierto |
| R-12 | El feedback de la validación abre alcance nuevo | Alta | Medio | El alcance funcional está congelado. Todo pedido nuevo se registra en `INZ-CHG-P3D-001` y se evalúa después de la semana 10. | ADM | Abierto |
| R-13 | Los tres desarrolladores se pisan en los mismos archivos | Media | Medio | D1 en el núcleo, D2 en las aplicaciones de dominio, D3 en el repositorio de front. Ramas cortas e integración diaria. | D1 | Abierto |
| R-14 | Un validador reporta pérdida de datos y no se puede reconstruir qué pasó | Media | Alto | La auditoría entra en el sprint 2, **antes** de la apertura. Es la razón de ese orden. | D1 | Mitigado por plan |
| R-15 | Dependencia de un proveedor externo para el comprobante fiscal | Baja | Medio | Se usa servicio externo en lugar de construir la integración. Se evalúan dos proveedores antes de elegir. | ADM | Abierto |

## Riesgos cerrados

| ID | Riesgo | Cierre |
|---|---|---|
| R-00 | La integración con impresoras depende de decisiones de Bambu Lab, que ya cambió las reglas de acceso una vez | **Cerrado por decisión D-004:** la integración se difiere y sale del camino crítico. Se conserva el análisis en `INZ-RDM-P3D-001`. |

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
