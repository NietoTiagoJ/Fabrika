---
codigo: INZ-SEC-P3D-005
titulo: Datos_Sensibles
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-SEC-P3D-005 · Datos_Sensibles

| | |
|---|---|
| **Código** | `INZ-SEC-P3D-005` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

## 1. Por qué este documento importa antes de abrir cuentas

Al abrir cuentas a terceros, Pagina3D deja de ser "un sistema" y pasa a ser **encargado del tratamiento de datos de otras personas**. Los talleres validadores van a cargar nombres, documentos, teléfonos y correos —propios o de ejercicio— y archivos de diseño que pueden no pertenecerles.

Marco de referencia: Ley 25.326 de Protección de los Datos Personales y su marco de actualización.

## 2. Clasificación

Clasificación obtenida del análisis de los 80 modelos del sistema.

| Nivel | Contenido | Modelos | Tratamiento |
|---|---|---|---|
| **Crítico** | Salarios, tipo de contrato, movimientos financieros, saldos de caja | `employees.Employee`, `costs.EmployeeCost`, `finance.FinancialMovement`, `finance.FinancialAccount` | Acceso solo con rol `owner`, `admin` o `finance`. **Todo acceso auditado**, incluidas las lecturas. Cifrado en reposo. |
| **Personal** | Nombre, DNI o CUIT, domicilio, teléfono, correo de clientes y contactos | `clients.Client`, `clients.ClientContact`, `commercial_contacts.CommercialContact`, `commercial_contacts.CommercialContactPerson` | Datos personales de terceros. Exportables y eliminables a pedido del titular. |
| **Comercial sensible** | Márgenes, costos, precios de proveedor, recetas de producto | `quotes.Quote`, `costs.Cost`, `inventory.ProductBOM`, `inventory.ProductBOMItem`, `inventory.SupplierCatalogItem` | Es el secreto industrial del taller. Su fuga entre empresas es el peor escenario del producto. |
| **Operativo** | Pedidos, producciones, stock, calendario | `orders`, `production`, `inventory` | Aislamiento multiempresa estándar |
| **Propiedad intelectual de terceros** | Archivos STL, 3MF, GCODE, imágenes | `filesmanager.FileLibrary`, `inventory.ProductFile` | **Diseños que no nos pertenecen.** Nunca se acceden, nunca se analizan, nunca se reutilizan. |
| **De plataforma** | Contraseñas, tokens, auditoría, suscripción | `accounts.User`, `billing`, `AuditLog` | Contraseñas derivadas. Tokens nunca en claro. Auditoría inmutable. |

## 3. El caso de los archivos

Un taller que sube el STL de un cliente suyo está confiando propiedad intelectual ajena. Que el contrato declare expresamente que Pagina3D no accede, no analiza y no reutiliza esos archivos es a la vez una obligación y un argumento de venta.

**Estado actual — deficiencias detectadas:**
- La subida acepta cualquier extensión, sin límite de tamaño, sin verificación de tipo real ni análisis.
- Los archivos se sirven desde el directorio de medios **sin control de acceso**: las rutas de una empresa son adivinables por otra.

Ambas se corrigen antes de la apertura a validadores.

## 4. Minimización

| Principio | Aplicación |
|---|---|
| Solo lo necesario | No se pide dato que el sistema no use |
| Sin datos de menores | El producto no está dirigido a menores |
| Sin categorías especiales | No se recolectan datos de salud, biométricos ni equivalentes |
| Enmascarado en registros | Documentos y datos de contacto no aparecen en los registros de eventos |
| Enmascarado en auditoría | La auditoría registra que un campo cambió, no su valor, cuando es contraseña, token, credencial o documento |

## 5. Retención

| Dato | Retención | Motivo |
|---|---|---|
| Datos operativos de una empresa activa | Mientras dure la relación | |
| Datos tras la baja | 70 días, luego borrado definitivo | Ventana de recuperación y exportación |
| Auditoría general | 12 meses en caliente, 24 en archivo | Investigación de incidentes |
| Auditoría de seguridad | 24 meses en caliente | |
| Registros de aplicación | 90 días | |
| Comprobantes de la plataforma | Lo que exija la normativa fiscal | Obligación legal, prevalece sobre el pedido de borrado |
| Copias de seguridad | 30 días | **Un borrado a pedido tarda hasta 30 días en desaparecer de las copias. Hay que declararlo.** |

## 6. Derechos del titular del dato

| Derecho | Plazo | Cómo se ejerce |
|---|---|---|
| Acceso | 10 días corridos | Solicitud al correo del responsable |
| Rectificación | 5 días hábiles | Idem, o directamente en el sistema |
| Supresión | 5 días hábiles | Idem, con las salvedades fiscales |
| Portabilidad | 10 días corridos | Exportación en formato abierto |

Cuando el titular del dato es cliente de un taller y no de Pagina3D, la solicitud se dirige al taller, que es el responsable. Pagina3D actúa como encargado y colabora.

## 7. Condiciones específicas del programa de validación

Los validadores son alumnos. Sobre ellos rigen además:

1. **Se recomienda expresamente usar datos de ejercicio**, no datos reales de terceros. Queda escrito en las condiciones del programa.
2. Si aun así cargan datos reales, el alumno es responsable de contar con base legal, y así lo declara al aceptar las condiciones.
3. Los datos cargados durante la validación **se eliminan al cierre del programa**, salvo que el validador pida conservarlos por continuar como cliente.
4. Ningún dato de la validación se usa con fines comerciales, de análisis ni de entrenamiento.
5. El acceso del equipo a las cuentas de validación se hace por impersonación auditada, con aviso previo al validador.

## 8. Criterios de verificación

- [ ] Clasificación revisada y aprobada por ADM
- [ ] Acceso a datos de empleados restringido por rol y auditado
- [ ] Archivos servidos con control de acceso, no por ruta adivinable
- [ ] Validación de tipo y tamaño en la subida
- [ ] Enmascarado verificado por prueba automática: ningún valor sensible en auditoría ni en registros
- [ ] Retención implementada y declarada en la política de privacidad
- [ ] Consentimiento firmado por cada validador antes de recibir credenciales

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
