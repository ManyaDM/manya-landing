'use client'
import { useTina } from 'tinacms/dist/react'
import BlocksRenderer from './BlocksRenderer'

// Subscribes to the page query; only mounted when that query succeeded
function TinaPage({ query, children }) {
  const { data } = useTina(query)
  return children(data.page)
}

export default function PageView({ result, fallback }) {
  if (!result) return <BlocksRenderer blocks={fallback?.blocks ?? []} />
  return (
    <TinaPage query={result}>
      {(page) => <BlocksRenderer blocks={page.blocks ?? []} />}
    </TinaPage>
  )
}
