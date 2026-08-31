---
codigo: INZ-SCP-P3D-001
titulo: Alcance_Entregables_y_Exclusiones
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-SCP-P3D-001 · Alcance_Entregables_y_Exclusiones

| | |
|---|---|
| **Código** | `INZ-SCP-P3D-001` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

## 1. Línea base

El alcance funcional del producto **está congelado**. Este proyecto no agrega funcionalidad: convierte un sistema mono-empresa en un producto SaaS multiempresa comercializable.

## 2. Incluido

### 2.1 Endurecimiento multiempresa
Modelo base, manager con alcance, middleware de contexto, serializer y conjunto de vistas base, Row Level Security en la base, y migración de los 80 modelos. Suite de pruebas de aislamiento que recorre el router automáticamente.

### 2.2 Control de acceso
Modelo de pertenencia usuario–empresa–rol, siete roles, permisos declarativos por vista y acción, invitaciones, y eliminación de la vía de acceso por superusuario.

### 2.3 Auditoría
Registro inmutable de catorce clases de evento, consultable por el titular de cada empresa, con visibilidad de los accesos del proveedor a sus datos.

### 2.4 Seguridad de plataforma
Configuración por entorno, secretos fuera del código, rotación de credenciales, autenticación con expiración corta y revocación, limitación de intentos, y cifrado forzado en tránsito.

### 2.5 Integridad y rendimiento
Paginación, índices, transacciones, bloqueos de concurrencia en pagos y saldos, máquina de estados de pedido y producción, numeración por empresa, y stock incremental.

### 2.6 Módulo comercial SaaS
Planes con límites de volumen y de funciones, contadores de consumo, suscripción, cobro recurrente, gestión de impago, y exportación de datos.

### 2.7 Rediseño de interfaz
Sistema de diseño en código y reconstrucción de las pantallas del circuito comercial y de producción. Las pantallas restantes heredan la identidad visual sin reconstruirse.

### 2.8 Programa de validación
Alta de cuentas a talleres validadores, instrumentos legales, guía de primeros pasos, canal de soporte y recolección estructurada de feedback.

## 3. Entregables

| Entregable | Hito |
|---|---|
| Sistema con aislamiento multiempresa verificado | Semana 2 |
| Roles y auditoría operativos | Semana 4 |
| Cuentas abiertas a talleres validadores | **Semana 6** |
| Planes, límites y cobro probados | Semana 8 |
| Producto comercializable con clientes pagos | **Semana 10** |
| Expediente documental completo conforme a `INZ-DOC-STD-001` | Continuo |

## 4. Excluido

| Exclusión | Motivo |
|---|---|
| **Integración con impresoras** | Decisión D-004. Diferida al backlog. |
| Funcionalidad nueva de negocio | Alcance congelado |
| Registro autoservicio | El alta la hace el operador hasta después de la semana 10 |
| Panel de operador propio | Se usa el administrador de Django restringido |
| Segundo factor de autenticación | Fuera del horizonte de diez semanas |
| Operación multisede | Sin demanda |
| Integración fiscal propia | Se usa proveedor externo |
| Aplicación móvil | Fuera de alcance |
| Reconstrucción de finanzas, costos, empleados, calendario y reportes en el front | Heredan la identidad visual sin rehacerse |
| Migración de datos de sistemas anteriores del cliente | No aplica: los validadores arrancan de cero |

## 5. Supuestos

1. Los talleres validadores son alumnos ya identificados y disponibles en la semana 6.
2. El equipo se mantiene en tres desarrolladores, un diseñador y un administrador durante las diez semanas.
3. El asesoramiento legal está disponible desde la semana 1.
4. No aparece un cliente grande que exija atención dedicada antes de la semana 10.
5. El alcance funcional no se amplía por el feedback de la validación.

## 6. Límites

- El sistema no opera con datos reales de más de una empresa hasta que los seis escenarios de la prueba de ataque fallen.
- No se abre ninguna cuenta a un tercero sin confidencialidad y consentimiento firmados.
- No se cobra a ningún cliente sin términos y condiciones publicados.

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
