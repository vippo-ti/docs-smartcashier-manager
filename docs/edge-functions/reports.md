---
sidebar_position: 6
title: reports
---

# `reports`

Proxy de solo lectura al endpoint de reportes ViPPO. Valida los filtros server-side, llama al upstream `POST` (URL completa en `VIPPO_REPORTS_URL`) y devuelve el JSON tal cual bajo `{ data }`. La UI deriva sus columnas automáticamente de la respuesta.

## Endpoint

```
POST /functions/v1/reports
```

## Auth

- `Authorization: Bearer <JWT>` requerido.
- Roles: `operations_manager`, `maintainer`.
- profile.status='active'.

## Request body

```ts
{
  product: 'P2C' | 'C2P',
  startDate: string,                      // yyyy-mm-dd
  endDate: string,                        // yyyy-mm-dd
  operation?: 'PM' | 'TR' | 'CH' | 'CG' | 'DB' | '',  // default ''
  cv_merchant?: string                    // 5 dígitos o '' (default '')
}
```

Validación server-side (regex/listas literales):
- `product` debe estar en `['P2C', 'C2P']`.
- `startDate` y `endDate` deben matchear `^\d{4}-\d{2}-\d{2}$`.
- `startDate <= endDate` (comparación lexicográfica de strings).
- `operation` debe estar en `['PM', 'TR', 'CH', 'CG', 'DB', '']`.
- `cv_merchant` debe matchear `^(\d{5})?$` (5 dígitos o vacío).

## Response (200)

```ts
{
  data: unknown            // JSON del upstream tal cual (array u objeto)
}
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | `Body JSON inválido` | Body ausente o no es objeto |
| 400 | `product debe ser 'P2C' o 'C2P'` | `product` fuera de la lista |
| 400 | `startDate debe ser yyyy-mm-dd` | Regex de fecha falla |
| 400 | `endDate debe ser yyyy-mm-dd` | Regex de fecha falla |
| 400 | `startDate debe ser <= endDate` | Rango invertido |
| 400 | `operation inválido` | `operation` fuera de la lista |
| 400 | `cv_merchant debe ser 5 dígitos o vacío` | Regex de cv falla |
| 401 | `Missing authorization token` / `Invalid or expired token` | Sin JWT o JWT inválido (mensaje contiene `authorization`/`token`) |
| 403 | `Role '<rol>' is not authorized for this action` / `Account not active. Contact a Maintainer.` | Rol no permitido o cuenta inactiva (mensaje contiene `not authorized`/`not active`) |
| 502 | `API externa devolvió <status>` | Upstream ViPPO devolvió no-2xx |
| 500 | `<error>` | Error inesperado / `Profile not found` |

## Lógica

1. **Auth + requireRole(['operations_manager', 'maintainer'])**.
2. **Parse del body**: si no es objeto → 400 `Body JSON inválido`.
3. **Lee filtros**: `product`, `startDate`, `endDate`, `operation` (default `''`), `cv_merchant` (default `''`).
4. **Valida** cada campo contra las listas/regex (ver arriba). Cualquier fallo → 400 con mensaje específico.
5. **`POST`** al upstream `VIPPO_REPORTS_URL` con header `x-api-key: VIPPO_API_KEY` y body:
   ```json
   { "product": "...", "startDate": "...", "endDate": "...", "operation": "...", "cv_merchant": "..." }
   ```
6. **Si upstream no-2xx** → audit `report.failed` y return 502:
   ```ts
   {
     action: 'report.failed',
     entity_type: 'reports',
     metadata: { status: res.status, body: data, filters }
   }
   ```
7. **Si upstream 2xx**: calcula `count` (length si `data` es array, o si `data.data` es array; si no, `null`) y audit `report.queried`:
   ```ts
   {
     action: 'report.queried',
     entity_type: 'reports',
     metadata: { filters, count }
   }
   ```
8. Return `{ data }` (el JSON del upstream sin transformar).

## Source

[`supabase/functions/reports/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/reports/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/reports \
  -H "Authorization: Bearer <ops-jwt>" \
  -H "Content-Type: application/json" \
  -d '{"product":"P2C","startDate":"2026-01-01","endDate":"2026-01-31","operation":"PM","cv_merchant":"12345"}'
```

## Notas

- **No escribe en ninguna tabla** — es un proxy puro de solo lectura; lo único que persiste es el audit log.
- **No transforma la respuesta**: devuelve `{ data: <json upstream> }` y la UI auto-deriva columnas. El `count` del audit es best-effort y puede ser `null` si el upstream no devuelve ni un array ni `{ data: [...] }`.
- El audit es best-effort (`writeAuditLog` loguea a stderr y no falla la request si el insert falla).
- La comparación de fechas `startDate <= endDate` es lexicográfica sobre strings `yyyy-mm-dd`, lo cual funciona por el formato pero no valida que sean fechas reales (p. ej. `2026-13-99` pasa la regex).
