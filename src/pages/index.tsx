import type { ReactNode } from 'react'
import Link from '@docusaurus/Link'
import Layout from '@theme/Layout'
import useDocusaurusContext from '@docusaurus/useDocusaurusContext'

function Hero() {
  return (
    <header className="vippo-hero">
      <div style={{ position: 'relative', zIndex: 1, maxWidth: 1100, margin: '0 auto' }}>
        <h1>ViPPO Smart Cashier Manager</h1>
        <p>
          Plataforma de gestión de licencias POS para comercios. Workflow de aprobación
          multi-rol, integración con Supabase + edge functions y trazabilidad total vía
          audit log.
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link className="vippo-cta" to="/intro">
            Empezar →
          </Link>
          <Link className="vippo-cta vippo-cta--ghost" to="/architecture/overview">
            Ver arquitectura
          </Link>
        </div>
      </div>
    </header>
  )
}

const features = [
  {
    title: 'Manual por rol',
    desc: 'Guías paso a paso para Vendedor, Gerencia Comercial, Gerencia Operaciones y Maintainer.',
    href: '/user-manual/overview',
    icon: '👥',
  },
  {
    title: 'Workflow de licencias',
    desc: 'Estado-máquina pending_review → pending_approval → approved → completed con diagramas Mermaid.',
    href: '/workflows/license-creation',
    icon: '⚙️',
  },
  {
    title: 'Modelo de datos',
    desc: 'Tablas, RLS policies, triggers y funciones SECURITY DEFINER de Supabase Postgres.',
    href: '/data-model/overview',
    icon: '🗄️',
  },
  {
    title: 'Edge Functions',
    desc: 'license-register-activate, license-suspend, license-add-boxes, user-update — referencia completa.',
    href: '/edge-functions/overview',
    icon: '🔌',
  },
  {
    title: 'API Reference',
    desc: 'Servicios frontend, hooks de Tanstack Query y tipos TypeScript del dominio.',
    href: '/api-reference/services',
    icon: '📚',
  },
  {
    title: 'Despliegue',
    desc: 'Build de Vite, migrations Supabase y deploy de edge functions con secretos.',
    href: '/deployment/frontend',
    icon: '🚀',
  },
]

function Features() {
  return (
    <section className="vippo-features">
      {features.map((f) => (
        <Link key={f.title} to={f.href} className="vippo-feature" style={{ textDecoration: 'none', color: 'inherit' }}>
          <div className="vippo-icon" style={{ fontSize: '1.25rem' }}>{f.icon}</div>
          <h3>{f.title}</h3>
          <p style={{ margin: 0, color: 'var(--ifm-color-emphasis-700)' }}>{f.desc}</p>
        </Link>
      ))}
    </section>
  )
}

export default function Home(): ReactNode {
  const { siteConfig } = useDocusaurusContext()
  return (
    <Layout
      title={siteConfig.title}
      description="Documentación técnica de ViPPO Smart Cashier Manager — plataforma de gestión de licencias POS."
    >
      <Hero />
      <main>
        <Features />
      </main>
    </Layout>
  )
}
