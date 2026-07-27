---
sidebar_position: 1
title: Pre-requisitos
---

# Pre-requisitos

Antes de levantar el proyecto en local necesitas:

## Software

| Herramienta | Versión recomendada | Para qué |
|-------------|---------------------|----------|
| Node.js | ≥ 20.0 | Vite + Docusaurus |
| npm | ≥ 10 | Gestión de dependencias |
| Git | cualquiera | Clonar repos |
| Supabase CLI | ≥ 1.180 | Migrations y edge functions (opcional para mock-auth) |
| Deno | ≥ 1.40 | Solo si vas a editar edge functions localmente |

Verifica con:

```bash
node -v
npm -v
git --version
supabase --version
```

## Cuentas

- **Supabase**: un proyecto con Postgres habilitado. Anon key y URL del proyecto.
- **API ViPPO externa**: no existe un único `VIPPO_API_BASE_URL` — cada edge function tiene sus propios secrets con pares `_QA`/`_PROD` por endpoint upstream (p.ej. `VIPPO_LICENSE_CREATE_URL_QA`). Consulta la sección «Edge function secrets» del `CLAUDE.md` o la página de cada función en [Edge Functions](../edge-functions/overview.md).

> Si solo quieres explorar la UI, puedes usar `VITE_MOCK_AUTH=true` y saltarte Supabase por completo. Ver [Mock Auth](../development/mock-auth.md).

## Conocimientos asumidos

Esta doc asume familiaridad básica con:

- React + Hooks + TypeScript.
- SQL y Postgres (para entender migrations y RLS).
- Conceptos de Supabase (Auth, RLS, Edge Functions).

## Siguiente paso

→ [Instalación](./installation.md)
