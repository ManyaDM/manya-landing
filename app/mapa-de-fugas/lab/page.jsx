import FunnelLabV3 from './FunnelLabV3'

// Espacio de pruebas del embudo. No está enlazado desde el sitio y no se indexa.
export const metadata = {
  title: 'Laboratorio · Embudo | Manya',
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
}

export const viewport = {
  themeColor: '#182345',
  colorScheme: 'light',
}

// Se muestra solo la versión 3 (la propuesta para aprobar). FunnelLab.jsx (versión 1) queda en el repo
// como referencia, sin mostrarse.
export default function FunnelLabPage() {
  return <FunnelLabV3 />
}
