---
sidebar_position: 4
title: FAQ · Comercial
---

# Preguntas frecuentes — Gerencia Comercial

### "¿Puedo modificar los datos de una solicitud antes de aprobar?"

No. Si los datos están mal, **rechaza** con razón clara y el vendedor crea una nueva. Esto preserva el audit trail.

### "Aprobé por error. ¿Puedo revertir?"

No directamente. Pídele al Maintainer que la mueva. Maintainer puede actualizar cualquier solicitud.

### "Una solicitud se quedó en `pending_review` por días"

Es porque ningún Comercial la procesó. Tu equipo debe asignar la responsabilidad. La app no asigna automáticamente.

### "Veo solicitudes de Vendedores que ya no están activos"

RLS te permite ver todas las solicitudes activas (no se filtran por status del vendedor). Trata cada caso por sus méritos.

### "¿Qué pasa si rechazo una `pending_approval`?"

No puedes. Solo Operaciones puede rechazar en esa etapa. Tú solo trabajas con `pending_review`.

### "¿Puedo dejar nota larga en review_notes?"

Sí, no hay límite duro razonable. Pero sé conciso — Operaciones la lee.

### "Aprobé y la solicitud no aparece en `pending_approval`"

Refresca la página. Tanstack Query usa `staleTime: 30s` por defecto, así que tras ese tiempo o al re-navegar verás el cambio. Si persiste, problema de red.

### "¿Veo cuántas solicitudes ha rechazado un Vendedor?"

No directamente desde la UI. Filtra `/requests` por estado `rejected` y vendedor. O pide al Maintainer un reporte desde audit log.
