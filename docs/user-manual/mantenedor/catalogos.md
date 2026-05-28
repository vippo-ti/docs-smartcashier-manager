---
sidebar_position: 5
title: Catálogos
---

# Consultar catálogos del sistema

## Objetivo

Ver las **referencias del sistema Trebol** que alimentan los formularios de licencia: estados de licencia, tipos de comercio, bancos/bases de datos soportadas, roles de cajeros, tasas, comisiones y parámetros de transacciones. Es una pantalla **solo de lectura** — no se edita nada desde aquí.

## Pre-requisitos

- Tu cuenta activa con rol `maintainer`. La pantalla `/admin/catalogs` está restringida a Maintainer. Otros roles (Operaciones, Comercial, Vendedor) ya no la ven en el menú; los selects que dependen de catálogos en la UI (por ejemplo `CashiersTab`) consumen la misma edge function `catalogs` de forma transparente.

## Pasos

### 1. Abrir Catálogos

Click en **"Catálogos"** en el menú lateral, o navega a `/admin/catalogs`.

> _Captura pendiente: pantalla de Catálogos con las tarjetas de referencia._

### 2. Revisar las tarjetas

La página muestra una cuadrícula de tarjetas, cada una con una tabla:

| Tarjeta | Qué contiene |
|---------|--------------|
| **Estatus de licencia** | Estados posibles (Activo, Suspendido, Bloqueado…) con su descripción. El estado se muestra con un indicador de color. |
| **Tipos de licencia** | Modelos de comercio disponibles, con su ID y descripción. |
| **Bases de datos soportadas** | Tipos de base de datos (`tipo_bbdd`) admitidos, con su descripción. |
| **Roles de cajeros** | Roles disponibles para cajeros, con su nombre y si están Activo / Inactivo. |
| **Tasas de agente** | Tasas de cobro móvil (porcentaje) y su tipo. |
| **Procesadores** | Procesadores configurados, identificados por ID. |
| **Comisiones** | Esquemas de comisión (porcentaje), su tipo y descripción. |
| **Transacciones** | Parámetros de monto por tipo, con su descripción. |

Cada tarjeta indica en su encabezado cuántas filas trae (ej. "4 estados", "6 opciones").

:::tip
Estos catálogos son la fuente de verdad de las opciones que aparecen en el formulario de nueva licencia (bancos, tipos, etc.). Consúltalos cuando dudes qué valor seleccionar o qué significa un código.
:::

### 3. Caché

Los catálogos se **cachean 5 minutos** en el navegador. Si acabas de cambiar algo en Trebol y no lo ves reflejado, espera unos minutos o recarga la página pasado ese tiempo.

## Resultado esperado

- Tablas de referencia legibles, sin acciones de edición.
- Si no se pudieron cargar, verás el mensaje **"No se pudieron cargar los catálogos."** con el detalle del error.

## Errores comunes

| Mensaje | Causa | Solución |
|---------|-------|----------|
| "No se pudieron cargar los catálogos." | El servicio upstream (Trebol) no respondió | Reintentar pasados unos minutos. Si persiste, avisar al equipo técnico. |
| No aparece la opción "Catálogos" en el menú | Tu rol no es Maintainer | Esta sección está restringida a Maintainer. |

## Siguiente

→ [Consultar el audit log](./consultar-auditoria.md)
