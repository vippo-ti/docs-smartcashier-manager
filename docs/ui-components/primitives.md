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
<Skeleton.Card />
<Skeleton.Table rows={5} />
```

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

Logo ViPPO: cuadrado navy con check yellow-green + texto "Vippo / Licencias".

## ThemeToggle

```tsx
<ThemeToggle />
```

Botón con ícono sol/luna que cicla light → dark → system.
