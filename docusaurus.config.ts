import { themes as prismThemes } from 'prism-react-renderer'
import type { Config } from '@docusaurus/types'
import type * as Preset from '@docusaurus/preset-classic'

const config: Config = {
  title: 'ViPPO Smart Cashier Manager',
  tagline: 'Documentación técnica · Plataforma de gestión de licencias POS',
  favicon: 'img/favicon.svg',

  future: {
    v4: true,
  },

  url: 'https://docs.vippo.local',
  baseUrl: '/',

  organizationName: 'vippo',
  projectName: 'vippo-smart-cashier-manager',

  onBrokenLinks: 'warn',
  onBrokenMarkdownLinks: 'warn',

  i18n: {
    defaultLocale: 'es',
    locales: ['es'],
  },

  markdown: {
    mermaid: true,
    format: 'md',
  },
  themes: ['@docusaurus/theme-mermaid'],

  presets: [
    [
      'classic',
      {
        docs: {
          sidebarPath: './sidebars.ts',
          routeBasePath: '/',
        },
        blog: false,
        theme: {
          customCss: './src/css/custom.css',
        },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    image: 'img/social-card.svg',
    colorMode: {
      defaultMode: 'light',
      respectPrefersColorScheme: true,
    },
    docs: {
      sidebar: {
        hideable: true,
        autoCollapseCategories: false,
      },
    },
    navbar: {
      title: 'ViPPO · Cashier Manager',
      logo: {
        alt: 'ViPPO',
        src: 'img/logo.svg',
        srcDark: 'img/logo-dark.svg',
      },
      items: [
        {
          type: 'docSidebar',
          sidebarId: 'mainSidebar',
          position: 'left',
          label: 'Documentación',
        },
        {
          type: 'docSidebar',
          sidebarId: 'manualSidebar',
          position: 'left',
          label: 'Manual de Usuario',
        },
        {
          type: 'docSidebar',
          sidebarId: 'referenceSidebar',
          position: 'left',
          label: 'Referencia',
        },
      ],
    },
    footer: {
      style: 'dark',
      links: [
        {
          title: 'Producto',
          items: [
            { label: 'Introducción', to: '/intro' },
            { label: 'Arquitectura', to: '/architecture/overview' },
            { label: 'Workflows', to: '/workflows/license-creation' },
          ],
        },
        {
          title: 'Recursos',
          items: [
            { label: 'Modelo de datos', to: '/data-model/overview' },
            { label: 'Edge Functions', to: '/edge-functions/overview' },
            { label: 'API Reference', to: '/api-reference/services' },
          ],
        },
        {
          title: 'Manual',
          items: [
            { label: 'Vendedor', to: '/user-manual/vendedor/intro' },
            { label: 'Gerencia Comercial', to: '/user-manual/comercial/intro' },
            { label: 'Gerencia Operaciones', to: '/user-manual/operaciones/intro' },
            { label: 'Maintainer', to: '/user-manual/mantenedor/intro' },
          ],
        },
      ],
      copyright: `Copyright © ${new Date().getFullYear()} ViPPO. Documentación construida con Docusaurus.`,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
      additionalLanguages: ['sql', 'bash', 'json', 'tsx', 'typescript'],
    },
    mermaid: {
      theme: { light: 'default', dark: 'dark' },
      options: {
        themeVariables: {
          primaryColor: '#003763',
          primaryTextColor: '#ffffff',
          primaryBorderColor: '#002747',
          lineColor: '#9FBD3B',
          secondaryColor: '#9FBD3B',
          tertiaryColor: '#569D96',
        },
      },
    },
  } satisfies Preset.ThemeConfig,
}

export default config
