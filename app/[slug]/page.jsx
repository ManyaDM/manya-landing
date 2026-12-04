import { notFound } from 'next/navigation'
import client from '@/tina/__generated__/client'
import PageView from '@/components/blocks/PageView'
import { getPage, getPages } from '@/lib/content'

export const dynamicParams = false

// Keep in sync with RESERVED_SLUGS in tina/config.js.
const RESERVED_SLUGS = [
  'admin',
  'api',
  'mapa-de-fugas',
  'marketing-de-performance',
  'agenda-admin',
  'automatizaciones',
  'branding',
  'desarrollo-web',
  'posicionamiento-web',
  'trazabilidad-comercial',
  '_next',
]

async function tryQuery(fn) {
  try { return await fn() } catch { return null }
}

async function getPageData(slug) {
  const result = await tryQuery(() => client.queries.page({ relativePath: `${slug}.json` }))
  if (result?.data?.page) return result.data.page
  try { return getPage(slug) } catch { return null }
}

export async function generateStaticParams() {
  let slugs = []
  try {
    const result = await client.queries.pageConnection()
    slugs = result.data.pageConnection.edges.map((edge) => edge.node._sys.filename)
  } catch {
    slugs = getPages().map((page) => page.slug)
  }

  return slugs
    .filter((slug) => slug && !RESERVED_SLUGS.includes(slug))
    .map((slug) => ({ slug }))
}

export async function generateMetadata({ params }) {
  const page = await getPageData(params.slug)
  if (!page) return {}
  return {
    title: page.seo?.title || page.title,
    description: page.seo?.description || undefined,
  }
}

export default async function DynamicPage({ params }) {
  const result = await tryQuery(() => client.queries.page({ relativePath: `${params.slug}.json` }))
  let fallback = null
  if (!result) {
    try { fallback = getPage(params.slug) } catch { fallback = null }
  }
  if (!result && !fallback) notFound()
  return <PageView result={result} fallback={fallback} />
}
