---
codigo: INZ-ARC-P3D-001
titulo: Arquitectura_Actual_AS_IS
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-ARC-P3D-001 · Arquitectura_Actual_AS_IS

| | |
|---|---|
| **Código** | `INZ-ARC-P3D-001` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

> **Describe lo realmente existente y verificable al 25/08/2026.** La arquitectura prevista se documenta por separado en `INZ-ARC-P3D-002`. Conforme al criterio de aplicación de la norma, no se presentan planes como implementaciones.

## 1. Composición

| Capa | Tecnología | Estado |
|---|---|---|
| API | Django 6.0.5 + Django REST Framework 3.17 | En funcionamiento |
| Base de datos | PostgreSQL | En funcionamiento |
| Autenticación | SimpleJWT 5.5.1 | En funcionamiento, con defectos (C-08) |
| Documentación de API | drf-spectacular 0.29 | Genera esquema con 201 advertencias |
| Frontend | Angular standalone | En funcionamiento — **a rehacer** |
| Archivos | Sistema de archivos local, servido por Django en modo depuración | **No apto para producción** |
| Tareas asíncronas | **No existe** | Sin planificador ni cola |
| Caché | **No existe** | |
| Registro de eventos | **No configurado** | |

## 2. Estructura

21 aplicaciones Django, 80 modelos, 269 endpoints, ~34.150 líneas de Python.

| Grupo | Aplicaciones |
|---|---|
| Identidad | `accounts`, `tenants` |
| Comercial | `clients`, `commercial_contacts`, `quotes`, `orders` |
| Operación | `inventory`, `production`, `printers`, `filesmanager` |
| Económico | `finance`, `costs` |
| Soporte | `employees`, `calendarapp`, `notifications`, `configuration`, `dashboard`, `reports` |
| Transversal | `documents`, `sequencing` |

## 3. Cómo resuelve hoy la pertenencia a una empresa

**No existe mecanismo.** Cada conjunto de vistas reimplementa el filtro a mano en su `get_queryset()`. Se identificaron **cuatro dialectos conviviendo**:

| Patrón | Aplicaciones |
|---|---|
| `CompanyQuerysetMixin` con `self.request.user.company` | `orders`, `finance`, `costs`, `quotes`, `notifications` |
| `CompanyScopedViewSetMixin` con `get_company()` | `production` |
| `get_user_company(user)` como función libre | `inventory` |
| Rama `if user.is_superuser: ...all()` | `clients`, `employees`, `filesmanager`, `calendarapp`, `configuration` |
| **Sin filtro** | `commercial_contacts` |

Ver el diagrama del mecanismo en `INZ-ARC-P3D-002-A01`.

## 4. Estructura de datos

| | Cantidad |
|---|---|
| Modelos con `company` propio | 49 |
| Modelos que derivan la empresa de un padre | 28 |
| Modelos sin ruta a una empresa | 3 |
| Modelos sin ningún índice declarado | **70 de 80** |

Detalle en `INZ-DAT-P3D-001`.

## 5. Decisiones estructurales existentes que se conservan

| Decisión | Dónde | Por qué se conserva |
|---|---|---|
| Separación entre pedido comercial y producción operativa | `orders` vs. `production` | Es correcta y está respetada en el código |
| Cola de producción con trabajos, reservas, consumos, fallas, calidad y bitácora | `production` | Modelo de dominio sólido, poco común de ver bien resuelto |
| Claves de idempotencia con restricción única condicional | 6 modelos | Patrón maduro. Se replica al resto. |
| Instantánea de costo unitario en consumos y movimientos | `production`, `inventory` | Congela el costo al momento del hecho. Correcto contablemente. |
| Perfil de modelo de impresora vs. máquina física | `printers` | Abstracción correcta |
| Bloqueo de borrado en reservas de producción, con mensaje que obliga a una acción trazable | `production/views.py:1905` | Criterio correcto. Se replica a movimientos financieros y de inventario. |

## 6. Deficiencias estructurales

| Deficiencia | Consecuencia | Hallazgo |
|---|---|---|
| Sin capa de servicios: la lógica vive en las vistas | `production/views.py` 1.982 líneas, `inventory/views.py` 2.055 | M-10 |
| Sin mecanismo de tenencia | Aislamiento por convención, con fugas confirmadas | C-04 |
| Sin modelo de autorización | Un rol único con acceso total dentro de la empresa | C-06 |
| Recálculo de stock sobre el historial completo | Costo por escritura que crece sin techo | A-02 |
| Efectos secundarios en señales, con excepciones silenciadas | Difícil de razonar y de depurar | A-11 |
| Tres sistemas de numeración conviviendo | Secuencia global compartida entre empresas | A-07 |
| Configuración duplicada entre `Company` y `CompanySettings` | Sin fuente de verdad definida | M-05 |
| Sin infraestructura asíncrona | El motor de notificaciones solo corre por llamada manual | M-07 |

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
