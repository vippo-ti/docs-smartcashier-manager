# ViPPO Smart Cashier Manager · Docs

Sitio Docusaurus con la documentación técnica de [vippo-smart-cashier-manager](../).

## Stack

- Docusaurus v3 (TypeScript)
- `@docusaurus/theme-mermaid` para diagramas
- Tema ViPPO custom (`src/css/custom.css`) — paleta navy `#003763` + yellow-green `#9FBD3B`, fuente Inter
- Idioma: español
- Estructura Diátaxis (tutorials, how-to, reference, explanation)

## Comandos

```bash
npm install              # instalar deps
npm run start            # dev server :3000
npm run build            # build estático en /build
npm run serve            # preview del build
```

## Estructura de contenido

```
docs/
├── intro.md
├── getting-started/      # Tutoriales
├── architecture/          # Explicación
├── data-model/            # Referencia (schema, RLS)
├── roles-and-permissions/ # Referencia (RBAC)
├── user-manual/           # Tutoriales por rol
│   ├── vendedor/
│   ├── comercial/
│   ├── operaciones/
│   └── mantenedor/
├── workflows/             # How-to + diagramas Mermaid
├── edge-functions/        # Referencia
├── api-reference/         # Referencia (servicios, hooks, tipos)
├── ui-components/         # Referencia
├── development/           # How-to
└── deployment/            # How-to
```

## Despliegue

El sitio es estático. Compatible con Vercel, Netlify, Cloudflare Pages, GitHub Pages.

```bash
npm run build
# subir /build a tu hosting estático
```

## Repo independiente

Este sub-repo tiene su propio git. Para iniciarlo:

```bash
git init
git add .
git commit -m "docs: initial Docusaurus site for ViPPO Smart Cashier Manager"
```
