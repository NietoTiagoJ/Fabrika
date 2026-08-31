---
codigo: INZ-INT-P3D-001
titulo: Interfaces_Protocolos_e_Integraciones
version: 1.0
estado: DIFERIDO
fecha: 2026-08-25
responsable: Inzentia
proyecto: P3D — Pagina3D
norma: INZ-DOC-STD-001 v1.0
---

# INZ-INT-P3D-001 · Interfaces_Protocolos_e_Integraciones

| | |
|---|---|
| **Código** | `INZ-INT-P3D-001` |
| **Versión** | 1.0 |
| **Estado** | **DIFERIDO** |
| **Fecha** | 2026-08-25 |
| **Responsable** | Inzentia |
| **Proyecto** | P3D — Pagina3D |
| **Norma aplicable** | INZ-DOC-STD-001 v1.0 |

---

> **Propósito.** Especificación de integración con impresoras Bambu Lab y Klipper/Moonraker. DIFERIDA por decisión D-004; se conserva como backlog técnico.

> ## ⏸ DIFERIDO — no se ejecuta en el plan de 6 semanas
>
> Decisión del 25/08/2026: la integración con impresoras **no entra** en el camino a la primera venta.
> Este documento queda como backlog y se retoma después de la apertura pública (semana 10 en adelante).
>
> **Lo único que conviene hacer ahora, y cuesta cero días de desarrollo:** iniciar la solicitud de
> SDK / partnership con Bambu Lab. Es un trámite comercial largo y que ya esté en marcha cuando se
> retome el módulo ahorra semanas. Responsable: administración.
>
> El resto del documento se mantiene sin cambios: el análisis del ecosistema, la arquitectura de
> agente local y el modelo de datos siguen siendo válidos cuando se retome.

**Versión:** 1.0
**Fecha:** 25/08/2026
**Alcance de la primera etapa:** Bambu Lab (MQTT) y Klipper / Moonraker.
**Prerrequisito bloqueante:** Celery + Redis operativos (ver `02-ARQUITECTURA-SAAS.md`, sección 7).

---

## 1. Punto de partida

Hoy la app de `printers` no tiene **ninguna** conectividad. `Printer.status` (`available`, `printing`, `maintenance`…) se cambia a mano desde el front vía `POST /api/printers/<id>/change-status/`. Las horas de impresión se cargan a mano con `register-hours`. El consumo de material se declara a mano.

Consecuencia directa: el costeo real que el modelo de producción calcula con tanto detalle — `real_machine_cost`, `actual_print_minutes`, `wasted_material_quantity` — depende de que un operario recuerde cargarlo. En la práctica, no lo hace, y todo el módulo de costos reales queda alimentado con datos inventados.

**El valor de esta integración no es "ver el estado de la impresora en pantalla". Es que el costeo real del sistema deje de ser ficción.**

Lo que sí está bien resuelto es la abstracción: `PrinterModel` (perfil técnico de la familia de máquina) vs. `Printer` (máquina física concreta). Es exactamente la separación que la integración necesita, y se aprovecha tal cual está.

---

## 2. Restricción arquitectónica: las impresoras están en la LAN del cliente

Este es el condicionante que define todo el diseño. Las impresoras de un taller están detrás de un router doméstico, sin IP pública y sin puertos abiertos. Un SaaS en la nube **no puede conectarse a ellas directamente**.

Se descartan dos alternativas:

- **Pedir al cliente que abra puertos / haga port forwarding.** Inviable comercialmente (el cliente objetivo no sabe hacerlo) e irresponsable en seguridad (expone impresoras a internet).
- **Usar exclusivamente las nubes de los fabricantes.** Bambu tiene una, Klipper no. Ata el producto a decisiones del fabricante y no cubre el parque instalado.

**Solución: un agente local.** Un pequeño servicio que el cliente instala en una máquina de su taller (una Raspberry Pi, la PC de la oficina, o el mismo host que ya corre Klipper). El agente habla con las impresoras en la LAN y con Pagina3D por conexión saliente. Solo requiere que el taller tenga internet.

```
   TALLER DEL CLIENTE                          NUBE
┌──────────────────────────┐            ┌──────────────────────┐
│  Bambu P1S ──MQTT/8883──┐│            │                      │
│  Bambu A1  ──MQTT/8883──┤│            │   API Pagina3D       │
│  Voron     ──HTTP/7125──┼┼─► AGENTE ──┼──► /api/agent/...    │
│  Ender+Kl. ──WS/7125────┘│  LOCAL     │    (WSS saliente)    │
│                          │            │                      │
└──────────────────────────┘            │   Celery workers     │
      red privada, sin puertos abiertos │   PostgreSQL/Redis   │
                                        └──────────────────────┘
```

---

## 3. El agente local

### 3.1 Características

| | |
|---|---|
| **Lenguaje** | Python 3.12 (mismo stack que el backend, reutiliza conocimiento del equipo) |
| **Distribución** | Ejecutable único con PyInstaller (Windows/Linux/macOS) + imagen Docker + paquete `.deb` para Raspberry Pi |
| **Instalación** | El cliente descarga, ejecuta, pega un código de emparejamiento de 8 caracteres que genera desde la app. Nada más. |
| **Conexión** | WebSocket saliente al backend, con reconexión y backoff exponencial |
| **Descubrimiento** | Escaneo de la subred + mDNS/SSDP para sugerir impresoras detectadas |
| **Autonomía** | Buffer local en SQLite: si se cae internet, sigue registrando y sincroniza al volver |
| **Actualización** | Auto-update verificado por firma |

### 3.2 Emparejamiento

```
1. El usuario crea un "Sitio" en Pagina3D  →  se genera un código de 8 caracteres, válido 15 minutos
2. El agente lo recibe y llama a POST /api/agent/pair/ {code, hostname, version}
3. El backend responde con agent_id + token de larga duración (rotable, revocable desde la app)
4. El agente guarda el token cifrado con la keyring del sistema operativo
```

El token identifica al agente, no al usuario. Se revoca desde la app en un clic. Cada agente pertenece a exactamente un tenant y solo puede reportar sobre impresoras de ese tenant — **el `TenantScopedModel` de la sección 2 de `02-ARQUITECTURA-SAAS.md` aplica igual a los endpoints del agente**.

### 3.3 Credenciales de las impresoras

Este es el punto sensible: el código de acceso LAN de una Bambu o la API key de Moonraker son credenciales que dan control físico sobre una máquina que calienta a 300 °C.

**Regla: las credenciales de impresora viven cifradas en el agente, dentro de la red del cliente. El backend nunca las almacena en claro.**

Si por requisito de operación remota hiciera falta guardarlas en la nube, se cifran con una clave por tenant gestionada en un KMS y **nunca se exponen por la API**, ni siquiera al owner (se muestran enmascaradas, se pueden reemplazar pero no leer). El campo correspondiente se excluye explícitamente de los serializers — nótese que hoy 42 serializers usan `fields = "__all__"`, que devolvería la credencial en el JSON sin que nadie lo note.

---

## 4. Bambu Lab

### 4.1 Estado del ecosistema — leer antes de estimar

Bambu Lab restringió el acceso de terceros con su **sistema de control de autorización**. La situación actual, según la documentación oficial:

- El camino recomendado por el fabricante para software de terceros es **Bambu Connect**, un middleware que transmite G-code y 3MF al equipo. Está pensado para slicers, no para telemetría continua.
- El **Developer Mode** mantiene el acceso MQTT/FTP/cámara como en el firmware anterior, pero **solo en modo LAN**: activarlo desnuda el equipo de la nube de Bambu. Es funcional para nuestro caso (el agente está en la LAN), a costa de que el cliente pierda la app móvil de Bambu.
- Existe un **Bambu Local Server** on-premise, con API HTTP para gestión, monitoreo, control, archivos y tareas de impresión: es la opción pensada para empresas.
- Para necesidades que exceden lo anterior, Bambu ofrece **solicitar acceso a su SDK**, sujeto a evaluación.

**Implicancia de negocio:** la integración con Bambu depende de decisiones de un fabricante que ya demostró que puede cambiar las reglas con una actualización de firmware. Hay que asumirlo como riesgo, aislarlo detrás de la capa de drivers (sección 6) y **iniciar la solicitud de SDK / partnership desde el primer día** — es un trámite comercial, no técnico, y lo lleva el administrador (ver `05-GUIA-ADMINISTRADOR.md`).

### 4.2 Implementación prevista (Developer Mode / LAN)

| | |
|---|---|
| Protocolo | MQTT sobre TLS |
| Puerto | 8883 |
| Credenciales | usuario fijo del equipo + código de acceso LAN que el cliente lee en la pantalla de la impresora |
| Topics | `device/{serial}/report` (telemetría push), `device/{serial}/request` (comandos) |
| Formato | JSON |
| Certificado | autofirmado — se acepta con *pinning* del certificado del equipo, nunca desactivando la verificación TLS por completo |

Datos que expone y que nos interesan: estado de impresión, porcentaje de progreso, capa actual y total, tiempo restante estimado, temperaturas de nozzle/cama/cámara, velocidad de ventiladores, nombre del archivo en curso, estado del AMS y filamento cargado por slot, y códigos de error HMS.

**El AMS es un dato valioso:** informa qué filamento hay cargado en cada bandeja. Se puede conciliar contra `inventory.Inventory` y detectar cuando el operario cargó un material distinto al planificado en el BOM.

### 4.3 Primer entregable: spike de 3 días

Antes de comprometer el sprint completo, un desarrollador dedica tres días a:

1. Activar Developer Mode en una P1S o A1 real y confirmar que el MQTT responde con el firmware vigente.
2. Documentar el esquema real de los mensajes de `report` (la documentación pública es incompleta y cambia).
3. Medir la frecuencia de publicación y el volumen de datos por hora y por impresora.
4. Verificar si el arranque de un trabajo desde el agente sigue siendo posible o si el control de autorización lo bloquea.

**Sin este spike, cualquier estimación de la integración Bambu es una adivinanza.** El resultado puede cambiar el alcance del sprint 6.

---

## 5. Klipper / Moonraker

Técnicamente es la integración más limpia de las dos: API abierta, documentada y estable. Cubre Voron, RatRig, Sovol, Ender modificadas y buena parte del parque de talleres que arman sus propias máquinas.

| | |
|---|---|
| Protocolo | HTTP REST + WebSocket JSON-RPC |
| Puerto | 7125 por defecto |
| Autenticación | API key o cliente de confianza por IP (configurable en `moonraker.conf`) |

**Consulta puntual:**

```
GET  /printer/info
POST /printer/objects/query   {"objects": {"print_stats": null, "heater_bed": null,
                                            "extruder": null, "display_status": null,
                                            "virtual_sdcard": null, "toolhead": null}}
```

**Suscripción push (la que se usa en régimen):** por WebSocket JSON-RPC, `printer.objects.subscribe`. Moonraker envía `notify_status_update` de forma asíncrona ante cada cambio. Una única suscripción por impresora, sin polling — mucho más eficiente que consultar cada N segundos.

De ahí salen: estado (`standby`/`printing`/`paused`/`complete`/`error`), archivo en curso, duración total y de impresión, progreso, filamento extruido en milímetros, temperaturas objetivo y actuales, y posición del cabezal.

**`print_stats.filament_used` es el dato de oro:** milímetros de filamento realmente extruidos. Con el diámetro y la densidad del material (`Inventory` ya tiene `filament_diameter_mm` en `PrinterModel` y los datos del material) se convierte a gramos y se genera automáticamente el `ProductionConsumption` real. Es exactamente el consumo que hoy se carga a mano.

---

## 6. Arquitectura de drivers

Los dos protocolos, y los que vengan (OctoPrint, PrusaLink, Elegoo), se aíslan detrás de una interfaz común. Todo lo que el resto del sistema ve es `PrinterTelemetry`.

```python
class PrinterDriver(ABC):
    """Un driver por protocolo. El resto del sistema no sabe qué marca hay del otro lado."""

    @abstractmethod
    async def connect(self, config: dict) -> None: ...

    @abstractmethod
    async def get_status(self) -> PrinterTelemetry: ...

    @abstractmethod
    async def subscribe(self, callback: Callable[[PrinterTelemetry], None]) -> None: ...

    async def start_print(self, file_ref: str) -> JobHandle:
        raise NotSupported          # no todos los protocolos lo permiten

    async def pause(self): raise NotSupported
    async def resume(self): raise NotSupported
    async def cancel(self): raise NotSupported


@dataclass
class PrinterTelemetry:
    """Modelo normalizado. Todo campo es opcional: cada protocolo expone lo suyo."""
    state: Literal["idle","printing","paused","error","offline","finished"]
    progress_percent:      Decimal | None
    current_layer:         int | None
    total_layers:          int | None
    elapsed_seconds:       int | None
    remaining_seconds:     int | None
    nozzle_temp:           Decimal | None
    nozzle_target:         Decimal | None
    bed_temp:              Decimal | None
    bed_target:            Decimal | None
    chamber_temp:          Decimal | None
    filament_used_mm:      Decimal | None
    current_file:          str | None
    error_code:            str | None
    error_message:         str | None
    loaded_materials:      list[LoadedMaterial]   # AMS / multimaterial
    raw:                   dict                   # payload original, para diagnóstico
```

Regla de diseño: **un campo que un protocolo no expone es `None`, nunca un valor inventado.** La app debe distinguir "no lo sé" de "es cero".

---

## 7. Modelo de datos

App nueva: `printer_integration`.

```python
class PrinterAgent(TenantScopedModel):
    name, hostname, agent_version, platform
    token_hash                      # nunca el token en claro
    status                          # online | offline | error
    last_seen_at, paired_at
    printers_count

class PrinterConnection(TenantScopedModel):
    printer      = models.OneToOneField("printers.Printer", ...)
    agent        = models.ForeignKey(PrinterAgent, ...)
    protocol                        # bambu_mqtt | moonraker | octoprint | prusalink
    host, port
    credentials_encrypted           # cifrado; write-only en la API
    is_enabled
    last_telemetry_at
    connection_status               # connected | disconnected | auth_error | unreachable
    last_error

class PrinterTelemetrySnapshot(models.Model):
    """Serie temporal. Alto volumen: particionada por mes y con retención."""
    connection, recorded_at
    state, progress_percent, current_layer, total_layers
    nozzle_temp, bed_temp, chamber_temp
    filament_used_mm
    current_file, error_code
    raw = models.JSONField()

    class Meta:
        indexes = [models.Index(fields=["connection", "-recorded_at"])]

class PrinterPrintSession(TenantScopedModel):
    """Un trabajo real de la máquina, reconciliado con la producción del sistema."""
    connection, printer
    production_job = models.ForeignKey("production.ProductionJob", null=True, ...)
    external_job_id, file_name
    started_at, finished_at
    result                          # completed | failed | cancelled | unknown
    duration_seconds
    filament_used_mm, filament_used_g
    max_nozzle_temp, max_bed_temp
    error_code, error_message
    matched_automatically = models.BooleanField(default=False)
    idempotency_key                 # mismo patrón que InventoryMovement
```

**Nota de volumen:** una impresora reportando cada 5 segundos genera ~17.000 filas por día. Con 20 tenants y 10 impresoras cada uno son 3,4 millones de filas diarias. Por eso: escritura por lotes, particionado mensual, retención de 30 días en detalle fino y agregados horarios para el histórico. **Esto hay que dimensionarlo antes de escribir la primera línea de código**, no después.

---

## 8. Reconciliación con producción

Es la parte que genera el valor y también la más delicada. La telemetría por sí sola es una pantalla bonita; el valor aparece cuando alimenta a `ProductionJob`.

### 8.1 Vinculación trabajo físico ↔ `ProductionJob`

Tres estrategias, en orden de preferencia:

1. **Explícita:** si el trabajo se lanzó desde Pagina3D, el agente conserva la asociación. Es la única confiable al 100%.
2. **Por nombre de archivo:** el archivo en curso coincide con el `FileLibrary` asociado al job. Fiable si el taller mantiene la convención de nombres.
3. **Por proximidad:** un `ProductionJob` en estado `in_progress`, asignado a esa impresora, iniciado dentro de una ventana temporal razonable.

Cuando la vinculación no es explícita, `matched_automatically = True` y **la app muestra la asociación como sugerencia que el operario confirma**. Nunca se escriben costos reales a partir de una inferencia sin confirmar.

### 8.2 Automatizaciones al cerrar un trabajo

Cuando `PrinterPrintSession` termina y está vinculada a un `ProductionJob`:

| Dato de la máquina | Efecto en el sistema |
|---|---|
| `duration_seconds` | Completa `ProductionJob.actual_print_minutes` |
| `filament_used_mm` → gramos | Propone un `ProductionConsumption` con la cantidad real |
| `result == "completed"` | Habilita la acción de finalizar el job (no la ejecuta sola) |
| `result == "failed"` + `error_code` | Pre-carga un `ProductionFailure` con la categoría sugerida a partir del código |
| `duration_seconds` | Suma horas a `Printer.total_print_hours` (hoy es manual) y dispara el aviso de mantenimiento |
| Estado `printing` / `idle` | Sincroniza `Printer.status` automáticamente |

**Principio: la telemetría propone, el operario dispone.** El sistema no cierra un trabajo, no descuenta stock ni registra una falla por su cuenta. Prellena el formulario con el dato real y el operario confirma con un clic. Esto respeta el principio del proyecto — *"menos métricas bonitas, más información accionable"* — y evita que un error de reconciliación contamine la contabilidad.

Excepción razonable: la actualización de `Printer.status` y de `total_print_hours` sí es automática, porque son datos de la máquina y no de la contabilidad.

### 8.3 Alertas nuevas

Se suman al motor de notificaciones existente (que además hay que pasar a Celery Beat, ver M-07):

- Impresión fallida detectada por la máquina.
- Impresora sin reportar por más de N minutos durante un trabajo activo.
- Temperatura fuera de rango.
- Trabajo terminado y máquina libre — con la siguiente producción de la cola sugerida.
- Filamento cargado distinto al del BOM planificado (dato del AMS).
- Umbral de mantenimiento alcanzado, ahora con horas reales.

---

## 9. API del agente

Namespace separado, autenticación por token de agente, throttling propio.

```
POST   /api/agent/pair/                 emparejamiento con código
POST   /api/agent/heartbeat/            latido + versión + estado de conexiones
GET    /api/agent/config/               qué impresoras vigilar y con qué parámetros
POST   /api/agent/telemetry/            lote de snapshots (comprimido)
POST   /api/agent/sessions/             alta/cierre de trabajo físico (idempotente)
POST   /api/agent/events/               errores y eventos discretos
WS     /ws/agent/                       canal bidireccional: comandos hacia el agente
```

Reglas: todo endpoint de escritura acepta `idempotency_key`; la telemetría se envía por lotes cada 15–30 segundos, no por evento; el WebSocket es el canal de comandos, el HTTP el de datos.

---

## 10. Seguridad

| Riesgo | Mitigación |
|---|---|
| Token de agente filtrado | Alcance limitado a un tenant, rotable, revocable, expira por inactividad |
| Agente comprometido controla máquinas a 300 °C | El agente **no acepta comandos arbitrarios**: solo un conjunto cerrado (start/pause/cancel de un job conocido). Sin ejecución de G-code libre en la v1. |
| Credenciales de impresora en la nube | No se guardan en la nube; si fuera imprescindible, cifradas con clave por tenant en KMS y write-only en la API |
| MQTT con certificado autofirmado | Pinning del certificado, nunca `verify=False` |
| Agente de un tenant reportando sobre impresoras de otro | Validación de pertenencia en cada request del agente + test de aislamiento en la suite |
| Telemetría como vector de denegación de servicio | Throttling por agente, límite de tamaño de lote, validación de esquema |

---

## 11. Plan por etapas

| Etapa | Contenido | Sprint |
|---|---|---|
| **0** | Spikes técnicos: Bambu Developer Mode sobre hardware real, Moonraker sobre una máquina de prueba. Decisión de alcance. | S5 |
| **1** | Esqueleto del agente, emparejamiento, heartbeat, modelos, API del agente | S6 |
| **2** | Driver Moonraker completo (el más predecible: se hace primero para validar toda la cadena) | S6 |
| **3** | Driver Bambu MQTT + AMS | S7 |
| **4** | Reconciliación con `ProductionJob`, automatizaciones, alertas | S7 |
| **5** | Empaquetado multiplataforma, instalador, auto-update, documentación de usuario | S8 |
| **6** | Piloto en un taller real con máquinas de ambas marcas | S8 |

**Se implementa Moonraker antes que Bambu**, aunque Bambu tenga más presencia comercial. Razón: Moonraker tiene API abierta y estable, permite validar el agente, el transporte, el modelo de datos y la reconciliación sin depender de decisiones de un fabricante. Cuando se ataque Bambu, todo lo demás ya está probado.

---

## 12. Fuera de alcance de la primera etapa

Se documentan explícitamente para que no se cuelen en el sprint:

- Envío de G-code a la impresora desde Pagina3D (requiere slicing y gestión de perfiles).
- Cámara y timelapse.
- Detección de fallas por visión artificial.
- Cola de impresión automática sin intervención humana.
- OctoPrint, PrusaLink, Elegoo, Anycubic — la arquitectura de drivers los contempla; la implementación se prioriza según la demanda real de los primeros clientes.

---

**Fuentes consultadas:**

- [Bambu Lab — Third-party integration](https://wiki.bambulab.com/en/software/third-party-integration)
- [Bambu Lab — Enable Developer Mode](https://wiki.bambulab.com/en/knowledge-sharing/enable-developer-mode)
- [Bambu Lab — Updates and Third-Party Integration with Bambu Connect](https://blog.bambulab.com/updates-and-third-party-integration-with-bambu-connect/)
- [Moonraker — Printer Administration API](https://moonraker.readthedocs.io/en/latest/external_api/printer/)
- [Moonraker — API introduction](https://moonraker.readthedocs.io/en/latest/external_api/introduction/)

---

## Registro de cambios

| Versión | Fecha | Estado | Responsable | Descripción |
|---|---|---|---|---|
| 1.0 | 2026-08-25 | Diferido | Inzentia | Migración a la norma INZ-DOC-STD-001 del documento producido el 25/08/2026 antes de la adopción. Contenido sin cambios; se agrega encabezado de control. |
