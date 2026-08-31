---
codigo: INZ-SEC-P3D-002
titulo: Autenticacion_y_Sesiones
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-SEC-P3D-002 · Autenticacion_y_Sesiones

| | |
|---|---|
| **Código** | `INZ-SEC-P3D-002` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

## 1. Estado actual

| Control | Hoy | Objetivo |
|---|---|---|
| Mecanismo | Token JWT (SimpleJWT) | Se mantiene |
| Vigencia del token de acceso | **24 horas** | **30 minutos** |
| Vigencia del token de refresco | 7 días | 7 días |
| Rotación de refresco | Configurada pero **no funciona**: falta la aplicación de lista negra en la configuración | Operativa |
| Revocación | **No existe** | Lista negra efectiva |
| Cierre de sesión | **No existe endpoint** | Implementado |
| Límite de intentos | **No existe** | 5 intentos, bloqueo progresivo |
| Segundo factor | No existe | Fuera del horizonte de 10 semanas |
| Recuperación de contraseña | No existe | Sprint 3 |

**Consecuencia del estado actual.** Un token filtrado da acceso durante 24 horas sin posibilidad de revocarlo, y el endpoint de ingreso acepta intentos ilimitados sin bloqueo, sin desafío y sin alerta.

## 2. Diseño objetivo

### 2.1 Ingreso
Usuario y contraseña contra `POST /api/auth/login/`. Devuelve token de acceso de 30 minutos y token de refresco de 7 días. Antes de emitir se verifica: cuenta activa, pertenencia activa a al menos una empresa, y suscripción no dada de baja.

### 2.2 Selección de empresa
Un usuario puede pertenecer a más de una empresa. Si tiene más de una pertenencia activa, la interfaz presenta el selector y la empresa activa se resuelve por sesión. El middleware de contexto la fija en cada petición.

### 2.3 Refresco y rotación
`POST /api/auth/refresh/` rota el token de refresco y **coloca el anterior en lista negra**. Para que funcione, `rest_framework_simplejwt.token_blacklist` debe estar declarada entre las aplicaciones instaladas — hoy no lo está, y por eso la rotación es silenciosamente inefectiva.

### 2.4 Cierre de sesión
`POST /api/auth/logout/` invalida el token de refresco presentado. El de acceso expira solo en 30 minutos.

### 2.5 Límite de intentos

| Ámbito | Límite |
|---|---|
| Ingreso por dirección de origen | 10 por minuto |
| Ingreso por cuenta | 5 intentos consecutivos fallidos → bloqueo de 15 minutos |
| Recuperación de contraseña | 3 por hora por cuenta |
| Resto de la API, usuario autenticado | 1.000 por hora |
| Usuario anónimo | 60 por hora |

Todo intento fallido se registra en la auditoría. Cinco fallos consecutivos generan además una notificación al titular de la empresa.

### 2.6 Contraseñas
Mínimo 10 caracteres. Se conservan los validadores de Django ya activos: similitud con datos del usuario, longitud mínima, contraseñas comunes y contraseñas solo numéricas. **No se exigen símbolos**: en la práctica empeora las contraseñas que la gente elige. Almacenamiento con la función de derivación por defecto de Django.

### 2.7 Consideración sobre el almacenamiento del token en el navegador
El token de refresco en una cookie de solo HTTP reduce la exposición ante inyección de scripts. Se evalúa en el sprint 3 junto con el frontend nuevo; si no entra, se documenta como deuda.

## 3. Criterios de verificación

- [ ] La aplicación de lista negra está instalada y la rotación invalida efectivamente el token anterior
- [ ] El token de acceso expira en 30 minutos
- [ ] Existe cierre de sesión y funciona
- [ ] El sexto intento fallido consecutivo es rechazado
- [ ] Todo ingreso, fallido o exitoso, queda en la auditoría
- [ ] Un usuario sin pertenencia activa no obtiene token

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
