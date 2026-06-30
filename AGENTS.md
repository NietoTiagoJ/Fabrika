# Pagina3D - contexto del proyecto

Proyecto SaaS de gestión para talleres/empresas de impresión 3D.

Stack:
- Backend: Django 6 + DRF + PostgreSQL.
- Frontend: Angular standalone.
- Servicios Angular en frontend/src/app/core/services/.
- Páginas Angular en frontend/src/app/pages/.

Principio de diseño:
"Menos métricas bonitas. Más información accionable."

Diseño:
- UI blanca/gris suave.
- Acento violeta.
- Alto contraste.
- Sobrio, operativo y accionable.
- Usar drawers/paneles laterales para detalle.
- Evitar métricas decorativas.

Arquitectura:
- Orders maneja el pedido comercial.
- Production maneja jobs, impresoras, materiales, fallas, calidad y cierre.
- Orders solo muestra resumen productivo.
- No usar estados de impresión como estado principal de Order.

Estados Order:
- draft
- pending
- approved
- in_production
- ready
- delivered
- cancelled

Estados OrderItem:
- pending
- approved
- production_pending
- in_production
- ready
- delivered
- cancelled

Estados ProductionQueue deseados:
- pending
- planned
- materials_ready
- in_progress
- postprocess
- quality_check
- quality_approved
- finished
- cancelled
- blocked

Flujo correcto:
Pedido aprobado
→ enviar a producción
→ ProductionQueue creada
→ aprobar planificación
→ confirmar materiales
→ iniciar/finalizar producción
→ postproceso si aplica
→ control de calidad
→ cerrar producción
→ si no quedan producciones abiertas, Order pasa a ready
→ Order se marca entregado
→ pago sincroniza finanzas.

Reglas:
- No cerrar ProductionQueue sin calidad aprobada.
- No pasar Order a ready si quedan ProductionQueue abiertas.
- No duplicar colas de producción desde signals.
- Orders no debe manejar detalle fino de impresión.
- Production sí maneja jobs, impresoras, fallas, reservas, consumo y calidad.
- Mantener Angular standalone.
- Mantener diseño actual.
- Si hay error de compilación, corregir sobre el error real.