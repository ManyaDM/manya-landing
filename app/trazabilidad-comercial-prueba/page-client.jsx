'use client'
import { useTina } from 'tinacms/dist/react'
import TrazabilidadComercial from './TrazabilidadComercial'

// Subscribes to the page copy query; only mounted when that query succeeded
function TinaPageCopy({ query, children }) {
  const { data } = useTina(query)
  return children(data.trazabilidadComercialPage)
}

export default function TrazabilidadComercialPageClient({ result }) {
  return result
    ? <TinaPageCopy query={result}>{copy => <TrazabilidadComercial copy={copy} />}</TinaPageCopy>
    : <TrazabilidadComercial copy={null} />
}
