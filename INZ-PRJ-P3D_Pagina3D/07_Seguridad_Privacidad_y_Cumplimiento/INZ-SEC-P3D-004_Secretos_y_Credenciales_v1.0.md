---
codigo: INZ-SEC-P3D-004
titulo: Secretos_y_Credenciales
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-SEC-P3D-004 · Secretos_y_Credenciales

| | |
|---|---|
| **Código** | `INZ-SEC-P3D-004` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

> **Este documento no contiene secretos.** Define su gestión, custodia y rotación. Conforme a la norma, ningún valor real se almacena en el expediente.

## 1. Situación de partida

| Secreto | Estado | Acción |
|---|---|---|
| `SECRET_KEY` de Django | **En claro en `config/settings.py`, versionada en el repositorio** | **Rotar.** Está en el historial de Git: moverla no alcanza. |
| Contraseña de PostgreSQL | **En claro en `config/settings.py`** | **Rotar** y mover a variable de entorno |
| Credenciales de la pasarela de pago | No existen todavía | Nacer fuera del código |
| Credenciales de correo | No existen todavía | Idem |
| Credenciales de almacenamiento de archivos | No existen todavía | Idem |

**Regla que se incumple hoy.** Un secreto que estuvo versionado se considera comprometido de forma permanente. La corrección es rotarlo, no ocultarlo.

## 2. Gestión

### 2.1 Origen
Todo valor sensible se lee de variable de entorno mediante `python-decouple` —ya presente entre las dependencias y sin usar. Ningún valor por defecto de un secreto en el código.

### 2.2 Inventario

| Secreto | Ámbito | Rotación | Custodia |
|---|---|---|---|
| `SECRET_KEY` | Aplicación | Anual o ante sospecha | Gestor de secretos del proveedor |
| Contraseña de base de datos | Base | Semestral | Idem |
| Credenciales de pasarela | Cobro | Ante cambio de responsable | Idem |
| Credenciales de correo | Notificaciones | Anual | Idem |
| Claves de almacenamiento | Archivos | Semestral | Idem |
| Clave de cifrado de campo | Datos sensibles | **Nunca sin plan de recifrado** | Idem |

### 2.3 Archivo de ejemplo
`.env.example` declara **el nombre y el propósito** de cada variable, nunca su valor. Se actualiza en el mismo cambio que introduce una variable nueva.

### 2.4 Rotación
1. Generar el valor nuevo.
2. Cargarlo en el entorno sin retirar el anterior, cuando el sistema admita ambos.
3. Desplegar.
4. Verificar operación.
5. Retirar el valor anterior.
6. Registrar la rotación en la auditoría —el hecho, nunca el valor.

Rotación inmediata ante: salida de una persona con acceso, sospecha de exposición, aparición del secreto en un repositorio o registro, o incidente de seguridad.

### 2.5 Prohibiciones

- Ningún secreto en el código, ni siquiera de forma temporal.
- Ningún secreto en el expediente documental.
- Ningún secreto en un registro de eventos, mensaje de error ni traza de excepción.
- Ningún secreto por canal no cifrado —mensajería, correo, captura de pantalla.
- Ningún secreto de producción en el entorno de desarrollo.

## 3. Credenciales de terceros dentro del producto

Cuando el producto guarde credenciales de sistemas del cliente, se cifran con clave por empresa y **se excluyen explícitamente de los serializers**. Nota operativa: 42 serializers del sistema declaran `fields = "__all__"`, lo que devolvería cualquier campo nuevo sin que nadie lo advierta. La exclusión debe ser explícita y verificada por prueba automática.

## 4. Criterios de verificación

- [ ] `SECRET_KEY` y contraseña de base rotadas
- [ ] Ningún secreto en el repositorio, verificado con herramienta de detección
- [ ] `.env.example` completo y sin valores
- [ ] `check --deploy` sin advertencias
- [ ] Inventario de secretos actualizado con responsable y fecha de última rotación

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
