import client from '@/tina/__generated__/client'
import TrazabilidadComercialPageClient from './page-client'

export const metadata = {
  title: 'Trazabilidad Comercial | Manya',
  description:
    'Conectamos tus campañas, tu web, WhatsApp y tu CRM para medir qué leads califican y cuánto cuesta cada venta. Agenda una reunión sin costo.',
  openGraph: {
    title: 'Trazabilidad Comercial | Manya',
    description: 'Datos claros y atribución precisa para saber qué anuncio trae cada venta.',
    type: 'website',
    locale: 'es_PE',
    url: 'https://go.manya.pe/trazabilidad-comercial',
  },
  twitter: { card: 'summary_large_image' },
  // Test page shared by link only: kept out of search engines until it replaces /trazabilidad-comercial
  robots: { index: false, follow: false },
}

export const viewport = {
  themeColor: '#182345',
  colorScheme: 'light',
}

async function tryQuery(fn) {
  try { return await fn() } catch { return null }
}

export default async function TrazabilidadComercialPage() {
  const result = await tryQuery(
    () => client.queries.trazabilidadComercialPage({ relativePath: 'trazabilidad-comercial.json' })
  )
  return <TrazabilidadComercialPageClient result={result} />
}
