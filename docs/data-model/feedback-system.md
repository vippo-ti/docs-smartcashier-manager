---
sidebar_position: 12
title: Sistema de feedback
---

# Sistema de feedback (`feedback`, `feedback_notifications`, `feedback_subtasks`)

Canal in-app para que cualquier usuario reporte errores, sugerencias o mejoras, con un workflow de análisis/priorización tipo Kanban para `maintainer`, notificaciones in-app en tiempo real, y capturas de pantalla adjuntas.

Origen: migración `037_feedback_system.sql`. El schema evolucionó significativamente en migraciones posteriores — **el estado final descrito acá es el resultado acumulado de 037, 038, 039, 040, 041, 044 y 045**, no solo la migración original.

## Storage: bucket `feedback-screenshots`

```sql
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'feedback-screenshots',
  'feedback-screenshots',
  true,
  5 * 1024 * 1024,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;
```

Bucket **público**, 5 MB máx, solo imágenes (JPEG/PNG/WebP). Cualquier `authenticated` puede subir; lectura pública (`authenticated` + `anon`). La migración `042_security_hardening.sql` corrigió después el warning del linter *"0025: Public bucket allows listing"* sobre este mismo bucket (endurece el listado, no cambia quién puede subir/leer objetos individuales).

## Tabla `feedback`

### Schema (estado final)

```sql
create table if not exists feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,  -- FK cambiada de auth.users en mig. 039
  environment text not null default 'qa' check (environment in ('qa', 'prod')),
  route_or_screen text not null,
  note text not null,
  feedback_type text not null check (feedback_type in (
    'error', 'mejora', 'sugerencia', 'rendimiento', 'soporte', 'logica_negocio', 'elogio'  -- expandido en mig. 038
  )),
  status text not null default 'en_analisis' check (status in (
    'en_analisis', 'pendiente', 'en_progreso', 'resuelto', 'rechazado'  -- rediseñado en mig. 040
  )),
  app_origin text not null default 'dashboard',
  screenshot_url text,
  resolution_screenshot_url text,
  browser text,
  os text,
  screen_resolution text,
  client_version text,
  commit_hash text,
  deployment_timestamp timestamptz,
  resolution_notes text,
  -- columnas agregadas en migración 040:
  priority text check (priority is null or priority in ('baja', 'media', 'alta', 'critica')),
  urgency text check (urgency is null or urgency in ('baja', 'media', 'alta', 'critica')),
  feasible boolean,
  analysis_notes text,
  analyzed_by uuid references profiles(id) on delete set null,
  analyzed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

### Columnas

| Columna | Tipo | Notas |
|---------|------|-------|
| `user_id` | uuid FK → `profiles` | Originalmente apuntaba a `auth.users` (mig. 037); la migración 039 la recreó apuntando a `profiles` para permitir joins directos sin lookup extra. |
| `environment` | text check | `qa` \| `prod`. Default `'qa'`. |
| `route_or_screen` | text | Dónde ocurrió (ruta o pantalla de la app). |
| `note` | text | Descripción del usuario. |
| `feedback_type` | text check | 7 valores tras la 038: `error`, `mejora`, `sugerencia`, `rendimiento`, `soporte`, `logica_negocio`, `elogio`. Originalmente solo 3 (`error`/`mejora`/`sugerencia`). |
| `status` | text check | 5 estados tras la 040 (ver máquina de estados abajo). Default cambió de `'pendiente'` a `'en_analisis'`. |
| `app_origin` | text | Default `'dashboard'` — de qué app vino el feedback. |
| `screenshot_url` / `resolution_screenshot_url` | text, nullable | Captura adjunta por el reportante / captura adjunta al resolver. |
| `browser` / `os` / `screen_resolution` / `client_version` / `commit_hash` / `deployment_timestamp` | — | Metadata de contexto técnico capturada automáticamente al enviar el feedback (útil para reproducir bugs). |
| `resolution_notes` | text | Notas del maintainer al resolver. |
| `priority` / `urgency` | text check, nullable | `baja` \| `media` \| `alta` \| `critica`. Agregadas en 040 — separan "qué tan importante" de "qué tan urgente". |
| `feasible` | boolean, nullable | Resultado del análisis de factibilidad. `NULL` = sin analizar. |
| `analysis_notes` / `analyzed_by` / `analyzed_at` | — | Sello de la etapa de análisis (mig. 040). |

### Máquina de estados (`status`, tras migración 040)

```mermaid
stateDiagram-v2
    [*] --> en_analisis: usuario crea feedback
    en_analisis --> pendiente
    en_analisis --> rechazado: no factible
    pendiente --> en_progreso
    en_progreso --> resuelto
    resuelto --> [*]
    rechazado --> [*]
```

Reglas de la migración de datos (040): el `'pendiente'` viejo (bajo el esquema de 3 estados) se reclasificó como `'en_analisis'` (debe re-evaluarse bajo el nuevo flujo); todo feedback tipo `'elogio'` que no estuviera `'resuelto'` se auto-resolvió (un elogio no requiere análisis).

### Vista `feedback_users`

Creada en la 039, recreada en la 040 (tuvo que ser `DROP + CREATE`, no `CREATE OR REPLACE`, porque Postgres mapea columnas de vista por posición y la 040 agrega columnas intermedias). Es un join `feedback` + `profiles` para evitar lookups manuales desde el frontend/PostgREST:

```sql
create view feedback_users as
select f.*, p.email as user_email, p.full_name as user_full_name, p.role as user_role
from feedback f
left join profiles p on p.id = f.user_id;
```

### Triggers

- `on_feedback_updated_at` (`BEFORE UPDATE`): mantiene `updated_at`.
- `on_feedback_status_change` (`AFTER UPDATE WHEN old.status IS DISTINCT FROM new.status`): ejecuta `notify_feedback_resolved()`, que inserta una fila en `feedback_notifications` — mensaje distinto según si el nuevo estado es `resuelto`, `rechazado` (mig. 041) o cualquier otro cambio (mensaje genérico "El estado de tu feedback cambió a: ...").

## Tabla `feedback_notifications`

### Schema (estado final)

```sql
create table if not exists feedback_notifications (
  id uuid primary key default gen_random_uuid(),
  feedback_id uuid references feedback(id) on delete cascade,  -- nullable desde mig. 044
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('resolved', 'status_change', 'rejected', 'broadcast')),  -- expandido en 041/044
  message text not null,
  read boolean not null default false,
  sender_id uuid references profiles(id) on delete set null,  -- agregado en mig. 044
  link_path text,   -- agregado en mig. 045
  link_label text,  -- agregado en mig. 045
  created_at timestamptz not null default now()
);
```

### Columnas

| Columna | Tipo | Notas |
|---------|------|-------|
| `feedback_id` | uuid FK, **nullable desde 044** | Originalmente `NOT NULL`. La 044 lo relajó porque un **broadcast** no está asociado a ningún feedback concreto. |
| `type` | text check | 4 valores: `resolved`, `status_change` (037); `rejected` (041); `broadcast` (044). |
| `sender_id` | uuid FK → `profiles`, nullable | Agregado en 044 — quién envió el mensaje (solo aplica a `broadcast`; los otros tipos los genera el trigger, sin sender humano). |
| `link_path` / `link_label` | text, nullable | Agregadas en 045 — permite que un broadcast apunte a una ruta in-app (ej. "Ver mi feedback"). Solo se usan para `broadcast`; el edge function `notify-broadcast` valida `link_path` contra un allow-list antes de persistir. La DB no restringe el valor con un CHECK a propósito, para no limitar prefijos que se validen del lado del servidor en el futuro. |

### Broadcasts (migración 044)

Permite a un `maintainer` enviar mensajes manuales a uno o varios usuarios (por rol y/o individualmente), reutilizando la misma campana in-app y el mismo canal Realtime que las notificaciones automáticas de feedback — no es una tabla nueva, es una reutilización de `feedback_notifications` con `feedback_id = NULL` y `type = 'broadcast'`.

## Tabla `feedback_subtasks`

Agregada en la migración 040 para seguimiento de progreso tipo checklist dentro de un feedback en workflow.

```sql
create table if not exists feedback_subtasks (
  id uuid primary key default gen_random_uuid(),
  feedback_id uuid not null references feedback(id) on delete cascade,
  title text not null,
  category text not null check (category in ('planificacion', 'desarrollo', 'pruebas', 'produccion')),
  completed boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

| Columna | Notas |
|---------|-------|
| `category` | `planificacion` \| `desarrollo` \| `pruebas` \| `produccion` — fase del ciclo de resolución. |
| `completed` | Checklist item done/not done. |
| `sort_order` | Orden manual dentro de la categoría. |

Trigger `on_feedback_subtask_updated_at` mantiene `updated_at`.

## Relaciones

```mermaid
erDiagram
    profiles ||--o{ feedback : "user_id"
    feedback ||--o{ feedback_notifications : "feedback_id (nullable)"
    profiles ||--o{ feedback_notifications : "user_id (destinatario) / sender_id (mig. 044)"
    feedback ||--o{ feedback_subtasks : "feedback_id"
    profiles ||--o{ feedback : "analyzed_by"
```

## RLS Policies

### `feedback`

| Acción | Quién | Notas |
|--------|-------|-------|
| `INSERT` | Cualquier `authenticated` | `with check (user_id = auth.uid())`. |
| `SELECT` propio | Cualquier `authenticated` | `user_id = auth.uid()`. |
| `SELECT` todos | `maintainer` | `current_user_role() = 'maintainer'` (sin chequeo de `current_user_status()` en la policy original — a diferencia del resto de la app). |
| `UPDATE` | Solo `maintainer` | Análisis, priorización, resolución. |
| `ALL` | `service_role` | Bypass para operaciones de servicio. |

### `feedback_notifications`

| Acción | Quién | Notas |
|--------|-------|-------|
| `SELECT` propio | Cualquier `authenticated` | `user_id = auth.uid()`. |
| `UPDATE` (marcar `read`) | El propio destinatario | `user_id = auth.uid()` tanto en `USING` como `WITH CHECK`. |
| `ALL` | `service_role` | El trigger `notify_feedback_resolved` corre `SECURITY DEFINER`, así que inserta sin pasar por RLS del usuario. |

### `feedback_subtasks`

| Acción | Quién | Notas |
|--------|-------|-------|
| `SELECT` | Dueño del feedback padre **o** `maintainer` | `EXISTS` contra `feedback` verificando `user_id = auth.uid()` o rol maintainer. |
| `ALL` (escritura) | Solo `maintainer` | Los usuarios no crean/editan subtareas, solo las ven. |
| `ALL` | `service_role` | Bypass de servicio. |

## Realtime

`feedback_notifications` (mig. 037) y `feedback_subtasks` (mig. 040) están agregadas a la publicación `supabase_realtime`:

```sql
alter publication supabase_realtime add table feedback_notifications;
alter publication supabase_realtime add table feedback_subtasks;
```

`feedback` en sí **no** está en la publicación — el Kanban de maintainer se refresca por polling/React Query, no por Realtime directo sobre la tabla principal.

## Mapeo TypeScript

```ts
// src/types/feedback.ts
export type FeedbackType = "error" | "mejora" | "sugerencia" | "rendimiento" | "soporte" | "logica_negocio" | "elogio";
export type FeedbackStatus = "en_analisis" | "pendiente" | "en_progreso" | "resuelto" | "rechazado";
export type AppOrigin = "dashboard" | "smartcashier" | "otro";
export type Priority = "baja" | "media" | "alta" | "critica";
export type Urgency = "baja" | "media" | "alta" | "critica";
export type SubtaskCategory = "planificacion" | "desarrollo" | "pruebas" | "produccion";

export interface Feedback { /* ... */ }
export interface FeedbackNotification { /* ... */ }
export interface FeedbackSubtask { /* ... */ }
export interface FeedbackProgress { /* ... */ }      // agregado de subtasks completadas/total
export interface CategoryProgress { /* ... */ }
export interface CreateFeedbackPayload { /* ... */ }
export interface UpdateFeedbackPayload { /* ... */ }
export interface FeedbackFilters { /* ... */ }
```

Servicio: [`src/services/feedback.service.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/feedback.service.ts).
