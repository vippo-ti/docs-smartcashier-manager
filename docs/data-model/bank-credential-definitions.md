---
sidebar_position: 9
title: bank_credential_definitions
---

# Tabla `bank_credential_definitions`

Metadatos de **qué credenciales requiere cada banco** para que el frontend renderice dinámicamente los campos correctos en `AffiliateBankModal` (afiliación de bancos a un merchant, flujo `bank_change` de [`admin_change_requests`](./admin-change-requests.md)). Agregar un banco nuevo, o cambiar sus campos, es solo un `INSERT`/`UPDATE` sobre esta tabla — no requiere tocar código del frontend.

Origen: migración `026_bank_credential_definitions.sql`. Corregida y extendida por `028`, `029`, `030` y `036` — la forma actual de los datos es el resultado acumulado de las cuatro.

## Schema

```sql
create table if not exists public.bank_credential_definitions (
  id uuid primary key default gen_random_uuid(),
  bank_code text not null,
  credential_key text,          -- null cuando el banco no requiere credenciales
  display_label text not null,
  field_definitions jsonb not null default '[]'::jsonb,
  "order" int not null default 0,
  created_at timestamptz not null default now(),
  unique(bank_code, credential_key)
);
```

## Columnas

| Columna | Tipo | Notas |
|---------|------|-------|
| `bank_code` | text | Código de banco (`0102`, `0114`, `0134`, `0138`, ...). Mismo espacio de códigos que `licenses.bank` y `qa_banks.code`. No es FK — es un dato compartido por convención, no por integridad referencial. |
| `credential_key` | text, nullable | Identificador interno de la API/producto dentro del banco (`change`, `validate`, `biopago`, `Vuelto`, `apikey`). **Debe coincidir exactamente** con `entities_smartcashier_apis.name` en Trebol — el stored procedure de Trebol hace `WHERE name = v_row.credential_key` (motivo de la corrección en mig. 028). `NULL` = el banco no requiere credenciales. |
| `display_label` | text | Etiqueta legible mostrada en el modal (ej. "Change API", "Biopago API"). |
| `field_definitions` | jsonb | Array de definiciones de campo (forma abajo). El frontend itera este array para renderizar el formulario. |
| `"order"` | int | Orden de aparición cuando un banco tiene más de una API/credencial (ej. Banesco: `change` antes que `validate`). |

Índice único: `(bank_code, credential_key)` — un banco puede tener múltiples filas (una por API), pero no duplicados de la misma `credential_key`.

## Forma de `field_definitions`

Cada elemento del array jsonb:

```json
{
  "key": "client_id",
  "label": "Client ID",
  "type": "text",
  "required": true,
  "maxLength": 16
}
```

| Campo | Notas |
|-------|-------|
| `key` | Nombre del campo tal como lo espera el payload hacia Trebol. |
| `label` | Texto del input en el formulario. |
| `type` | `"text"` \| `"password"` — controla si el frontend enmascara el input. |
| `required` | Si el campo es obligatorio en el form. |
| `maxLength` | Longitud máxima aceptada. |

## Bancos seed (estado final tras 026/028/030/036)

| `bank_code` | `credential_key` | `display_label` | Campos |
|-------------|------------------|------------------|--------|
| `0134` (Banesco) | `change` | Change API | `client_id` (text, ≤16), `secret_id` (password, ≤32) — migrados desde `username`/`password` en mig. 030 |
| `0134` (Banesco) | `validate` | Validate API | `client_id` (text, ≤16), `secret_id` (password, ≤32) — mismo cambio que `change` |
| `0102` (BDV) | `apikey` | BDV API Key | `apikey` (password, ≤32) — reemplaza la versión `biopago`/`client_id`+`grant_type`+`client_secret` original de la 026 (corregida en 028, vuelta a reemplazar en 036) |
| `0114` (Bancaribe) | `Vuelto` | Vuelto API | `hash_trf` (password, ≤36) — `credential_key` corregido de `hash_trf` a `Vuelto` en mig. 028 |
| `0138` (Banco Plaza) | `null` | Sin credenciales | `[]` — no requiere credenciales |

:::info Por qué el `credential_key` cambió tantas veces
La migración 026 originó `credential_key` con nombres "obvios" (`apikey`, `hash_trf`). La 028 los corrigió para matchear el valor real de `entities_smartcashier_apis.name` en Trebol, porque el stored procedure de afiliación busca por ese nombre exacto. La 036 volvió a tocar BDV (`0102`) porque el flujo de credenciales de ese banco cambió de nuevo del lado de Trebol (ver comentario en el archivo: *"El SP `sp_bank_mutation` (Trebol) se modifica por separado en `11_fix_sp_bank_mutation.sql`"*). Si un banco deja de affiliarse correctamente, **lo primero a revisar es que `credential_key` siga coincidiendo con Trebol**, no el código de este repo.
:::

## RLS Policies

```sql
alter table public.bank_credential_definitions enable row level security;

create policy "bank_credential_definitions_select_authenticated"
  on public.bank_credential_definitions
  for select
  to authenticated
  using (true);
```

| Acción | Quién | Notas |
|--------|-------|-------|
| `SELECT` | Cualquier usuario `authenticated` | Sin restricción de rol ni `current_user_status()` — son solo metadatos de formulario, no datos sensibles (mig. 029: *"La tabla solo contiene metadatos... no datos sensibles"*). |
| `INSERT` / `UPDATE` / `DELETE` | _nadie_ | Sin policies de escritura — solo se modifica vía migración/SQL directo (no hay UI de administración de esta tabla). |

## Relación con otras tablas

- **`licenses.bank`** / **`license_requests.bank`**: comparten el mismo espacio de códigos de banco (`bank_code`), pero sin FK — es una convención de datos, no una restricción de integridad.
- **`admin_change_requests`** `change_type = 'bank_change'` (migración 027): el payload de afiliación/actualización de credenciales que el frontend construye usando esta tabla como fuente de verdad de qué campos pedir.
- **`qa_banks`**: comparte los mismos `code` de banco para efectos de la matriz de pruebas, también sin FK.

## Mapeo TypeScript

Definiciones de banco/credencial en `src/types/bank.ts`; lógica de consumo en `src/services/bank.service.ts` (usada por `AffiliateBankModal` para construir el formulario dinámico a partir de `field_definitions`).
