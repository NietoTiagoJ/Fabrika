---
codigo: INZ-LEG-P3D-001
titulo: Matriz_Legal
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-LEG-P3D-001 · Matriz_Legal

| | |
|---|---|
| **Código** | `INZ-LEG-P3D-001` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

> **Este documento no es asesoramiento legal.** Organiza qué instrumentos hacen falta, para cuándo y quién los redacta. Los textos que salen a producción deben pasar por un abogado. Lo que sigue es el insumo de esa consulta, que es la parte cara de preparar y la que el equipo puede resolver sin abogado.

## 1. Matriz de instrumentos

| Instrumento | Aplicable | Estado | Necesario para | Plazo | Responsable |
|---|---|---|---|---|---|
| **Acuerdo de confidencialidad con validadores** | Sí | **Faltante** | Abrir cuentas (semana 6) | Semana 4 | ADM |
| **Consentimiento de tratamiento de datos — validadores** | Sí | **Faltante** | Abrir cuentas (semana 6) | Semana 4 | ADM |
| **Condiciones del programa de validación** | Sí | **Faltante** | Abrir cuentas (semana 6) | Semana 4 | ADM |
| **Términos y condiciones del servicio** | Sí | **Faltante** | Cobrar (semana 10) | Semana 8 | ADM + abogado |
| **Política de privacidad** | Sí | **Faltante** | Cobrar (semana 10) | Semana 8 | ADM + abogado |
| **Anexo de tratamiento de datos** (encargado) | Sí | Faltante | Clientes que lo exijan | Semana 10 | ADM + abogado |
| **Política de cookies** | Sí | Faltante | Publicación del sitio | Semana 9 | ADM |
| Contrato principal | No aplica | — | Producto de suscripción, no desarrollo a medida | — | — |
| Acuerdos de colaboradores | Sí | Pendiente | Cesión de propiedad intelectual del equipo | Semana 6 | ADM |
| Licencias de terceros | Sí | Pendiente | Inventario de dependencias y sus licencias | Semana 8 | D1 |
| Registro de marca | Por evaluar | Pendiente | Protección del nombre comercial | Sin fecha | ADM |
| Inscripción de base de datos ante la autoridad | **Por confirmar con abogado** | Pendiente | Cumplimiento | Semana 8 | ADM |

## 2. Los tres instrumentos de la validación

Son los únicos que bloquean la semana 6. Los describe `INZ-LEG-P3D-004`.

### 2.1 Acuerdo de confidencialidad
Protege lo que el validador ve del producto: funcionalidad, precios en estudio, arquitectura, defectos detectados. Recíproco en cuanto a los datos que el validador cargue.

### 2.2 Consentimiento de tratamiento de datos
Autoriza a Pagina3D a tratar los datos que el validador cargue, con finalidad exclusiva de prestar el servicio durante la validación.

### 2.3 Condiciones del programa de validación
Define qué es el programa, cuánto dura, qué se espera del validador, qué garantías **no** se dan, qué pasa con los datos al terminar, y que el servicio es sin cargo y sin compromiso de continuidad.

## 3. Términos y condiciones — contenido mínimo

Insumo para la consulta legal.

| Sección | Puntos que no pueden faltar |
|---|---|
| **Objeto** | Licencia de uso de software como servicio. No es venta ni desarrollo a medida. |
| **Titularidad de los datos** | **Los datos son del cliente.** Pagina3D es encargado del tratamiento. |
| **Propiedad intelectual de los archivos** | Los STL, 3MF y GCODE son del cliente o de sus clientes. No se accede, no se analiza, no se reutiliza, no se entrena nada con ellos. |
| **Disponibilidad** | Ventanas de mantenimiento y canal de aviso. **No comprometer un porcentaje que no se pueda medir.** |
| **Suscripción y pagos** | Precios, ciclo, renovación automática, aumentos con preaviso, política de reembolso |
| **Impago** | Suspensión en solo lectura tras N días. **Los datos nunca se retienen como rehén.** |
| **Baja** | Procedimiento, ventana de exportación, plazo de borrado |
| **Límite de responsabilidad** | Tope de indemnización. Exclusión de lucro cesante. |
| **Uso aceptable** | Prohibición de reventa, ingeniería inversa y sobrecarga deliberada |
| **Soporte** | Canal, horario y tiempo de respuesta por plan |
| **Modificaciones** | Cómo se comunican y con cuánta anticipación |
| **Ley aplicable y jurisdicción** | |

## 4. Política de privacidad — contenido mínimo

| Sección | Contenido |
|---|---|
| Qué datos se recolectan | Del usuario del sistema y de los terceros que el cliente carga |
| Finalidad | Prestar el servicio. Nada más. |
| Base legal | Ejecución del contrato |
| Con quién se comparten | Proveedor de infraestructura, pasarela de pago, servicio de correo. **Nombrarlos.** |
| Dónde se alojan | Región. Si es fuera del país, declararlo. |
| Cuánto se conservan | Tabla de retención de `INZ-SEC-P3D-005` §5 |
| Derechos del titular | Acceso, rectificación, supresión y portabilidad, con plazos |
| Cookies | Cuáles y para qué |
| Contacto | Responsable de datos, con correo real que alguien lea |

## 5. Facturación fiscal

Definición que más veces bloquea un lanzamiento y menos se anticipa.

| Punto | Nota |
|---|---|
| Condición ante la autoridad fiscal | Determina el tipo de comprobante |
| Punto de venta electrónico | Trámite previo, con demora |
| Tipo de comprobante por cliente | Depende de la condición fiscal de cada taller. El modelo `CommercialContact` **ya tiene el campo `tax_condition`** con las opciones correctas. |
| Proveedor de comprobante electrónico | **Recomendación técnica: servicio externo, no integración propia.** Construirla son semanas de trabajo y mantenimiento permanente ante cambios normativos. Se guarda solo la referencia del comprobante. |
| Momento de emisión | Al cobro efectivo, no al alta de la suscripción |

## 6. Propiedad intelectual del proyecto

| Activo | Titularidad | Estado |
|---|---|---|
| Código fuente del backend y frontend | Inzentia | Confirmar con acuerdos de colaboradores |
| Diseño e identidad visual | Inzentia | Confirmar con el diseñador |
| Documentación del expediente | Inzentia | |
| Dependencias de terceros | Licencias abiertas | Inventariar antes de la semana 8 |
| Datos cargados por los clientes | **Del cliente** | Declarado en términos y condiciones |
| Archivos de diseño cargados | **Del cliente o de sus clientes** | Declarado en términos y condiciones |

## 7. Criterio de aplicación

Conforme a la norma, la existencia de este documento no implica que todos los instrumentos sean necesarios. Cada fila declara si es aplicable, no aplicable, pendiente o faltante, con su motivo.

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
