---
sidebar_position: 10
title: Sistema de feedback
---

# Workflow · Sistema de feedback

Canal in-app para que **cualquier usuario activo** (los 4 roles) reporte errores, sugerencias o mejoras. Los usuarios ven solo sus propios envíos; el **Maintainer** ve todo y gestiona el ciclo de análisis → resolución vía un workflow tipo Kanban con notificaciones en tiempo real y capturas de pantalla adjuntas.

## Diagrama de componentes

```mermaid
flowchart LR
    U[Usuario activo<br/>cualquier rol] -->|click botón flotante| FB[Modal feedback]
    FB -->|multipart upload| OC[ocr-collect]
    FB -->|INSERT| FT[(feedback)]
    FB -->|INSERT| FTS[(feedback_subtasks)]
    FB -->|Storage upload| FS[(feedback-screenshots bucket)]
    M[Maintainer] -->|Kanban /feedback| FQ[feedback page]
    FQ -->|SELECT/Realtime| FT
    FQ -->|UPDATE status/priority/feasible| FT
    FQ -->|INSERT/UPDATE subtasks| FTS
    FQ -->|broadcast manual| NB[notify-broadcast]
    FQ -->|evento notify| NRE[notify-request-event]
    FT -->|Realtime channel| BEL[Bell in-app]
    FTS -->|audit_log| AL[(audit_log)]
    FT -->|audit_log| AL
    NB -->|INSERT| FN[(feedback_notifications)]
    FN -->|Realtime| BEL
```

## Actores y roles

- **Vendedor / Comercial / Operaciones / Maintainer** (cualquiera activo): crea feedback, ve sus propios envíos, recibe notificaciones de cambios de estado.
- **Maintainer** (único con permisos de gestión): ve y actualiza todo el feedback, gestiona subtareas, envía broadcasts.
- **Sistema**: el trigger `pg_cron`/`pg_net` y Realtime de Supabase alimentan la campana in-app.

## Ciclo de vida (status, desde migración 040)

```mermaid
stateDiagram-v2
    [*] --> en_analisis : usuario crea feedback
    en_analisis --> pendiente : maintainer evalúa factible=true
    en_analisis --> rechazado : maintainer evalúa factible=false
    pendiente --> en_progreso : maintainer toma el caso
    en_progreso --> resuelto : maintainer completa
    en_progreso --> pendiente : maintainer libera
    en_analisis --> en_analisis : maintainer actualiza notas<br/>(no transiciona)
    resuelto --> [*]
    rechazado --> [*]
```

Reglas especiales (migración 040):

- **Tipo `elogio`**: se auto-resuelve al crearse (un elogio no requiere análisis).
- **Tipo `soporte`**: solo pasa por `en_analisis → resuelto` (flujo simplificado, sin las etapas intermedias).
- **Tipo `elogio` legacy no resuelto** en la migración de datos: se auto-resolvió retroactivamente.
- **Estado `pendiente` legacy** (bajo el esquema de 3 estados): se reclasificó como `en_analisis` (debe re-evaluarse bajo el nuevo flujo).

## Tipos de feedback (`feedback_type`)

Desde la migración 038 (originalmente 3: `error`, `mejora`, `sugerencia`):

| Valor | Cuándo usarlo |
|-------|---------------|
| `error` | Algo está roto o no funciona como debería. |
| `mejora` | La función opera bien, pero el flujo es confuso o requiere demasiados clics. |
| `sugerencia` | Peticiones de herramientas o integraciones que la plataforma aún no tiene. |
| `rendimiento` | Quejas sobre latencia, cargas lentas o alto consumo de recursos. |
| `soporte` | No sabes cómo completar una tarea y necesitas ayuda. |
| `logica_negocio` | El sistema funciona, pero el resultado no coincide con las reglas del negocio. |
| `elogio` | Reconocimiento — se auto-resuelve al crearse. |

## Subtareas (`feedback_subtasks`)

Para los tipos con flujo completo (todos excepto `soporte` y `elogio`), el maintainer puede desglosar el trabajo en subtareas por categoría. Cada subtarea tiene `category` y `completed`:

| Categoría | Uso típico |
|-----------|-----------|
| `planificacion` | Análisis de impacto, diseño de la solución |
| `desarrollo` | Implementación del cambio |
| `pruebas` | QA y validación (puede referenciar `qa_deployments`) |
| `pase_a_produccion` | Deploy, monitoreo post-deploy |

La barra de progreso de la tarjeta se calcula como `completed / total` subtareas.

## Notificaciones

| Evento | Destinatario | Edge function |
|--------|--------------|---------------|
| Feedback creado | Todos los `commercial_manager` activos | `notify-request-event` (no, en realidad esto es interno de feedback — la campana la actualiza Realtime directo) |
| Status → `resuelto` | `feedback.user_id` original | Realtime + `feedback_notifications` insert |
| Status → `rechazado` | `feedback.user_id` original | Realtime + `feedback_notifications` insert |
| Cambio de status intermedio | `feedback.user_id` original | Realtime |
| Broadcast manual | `recipient_user_ids` o `recipient_roles` | [`notify-broadcast`](../edge-functions/notify-broadcast.md) |
| Notificación en signup | Todos los `maintainer` activos | [`notify-user-signup`](../edge-functions/notify-user-signup.md) |

> **Importante**: la campana in-app usa **Realtime** (no email) para notificar al usuario del feedback. La persistencia es en `feedback_notifications` (con `feedback_id` nullable desde la migración 044 para soportar broadcasts sin feedback atado).

## Edge functions relacionadas

- [`notify-broadcast`](../edge-functions/notify-broadcast.md) — mensaje manual del maintainer a uno o varios roles/usuarios.
- [`notify-user-signup`](../edge-functions/notify-user-signup.md) — avisa a maintainers cuando un usuario nuevo entra al sistema (status='inactive', pendiente de activación).
- `notify-request-event` — para transiciones de `license_requests`, **no** de feedback (separación intencional — feedback no usa workflow de approval).

## Modelo de datos

Ver [`feedback`](../data-model/feedback-system.md) — esquema completo de las 3 tablas (`feedback`, `feedback_notifications`, `feedback_subtasks`) y el bucket `feedback-screenshots`.

## RLS por rol

| Tabla | seller | commercial_manager | operations_manager | maintainer |
|-------|:------:|:-----------------:|:------------------:|:----------:|
| `feedback` (SELECT) | propios | propios | propios | todos |
| `feedback` (INSERT) | ✅ | ✅ | ✅ | ✅ |
| `feedback` (UPDATE) | — | — | — | ✅ |
| `feedback_subtasks` (all) | — | — | — | ✅ |
| `feedback_notifications` (SELECT) | propios | propios | propios | todos |
| `feedback_notifications` (INSERT) | — | — | — | ✅ (solo `type='broadcast'`) |

> Las policies `Users can insert/read own feedback` y `Maintainer can read/update all feedback` están definidas en la migración 040 + 044.

## Migrations del cluster

| # | Migration | Crea / altera |
|---|-----------|---------------|
| `037` | `037_feedback_system.sql` | Tablas `feedback` + `feedback_notifications` + bucket `feedback-screenshots` + Realtime |
| `038` | `038_expand_feedback_types.sql` | `feedback_type` +4 valores: `rendimiento`, `soporte`, `logica_negocio`, `elogio` |
| `039` | `039_scalable_feedback_schema.sql` | FK `feedback.user_id` → `profiles` (antes `auth.users`); vista `feedback_users`; índices compuestos |
| `040` | `040_feedback_workflow.sql` | Rediseño de `status` (5 estados) + columnas `priority`/`urgency`/`feasible`/`analysis_notes`; tabla `feedback_subtasks` |
| `041` | `041_feedback_notification_types.sql` | `feedback_notifications.type` +`rejected` |
| `042` | `042_security_hardening.sql` | Fixes del linter sobre `feedback-screenshots` bucket + RLS |
| `044` | `044_broadcast_notifications.sql` | `feedback_notifications.feedback_id` nullable + `sender_id`; `type` +`broadcast` |
| `045` | `045_notification_link.sql` | `feedback_notifications.link_path` / `link_label` (broadcast con CTA in-app) |

## Storage: bucket `feedback-screenshots`

- **Público** (lectura sin auth), 5 MB máx, solo imágenes (JPEG/PNG/WebP).
- Cualquier `authenticated` puede subir; lectura abierta a `authenticated` + `anon`.
- Migración `042` corrigió el warning del linter *"0025: Public bucket allows listing"* — endurece el listado sin cambiar quién puede subir/leer objetos individuales.

## Manual

- [Manual · Feedback](../user-manual/feedback/intro.md) — desde el punto de vista del usuario final.
- [Manual · Maintainer · Difundir notificaciones](../user-manual/mantenedor/difundir-notificaciones.md) — el maintainer compone y envía broadcasts (esta página está pendiente de creación; mientras tanto, ver [notify-broadcast](../edge-functions/notify-broadcast.md)).

## Limitaciones conocidas

- **Sin email**: la notificación in-app es por Realtime. Si el usuario no está conectado cuando cambia el estado, **no recibe aviso** (queda en la campana para la próxima sesión, pero no se le envía email retroactivo).
- **Sin rate limiting en la creación** de feedback: un usuario podría spammear el botón. La defensa es UX (el modal pide confirmación de duplicados por texto similar).
- **Sin SLA tracking**: la tabla no tiene timestamps por estado (solo `created_at`/`updated_at`/`analyzed_at`/`resolved_at` parcial). Para métricas de SLA hay que derivar de `audit_log` filtrando `action='feedback.<evento>'`.

## Siguiente

→ [Workflow · QA test matrix](./qa-test-matrix.md)
