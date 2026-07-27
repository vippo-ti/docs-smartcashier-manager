---
sidebar_position: 1
title: Primitivos UI
---

# Primitivos UI

Componentes en `src/components/ui/`. Tailwind-based, dark-mode ready.

## Button

```tsx
<Button variant="primary" size="md" loading={isMutating}>
  Guardar
</Button>
```

| Prop | Tipo | Default |
|------|------|---------|
| `variant` | `'primary' \| 'secondary' \| 'ghost' \| 'danger' \| 'outline'` | `'primary'` |
| `size` | `'sm' \| 'md' \| 'lg'` | `'md'` |
| `loading` | `boolean` | `false` |

- Radius: `rounded-lg` (8px).
- Heights: 32 / 40 / 48 px.
- Variantes:
  - `primary`: bg `brand-navy`, hover `brand-navy-light`, active `brand-navy-dark`.
  - `secondary`: bg `brand-yellow-green`.
  - `danger`: bg `red-600`.
- **Único primitivo permitido con spinner inline** (Skeleton no aplica para botones).

## Card

```tsx
<Card>
  <CardHeader>...</CardHeader>
  <CardBody>...</CardBody>
</Card>
```

- Radius: `rounded-xl` (12px).
- Shadow: `shadow-soft`.
- Border: `slate-200` light / `slate-800` dark.
- `CardBody` padding: `p-6`.

## Input

```tsx
<Input
  type="email"
  label="Email"
  error={errors.email?.message}
  leftIcon={<MailIcon />}
/>
```

- Radius: `rounded-lg`.
- Padding: `px-3.5 py-2.5`.
- Focus ring: `ring-2 ring-brand-navy/20`.
- Dark mode focus: switches a `brand-teal`.
- Slot `leftIcon` (pl-10) y `rightIcon` (pr-10).

## Modal

```tsx
<Modal open={isOpen} onClose={() => setOpen(false)} title="Editar usuario">
  <ModalBody>...</ModalBody>
  <ModalFooter>
    <Button onClick={save}>Guardar</Button>
  </ModalFooter>
</Modal>
```

- Backdrop con `slide-up` animation.
- Cierra con ESC, click fuera, o `onClose`.
- Trap focus dentro.

## Badge

```tsx
<Badge variant="success">Activo</Badge>
```

Variantes: `default`, `success`, `warning`, `danger`, `info`.

## Select

```tsx
<Select options={[{value: '0102', label: 'Banco de Venezuela'}, ...]} />
```

Wrapper de native `<select>` con estilos consistentes.

## Skeleton

```tsx
<Skeleton className="h-4 w-32" />
```

Un `<div>` con `animate-pulse` + `rounded` + `bg-slate-200`/`dark:bg-slate-800`. La forma se controla 100% por `className`. No tiene subcomponentes (`.Card` / `.Table`) — para un bloque compuesto se combinan varios `<Skeleton>`.

:::warning Constraint
**Solo Skeleton para loaders**. Nunca spinners de pantalla completa. La única excepción es el spinner inline dentro del componente `Button` cuando `loading=true`.
:::

## ConfirmDialog

```tsx
<ConfirmDialog
  open={confirming}
  onClose={...}
  onConfirm={...}
  title="¿Suspender licencia?"
  description="Esta acción no se puede deshacer fácilmente."
  confirmLabel="Suspender"
  variant="danger"
/>
```

Modal pre-configurado para confirmaciones.

## Logo

```tsx
<Logo showText={true} />
```

Logo ViPPO: `<img src="/favicon.ico">` (9×9 con `shadow-soft`) + texto opcional "Vippo / Licencias" cuando `showText` (default `true`).

## ThemeToggle

```tsx
<ThemeToggle />
```

Botón ícono sol/luna que **alterna light ↔ dark** (2 estados, vía `useTheme().toggle`). Vive en `src/components/layout/`, no en `ui/`.

## Otros primitivos (`base-ui`/Radix, uso puntual)

Un segundo set de primitivos vive junto a los anteriores en `src/components/ui/`, construidos sobre `@base-ui/react` / `@radix-ui/react-separator` + `class-variance-authority` (estilo shadcn) en vez del patrón a mano de `Button`/`Card`/`Modal`. Se usan donde el primitivo "clásico" no alcanza:

- **`table.tsx`** (`Table`, `TableHeader`, `TableBody`, `TableRow`, `TableCell`, …) — usado por `LicenseTable`, `RequestTable`, `AdminChangeRequestList`, `AuditLogPage` y `FeedbackListView`.
- **`dialog.tsx`** (`Dialog`, `DialogContent`, `DialogTrigger`, …) — Dialog de `@base-ui/react`; alternativa a `Modal` usada en `FeedbackDetailModal`, `SendBroadcastModal` y `NotificationDetailModal` (necesitan composición más granular que el `Modal` clásico).
- **`textarea.tsx`** (`Textarea`) — usado en `SendBroadcastModal` y `FeedbackDetailModal`.
- **`separator.tsx`** (`Separator`) — línea divisoria (Radix), usada en `sidebar.tsx`, `FeedbackDetailModal` y `FeedbackPage`.
- **`progress.tsx`** (`Progress`, prop `value: number`) — barra de progreso, usada en `FeedbackSubtaskManager` para mostrar `FeedbackProgress.totalPercent`.
- **`pagination.tsx`** + **`native-select.tsx`** — paginación de tablas; combinados en `src/components/shared/DataTablePagination.tsx` (selector de tamaño de página + controles prev/next).
- **`sidebar.tsx`** (`SidebarProvider`, `Sidebar`, `SidebarTrigger`, …) — sidebar colapsable con soporte mobile (usa internamente `sheet.tsx` + `tooltip.tsx`). Consumido por `AppSidebar`, `TopBar` y `layouts/AppLayout.tsx` — **no confundir** con `components/layout/Sidebar.tsx` (el menú de navegación documentado en [componentes de feature](./feature-components#layout)); ambos coexisten.
- **`sheet.tsx`** / **`tooltip.tsx`** — usados internamente por `sidebar.tsx` (drawer mobile y tooltips de íconos colapsados); sin consumidores directos fuera de ahí por ahora.
