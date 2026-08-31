---
codigo: INZ-CFG-P3D-001
titulo: Repositorios_y_Control_de_Versiones
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-CFG-P3D-001 · Repositorios_y_Control_de_Versiones

| | |
|---|---|
| **Código** | `INZ-CFG-P3D-001` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

## 1. Repositorios

| Repositorio | Contenido | Propietario | Rama principal | Visibilidad |
|---|---|---|---|---|
| Pagina3d | Backend Django + frontend Angular actual | Inzentia | `main` | Privado |
| *A definir* | Frontend nuevo | Inzentia | `main` | Privado |
| *A definir* | Expediente documental `INZ-PRJ-P3D_Pagina3D` | Inzentia | `main` | Privado |

**Nota sobre el expediente.** Conforme a la sección 10.8 de la norma, la herramienta corporativa definitiva no está designada. Hasta su selección, el fundador autoriza y registra un repositorio por proyecto que cumpla los controles de esa sección; GitHub queda como alternativa provisional.

## 2. Estrategia de ramas

| Rama | Uso |
|---|---|
| `main` | Siempre desplegable. Protegida: no admite empuje directo. |
| `fix/<descripcion>` | Corrección de defecto |
| `feat/<descripcion>` | Funcionalidad — **congelada durante este proyecto** |
| `refactor/<descripcion>` | Reestructuración sin cambio de comportamiento |
| `chore/<descripcion>` | Higiene, dependencias, herramientas |

**Ninguna rama vive más de tres días sin integrarse.** Si una tarea es más larga, se divide.

## 3. Revisión

- Todo cambio requiere aprobación de otro desarrollador.
- **Los cambios que tocan tenencia multiempresa, serializers o permisos requieren aprobación de D1, sin excepción.**
- La revisión verifica los siete puntos de `INZ-DEV-P3D-001` §2.

## 4. Integración continua

| Verificación | Bloquea la incorporación |
|---|---|
| `pytest --cov` | Sí |
| `ruff check` | Sí |
| `manage.py makemigrations --check --dry-run` | Sí |
| `manage.py check --deploy` | Sí |
| Suite de aislamiento multiempresa | **Sí** |

## 5. Etiquetas y versiones del producto

| Elemento | Convención |
|---|---|
| Versión del producto | `vMayor.Menor.Parche` |
| Etiqueta de release | `v<version>` sobre `main` |
| Referencia en el expediente | Toda entrega registra su etiqueta y su suma de verificación en `INZ-DEL-P3D-001` |

## 6. Higiene pendiente

| Elemento | Acción |
|---|---|
| `backup_antes_limpieza.patch` (461 KB) versionado en la raíz | Trasladar a `99_Historico_y_Descartado` o eliminar del control de versiones |
| `.venv`, `.venv-1` y `backend/venv` versionados | Excluir del control de versiones |
| Sin archivo de exclusiones adecuado | Crear |
| Sin contenedor ni archivo de variables de ejemplo | Crear en el sprint 1 |

## 7. Código fuente y expediente

Conforme a la sección 8.4 de la norma: **el código fuente vivo permanece en su repositorio**. El expediente documenta y referencia; no almacena copias del código. Los paquetes congelados efectivamente entregados pueden copiarse en `12_Entrega_Aceptacion_y_Cierre/Paquetes_Entregados/`.

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
