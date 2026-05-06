---
sidebar_position: 1
title: Desarrollo local
---

# Desarrollo local

## Levantar el dev server

```bash
npm run dev
```

Vite arranca en `http://localhost:5173` con HMR. Cambios en `src/` se reflejan al instante.

## Scripts disponibles

| Script | Comando | Para qué |
|--------|---------|----------|
| `dev` | `vite` | Dev server con HMR. |
| `build` | `tsc -b && vite build` | Build de producción. |
| `lint` | `eslint .` | Lint. |
| `preview` | `vite preview` | Preview del build. |

## Estructura para agregar features

Sigue el patrón existente:

1. **Tipo** en `src/types/<dominio>.ts`.
2. **Service** en `src/services/<dominio>.service.ts` (pure async).
3. **Hook** en `src/hooks/use<Dominio>.ts` (Tanstack Query wrapper).
4. **Componente** en `src/components/<dominio>/`.
5. **Página** en `src/pages/<DominioPage>.tsx` si es ruta nueva.
6. **Ruta** en `src/router/index.tsx` con `ProtectedRoute` y `allowedRoles`.

## Para cambios en backend

1. **Migration**: nueva en `supabase/migrations/0XX_descripcion.sql`. Idempotente (`IF NOT EXISTS`).
2. **Edge function**: en `supabase/functions/<name>/index.ts`. Patrón con `verifyCallerAndGetProfile`.
3. **RLS**: si tocas tablas, asegúrate de mantener cobertura.
4. **Audit**: si añades acción material, escribe en `audit_log` desde edge function.

Aplicar localmente:

```bash
supabase start                    # Postgres local (Docker)
supabase db reset                 # aplica todas las migrations limpias
supabase functions serve <name>   # edge function local en :54321
```

## React DevTools + React Query DevTools

Ambas vienen incluidas si abres DevTools del navegador. React Query Devtools se monta en development como overlay.

## Tipos generados

Si extiendes el schema Postgres, regenera tipos:

```bash
supabase gen types typescript --linked > src/types/supabase.ts
```

> Actualmente la app no consume tipos generados. Los tipos viven manualmente en `src/types/`. Considera adoptar generated types en el futuro.

## Lecturas relacionadas

- [Mock Auth](./mock-auth.md)
- [Convenciones](./coding-conventions.md)
- [Debugging](./debugging.md)
