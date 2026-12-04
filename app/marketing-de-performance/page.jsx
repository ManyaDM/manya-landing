import client from '@/tina/__generated__/client'
import PageView from '@/components/blocks/PageView'
import { getPage } from '@/lib/content'

export const metadata = {
  title: 'Marketing de Performance · Manya',
  description:
    'Campañas digitales optimizadas en Google Ads, Meta Ads, TikTok Ads y LinkedIn Ads. Metodología data-driven que convierte inversión en resultados medibles.',
}

async function tryQuery(fn) {
  try { return await fn() } catch { return null }
}

export default async function MarketingDePerformancePage() {
  const result = await tryQuery(
    () => client.queries.page({ relativePath: 'marketing-de-performance.json' })
  )
  return <PageView result={result} fallback={getPage('marketing-de-performance')} />
}
