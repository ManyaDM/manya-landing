import Hero from '@/components/Hero'
import LogosBar from '@/components/LogosBar'
import PainSection from '@/components/PainSection'
import SistemaSection from '@/components/SistemaSection'
import ResultsSection from '@/components/ResultsSection'
import TestimonialsSection from '@/components/TestimonialsSection'
import CtaBand from '@/components/CtaBand'
import ContactSection from '@/components/ContactSection'
import ProcesoSection from '@/components/ProcesoSection'
import {
  getHero,
  getPainCards,
  getSistemaCards,
  getResultCards,
  getTestimonials,
  getProcesoSteps,
  getContact,
  getMarketingPage,
} from '@/lib/content'

export default function StaticMarketingPage() {
  const page = getMarketingPage()
  return (
    <>
      <Hero data={getHero()} badges={page.heroBadges} />
      <LogosBar copy={page.logos} />
      <PainSection cards={getPainCards()} copy={page.pain} />
      <SistemaSection cards={getSistemaCards()} copy={page.sistema} />
      <ResultsSection cards={getResultCards()} copy={page.results} />
      <TestimonialsSection testimonials={getTestimonials()} copy={page.testimonials} />
      <CtaBand copy={page.cta} />
      <ContactSection data={getContact()} copy={page.contact} />
      <ProcesoSection steps={getProcesoSteps()} copy={page.proceso} />
    </>
  )
}
