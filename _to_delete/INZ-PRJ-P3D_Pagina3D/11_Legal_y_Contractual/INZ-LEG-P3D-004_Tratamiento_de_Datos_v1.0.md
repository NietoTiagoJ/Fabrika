---
codigo: INZ-LEG-P3D-004
titulo: Tratamiento_de_Datos
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-LEG-P3D-004 · Tratamiento_de_Datos

| | |
|---|---|
| **Código** | `INZ-LEG-P3D-004` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

## 1. Roles

| Escenario | Responsable del dato | Encargado |
|---|---|---|
| Datos del usuario del sistema (nombre, correo, rol) | Pagina3D | — |
| Datos de clientes que el taller carga | **El taller** | Pagina3D |
| Datos de empleados que el taller carga | **El taller** | Pagina3D |
| Archivos de diseño cargados | **El taller o su cliente** | Pagina3D |
| Datos cargados por un validador | **El validador** | Pagina3D |

**Consecuencia.** Pagina3D trata datos de personas con las que no tiene relación directa. Esa relación debe estar escrita: si no lo está, la responsabilidad ante un incidente es de resolución incierta y probablemente compartida.

## 2. Finalidad

Prestar el servicio contratado. Nada más. En particular, **no** se usan los datos de los clientes para: análisis comercial agregado que los identifique, entrenamiento de modelos, cesión a terceros, ni ningún fin distinto de operar el sistema.

## 3. Instrumentos del programa de validación

Los tres instrumentos que bloquean la apertura de la semana 6. Se firman **antes** de entregar credenciales.

### 3.1 Acuerdo de confidencialidad — contenido mínimo

| Cláusula | Contenido |
|---|---|
| Partes | Inzentia y el validador |
| Información protegida | Funcionalidad no publicada, precios en estudio, arquitectura, defectos detectados, materiales del programa |
| Obligaciones del validador | No divulgar, no reproducir, no usar con fines propios ni de terceros |
| Excepciones | Información pública, información que ya tenía, información obtenida legítimamente de un tercero |
| Reciprocidad | Inzentia se obliga igual respecto de los datos que el validador cargue |
| Vigencia | Duración del programa más 24 meses |
| Devolución o eliminación | Al cierre del programa |
| Ley y jurisdicción | |

### 3.2 Consentimiento de tratamiento — contenido mínimo

| Cláusula | Contenido |
|---|---|
| Responsable | Inzentia, con domicilio y correo de contacto |
| Datos que se tratan | Los que el validador cargue en el sistema |
| Finalidad | Exclusivamente operar el servicio durante la validación |
| **Advertencia expresa** | **Se recomienda usar datos de ejercicio, no datos reales de terceros.** Si el validador carga datos reales, declara contar con base legal para hacerlo. |
| Conservación | Durante el programa. Se eliminan al cierre, salvo pedido expreso de conservación por continuar como cliente. |
| Acceso del equipo | Solo por impersonación auditada, con aviso previo al validador |
| Terceros involucrados | Proveedor de infraestructura, servicio de correo. Nombrados. |
| Derechos | Acceso, rectificación, supresión y portabilidad, con plazos y canal |
| Revocación | Puede revocarse en cualquier momento, con la consecuencia de cerrar la cuenta |

### 3.3 Condiciones del programa de validación — contenido mínimo

| Cláusula | Contenido |
|---|---|
| Qué es | Programa de validación sin cargo, por tiempo determinado |
| Duración | Desde la semana 6 hasta el cierre del programa, con fecha estimada |
| Qué se espera del validador | Uso real del sistema y reporte de problemas por el canal indicado |
| **Qué no se garantiza** | Disponibilidad, ausencia de errores, conservación de datos, continuidad del servicio |
| Sin cargo y sin compromiso | El programa es gratuito y no obliga a contratar después |
| Datos al cierre | Se eliminan, salvo pedido de conservación |
| Soporte | Canal, horario y expectativa realista de respuesta |
| Modificación o cierre anticipado | Inzentia puede cerrar el programa con preaviso |

## 4. Subencargados

| Proveedor | Función | Datos que trata | Ubicación | Estado |
|---|---|---|---|---|
| Infraestructura | Cómputo y base de datos | Todos | *A definir — semana 3* | Pendiente |
| Almacenamiento de archivos | Archivos de diseño e imágenes | Archivos | *A definir* | Pendiente |
| Correo transaccional | Notificaciones | Correo y nombre | *A definir* | Pendiente |
| Pasarela de pago | Cobro | Datos de facturación. **Nunca datos de tarjeta en nuestros sistemas.** | *A definir — semana 8* | Pendiente |
| Detección de errores | Diagnóstico | Trazas técnicas, **con datos personales enmascarados** | *A definir* | Pendiente |

Cada subencargado debe declararse en la política de privacidad **por su nombre**. Su alta o cambio se registra en `INZ-CHG-P3D-001`.

## 5. Transferencia internacional

Si la infraestructura queda fuera del país, se declara en la política de privacidad y se verifica con el abogado qué recaudo exige el marco aplicable. Es una de las razones por las que la región de alojamiento debe decidirse en la semana 3 y no más tarde.

## 6. Medidas de seguridad aplicadas

Se documentan en detalle en `INZ-SEC-P3D-001` a `INZ-SEC-P3D-007`. Resumen para el anexo de tratamiento:

- Aislamiento entre empresas con cuatro controles superpuestos, verificado por prueba automática
- Control de acceso por rol, con principio de mínimo privilegio
- Registro de auditoría inmutable de las operaciones sensibles
- Cifrado en tránsito forzado y cifrado en reposo
- Secretos fuera del código, con rotación registrada
- Copias de seguridad con prueba de restauración periódica
- Procedimiento escrito de respuesta a incidentes
- Acceso del proveedor a datos del cliente solo por impersonación auditada con notificación

## 7. Al terminar la relación

| Momento | Acción |
|---|---|
| Baja solicitada | Exportación disponible de inmediato |
| Baja + 30 días | Ventana de recuperación. Los datos siguen disponibles. |
| Baja + 70 días | Borrado definitivo de la base |
| Baja + 100 días | Los datos desaparecen también de las copias de seguridad |
| Permanente | Se conservan únicamente los comprobantes fiscales que la ley obligue a retener |

## 8. Criterios de verificación

- [ ] Los tres instrumentos de validación redactados y revisados
- [ ] Firmados por cada validador antes de entregar credenciales
- [ ] La aceptación queda registrada con fecha, versión e identificación
- [ ] Subencargados definidos y nombrados
- [ ] Región de alojamiento decidida y declarada
- [ ] Procedimiento de baja probado

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
