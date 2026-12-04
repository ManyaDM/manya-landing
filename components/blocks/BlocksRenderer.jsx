import Hero from '@/components/Hero'
import LogosBar from '@/components/LogosBar'
import PainSection from '@/components/PainSection'
import SistemaSection from '@/components/SistemaSection'
import ResultsSection from '@/components/ResultsSection'
import TestimonialsSection from '@/components/TestimonialsSection'
import CtaBand from '@/components/CtaBand'
import ContactSection from '@/components/ContactSection'
import ProcesoSection from '@/components/ProcesoSection'

// Tina sends `_template`; the GraphQL typename is the fallback for cached/missing metadata.
function templateName(block) {
  if (block?._template) return block._template
  return (block?.__typename ?? '')
    .replace(/^PageBlocks/, '')
    .replace(/^./, (c) => c.toLowerCase())
}

export default function BlocksRenderer({ blocks = [] }) {
  let contactRendered = false

  return blocks
    .filter((block) => block && block.enabled !== false)
    .map((block, index) => {
      const template = templateName(block)
      const key = `${template}-${index}`

      switch (template) {
        case 'hero':
          return <Hero key={key} data={block} tinaRef={block} badges={block.badges ?? []} />
        case 'logos':
          return <LogosBar key={key} copy={block} />
        case 'pain':
          return <PainSection key={key} cards={block.cards ?? []} copy={block} />
        case 'sistema':
          return <SistemaSection key={key} cards={block.cards ?? []} copy={block} />
        case 'results':
          return <ResultsSection key={key} cards={block.cards ?? []} copy={block} />
        case 'testimonials':
          return <TestimonialsSection key={key} testimonials={block.items ?? []} copy={block} />
        case 'ctaBand':
          return <CtaBand key={key} copy={block} />
        case 'contact':
          // Only the first contact block renders: duplicate ids like #contacto would break anchors.
          if (contactRendered) return null
          contactRendered = true
          return <ContactSection key={key} data={block} copy={block} />
        case 'proceso':
          return <ProcesoSection key={key} steps={block.steps ?? []} copy={block} />
        default:
          return null
      }
    })
}
