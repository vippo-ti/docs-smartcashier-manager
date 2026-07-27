---
sidebar_position: 11
title: ocr_test_submissions
---

# Tabla `ocr_test_submissions`

Herramienta pública de testing para el motor de OCR (lectura de comprobantes de pago): captura la imagen/PDF subido, el resultado extraído y feedback humano de si el resultado fue correcto. Existe para acumular datos reales que ayuden a mejorar la precisión del OCR — **no** es parte del dominio de licencias.

Origen: migración `035_ocr_test_submissions.sql`.

:::info NO está scoped por `environment`
A diferencia de casi todas las tablas de dominio desde la migración 021, `ocr_test_submissions` **no tiene columna `environment`**. Es deliberado: el comentario de la migración dice *"This table is deliberately NOT environment-scoped — it's a cross-cutting testing tool used to collect data for improving OCR accuracy."* Los mismos submissions son visibles/útiles sin importar si se probó contra QA o Prod.
:::

## Storage: bucket `ocr-submissions`

```sql
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ocr-submissions',
  'ocr-submissions',
  true,  -- public so frontend can display previews
  10 * 1024 * 1024,  -- 10 MB
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do nothing;
```

Bucket **público** (a diferencia de `qa-evidence`, que es privado) — el comentario en el código lo justifica explícitamente: *"public so frontend can display previews"*. Límite de 10 MB por archivo; tipos permitidos: JPEG, PNG, WebP, PDF.

## Schema

```sql
create table if not exists ocr_test_submissions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  storage_path text not null,
  original_filename text not null,
  file_type text,
  ocr_success boolean not null default false,
  payment_date text,
  sender_bank text,
  receiver_bank text,
  amount double precision,
  reference text,
  raw_text text,
  feedback text check (feedback in ('correct', 'incorrect'))
);

create index if not exists idx_ocr_submissions_created_at
  on ocr_test_submissions (created_at desc);
create index if not exists idx_ocr_submissions_feedback
  on ocr_test_submissions (feedback) where feedback is not null;
```

## Columnas

| Columna | Tipo | Notas |
|---------|------|-------|
| `storage_path` | text | Key del objeto en el bucket `ocr-submissions`. |
| `original_filename` | text | Nombre del archivo tal como lo subió el usuario. |
| `file_type` | text, nullable | Mime type / extensión detectada. |
| `ocr_success` | boolean | Si el motor de OCR logró extraer datos del documento (independiente de si los datos son *correctos* — eso lo dice `feedback`). |
| `payment_date` | text | Fecha de pago extraída por el OCR (texto crudo, no `date` tipado — el OCR puede devolver formatos inconsistentes). |
| `sender_bank` / `receiver_bank` | text | Bancos emisor/receptor extraídos. |
| `amount` | double precision | Monto extraído. |
| `reference` | text | Número de referencia extraído. |
| `raw_text` | text | Texto crudo devuelto por el motor OCR, para debug cuando la extracción estructurada falla. |
| `feedback` | text check, nullable | `'correct'` \| `'incorrect'` — feedback humano posterior sobre la calidad del resultado. `NULL` hasta que alguien lo revisa. |

## RLS Policies

```sql
alter table ocr_test_submissions enable row level security;
```

| Acción | Quién | Notas |
|--------|-------|-------|
| `INSERT` | `anon` **y** `authenticated` | `with check (true)` — es una herramienta de testing pública, no requiere sesión. |
| `SELECT` | `anon` **y** `authenticated` | `using (true)` — cualquiera puede leer todos los submissions. |
| `UPDATE` | Solo `authenticated` | `using (true) with check (true)` — pensado para que un usuario logueado marque `feedback` después de revisar el resultado. |
| `ALL` (full access) | `service_role` | Bypass total para la edge function que procesa el upload + OCR. |

:::note Migración 042 endureció el linter, no las policies reales
La migración `042_security_hardening.sql` menciona el warning *"0024: RLS policies always true (ocr_test_submissions)"* del linter de Supabase — es decir, el propio Supabase advierte que estas policies `using (true)` son intencionalmente permisivas. No fueron restringidas: la tabla sigue siendo de acceso público por diseño (herramienta de testing sin autenticación), el 042 solo documenta/reconoce el warning.
:::

## Relación con otras tablas

Ninguna — es una tabla de captura independiente, sin FKs entrantes ni salientes hacia el dominio de licencias.

## Mapeo TypeScript

```ts
// src/types/ocr.ts
export interface OcrPaymentData { /* payment_date, sender_bank, receiver_bank, amount, reference */ }
export interface OcrApiResponse { /* respuesta cruda del motor OCR */ }
export interface OcrSubmission { /* fila de ocr_test_submissions */ }
export interface OcrCollectPayload { /* payload de subida desde el frontend */ }
```

Servicio: [`src/services/ocr.service.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/ocr.service.ts).
