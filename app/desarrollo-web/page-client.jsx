'use client'
import { useTina } from 'tinacms/dist/react'
import DesarrolloWeb from './DesarrolloWeb'

// Subscribes to the page copy query; only mounted when that query succeeded
function TinaPageCopy({ query, children }) {
  const { data } = useTina(query)
  return children(data.desarrolloWebPage)
}

export default function DesarrolloWebPageClient({ result }) {
  return result
    ? <TinaPageCopy query={result}>{copy => <DesarrolloWeb copy={copy} />}</TinaPageCopy>
    : <DesarrolloWeb copy={null} />
}
