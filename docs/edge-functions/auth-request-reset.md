---
sidebar_position: 8
title: auth-request-reset
---

# `auth-request-reset`

Endpoint **público (anónimo)** que emite un email de restablecimiento de contraseña. Siempre responde `200 OK` sin revelar si el email existe (anti-enumeración).

## Endpoint

```
POST /functions/v1/auth-request-reset
```

## Auth

- **Sin JWT** — endpoint anónimo. No llama a `verifyCallerAndGetProfile` ni a `requireRole`.
- La protección real es el throttle por email (60s) y la lógica silenciosa de "no revelar nada".
- Igual que las funciones autenticadas, lee `callerEnv = readEnvironment(req)` desde el header `x-environment: qa|prod` (necesario para elegir `APP_BASE_URL_QA`/`_PROD` y para el campo `environment` del audit log). Si el header falta o es inválido, `readEnvironment` lanza y el `catch` externo igual responde `{ ok: true }` (200) — el fallo es invisible al cliente.

## Request body (validado con Zod)

```ts
{
  email: string   // .email().max(254)
}
```

## Response (200)

```ts
{ ok: true }
```

Siempre `{ ok: true }` salvo body inválido. El resultado interno (`sent` / `throttled` / `inactive` / `not_found` / `send_failed`) **nunca** se expone al cliente — solo va al audit log y a stderr.

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | `Invalid body` | Zod falló (email ausente/ inválido o > 254 chars) |
| 200 | `{ ok: true }` | Cualquier otro caso, **incluso errores internos** (catch devuelve 200) |

## Lógica

Delega en `issueAuthLink({ email, kind: 'recovery' })` (helper `_shared/auth-link.ts`):

1. **Normaliza** el email (`trim().toLowerCase()`).
2. **Throttle gate**: SELECT en `auth_email_throttle` por `email`. Si `last_sent_at` tiene < 60s → audit `auth.reset.requested` (`reason: 'throttled'`) y retorna sin enviar.
3. **Bump del throttle ANTES de cualquier llamada externa**: `upsert` en `auth_email_throttle` (`last_sent_at = now()`, `send_count + 1`). Evita races contra un envío SES lento.
4. **Profile lookup**: SELECT en `profiles` por `email`.
   - Si no existe → audit `reason: 'not_found'`, retorna silenciosamente.
   - Si `status !== 'active'` → audit `reason: 'inactive'`, retorna silenciosamente.
5. **Genera el token** vía `svc.auth.admin.generateLink({ type: 'recovery', email, options: { redirectTo } })`. `redirectTo = appBaseUrl(callerEnv) + /reset-password`, donde `appBaseUrl()` (`_shared/email.ts`) resuelve `APP_BASE_URL_QA` o `APP_BASE_URL_PROD` según `callerEnv` — no existe una `APP_BASE_URL` única. Construye una URL propia con `token_hash` + `type` como query params (no usa `action_link` directo, para evitar pérdida del fragment en clientes de email). Si falla o no hay `hashed_token` → audit `reason: 'send_failed'`.
6. **Envía vía AWS SES** (`sendPasswordResetEmail`, asunto "Restablece tu contraseña Vippo", expira en **1 hora**). Si SES falla → audit `reason: 'send_failed'`.
7. **Audit log** en éxito: `action: 'auth.reset.requested'`, `user_role: 'anonymous'`, `entity_type: 'profile'`, `metadata: { email, reason, email_sent }`.

## Source

[`supabase/functions/auth-request-reset/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/auth-request-reset/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/auth-request-reset \
  -H "Content-Type: application/json" \
  -d '{"email":"usuario@vippo.mobi"}'
```

## Notas

- **Anti-enumeración**: email inexistente, usuario inactivo y fallo de envío devuelven todos `{ ok: true }`. El único 400 posible es body inválido. El comentario en código lo explicita: *"Fire-and-forget semantics: always 200 OK, anti-enumeration."*
- **El throttle (60s) se incrementa aunque el email no exista** — el bump ocurre antes del profile lookup. Un atacante no puede sondear cuentas observando la latencia ni el throttling.
- **Throttle es global por email**, no por kind: comparte tabla `auth_email_throttle` con `auth-request-magic-link`. Un reset recién enviado bloquea un magic-link (y viceversa) durante 60s.
- **El token de recovery expira en 1 hora** (vs. 15 minutos del magic-link). El label de expiración va en el cuerpo del email.
- **Email vía AWS SES** (`_shared/email.ts`, endpoint SESv2 `outbound-emails`). Requiere secrets `SES_AWS_REGION`, `SES_AWS_ACCESS_KEY_ID`, `SES_AWS_SECRET_ACCESS_KEY`, `SES_FROM` (todos únicos, brand-wide) y el par `APP_BASE_URL_QA` / `APP_BASE_URL_PROD` (elegido por `callerEnv`, vía `appBaseUrl(env)`).
- **Tabla `auth_email_throttle`** (migración `011`): solo accesible por service role (RLS habilitado sin policies).
