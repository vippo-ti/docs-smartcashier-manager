---
sidebar_position: 4
title: license-add-boxes
---

# `license-add-boxes`

Agrega cajas a una licencia activa. Llama al API ViPPO `POST /agregar` con `cv_merchant` e incrementa `licenses.total_boxes`.

## Endpoint

```
POST /functions/v1/license-add-boxes
```

## Auth

- Roles: `operations_manager`, `maintainer`.
- profile.status='active'.

## Request body

```ts
{
  request_id: string  // UUID de license_requests con request_type='add_boxes'
}
```

## Response (200)

```ts
{
  license_id: string,
  total_boxes: number,  // nuevo total
  added: number          // cantidad agregada esta vez
}
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | `request_id is required` | |
| 400 | `add_boxes request missing target_license_id` | |
| 400 | `add_boxes_quantity must be >= 1` | |
| 404 | `Add-boxes request not found` | request_id inválido o type ≠ add_boxes |
| 404 | `Target license not found` | `target_license_id` inválido |
| 409 | `Request status 'X' cannot be processed` | Solicitud no en approved/pending_approval |
| 409 | `Target license is not active` | License suspendida |
| 422 | `Target license has no cv_merchant` | License sin `cv_merchant` (datos incompletos) |
| 502 | `Error al agregar cajas (/agregar)` | API ViPPO falló |
| 500 | `Boxes added externally but failed to update license row` | API éxito pero DB UPDATE falló |

## Lógica

1. **Auth + role check**.
2. **SELECT request**: `WHERE id = $1 AND request_type = 'add_boxes'`.
3. Validaciones:
   - `status ∈ {approved, pending_approval}`.
   - `target_license_id` no nulo.
   - `add_boxes_quantity >= 1`.
4. **SELECT licenses target** (`id, cv_merchant, status, total_boxes`).
5. Validaciones:
   - `status = 'active'`.
   - `cv_merchant` presente.
6. **`POST /agregar`** con body:
   ```json
   {
     "cv_merchant": "<string>",
     "quantity": "<string>",
     "sucursales": "true" | "false"
   }
   ```
   ⚠️ Quantity y sucursales se serializan como **strings** según convención del API.
7. Si no-2xx o `rtn !== 0` → audit `license.boxes_added.failed` y return 502.
8. **UPDATE licenses**: `total_boxes = current + quantity`, `updated_by`, `updated_at`. Si UPDATE falla → return 500.
9. **UPDATE license_requests**:
   ```sql
   UPDATE license_requests
   SET status='completed', license_id=$1, approved_by=$2, approved_at=now()
   WHERE id=$3
   ```
10. **Audit log**:
    ```ts
    {
      action: 'license.boxes_added',
      entity_type: 'license',
      entity_id: license.id,
      old_data: { total_boxes: prev },
      new_data: { total_boxes: newTotal },
      metadata: { request_id, quantity, sucursales, api_response }
    }
    ```
11. Return `{ license_id, total_boxes: newTotal, added: quantity }`.

## Source

[`supabase/functions/license-add-boxes/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/license-add-boxes/index.ts)

## Inconsistencia potencial

Si `POST /agregar` éxito pero UPDATE licenses falla:
- ViPPO externo tiene cajas extra, DB local no las cuenta.
- Edge devuelve error 500 con mensaje específico.
- Maintainer debe corregir el `total_boxes` manualmente y verificar audit log.
