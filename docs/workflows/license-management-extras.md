---
sidebar_position: 7
title: Gestión avanzada de licencias
---

# Workflow · Gestión avanzada de licencias

Tres funcionalidades que operan sobre una licencia ya `active` (o en cualquier estado) y que no forman parte del flujo lineal de creación descrito en [Creación de licencia](./license-creation.md): agrupación bajo un nombre comercial, reasignación de vendedor y reenvío de credenciales. Las tres viven en `LicenseDetailPage` y no pasan por `license_requests` — son mutaciones directas con su propia RLS (o, en el caso de reenvío, un edge function dedicado).

## 1. Grupos de licencias / nombre comercial

Migración `031_add_commercial_name_and_license_groups.sql`. Permite agrupar varias licencias (varios RIF/merchants) bajo una misma entidad contratante — por ejemplo "Grupo Fran" con 3 sucursales, cada una con su propia licencia ViPPO. **Estas columnas viven solo en Supabase y nunca se envían a Trebol.**

Columnas nuevas:

- `licenses.commercial_name` (text) — nombre de fantasía del negocio, editable vía `EditCommercialNameModal` independiente del grupo.
- `licenses.group_id` (uuid, FK a `license_groups`) — a qué grupo pertenece la licencia. `ON DELETE SET NULL`.
- `license_requests.commercial_name` / `license_requests.group_id` — snapshot al momento de la solicitud (mismo patrón que otros campos de auditoría del request).
- Tabla `license_groups(id, name, environment, created_at, updated_at)`, con unique index `(name, environment)` — el mismo nombre de grupo puede existir independientemente en QA y en Prod.

### RLS de `license_groups`

| Operación | Rol permitido |
| --- | --- |
| `SELECT` | Cualquier usuario activo |
| `INSERT` | `seller`, `commercial_manager`, `operations_manager`, `maintainer` (el seller lo necesita para el flujo de UX de creación) |
| `UPDATE` | mismos 4 roles |
| `DELETE` | solo `maintainer` |

### Flujo en UI

[`AssignGroupModal`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/components/groups/AssignGroupModal.tsx) + [`GroupCombobox`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/components/groups/GroupCombobox.tsx), abierto desde `LicenseDetailPage`:

1. El combobox lista los grupos existentes (`useGroups` → `getGroups()`, filtrado por `environment`) y permite escribir un nombre nuevo.
2. Si el usuario escribe un nombre que no existe y tiene permiso de creación (`canCreate`, calculado en `LicenseDetailPage` como cualquiera de los 4 roles no-lectura), el modal crea el grupo al vuelo (`createGroup()`) antes de asociarlo.
3. `updateLicenseGroup(licenseId, groupId | null)` hace `UPDATE licenses SET group_id = ...` filtrado por `environment`.
4. "Quitar grupo" limpia el campo y guarda `group_id = null` — no borra la fila `license_groups` (puede seguir usándose para otras licencias).

No hay edge function involucrada: es una escritura directa a la tabla `licenses`/`license_groups`, protegida solo por RLS (no hay trust boundary de Trebol porque estas columnas no salen de Supabase).

## 2. Reasignación de vendedor

Migración `019_licenses_assigned_to.sql`. Antes de esta migración, la visibilidad del seller sobre una licencia era implícita (1:1 con quien creó el `license_request` original), lo que no permitía que un manager creara una licencia y se la delegara a otro vendedor, ni reasignarla después.

- `licenses.assigned_to` (uuid, FK a `profiles`, `ON DELETE SET NULL`). `NULL` = sin asignar → invisible para todos los `seller`.
- Se completa en la activación: automáticamente desde el creador del request si es `seller`, o elegido por el manager en el modal de activación si el creador fue un manager.
- Backfill de la migración: licencias existentes creadas por un usuario que hoy es `seller` quedaron asignadas a ese usuario (no hay histórico de rol, así que se usó el rol actual como señal).

### Quién puede reasignar

`canReassign = role === 'commercial_manager' || role === 'maintainer'` (`LicenseDetailPage`). `operations_manager` está **bloqueado a nivel de base de datos**, no solo oculto en la UI: un trigger `BEFORE UPDATE` (`block_ops_assignment_change()`) lanza una excepción si `current_user_role() = 'operations_manager'` y `assigned_to` cambia, aunque la request llegue directo a PostgREST.

RLS: `commercial_manager` tiene una policy de `UPDATE` dedicada (`licenses: commercial_manager update assignment`); `operations_manager` y `maintainer` ya tenían `UPDATE` genérico de la policy `licenses: ops+ update`, pero el trigger anterior sigue aplicando parejo — solo `maintainer` y `commercial_manager` logran cambiar `assigned_to` en la práctica.

También cambia la policy de lectura del `seller`: `licenses: seller read assigned` reemplazó a la policy implícita, exigiendo `assigned_to = auth.uid()` para que un seller vea la licencia.

### Flujo en UI

[`ReassignLicenseModal`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/components/licenses/ReassignLicenseModal.tsx):

1. Lista vendedores activos (`useSellers`).
2. Muestra el asignado actual (o "—" si no hay).
3. Al guardar, `assignLicense(licenseId, sellerId | null)` hace `UPDATE licenses SET assigned_to = ...` directo (sin edge function, sin `license_requests`).
4. Botón deshabilitado si no hay cambio real (`sellerId === license.assignedTo`).

## 3. Reenvío de credenciales

Edge function [`license-resend-credentials`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/license-resend-credentials/index.ts). Reenvía el correo de activación/credenciales de una licencia **ya existente**, sin tocarla ni regenerar el password — útil cuando el admin del merchant no recibió (o perdió) el email original de `license-register-activate`.

### Quién puede pedirlo

`ALLOWED_ROLES = ['seller', 'commercial_manager', 'operations_manager', 'maintainer']`, con una regla adicional inline: si `caller.role === 'seller'`, solo puede reenviar credenciales de una licencia donde `licenses.assigned_to === caller.id`. `commercial_manager` fue agregado explícitamente para poder recuperar el email de activación en nombre de un seller asignado (referenciado en el código como feedback `ec57f384-7f9f-4d89-85e7-130b623e52c0` — ver [Sistema de feedback](./feedback-system)).

En la UI, el botón "Reenviar credenciales" en `LicenseDetailPage` se muestra bajo `canManageLicense` (ops/maintainer directo, o seller asignado / commercial_manager vía flujo de solicitud), coincidiendo con el gate del edge function.

### Paso a paso

1. `verifyCallerAndGetProfile` + `requireRole(ALLOWED_ROLES)`.
2. Body: `{ cv_merchant }` — obligatorio, 400 si falta.
3. Lee la licencia por `cv_merchant` + `environment` desde la DB (nunca confía en datos del cliente para el contenido del email).
4. Si `caller.role === 'seller'` y `lic.assigned_to !== caller.id` → 403 "No estás asignado a esta licencia".
5. Si la licencia no existe → 404.
6. Envía el email (`sendLicenseActivatedEmail`) al `email` registrado del admin del merchant. El tipo de credenciales mostradas depende de `api_smart`:
   - `apikey_c2p` / `apikey_p2c` si es licencia API.
   - `admin_pwd` + URL de login SmartCashier (`envSecret('SMARTCASHIER_URL', callerEnv)`) si no.
7. El envío es best-effort: si falla, se loguea pero la función igual responde `200 { ok: true, emailed: false }` — no revierte nada porque no hay nada que revertir (no se modificó la licencia).
8. Audita `license.credentials_resent` con `metadata: { cv_merchant, api_smart, emailed }`.

### Caso: merchant sin email registrado

Si `lic.email` está vacío, no se intenta enviar (`emailed = false`) y el toast de la UI lo indica explícitamente ("No se pudo enviar el email — el merchant no tiene email registrado"). La operación no falla ni bloquea nada más.

## Lecturas relacionadas

- [Workflow · Creación de licencia](./license-creation.md)
- [Diagramas de estados](./state-diagrams.md)
- [Tabla licenses](../data-model/licenses.md)
- [Edge function: license-register-activate](../edge-functions/license-register-activate.md)
