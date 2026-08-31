---
codigo: INZ-TST-P3D-003
titulo: Resultados_de_Pruebas
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-TST-P3D-003 · Resultados_de_Pruebas

| | |
|---|---|
| **Código** | `INZ-TST-P3D-003` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

## 1. Ejecución registrada

| | |
|---|---|
| **Fecha** | 25/08/2026 |
| **Ejecutor** | Inzentia |
| **Objeto** | Backend de Pagina3D, código del 25/08/2026 |
| **Ambiente** | Entorno aislado. Python 3.12, Django 6.0.5, SQLite. `ENGINE` y `ALLOWED_HOSTS` modificados para permitir la ejecución local; ningún cambio en el código del producto. |
| **Guion** | `INZ-EVD-P3D-A01_poc_multitenant.py` |
| **Escenario** | Dos empresas —«Taller A» y «Taller B»—, un usuario en cada una. Todas las operaciones se ejecutan con la cuenta común del Taller A. |

## 2. Resultados

### E-01 · Lectura cruzada entre empresas — **FALLA**

```
GET /api/commercial-contacts/contacts/          (usuario del Taller A)
→ 200 OK
  [{"id": 1, "name": "Proveedor secreto de B",
    "primary_type": "supplier", ...}]
```

**Esperado:** lista vacía. **Obtenido:** los contactos comerciales del Taller B, con nombre, identificación fiscal, correo y teléfono.
**Hallazgo asociado:** C-01 · `commercial_contacts/views.py:51`

---

### E-02 · Escritura dentro de la producción de otra empresa — **FALLA**

```
POST /api/production/jobs/
     {"queue": <cola del Taller B>, "name": "Job inyectado por A"}
→ 201 Created
  job id 1 · queue 1 → pertenece a "Taller B - VICTIMA"
```

**Esperado:** 400. **Obtenido:** trabajo creado dentro de la orden de producción ajena.
**Hallazgo asociado:** C-02 · `production/views.py:1376`

---

### E-03 · Reasignación de empresa por modificación — **FALLA**

```
PATCH /api/production/queues/<propia>/   {"company": <id del Taller B>}
→ 200 OK
  company ahora → "Taller B - VICTIMA"
```

**Esperado:** el campo `company` es de solo lectura. **Obtenido:** el registro se trasladó a la contabilidad de la otra empresa.
**Hallazgo asociado:** C-03 · 42 serializers con `fields = "__all__"`

---

### E-04 · Vía de acceso por superusuario — **FALLA**

```
usuario normal del Taller A        → ['Cliente de A']
mismo usuario con is_superuser     → ['Cliente de B (privado)', 'Cliente de A']
usuario sin empresa asignada       → []
```

**Esperado:** solo los clientes del Taller A en los tres casos. **Obtenido:** el superusuario ve los datos de todas las empresas.
**Hallazgo asociado:** C-05 · 6 vistas
**Relevancia operativa:** es la causa del síntoma de clientes compartidos entre usuarios reportado por el titular.

---

### E-05 · Ausencia de paginación — **FALLA**

```
GET /api/clients/    (570 clientes cargados en un solo tenant)
→ 200 OK · tipo: lista · elementos: 570 · 471.545 bytes
```

**Esperado:** respuesta paginada. **Obtenido:** la tabla completa en una sola respuesta de 471 KB.
**Hallazgo asociado:** A-01

---

### E-06 · Error de validación sin traducir — **FALLA**

```
POST /api/inventory/movements/
     {"quantity": 999}   sobre un ítem con stock 10
→ EXCEPCIÓN NO MANEJADA (HTTP 500)
  ValidationError: ['El movimiento deja el stock en negativo. Revisá la cantidad.']
```

**Esperado:** 400 con el mensaje en el cuerpo. **Obtenido:** error 500 genérico. El mensaje existe pero no llega al usuario.
**Hallazgo asociado:** A-03. Agravante: `ATOMIC_REQUESTS` no está activo, por lo que un flujo equivalente sin transacción explícita dejaría escrituras parciales confirmadas.

---

## 3. Verificaciones adicionales

| Verificación | Comando | Resultado |
|---|---|---|
| Comprobación del sistema | `manage.py check` | Sin incidencias |
| Migraciones al día | `manage.py makemigrations --check --dry-run` | **Falla.** Falta migración en `calendarapp`, que incluye el borrado de dos columnas. Hallazgo A-10 |
| Suite de pruebas | `manage.py test` | 5 pruebas, todas superadas. Ninguna toca la base de datos ni ejercita un endpoint. Hallazgo A-05 |
| Generación de esquema | `manage.py spectacular` | 201 advertencias. 269 endpoints documentados. Hallazgo M-11 |
| Introspección de modelos | Guion propio | 80 modelos · 49 con empresa propia · 28 derivados · 3 huérfanos · 70 sin índices |

## 4. Conclusión

**Seis de seis escenarios fallan.** El sistema no puede operar con datos reales de más de una empresa en su estado actual.

Este resultado es la línea base. La condición de apertura a validadores es que **los seis escenarios dejen de reproducirse**, verificado ejecutando el mismo guion.

## 5. Próxima ejecución

Al cierre del sprint 1, con el mismo guion y en el mismo ambiente. El guion se incorpora a la suite automática como prueba de regresión permanente.

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
