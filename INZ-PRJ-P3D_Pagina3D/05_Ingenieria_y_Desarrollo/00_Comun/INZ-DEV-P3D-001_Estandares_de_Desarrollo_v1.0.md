---
codigo: INZ-DEV-P3D-001
titulo: Estandares_de_Desarrollo
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-DEV-P3D-001 · Estandares_de_Desarrollo

| | |
|---|---|
| **Código** | `INZ-DEV-P3D-001` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

> **Propósito.** Convenciones de implementación, revisión de código, ramas, pruebas y definición de terminado.

Documento corto a propósito. Son las reglas mínimas que impiden que la auditoría se repita dentro de un año.

---

## 1. La regla que resume todas las demás

> **Ningún dato de una empresa puede llegar a otra. Si un cambio toca un modelo con `company`, no está terminado hasta que tenga su test de aislamiento.**

Todo lo demás en este documento existe para sostener esa regla.

---

## 2. Ramas y revisión

- Rama por tarea: `fix/`, `feat/`, `refactor/`, `chore/` + descripción corta en inglés.
- **Ninguna rama vive más de 3 días sin integrarse a `main`.** Si una tarea es más larga, se parte.
- `main` siempre desplegable. Si el CI está rojo, se arregla antes de seguir.
- Todo PR necesita una aprobación de otro desarrollador.
- **Los PR que tocan modelos con `company`, serializers o permisos requieren aprobación de D1.** Sin excepción, ni siquiera para cambios triviales.

### Qué mira quien revisa

1. ¿Filtra por tenant en lectura **y** en escritura?
2. ¿El campo `company` es de solo lectura en el serializer?
3. ¿Los FK a otros modelos tienen su queryset limitado al tenant?
4. ¿La acción declara su permiso por rol?
5. ¿Hay tests? ¿Cubren el error, no solo el camino feliz?
6. ¿Escribe en la base sin transacción?
7. ¿Hace una consulta por cada elemento de una lista?

Si la respuesta a alguna de las primeras cuatro es "no", el PR no se aprueba. No es rigidez: es que ya sabemos qué pasa cuando se relajan.

---

## 3. Definición de terminado

Una tarea está terminada cuando:

1. Está en `main` y desplegada en staging.
2. Tiene tests del camino feliz y de al menos dos casos de error.
3. **Si toca un modelo con `company`: tiene test de aislamiento entre tenants.**
4. Si toca un endpoint: declara su permiso y tiene test de autorización.
5. Pasó revisión de otro desarrollador.
6. CI en verde: `pytest`, `ruff`, `makemigrations --check`, `check --deploy`.
7. Si cambia el comportamiento visible, la documentación está actualizada.
8. Si es migración de datos, se ensayó sobre una copia de la base real.

---

## 4. Reglas de código

### Multi-tenancy

```python
# ✅ Modelo
class MiModelo(TenantScopedModel):
    ...

# ✅ Serializer
class MiSerializer(TenantScopedSerializer):
    class Meta:
        model = MiModelo
        fields = [...]          # explícito, nunca "__all__"

# ✅ ViewSet
class MiViewSet(TenantViewSetMixin, ModelViewSet):
    required_permissions = {"list": "mimodelo.view", "create": "mimodelo.change"}
```

**Prohibido:**

- `fields = "__all__"` en cualquier serializer nuevo.
- `Model.objects.all()` sin pasar por el manager de tenant.
- `all_objects` sin un comentario que lo justifique y sin revisión de un segundo desarrollador.
- Cualquier rama `if user.is_superuser:` en un queryset de tenant.

### Consultas

- Todo listado paginado. Sin excepciones.
- `select_related` / `prefetch_related` para cualquier relación que se serialice.
- Ninguna consulta dentro de un bucle.
- Todo modelo que se filtre por `company` + `status` y se ordene por fecha necesita su índice compuesto.
- Antes de dar por terminado un endpoint de listado, mirarlo con `django-debug-toolbar` o `assertNumQueries`.

### Escrituras

- `ATOMIC_REQUESTS` está activo, pero las operaciones de varios pasos se envuelven igual en `transaction.atomic()` explícito.
- `select_for_update()` sobre el agregado antes de mutar stock, saldo o contador.
- `F()` en vez de leer-modificar-guardar sobre valores numéricos concurrentes.
- Toda operación de negocio que pueda repetirse acepta `idempotency_key`. El patrón ya está en `InventoryMovement` y `ProductionQueue`: seguirlo.

### Errores

- **Nunca `except Exception: pass`.** Si hay que tragarse un error, se registra con contexto y se comenta por qué.
- Las excepciones de negocio son `rest_framework.exceptions.ValidationError`, no `django.core.exceptions.ValidationError`.
- Los mensajes de error son para el usuario: en español, concretos y accionables. "La cantidad supera el stock disponible (12 g)" y no "Error de validación".

### Lógica de negocio

- Las vistas orquestan; no calculan. La lógica va en `services.py`.
- Ningún método de vista supera las 50 líneas.
- Ningún archivo supera las 800 líneas. `production/views.py` tiene 1.982 y `inventory/views.py` 2.055: se parten al tocarlos.
- Las señales quedan para efectos triviales. Cualquier cosa que escriba en otra app va en un servicio invocado explícitamente.

---

## 5. Pruebas

| Tipo | Qué verifica | Obligatorio en |
|---|---|---|
| **Aislamiento** | El tenant A no lee ni escribe datos de B | Todo modelo con `company` |
| **Autorización** | Cada rol puede lo que debe y nada más | Todo endpoint |
| **Dominio** | Las reglas de negocio se cumplen | Estados, cálculos, transiciones |
| **Concurrencia** | Dos operaciones simultáneas no corrompen | Stock, saldos, contadores, numeración |
| **Integración** | El endpoint responde lo que promete | Los flujos principales |

**Objetivos de cobertura:** semana 4 → 30% · semana 8 → 60% · semana 12 → 70% en `production`, `inventory`, `finance` y `orders`.

`docs/poc_multitenant.py` se ejecuta en cada demo quincenal. Mientras alguno de sus escenarios siga devolviendo 200 o 201, el sistema no sale a producción.

---

## 6. Migraciones

- Se revisan **a mano** antes de commitear. `makemigrations` genera borrados de columnas sin avisar.
- Toda migración que borre o renombre una columna se discute en el equipo antes de mergear.
- Toda migración de datos se ensaya sobre una copia de la base real, no sobre una base vacía.
- Migraciones de esquema y de datos, separadas.
- `makemigrations --check` corre en el CI y bloquea el merge si hay modelos sin migrar.

---

## 7. Configuración y secretos

- Ningún secreto en el código. Nunca. Ni "temporalmente".
- `settings/base.py`, `settings/dev.py`, `settings/prod.py`.
- Todo valor que cambie entre entornos sale de variable de entorno vía `python-decouple` — ya está en `requirements.txt`.
- `.env.example` actualizado con cada variable nueva.
- Si un secreto se filtra al repositorio: **se rota**. Borrarlo del código no alcanza; queda en el historial de git.

---

## 8. Herramientas

| | |
|---|---|
| Formato y lint | `ruff` (formateo + linting), línea de 100 |
| Tipos | `mypy` en modo permisivo sobre código nuevo |
| Pruebas | `pytest` + `pytest-django` + `factory_boy` |
| Ganchos | `pre-commit` con ruff y `makemigrations --check` |
| Integración continua | GitHub Actions en cada PR |

El CI ejecuta: `ruff check` · `pytest --cov` · `makemigrations --check --dry-run` · `check --deploy`. Los cuatro en verde o no se mergea.

---

## 9. Convenciones

- **Código en inglés:** nombres de modelos, campos, funciones y variables.
- **Comentarios y docstrings en español.**
- **Mensajes al usuario en español rioplatense**, consistentes con lo que ya existe.
- Nombres descriptivos. `qs`, `d`, `tmp` no pasan revisión.
- Un comentario explica *por qué*, no *qué*. Si hace falta explicar el qué, el código está mal escrito.

---

## 10. Documentación viva

Estos documentos se actualizan en el mismo PR que cambia el comportamiento, no después:

- `AGENTS.md` — arquitectura, flujos y estados. **Hoy está desincronizado del código** (ver A-09): se corrige en el sprint 4 y a partir de ahí se mantiene.
- `README.md` del backend — cómo levantar el proyecto, cargar datos de prueba y correr los tests.
- `.env.example` — toda variable nueva.
- El schema de OpenAPI es el contrato con el front. Si genera advertencias, el front va a generar tipos incorrectos: se corrigen, no se ignoran.

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Migración a la norma INZ-DOC-STD-001 del documento producido el 25/08/2026 antes de la adopción. Contenido sin cambios; se agrega encabezado de control. |
