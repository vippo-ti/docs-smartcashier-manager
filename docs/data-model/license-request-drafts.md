---
sidebar_position: 5
title: license_request_drafts
---

# Tabla `license_request_drafts`

Borradores guardados de solicitudes de licencia. El usuario puede tener varios drafts simultáneos, recuperarlos en cualquier sesión y trabajarlos cross-tab gracias a Supabase Realtime.

## Schema

```sql
CREATE TABLE license_request_drafts (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by   uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title        text NOT NULL DEFAULT '',
  payload      jsonb NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_drafts_created_by ON license_request_drafts(created_by);
CREATE INDEX idx_drafts_updated_at ON license_request_drafts(updated_at DESC);
```

## Columnas

| Columna | Tipo | Notas |
|---------|------|-------|
| `id` | uuid | PK. |
| `created_by` | uuid FK | Cascade con `profiles`. Si se borra el usuario, se borran sus drafts. |
| `title` | text | Etiqueta corta que el usuario asigna ("Borrador Tienda Mar"). |
| `payload` | jsonb | Snapshot del form. **Sin `admin_pwd`, sin `credential_apikey`, sin `credential_apikey_2`, sin `credential_name_1`.** |
| `created_at` / `updated_at` | timestamptz | Para ordenar la lista por más recientes. |

## Datos sensibles

:::warning Nunca en payload
`admin_pwd`, `credential_apikey` y `credential_apikey_2` **nunca** se serializan al `payload`. Esos campos viven solo en memoria del componente: el password se regenera al montar y las API keys quedan vacías al re-abrir un draft.

`credential_name_1` y `credential_name_2` tampoco viajan en el draft: para Banesco son literales hardcodeados (`'change'` / `'validate'`) y para otros bancos son cadenas vacías; el cliente los re-deriva en submit a partir del banco seleccionado.

Esto es responsabilidad del frontend en `src/services/draft.service.ts` y los atoms de Jotai (ver [`src/lib/atoms.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/lib/atoms.ts)).
:::

## RLS Policies

| Acción | Quién |
|--------|-------|
| `SELECT` | El creador del draft o un maintainer |
| `INSERT` | El creador (con `created_by = auth.uid()`) |
| `UPDATE` | El creador |
| `DELETE` | El creador o un maintainer |

Todas exigen `current_user_status() = 'active'`.

## Realtime

```sql
ALTER PUBLICATION supabase_realtime ADD TABLE license_request_drafts;
```

Hook [`useDrafts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/hooks/useDrafts.ts) se suscribe al canal y refresca la lista en cada `INSERT/UPDATE/DELETE`. Esto permite:

- Abrir el form en dos tabs y ver el draft guardado en uno aparecer instantáneo en el otro.
- Borrar un draft en otro dispositivo y verlo desaparecer en el actual.

## Mapeo TypeScript

```ts
// src/types/draft.ts
interface LicenseRequestDraft {
  id: string
  createdBy: string
  title: string
  payload: Record<string, unknown>
  createdAt: string
  updatedAt: string
}
```
