---
codigo: INZ-PRJ-P3D-001
titulo: Ficha_Maestra_del_Proyecto
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-PRJ-P3D-001 · Ficha_Maestra_del_Proyecto

| | |
|---|---|
| **Código** | `INZ-PRJ-P3D-001` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

## 1. Identificación

| | |
|---|---|
| **Proyecto** | Pagina3D — Sistema de gestión para talleres de impresión 3D |
| **Clave** | P3D |
| **Titular** | Inzentia |
| **Tipo** | Software · SaaS multiempresa |
| **Estado del proyecto** | En desarrollo — endurecimiento previo a validación |
| **Inicio del expediente documental** | 25/08/2026 |
| **Hito 1 — apertura a validadores** | Semana 6 |
| **Hito 2 — primeros clientes pagos** | Semana 10 |

## 2. Objetivo

Convertir un MVP funcionalmente completo, construido para operar una sola empresa, en un producto SaaS multiempresa comercializable: aislamiento de datos verificado, control de acceso por rol, trazabilidad, planes con límites de volumen y de funciones, y cobro.

## 3. Producto

Sistema de gestión integral para talleres y empresas de impresión 3D. Cubre el circuito comercial completo (clientes, presupuestos, pedidos), producción con control de calidad, inventario con recetas de producto, finanzas, costos, empleados, calendario, archivos y reportes.

| | |
|---|---|
| **Backend** | Django 6.0.5 · Django REST Framework 3.17 · PostgreSQL |
| **Frontend** | Angular standalone — **en rediseño** |
| **Autenticación** | JWT (SimpleJWT) |
| **Volumen actual** | 21 aplicaciones · 80 modelos · 269 endpoints · ~34.150 líneas de Python |

## 4. Responsables

| Rol | Clave | Responsabilidad |
|---|---|---|
| Dirección y administración | ADM | Prioridades, precios, legal, fiscal, validadores, soporte |
| Plataforma | D1 | Multiempresa, roles, seguridad, auditoría, planes |
| Dominio y datos | D2 | Modelos, integridad, rendimiento, estados, numeración |
| Frontend | D3 | Sistema de diseño en código, pantallas, cliente de API |
| Diseño | DIS | Identidad, componentes, pantallas, onboarding |

## 5. Restricciones vigentes

1. **Ninguna funcionalidad nueva.** El alcance funcional está congelado. El trabajo es de endurecimiento, no de construcción.
2. **La integración con impresoras está diferida.** Ver `INZ-DEC-P3D-001`, decisión D-004.
3. **Los talleres validadores son alumnos.** Requiere acuerdo de confidencialidad y consentimiento de tratamiento de datos antes de abrir cuentas.
4. **Durante la validación no se aplican límites de plan.** Los límites se activan en la apertura comercial.
5. **El diseño visual existe.** Si el diseñador no llega con las pantallas nuevas, se sale con el diseño actual.

## 6. Referencias principales

| Documento | Contenido |
|---|---|
| `INZ-SEC-P3D-001` | Línea base de seguridad — auditoría completa del backend |
| `INZ-ARC-P3D-002` | Arquitectura objetivo TO-BE — módulo SaaS |
| `INZ-DAT-P3D-001` | Modelo de datos — 80 modelos y sus relaciones |
| `INZ-PRJ-P3D-003` | Plan y estado real |
| `INZ-ISS-P3D-001` | Problemas pendientes y deuda técnica |
| `INZ-DEC-P3D-001` | Registro de decisiones |

## 7. Condición de partida

El sistema **no puede operar con datos reales de más de una empresa en su estado actual**. Se comprobaron, ejecutando el sistema, tres vías por las que una empresa lee, escribe y reasigna datos de otra. Ver `INZ-TST-P3D-003` y `INZ-EVD-P3D-001`.

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
