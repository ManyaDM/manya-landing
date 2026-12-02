import VariantB from './VariantB'

// Variant B of the A/B test (see docs/ab-test-mapa-de-fugas.md). Not indexed: the canonical page is
// /mapa-de-fugas, where the middleware serves this variant to half of the visitors when the test is on.
const CANONICAL = 'https://go.manya.pe/mapa-de-fugas'
const TITLE = '¿Dónde se pierden tus ventas? | Manya'

export const metadata = {
  title: TITLE,
  description: '¿Inviertes en marketing y esperabas más ventas? Explora dónde se pierden clientes y pide una reunión para decidir qué revisar primero.',
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
  alternates: { canonical: CANONICAL },
  icons: { icon: { url: '/mapa-de-fugas-b/icon.svg', type: 'image/svg+xml' } },
  openGraph: {
    title: TITLE,
    description: 'De la primera impresión a la compra. Descubre dónde conviene actuar primero.',
    type: 'website',
    locale: 'es_PE',
    url: CANONICAL,
    images: [{ url: 'https://go.manya.pe/mapa-de-fugas-b/portada.png', width: 1200, height: 630, alt: 'Manya y el recorrido de las ventas' }],
  },
  twitter: { card: 'summary_large_image' },
}

export const viewport = {
  themeColor: '#FFFFFF',
  colorScheme: 'light',
  viewportFit: 'cover',
}

export default function MapaDeFugasVariantB() {
  return <VariantB />
}
