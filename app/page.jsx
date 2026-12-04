import client from '@/tina/__generated__/client'
import { getServices } from '@/lib/content'
import HomeClient from './home-client'

export const metadata = {
  title: 'Manya · Sistemas de Crecimiento Digital',
  description:
    'Agencia especializada en marketing de performance, branding, desarrollo web, SEO, automatizaciones y trazabilidad comercial para empresas que quieren crecer.',
}

export default async function HomePage() {
  let tinaServices = null
  try {
    tinaServices = await client.queries.serviceConnection({ sort: 'order' })
  } catch {
    // Fallback to the JSON files when the Tina GraphQL API is unavailable
  }
  return <HomeClient tinaServices={tinaServices} services={getServices()} />
}
