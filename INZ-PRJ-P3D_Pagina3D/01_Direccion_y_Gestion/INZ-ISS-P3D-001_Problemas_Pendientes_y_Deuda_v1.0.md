---
codigo: INZ-ISS-P3D-001
titulo: Problemas_Pendientes_y_Deuda
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-ISS-P3D-001 · Problemas_Pendientes_y_Deuda

| | |
|---|---|
| **Código** | `INZ-ISS-P3D-001` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

Inventario de problemas abiertos, bloqueos, limitaciones conocidas y deuda técnica. Los hallazgos provienen de `INZ-SEC-P3D-001` y de las pruebas registradas en `INZ-TST-P3D-003`.

## 1. Resumen

| Severidad | Cantidad | Estado |
|---|---|---|
| Crítico | 9 | Abiertos — sprints 1 y 2 |
| Alto | 12 | Abiertos — sprints 1 a 4 |
| Medio | 14 | Abiertos — planificados o aceptados |
| Bajo | 9 | Abiertos — sin fecha |
| **Total** | **44** | |

## 2. Críticos

| ID | Problema | Ubicación | Sprint |
|---|---|---|---|
| C-01 | Fuga total de contactos comerciales entre empresas | `commercial_contacts/views.py:51` | 1 |
| C-02 | Escritura cruzada por clave foránea sin validar | `production/views.py:1376` + 42 serializers | 1 |
| C-03 | Campo `company` editable: se puede reasignar un registro a otra empresa | 42 serializers | 1 |
| C-04 | El aislamiento depende de que cada desarrollador recuerde filtrar | 67 `get_queryset()` | 1–2 |
| C-05 | `is_superuser` como vía de acceso multiempresa | 6 vistas | 2 |
| C-06 | No existe modelo de roles ni permisos | Configuración general | 2 |
| C-07 | Configuración de desarrollo en producción: clave y contraseña versionadas, depuración activa | `config/settings.py` | 1 |
| C-08 | La rotación de tokens no funciona: falta la aplicación de lista negra | `config/settings.py:193` | 1 |
| C-09 | Sin límite de intentos de inicio de sesión | Configuración general | 1 |

## 3. Altos

| ID | Problema | Sprint |
|---|---|---|
| A-01 | Sin paginación en 269 endpoints | 1 |
| A-02 | El stock se recalcula releyendo todo el historial en cada movimiento | 4 |
| A-03 | Error de validación sin traducir devuelve 500 en lugar de 400 | 2 |
| A-04 | Sin bloqueos de concurrencia en inventario y finanzas | 3 |
| A-05 | Cinco pruebas automáticas sobre 34.150 líneas | 1–5, continuo |
| A-06 | 70 de 80 modelos sin índices | 1 |
| A-07 | Tres sistemas de numeración conviviendo, uno global compartido entre empresas | 2 |
| A-08 | Sin máquina de estados: cualquier transición es válida | 3 |
| A-09 | Los estados del código no coinciden con los documentados | 3 |
| A-10 | Migración faltante en `calendarapp`, incluye borrado de dos columnas | 1 |
| A-11 | Señales frágiles con excepciones silenciadas | 3 |
| A-12 | `full_clean()` aplicado de forma inconsistente | 3 |

## 4. Limitaciones conocidas y aceptadas

| ID | Limitación | Motivo | Revisión |
|---|---|---|---|
| L-01 | **Las impresoras no reportan.** El costeo real depende de carga manual. | Decisión D-004: la integración se difiere. Los talleres hoy ya trabajan así. | Después de la semana 10 |
| L-02 | **Durante la validación no hay límites de plan.** | Decisión D-006: se mide sin bloquear para calibrar los topes. | Semana 8 |
| L-03 | **El alta de empresa la hace el operador.** No hay registro autoservicio. | Con menos de diez cuentas, el alta manual es además una conversación de venta. | Después de la semana 10 |
| L-04 | **El panel de operador es el administrador de Django**, restringido por dirección de origen. | No justifica construir un panel propio antes de tener clientes. | Sprint 5 |
| L-05 | **Sin paridad completa del rediseño.** Finanzas, costos, empleados, calendario y reportes heredan el sistema visual sin rehacerse. | Decisión D-008. | Después de la semana 10 |
| L-06 | **Sin operación multisede.** Un cliente con dos locales no puede separar stock ni producción. | No hay demanda todavía. Se evita cerrar la puerta en el modelo de datos. | Ante el primer pedido |
| L-07 | **Sin segundo factor de autenticación.** | No entra en las diez semanas. Recomendado obligatorio para titulares. | Después de la semana 10 |

## 5. Deuda técnica registrada

| ID | Deuda | Origen | Costo estimado |
|---|---|---|---|
| DT-01 | `production/views.py` con 1.982 líneas e `inventory/views.py` con 2.055, sin capa de servicios | Crecimiento del MVP | 3 días por módulo |
| DT-02 | 201 advertencias del generador de esquema: el contrato con el front tipa mal decenas de campos decimales | Falta de anotaciones de tipo | 3 días |
| DT-03 | Configuración duplicada entre `tenants.Company` y `configuration.CompanySettings` | Dos iteraciones de diseño | 2 días |
| DT-04 | `Employee` sin vínculo con `User`: no se sabe qué persona está detrás de una cuenta | Modelo incompleto | 1 día |
| DT-05 | Motor de notificaciones sin planificador: solo corre por llamada manual | Falta de infraestructura asíncrona | 2 días |
| DT-06 | Zona horaria y localización en valores por defecto de Django, con fechas operativas que se corren de día | Configuración inicial | 1 día |
| DT-07 | Dos entornos virtuales y un parche de 461 KB versionados en el repositorio | Higiene | 1 hora |
| DT-08 | Sin contenedor, sin archivo de variables de ejemplo, sin instrucciones de puesta en marcha | Falta de estandarización | 2 días |

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
