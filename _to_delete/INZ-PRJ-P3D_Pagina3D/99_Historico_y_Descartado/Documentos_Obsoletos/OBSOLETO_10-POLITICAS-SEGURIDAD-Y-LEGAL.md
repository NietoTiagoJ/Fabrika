# Políticas de seguridad, datos y marco legal

**Versión:** 1.0
**Fecha:** 25/08/2026
**Responsable:** administración, con asesoramiento legal
**Jurisdicción de referencia:** Argentina · Ley 25.326 de Protección de los Datos Personales y su marco de actualización

> Este documento organiza las decisiones y define borradores de política. **No es asesoramiento legal.** Los textos que salen a producción —términos, condiciones y política de privacidad— tienen que pasar por un abogado antes de publicarse. Lo que sigue es el insumo para esa consulta, que es la parte cara de preparar y la que el equipo puede resolver sin abogado.

---

## 1. Por qué esto no puede esperar al final

Vender software que guarda los clientes, las finanzas y los sueldos de otras empresas cambia la naturaleza del negocio. Deja de ser "un sistema" y pasa a ser un **encargado de tratamiento de datos de terceros**, con obligaciones concretas.

Tres consecuencias inmediatas:

1. **Sin términos y condiciones publicados no se puede cobrar.** Un cobro recurrente sin contrato aceptado es un cobro impugnable.
2. **El taller cliente es responsable de los datos de *sus* clientes, y Pagina3D es su encargado.** Esa relación tiene que estar escrita. Si no lo está, la responsabilidad ante un incidente es de resolución incierta y probablemente compartida.
3. **Un incidente sin política previa se maneja improvisando**, que es la peor forma de manejarlo.

El costo de preparar esto en la semana 2 es una consulta legal. El costo de improvisarlo después de un incidente es el negocio.

---

## 2. Clasificación de los datos

Antes de escribir una política hay que saber qué se guarda. Del análisis de los 80 modelos:

| Nivel | Qué incluye | Dónde vive | Tratamiento |
|---|---|---|---|
| **Crítico** | Salarios y datos de contrato (`employees.Employee`, `costs.EmployeeCost`), movimientos financieros, saldos de caja | `employees`, `costs`, `finance` | Acceso solo con rol `owner`, `admin` o `finance`. Todo acceso auditado. Cifrado en reposo. |
| **Personal** | Nombre, DNI/CUIT, domicilio, teléfono y email de clientes y contactos comerciales | `clients`, `commercial_contacts` | Datos personales de terceros bajo Ley 25.326. Exportables y eliminables a pedido. |
| **Comercial sensible** | Márgenes, costos, precios de proveedor, recetas de producto | `quotes`, `costs`, `inventory.ProductBOM` | Es el secreto industrial del taller. Su fuga entre tenants es el peor escenario. |
| **Operativo** | Pedidos, producciones, stock, calendario | `orders`, `production`, `inventory` | Aislamiento estándar por tenant |
| **Propiedad intelectual** | Archivos STL, 3MF, GCODE del cliente | `filesmanager`, almacenamiento | **Son diseños que no nos pertenecen.** Nunca se acceden, nunca se usan, nunca se comparten. Debe decirlo el contrato. |
| **De plataforma** | Credenciales, tokens, logs de auditoría, datos de suscripción | `accounts`, `billing`, `AuditLog` | Contraseñas con hash. Tokens nunca en claro. Auditoría inmutable. |

**El punto de los archivos merece énfasis.** Un taller que sube el STL de un cliente suyo está confiando propiedad intelectual ajena. Que el contrato diga explícitamente que Pagina3D no accede, no analiza y no reutiliza esos archivos es a la vez una obligación y un argumento de venta.

---

## 3. Política de seguridad — decisiones a tomar

Cada fila es una decisión del administrador. La columna "recomendación" es lo que propone el equipo técnico.

### 3.1 Acceso

| Decisión | Recomendación | Nota |
|---|---|---|
| Largo mínimo de contraseña | 10 caracteres, sin exigir símbolos | Los validadores de Django ya están activos. Exigir símbolos empeora las contraseñas en la práctica. |
| Segundo factor | Opcional, y **obligatorio para `owner` y `admin`** desde la semana 10 | No entra en las 6 semanas |
| Duración de sesión | Access token 30 min, refresh 7 días | Hoy el access dura 24 h y no hay revocación (C-08) |
| Bloqueo por intentos fallidos | 5 fallos → 15 min de bloqueo por cuenta e IP | Hoy no hay ninguno (C-09) |
| Quién puede invitar usuarios | Solo `owner` y `admin` | |
| Baja de un usuario | Desactiva el `Membership`, **no borra el histórico** | La trazabilidad se rompe si se borra al autor |

### 3.2 Acceso del proveedor a datos del cliente

Es la política que más confianza construye y la más fácil de olvidar.

| Regla | |
|---|---|
| Nadie del equipo accede a datos de un cliente sin un motivo registrado | Impersonación con campo de motivo obligatorio |
| El cliente ve cada acceso | Pantalla propia, visible para el `owner` |
| La sesión de soporte tiene duración máxima | 60 minutos, luego expira sola |
| Se elimina el bypass de `is_superuser` | Ya está en el plan (C-05) |
| El acceso directo a la base de producción queda restringido | Dos personas, con registro y doble aprobación para escritura |

### 3.3 Infraestructura

| Decisión | Recomendación |
|---|---|
| Cifrado en tránsito | HTTPS forzado, HSTS activo. Sin excepciones. |
| Cifrado en reposo | Cifrado de disco del proveedor + cifrado de campo para credenciales |
| Backups | Diario con retención 30 días + point-in-time recovery de 7 días |
| **Prueba de restauración** | **Mensual, ejecutada de verdad y anotada.** Un backup no probado no es un backup. |
| Ubicación de los datos | Definir región y **declararla en la política de privacidad** |
| Acceso a producción | Solo por VPN o lista de IPs. Nunca desde una máquina personal sin cifrado de disco. |
| Dependencias | Revisión mensual de vulnerabilidades. Actualizaciones de seguridad en 7 días. |

### 3.4 Retención

| Dato | Retención | Motivo |
|---|---|---|
| Datos operativos del tenant activo | Mientras dure la suscripción | |
| Datos tras la baja | 70 días, luego borrado definitivo | Ventana de recuperación y exportación |
| Auditoría general | 12 meses en caliente, 24 en archivo | Investigación de incidentes |
| Auditoría de seguridad (login, roles, impersonación) | 24 meses en caliente | |
| Logs de aplicación | 90 días | |
| Facturas y comprobantes de la plataforma | Lo que exija la normativa fiscal | Obligación legal, prevalece sobre el pedido de borrado |
| Backups | 30 días | Un borrado a pedido tarda hasta 30 días en desaparecer de los backups. **Hay que decirlo.** |

---

## 4. Plan de respuesta a incidentes

No hace falta un manual de cien páginas. Hace falta que exista y que alguien lo haya leído antes.

### Clasificación

| Nivel | Qué es | Ejemplo |
|---|---|---|
| **P1 — Crítico** | Fuga de datos entre clientes, acceso no autorizado, pérdida de datos | Un cliente ve datos de otro |
| **P2 — Alto** | Sistema caído o función central inutilizable | No se puede facturar ni cargar pedidos |
| **P3 — Medio** | Función secundaria rota, con alternativa | Los reportes no cargan |
| **P4 — Bajo** | Molestia sin impacto operativo | Un ícono mal alineado |

### Respuesta ante P1

| Plazo | Acción |
|---|---|
| 0–1 h | Contener: suspender el acceso comprometido, aislar el problema |
| 1–4 h | Determinar el alcance con la auditoría y los logs. **Sin auditoría, este paso es imposible** — es la razón por la que el módulo entra en la semana 3. |
| 4–24 h | Notificar a los clientes afectados. Qué pasó, qué datos, qué hicimos, qué tienen que hacer ellos. |
| 24–72 h | Notificar a la autoridad de aplicación si corresponde. **Definir con el abogado cuándo corresponde.** |
| 7 días | Informe de causa raíz y corrección desplegada |

**Regla de comunicación:** se avisa aunque no se sepa todavía el alcance completo. Un cliente que se entera por otro lado deja de ser cliente. Uno al que se le avisó rápido y con honestidad, muchas veces se queda.

### Contactos

Antes del lanzamiento hay que tener escrito, en un lugar accesible fuera del sistema: quién es el responsable técnico de guardia, quién comunica a los clientes, el teléfono del abogado, y el contacto de soporte del proveedor de infraestructura.

---

## 5. Términos y condiciones — qué tiene que cubrir

Insumo para la consulta legal.

| Sección | Puntos que no pueden faltar |
|---|---|
| **Objeto** | Licencia de uso de software como servicio. No es venta ni desarrollo a medida. |
| **Titularidad de los datos** | **Los datos son del cliente.** Pagina3D es encargado del tratamiento. |
| **Propiedad intelectual de los archivos** | Los STL, 3MF y GCODE son del cliente o de sus clientes. No se accede, no se analiza, no se reutiliza, no se entrena nada con ellos. |
| **Disponibilidad** | Objetivo de disponibilidad. Ventanas de mantenimiento. **No prometer un porcentaje que no se pueda medir.** |
| **Suscripción y pagos** | Precios, ciclo, renovación automática, aumentos con preaviso, política de reembolso |
| **Impago** | Suspensión en solo lectura tras N días. **Los datos nunca se retienen como rehén.** |
| **Baja** | Cómo se da de baja, ventana de exportación, plazo de borrado |
| **Límites de responsabilidad** | Tope de indemnización. Exclusión por lucro cesante. |
| **Uso aceptable** | Prohibición de reventa, de ingeniería inversa, de sobrecarga deliberada |
| **Soporte** | Canal, horario, tiempo de respuesta por plan |
| **Modificaciones** | Cómo se comunican los cambios y con cuánta anticipación |
| **Ley aplicable y jurisdicción** | |

### Política de privacidad

| Sección | Contenido |
|---|---|
| Qué datos se recolectan | Del usuario del sistema y de los terceros que el cliente carga |
| Con qué finalidad | Prestar el servicio. Nada más. |
| Base legal | Ejecución del contrato |
| Con quién se comparten | Proveedor de infraestructura, pasarela de pago, servicio de email. **Nombrarlos.** |
| Dónde se alojan | Región. Si es fuera del país, decirlo. |
| Cuánto se conservan | La tabla de la sección 3.4 |
| Derechos del titular | Acceso, rectificación, supresión y portabilidad. Cómo ejercerlos y en qué plazo se responde. |
| Cookies | Cuáles y para qué |
| Contacto | Responsable de datos, con email real que alguien lea |

### Anexo de tratamiento de datos

Documento aparte que regula la relación cliente-proveedor sobre los datos de terceros: qué puede hacer Pagina3D con ellos, qué medidas de seguridad aplica, qué subencargados usa, y qué pasa al terminar el contrato. Los clientes más grandes lo van a pedir; tenerlo listo acelera la venta.

---

## 6. Facturación fiscal

Es la definición que más veces bloquea un lanzamiento y la que menos se anticipa.

| Decisión | Nota |
|---|---|
| Condición ante AFIP | Determina qué tipo de comprobante se emite |
| Punto de venta electrónico | Trámite previo, con demora |
| Tipo de comprobante por cliente | Depende de la condición fiscal de cada taller. `CommercialContact` **ya tiene el campo `tax_condition`** con las opciones correctas: aprovecharlo. |
| Proveedor de facturación electrónica | **Recomendación técnica: usar un servicio externo, no construir la integración AFIP dentro del producto.** Guardar solo la referencia del comprobante en `Invoice`. Construirlo son semanas de trabajo y mantenimiento permanente ante cambios normativos. |
| Momento de emisión | Al cobro efectivo, no al alta de la suscripción |
| Facturación a clientes del exterior | Si aparece, cambia el esquema. Definirlo cuando aparezca, no antes. |

---

## 7. Calendario de decisiones

| Semana | Decisión | Quién |
|---|---|---|
| 1 | Primer contacto con abogado. Encargar términos, condiciones y política de privacidad. | ADM |
| 2 | Clasificación de datos revisada y aprobada. Política de acceso del proveedor definida. | ADM + D1 |
| 2 | Precios de los tres planes | ADM |
| 3 | Región de alojamiento y proveedor de infraestructura | ADM + D1 |
| 3 | Política de retención cerrada | ADM |
| 4 | Condición fiscal y proveedor de factura electrónica | ADM |
| 4 | Plan de respuesta a incidentes escrito, con contactos | ADM + D1 |
| 5 | Textos legales revisados por el abogado | ADM |
| 5 | Primera prueba de restauración de backup, ejecutada y anotada | D1 |
| 6 | Textos publicados y aceptación registrada en el alta | ADM + D1 |

---

## 8. Checklist antes del primer cobro

- [ ] Términos y condiciones publicados y revisados por abogado
- [ ] Política de privacidad publicada
- [ ] La aceptación queda registrada con fecha, versión e IP
- [ ] Emisión de comprobante fiscal resuelta
- [ ] Política de retención escrita y publicada
- [ ] Plan de respuesta a incidentes escrito, con responsables y teléfonos
- [ ] Backup restaurado con éxito al menos una vez
- [ ] Auditoría operativa: se puede reconstruir qué pasó con cualquier registro
- [ ] Exportación de datos funcionando
- [ ] Proceso de baja definido y probado
- [ ] Los seis escenarios de `poc_multitenant.py` fallan
