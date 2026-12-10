import client from '@/tina/__generated__/client'
import MapaDeFugasPageClient from './page-client'

export const metadata = {
  title: 'Mapa de Fugas | Manya',
  description:
    'Toca la etapa donde se te frena una venta y agenda tu prediagnóstico gratis, presencial en Barranco o por Meet.',
  // Same canonical as variant B (app/mapa-de-fugas/b/page.jsx): both A/B variants point to this URL.
  alternates: { canonical: 'https://go.manya.pe/mapa-de-fugas' },
  openGraph: {
    title: 'Mapa de Fugas | Manya',
    description: 'Inviertes en marketing y esperabas más ventas. Marca dónde se te frena el recorrido.',
    type: 'website',
    locale: 'es_PE',
    url: 'https://go.manya.pe/mapa-de-fugas',
  },
  twitter: { card: 'summary_large_image' },
}

export const viewport = {
  themeColor: '#182345',
  colorScheme: 'light',
}

async function tryQuery(fn) {
  try { return await fn() } catch { return null }
}

export default async function MapaDeFugasPage() {
  const result = await tryQuery(
    () => client.queries.mapaDeFugasPage({ relativePath: 'mapa-de-fugas.json' })
  )
  return <MapaDeFugasPageClient result={result} />
}
