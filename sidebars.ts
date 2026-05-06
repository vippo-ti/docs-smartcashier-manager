import type { SidebarsConfig } from '@docusaurus/plugin-content-docs'

const sidebars: SidebarsConfig = {
  mainSidebar: [
    'intro',
    {
      type: 'category',
      label: 'Getting Started',
      link: { type: 'doc', id: 'getting-started/prerequisites' },
      items: [
        'getting-started/prerequisites',
        'getting-started/installation',
        'getting-started/env-setup',
        'getting-started/first-run',
      ],
    },
    {
      type: 'category',
      label: 'Arquitectura',
      link: { type: 'doc', id: 'architecture/overview' },
      items: [
        'architecture/overview',
        'architecture/tech-stack',
        'architecture/frontend-structure',
        'architecture/state-management',
        'architecture/auth-flow',
      ],
    },
    {
      type: 'category',
      label: 'Workflows',
      link: { type: 'doc', id: 'workflows/license-creation' },
      items: [
        'workflows/license-creation',
        'workflows/license-suspension',
        'workflows/add-boxes',
        'workflows/user-management',
        'workflows/state-diagrams',
      ],
    },
    {
      type: 'category',
      label: 'Desarrollo',
      link: { type: 'doc', id: 'development/local-development' },
      items: [
        'development/local-development',
        'development/mock-auth',
        'development/coding-conventions',
        'development/debugging',
      ],
    },
    {
      type: 'category',
      label: 'Despliegue',
      link: { type: 'doc', id: 'deployment/frontend' },
      items: [
        'deployment/frontend',
        'deployment/supabase-migrations',
        'deployment/edge-functions',
      ],
    },
  ],

  manualSidebar: [
    'user-manual/overview',
    {
      type: 'category',
      label: 'Vendedor',
      link: { type: 'doc', id: 'user-manual/vendedor/intro' },
      items: [
        'user-manual/vendedor/intro',
        'user-manual/vendedor/crear-licencia',
        'user-manual/vendedor/ver-mis-solicitudes',
        'user-manual/vendedor/usar-borradores',
        'user-manual/vendedor/faq',
      ],
    },
    {
      type: 'category',
      label: 'Gerencia Comercial',
      link: { type: 'doc', id: 'user-manual/comercial/intro' },
      items: [
        'user-manual/comercial/intro',
        'user-manual/comercial/revisar-solicitudes',
        'user-manual/comercial/aprobar-rechazar-revision',
        'user-manual/comercial/faq',
      ],
    },
    {
      type: 'category',
      label: 'Gerencia Operaciones',
      link: { type: 'doc', id: 'user-manual/operaciones/intro' },
      items: [
        'user-manual/operaciones/intro',
        'user-manual/operaciones/aprobar-solicitudes',
        'user-manual/operaciones/suspender-licencia',
        'user-manual/operaciones/agregar-cajas',
        'user-manual/operaciones/consultar-auditoria',
        'user-manual/operaciones/faq',
      ],
    },
    {
      type: 'category',
      label: 'Maintainer',
      link: { type: 'doc', id: 'user-manual/mantenedor/intro' },
      items: [
        'user-manual/mantenedor/intro',
        'user-manual/mantenedor/gestionar-usuarios',
        'user-manual/mantenedor/reset-password',
        'user-manual/mantenedor/overrides',
        'user-manual/mantenedor/faq',
      ],
    },
  ],

  referenceSidebar: [
    {
      type: 'category',
      label: 'Modelo de datos',
      link: { type: 'doc', id: 'data-model/overview' },
      items: [
        'data-model/overview',
        'data-model/profiles',
        'data-model/licenses',
        'data-model/license-requests',
        'data-model/license-request-drafts',
        'data-model/audit-log',
        'data-model/rls-policies',
      ],
    },
    {
      type: 'category',
      label: 'Roles y permisos',
      link: { type: 'doc', id: 'roles-and-permissions/overview' },
      items: [
        'roles-and-permissions/overview',
        'roles-and-permissions/seller',
        'roles-and-permissions/commercial-manager',
        'roles-and-permissions/operations-manager',
        'roles-and-permissions/maintainer',
      ],
    },
    {
      type: 'category',
      label: 'Edge Functions',
      link: { type: 'doc', id: 'edge-functions/overview' },
      items: [
        'edge-functions/overview',
        'edge-functions/license-register-activate',
        'edge-functions/license-suspend',
        'edge-functions/license-add-boxes',
        'edge-functions/user-update',
      ],
    },
    {
      type: 'category',
      label: 'API Reference',
      items: [
        'api-reference/services',
        'api-reference/hooks',
        'api-reference/types',
      ],
    },
    {
      type: 'category',
      label: 'Componentes UI',
      items: [
        'ui-components/primitives',
        'ui-components/feature-components',
      ],
    },
  ],
}

export default sidebars
