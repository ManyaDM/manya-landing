'use client'
import { useTina } from 'tinacms/dist/react'
import MapaDeFugas from './MapaDeFugas'

// Subscribes to the page copy query; only mounted when that query succeeded
function TinaPageCopy({ query, children }) {
  const { data } = useTina(query)
  return children(data.mapaDeFugasPage)
}

export default function MapaDeFugasPageClient({ result }) {
  return result
    ? <TinaPageCopy query={result}>{copy => <MapaDeFugas copy={copy} />}</TinaPageCopy>
    : <MapaDeFugas copy={null} />
}
