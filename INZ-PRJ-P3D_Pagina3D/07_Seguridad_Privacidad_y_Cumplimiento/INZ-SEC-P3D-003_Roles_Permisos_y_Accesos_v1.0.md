---
codigo: INZ-SEC-P3D-003
titulo: Roles_Permisos_y_Accesos
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-SEC-P3D-003 · Roles_Permisos_y_Accesos

| | |
|---|---|
| **Código** | `INZ-SEC-P3D-003` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

## 1. Estado actual

La única regla de autorización del sistema es que el usuario esté autenticado. No existe modelo de roles, ni grupos, ni permisos por objeto. **Cualquier usuario de una empresa puede leer y modificar todo lo de esa empresa**, incluidos movimientos financieros, costos y datos de empleados con sus salarios.

Además, seis vistas contienen una rama que devuelve la tabla completa —de todas las empresas— cuando el usuario tiene la marca de superusuario. Es la causa del síntoma de clientes compartidos entre usuarios.

## 2. Modelo de autorización

### 2.1 Pertenencia

```
Membership
  user_id · company_id · role · is_active · invited_by · accepted_at
  restricción única (user, company)
```

Reemplaza al vínculo directo `User.company`. Un usuario puede pertenecer a varias empresas con roles distintos. Migración: se crea una pertenencia con rol `owner` por cada vínculo existente.

### 2.2 Matriz de roles

| Rol | Pedidos | Producción | Inventario | Presupuestos | Clientes | Finanzas | Costos | Empleados | Configuración | Usuarios |
|---|---|---|---|---|---|---|---|---|---|---|
| **owner** | RW | RW | RW | RW | RW | RW | RW | RW | RW | RW |
| **admin** | RW | RW | RW | RW | RW | RW | RW | RW | RW | RW* |
| **finance** | R | R | R | R | R | RW | RW | R | — | — |
| **sales** | RW | R | R | RW | RW | R‡ | — | — | — | — |
| **production** | R | RW | RW | — | R | — | — | — | — | — |
| **operator** | — | RW† | R | — | — | — | — | — | — | — |
| **viewer** | R | R | R | R | R | — | — | — | — | — |

\* `admin` no puede modificar ni eliminar al `owner`.
† `operator` actúa solo sobre trabajos asignados a sí mismo: iniciar, pausar, finalizar, reportar falla.
‡ `sales` ve el estado de pago de sus pedidos, no la caja de la empresa.

### 2.3 Aplicación

Los permisos se declaran en cada conjunto de vistas, no se dispersan en el código:

```python
class OrderViewSet(TenantViewSetMixin, ModelViewSet):
    required_permissions = {
        "list": "orders.view",     "retrieve": "orders.view",
        "create": "orders.change", "update": "orders.change",
        "destroy": "orders.delete",
        "approve": "orders.approve", "cancel": "orders.cancel",
    }
```

Una prueba automática recorre todos los conjuntos de vistas y falla si alguna acción no declara su permiso. Sin excepciones.

### 2.4 Superusuario

`is_superuser` deja de otorgar acceso a datos de empresas. Queda reservado para el personal de la plataforma y solo habilita el panel de operador. **El titular de un taller nunca debe tener esa marca.**

## 3. Acceso del proveedor a datos del cliente

Es la política que más confianza construye y la más fácil de omitir.

| Regla | Implementación |
|---|---|
| Nadie accede a datos de un cliente sin motivo registrado | Impersonación con campo de motivo obligatorio |
| El cliente ve cada acceso | Pantalla propia visible para el rol `owner` |
| La sesión de soporte caduca | 60 minutos, expiración automática |
| Todo acceso queda auditado | Evento `impersonate_start` / `impersonate_end` |
| El acceso directo a la base de producción está restringido | Dos personas, con registro y doble aprobación para escritura |

## 4. Criterios de verificación

- [ ] Existe `Membership` y `User.company` está deprecado
- [ ] Los siete roles están implementados
- [ ] Toda acción de todo conjunto de vistas declara su permiso
- [ ] Prueba automática por rol: un `operator` recibe 403 en finanzas, costos y empleados
- [ ] Las seis ramas de `is_superuser` fueron eliminadas
- [ ] La impersonación exige motivo, caduca y notifica al titular

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
