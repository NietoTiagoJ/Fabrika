---
codigo: INZ-SEC-P3D-006
titulo: Respuesta_a_Incidentes
version: 1.0
estado: VIGENTE
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-SEC-P3D-006 · Respuesta_a_Incidentes

| | |
|---|---|
| **Código** | `INZ-SEC-P3D-006` |
| **Versión** | 1.0 |
| **Estado** | **VIGENTE** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

> Un plan de respuesta no sirve por ser extenso. Sirve por existir antes del incidente y porque alguien lo leyó.

## 1. Qué es un incidente

Todo evento que comprometa la confidencialidad, integridad o disponibilidad de los datos o del servicio. Incluye: acceso no autorizado, fuga entre empresas, pérdida de datos, caída del servicio, y compromiso de credenciales.

## 2. Clasificación

| Nivel | Definición | Ejemplo | Respuesta |
|---|---|---|---|
| **P1 · Crítico** | Fuga de datos entre clientes, acceso no autorizado, pérdida de datos | Un taller ve datos de otro | Inmediata, con todo el equipo |
| **P2 · Alto** | Servicio caído o función central inutilizable | No se pueden cargar pedidos | Dentro de la hora |
| **P3 · Medio** | Función secundaria rota, con alternativa | Los reportes no cargan | Mismo día hábil |
| **P4 · Bajo** | Molestia sin impacto operativo | Elemento mal alineado | Siguiente sprint |

## 3. Detección

| Vía | Cubre |
|---|---|
| Detección de errores en producción | Excepciones no controladas |
| Alertas de disponibilidad | Caídas |
| Auditoría | Accesos anómalos, intentos fallidos repetidos, cambios de rol |
| Reporte de un cliente | Todo lo anterior que no se detectó solo |

**Sin auditoría no hay detección ni investigación posible.** Es la razón por la que el módulo entra en el sprint 2, antes de abrir cuentas.

## 4. Procedimiento ante P1

| Plazo | Acción | Responsable |
|---|---|---|
| **0–1 h** | **Contener.** Suspender el acceso comprometido, aislar el problema, evitar que se extienda. No borrar evidencia. | D1 |
| **1–4 h** | **Determinar el alcance** con auditoría y registros: qué datos, de qué empresas, durante cuánto tiempo, quién accedió. | D1 + D2 |
| **4–24 h** | **Notificar a los afectados.** Qué pasó, qué datos, qué hicimos, qué deben hacer ellos. | ADM |
| **24–72 h** | **Notificar a la autoridad de aplicación** si corresponde. *El criterio de cuándo corresponde debe definirse con el abogado antes de la semana 5.* | ADM |
| **7 días** | Informe de causa raíz, corrección desplegada y medida preventiva. | D1 |

**Regla de comunicación.** Se avisa aunque todavía no se conozca el alcance completo. Un cliente que se entera por otro lado deja de ser cliente; uno al que se le avisó rápido y con honestidad, muchas veces se queda.

## 5. Procedimiento ante P2

1. Confirmar el alcance: ¿todos los clientes o uno?
2. Publicar el estado en el canal de soporte dentro de los 30 minutos.
3. Restaurar el servicio: revertir el despliegue si la causa es un cambio reciente.
4. Comunicar la normalización.
5. Informe breve de causa dentro de las 48 horas.

## 6. Contactos

> Se completa antes de la apertura a validadores. **Debe existir en un lugar accesible fuera del sistema** — si el sistema está caído, no sirve tenerlo adentro.

| Función | Responsable | Contacto | Alterno |
|---|---|---|---|
| Responsable técnico de guardia | | | |
| Comunicación a clientes | ADM | | |
| Asesoramiento legal | | | |
| Soporte del proveedor de infraestructura | | | |
| Soporte de la pasarela de pago | | | |

## 7. Evidencia

Todo incidente P1 o P2 genera un registro en `INZ-TST-P3D-004` con: identificador, fecha y hora de detección, clasificación, alcance, acciones ejecutadas con su hora, causa raíz, corrección, medida preventiva y comunicaciones realizadas.

La evidencia asociada —capturas, registros, consultas de auditoría— se archiva en `08_Calidad_Pruebas_y_Evidencias/` y se indexa en `INZ-EVD-P3D-001`.

## 8. Ensayo

Antes de la apertura a validadores se ejecuta un ensayo de restauración de copia de seguridad. Es la única prueba que confirma que las copias sirven. **Una copia no probada no es una copia.**

Frecuencia posterior: mensual, ejecutada realmente y registrada con fecha, responsable y resultado.

## 9. Criterios de verificación

- [ ] Tabla de contactos completa y accesible fuera del sistema
- [ ] Detección de errores y alertas de caída configuradas, llegando a un canal que alguien mira
- [ ] Auditoría operativa
- [ ] Restauración de copia probada al menos una vez
- [ ] Criterio de notificación a la autoridad definido con el abogado
- [ ] El equipo leyó este procedimiento

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Vigente | Inzentia | Primera emisión. |
