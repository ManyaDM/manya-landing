import FunnelLab from './FunnelLab'

// Espacio de pruebas del embudo. No está enlazado desde el sitio y no se indexa.
export const metadata = {
  title: 'Laboratorio · Embudo | Manya',
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
}

export const viewport = {
  themeColor: '#182345',
  colorScheme: 'light',
}

export default function FunnelLabPage() {
  return <FunnelLab />
}
