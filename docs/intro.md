---
sidebar_position: 1
title: Introducción
---

# ViPPO Smart Cashier Manager

**ViPPO Smart Cashier Manager** es una plataforma web para gestionar el ciclo de vida de **licencias POS** (cajas de pago) de comercios. Coordina la solicitud, aprobación, activación, suspensión y escalado de licencias mediante un workflow multi-rol que se integra con la API externa de ViPPO.

## ¿Qué resuelve?

Un comercio que quiere usar el ecosistema ViPPO necesita una licencia activa con sus credenciales (`apikey_c2p`, `apikey_p2c`, `cv_merchant`). Antes de esta plataforma, ese proceso era manual y poco trazable.

Cashier Manager:

- Centraliza todas las solicitudes en una bandeja workflow.
- Aplica controles por rol (vendedor → comercial → operaciones → maintainer).
- Llama a la API ViPPO al aprobarse cada solicitud.
- Registra cada acción en un `audit_log` append-only.
- Permite escalar cajas (`add_boxes`) y suspender licencias activas.

## Roles soportados

| Rol | Capacidades clave |
|-----|-------------------|
| **Vendedor** (`seller`) | Crear nuevas solicitudes de licencia. |
| **Gerencia Comercial** (`commercial_manager`) | Revisar solicitudes en `pending_review` → marcarlas `pending_approval` o `rejected`. |
| **Gerencia Operaciones** (`operations_manager`) | Aprobar solicitudes en `pending_approval`, suspender licencias activas, agregar cajas. |
| **Maintainer** (`maintainer`) | Superrol: gestión de usuarios, override de cualquier solicitud, lectura completa del audit log. |

> Etiquetas en UI definidas en [`src/types/auth.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/types/auth.ts).

## Cómo está organizada esta documentación

Esta documentación sigue el framework [Diátaxis](https://diataxis.fr/):

- **Tutoriales** (Getting Started, Manual de Usuario): te llevan paso a paso por escenarios reales.
- **How-to** (Workflows, Development, Deployment): recetas para tareas concretas.
- **Referencia** (Modelo de datos, Edge Functions, API Reference): especificaciones precisas.
- **Explicación** (Architecture): el porqué detrás de las decisiones.

## Por dónde empezar

- ¿Vas a usar la app como **usuario final**? → [Manual de Usuario](./user-manual/overview.md)
- ¿Eres **desarrollador** integrándote al proyecto? → [Getting Started](./getting-started/prerequisites.md)
- ¿Buscas entender la **arquitectura**? → [Arquitectura · Visión general](./architecture/overview.md)
- ¿Necesitas **referencia** de API o esquema? → [Modelo de datos](./data-model/overview.md)

## Stack tecnológico

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind 3, React Router 7, Tanstack Query 5, Jotai 2, React Hook Form + Zod, Sonner.
- **Backend**: Supabase (Postgres + Auth + Edge Functions Deno), API ViPPO externa.
- **Infraestructura**: Migraciones SQL versionadas, RLS por rol, audit log append-only.
