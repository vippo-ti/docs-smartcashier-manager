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
- **API ViPPO externa**: `VIPPO_API_BASE_URL` y `VIPPO_API_KEY` (configurados como secrets en Supabase Functions).

> Si solo quieres explorar la UI, puedes usar `VITE_MOCK_AUTH=true` y saltarte Supabase por completo. Ver [Mock Auth](../development/mock-auth.md).

## Conocimientos asumidos

Esta doc asume familiaridad básica con:

- React + Hooks + TypeScript.
- SQL y Postgres (para entender migrations y RLS).
- Conceptos de Supabase (Auth, RLS, Edge Functions).

## Siguiente paso

→ [Instalación](./installation.md)
