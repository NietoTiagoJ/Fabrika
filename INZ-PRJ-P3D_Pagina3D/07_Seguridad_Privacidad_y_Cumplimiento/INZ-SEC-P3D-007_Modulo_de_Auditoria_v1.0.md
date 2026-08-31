---
codigo: INZ-SEC-P3D-007
titulo: Modulo_de_Auditoria
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-SEC-P3D-007 · Modulo_de_Auditoria

| | |
|---|---|
| **Código** | `INZ-SEC-P3D-007` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

> **Propósito.** Especificación del registro de auditoría: qué se registra, cómo se captura, quién lo consulta y por cuánto tiempo se conserva.

---

## 1. Para qué existe

Tres razones, en orden de urgencia:

1. **Investigar incidentes.** Hoy, si una empresa reclama que le desaparecieron pedidos o que un movimiento financiero cambió, no hay ninguna forma de saber qué pasó. Sin logs y sin auditoría, la respuesta al cliente es "no sé".
2. **Obligación contractual.** Los términos y condiciones de un SaaS que maneja datos financieros de terceros comprometen trazabilidad. Sin ella, cualquier reclamo es indefendible.
3. **Confianza operativa dentro del taller.** Cuando el dueño puede ver quién cambió un precio o quién anuló un pago, el sistema deja de ser una caja negra.

Hay además una razón que aparece pronto: el back-office del operador va a poder entrar como un cliente para dar soporte. **Ese acceso tiene que quedar registrado y el cliente tiene que poder verlo.** Es la diferencia entre un proveedor serio y uno que mira los datos de sus clientes sin control.

---

## 2. Lo que ya existe y sirve de modelo

`production.ProductionEvent` es una bitácora bien hecha: registra tipo de evento, valor anterior, valor nuevo, autor, fecha y clave de idempotencia. El módulo de auditoría es esa misma idea generalizada a todo el sistema.

`orders.OrderStatusHistory` hace lo mismo para pedidos, y `printers.PrinterStatusLog` para impresoras. Tres implementaciones parciales del mismo concepto. El módulo las unifica sin eliminarlas: `ProductionEvent` sigue siendo la bitácora funcional que el usuario ve en la pantalla de producción; `AuditLog` es la trazabilidad técnica transversal.

---

## 3. Modelo

```python
class AuditLog(models.Model):
    # Quién
    company    = models.ForeignKey("tenants.Company", on_delete=models.CASCADE, related_name="audit_logs")
    user       = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL)
    actor_type = models.CharField(max_length=20, choices=ACTOR_TYPES, default="user")
                 # user | system | agent | support | api

    # Qué
    action      = models.CharField(max_length=40, choices=ACTIONS)
                  # create | update | delete | login | login_failed | logout
                  # status_change | export | permission_change | impersonate_start | impersonate_end
    object_type = models.CharField(max_length=80, blank=True)   # 'orders.Order'
    object_id   = models.CharField(max_length=40, blank=True)
    object_repr = models.CharField(max_length=200, blank=True)  # 'PED-000123 - Juan Pérez'

    # Detalle
    changes = models.JSONField(default=dict, blank=True)   # {"status": ["pending","approved"]}
    context = models.JSONField(default=dict, blank=True)   # motivo, endpoint, id de request

    # Dónde
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.CharField(max_length=300, blank=True)
    request_id = models.CharField(max_length=40, blank=True)

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["company", "-created_at"]),
            models.Index(fields=["company", "object_type", "object_id"]),
            models.Index(fields=["company", "user", "-created_at"]),
            models.Index(fields=["company", "action", "-created_at"]),
        ]
```

**El registro es inmutable.** No hay `update`, no hay `delete`, ni siquiera desde el admin de Django. El `ModelViewSet` correspondiente es `ReadOnlyModelViewSet`. Un log de auditoría editable no es un log de auditoría.

---

## 4. Qué se registra

### Siempre, sin excepción

| Evento | Por qué |
|---|---|
| Login exitoso y fallido | Detección de fuerza bruta y de accesos indebidos |
| Cambio de contraseña y de email | Toma de cuenta |
| Alta, baja y cambio de rol de un usuario | Escalada de privilegios |
| Todo cambio de estado de `Order` y `ProductionQueue` | Es el circuito operativo del negocio |
| Alta, anulación y modificación de `OrderPayment` | Dinero |
| Todo `FinancialMovement` | Dinero |
| Alta y modificación de `Cost` y `EmployeeCost` | Dinero y datos sensibles |
| Ajustes de inventario (`movement_type = adjustment`) | Es el movimiento que puede reescribir el stock |
| Aprobación y rechazo de `QualityCheck` | Habilita el cierre de producción |
| Cambios en `CompanySettings` y `CostSetting` | Determinan los precios de venta |
| Acceso a datos de `Employee` | Contiene salarios |
| Exportación de datos | Exfiltración |
| Impersonación desde el back-office | Acceso del proveedor a datos del cliente |
| Cambio de plan y de suscripción | Comercial |

### Nunca

- Consultas de lectura corrientes. Auditar cada `GET` multiplica el volumen por cincuenta sin agregar información útil. La excepción es `Employee`, por los datos salariales.
- Contenido de campos sensibles. El log guarda que un campo cambió, **no su valor**, cuando el campo es una contraseña, un token, una credencial o un número de documento. En esos casos: `{"password": ["***", "***"]}`.

---

## 5. Cómo se captura

Tres mecanismos, según el caso.

### 5.1 Mixin en el viewset — el caso general

```python
class AuditedViewSetMixin:
    audit_actions = ["create", "update", "partial_update", "destroy"]

    def perform_create(self, serializer):
        super().perform_create(serializer)
        audit(self.request, "create", serializer.instance)

    def perform_update(self, serializer):
        before = snapshot(serializer.instance)
        super().perform_update(serializer)
        audit(self.request, "update", serializer.instance, diff(before, serializer.instance))
```

### 5.2 Servicio explícito — para las acciones de negocio

Las transiciones de estado no pasan por `update`: pasan por acciones (`approve`, `mark-ready`, `close`). Ahí se llama directo:

```python
audit(request, "status_change", order,
      changes={"status": [previo, order.status]},
      context={"motivo": request.data.get("reason", "")})
```

### 5.3 Señales de autenticación

`user_logged_in`, `user_login_failed` y `user_logged_out` de Django ya existen. Solo hay que conectarlas.

**El registro nunca puede tumbar la operación.** Si escribir en `AuditLog` falla, se captura la excepción, se manda a Sentry y la operación del usuario sigue. Es la única excepción a la regla de no silenciar errores, y se documenta en el código.

---

## 6. Contexto del request

El middleware de tenant ya fija la empresa activa. Se extiende para llevar también usuario, IP, user-agent y un `request_id` único, en el mismo `ContextVar`. Así el servicio de auditoría no necesita recibir el `request` como parámetro y puede llamarse desde un servicio de dominio.

El `request_id` se devuelve además en una cabecera de respuesta: cuando un cliente reporta un error, ese identificador conecta lo que vio con lo que quedó en el log.

---

## 7. Qué ve el usuario

| Vista | Quién accede | Contenido |
|---|---|---|
| **Historial del registro** | Quien puede ver el registro | Panel lateral en pedido, producción, cliente: qué cambió, quién y cuándo |
| **Actividad de la empresa** | `owner` y `admin` | Listado filtrable por usuario, acción, tipo y rango de fechas |
| **Accesos de soporte** | `owner` | Cada vez que el proveedor entró a sus datos, con motivo y duración |
| **Back-office** | Personal de la plataforma | Auditoría transversal para investigar incidentes |

Endpoints:

```
GET /api/audit/                       listado filtrable, paginado, del tenant activo
GET /api/audit/object/{tipo}/{id}/    historial de un registro puntual
GET /api/audit/support-access/        accesos del proveedor (visible para el owner)
```

Todos de solo lectura, con permiso por rol, y filtrados por el tenant activo como cualquier otro recurso.

---

## 8. Volumen y retención

Estimación para un taller activo: 400 a 800 registros por día. Con 20 talleres, entre 3 y 5 millones de filas al año. No es problemático si está bien indexado y particionado.

| Antigüedad | Dónde vive |
|---|---|
| 0–12 meses | Tabla principal, particionada por mes, consultable desde la app |
| 12–24 meses | Particiones archivadas, consultables desde el back-office |
| > 24 meses | Exportadas a almacenamiento frío y eliminadas de la base |

Los eventos de seguridad —login, cambios de rol, impersonación— se retienen 24 meses en caliente.

**La retención se declara en los términos y condiciones**, y es una de las definiciones que el administrador tiene que cerrar con asesoramiento legal.

---

## 9. Plan de trabajo

| Día | Tarea |
|---|---|
| 1 | Modelo, migración, índices, particionado |
| 2 | Contexto de request extendido + servicio `audit()` + diff de campos + enmascarado de sensibles |
| 3 | `AuditedViewSetMixin` aplicado a los viewsets de escritura |
| 4 | Acciones de negocio: estados de pedido y producción, pagos, movimientos financieros, ajustes de stock |
| 5 | Señales de autenticación + endpoints de consulta + permisos |
| 6 | Tests: que se registra lo que debe, que no se registran valores sensibles, que el log es inmutable, que está aislado por tenant |

**Dependencia:** el bloque 1 de la migración de tenancy (`TenantScopedModel` y middleware) tiene que estar listo antes del día 2.

---

## 10. Criterio de terminado

- [ ] Los 14 eventos de la sección 4 se registran
- [ ] Ningún valor sensible aparece en `changes`
- [ ] `AuditLog` no se puede modificar ni borrar desde ninguna vía, incluido el admin
- [ ] Un fallo al auditar no interrumpe la operación del usuario
- [ ] El listado responde en menos de 300 ms con un millón de filas
- [ ] El owner ve los accesos de soporte a sus datos
- [ ] Test de aislamiento: el tenant A no ve la auditoría de B

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Migración a la norma INZ-DOC-STD-001 del documento producido el 25/08/2026 antes de la adopción. Contenido sin cambios; se agrega encabezado de control. |
