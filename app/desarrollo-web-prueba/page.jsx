import client from '@/tina/__generated__/client'
import DesarrolloWebPageClient from './page-client'

export const metadata = {
  title: 'Desarrollo Web | Manya',
  description:
    'Diseñamos y construimos el activo digital que tu negocio necesita: landings, webs corporativas, e-commerce y páginas de producto, con 16 años de experiencia y la velocidad de la IA. Pide un diagnóstico gratuito.',
  openGraph: {
    title: 'Desarrollo Web | Manya',
    description: 'Hacer una web con IA es fácil. Saber qué construir es donde está el valor. Pide un diagnóstico gratuito.',
    type: 'website',
    locale: 'es_PE',
    url: 'https://go.manya.pe/desarrollo-web',
  },
  twitter: { card: 'summary_large_image' },
  // Test page shared by link only: kept out of search engines until it replaces /desarrollo-web
  robots: { index: false, follow: false },
}

export const viewport = {
  themeColor: '#182345',
  colorScheme: 'light',
}

async function tryQuery(fn) {
  try { return await fn() } catch { return null }
}

export default async function DesarrolloWebPage() {
  const result = await tryQuery(
    () => client.queries.desarrolloWebPage({ relativePath: 'desarrollo-web.json' })
  )
  return <DesarrolloWebPageClient result={result} />
}
