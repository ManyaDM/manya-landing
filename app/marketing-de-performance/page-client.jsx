'use client'
import { useTina } from 'tinacms/dist/react'
import Hero from '@/components/Hero'
import LogosBar from '@/components/LogosBar'
import PainSection from '@/components/PainSection'
import SistemaSection from '@/components/SistemaSection'
import ResultsSection from '@/components/ResultsSection'
import TestimonialsSection from '@/components/TestimonialsSection'
import CtaBand from '@/components/CtaBand'
import ContactSection from '@/components/ContactSection'
import ProcesoSection from '@/components/ProcesoSection'

function sortByOrder(edges) {
  return edges
    .map((e) => e.node)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
}

// Subscribes to the page copy query; only mounted when that query succeeded
function TinaPageCopy({ query, children }) {
  const { data } = useTina(query)
  return children(data.marketingPage)
}

export default function MarketingPageClient({
  hero,
  painCards,
  sistemaCards,
  techCards,
  results,
  testimonials,
  procesoSteps,
  contact,
  marketingPage,
}) {
  const { data: heroData } = useTina(hero)
  const { data: painData } = useTina(painCards)
  const { data: sistemaData } = useTina(sistemaCards)
  const { data: resultsData } = useTina(results)
  const { data: testiData } = useTina(testimonials)
  const { data: procesoData } = useTina(procesoSteps)
  const { data: contactData } = useTina(contact)

  // page is null when the copy query failed; components then use their defaults
  const renderPage = (page) => (
    <>
      <Hero data={heroData.hero} tinaRef={heroData.hero} badges={page?.heroBadges} />
      <LogosBar copy={page?.logos} />
      <PainSection cards={sortByOrder(painData.painCardConnection.edges)} copy={page?.pain} />
      <SistemaSection cards={sortByOrder(sistemaData.sistemaCardConnection.edges)} copy={page?.sistema} />
      <ResultsSection cards={sortByOrder(resultsData.resultConnection.edges)} copy={page?.results} />
      <TestimonialsSection testimonials={sortByOrder(testiData.testimonialConnection.edges)} copy={page?.testimonials} />
      <CtaBand copy={page?.cta} />
      <ContactSection data={contactData.contact} copy={page?.contact} />
      <ProcesoSection steps={sortByOrder(procesoData.procesoStepConnection.edges)} copy={page?.proceso} />
    </>
  )

  return marketingPage
    ? <TinaPageCopy query={marketingPage}>{renderPage}</TinaPageCopy>
    : renderPage(null)
}
