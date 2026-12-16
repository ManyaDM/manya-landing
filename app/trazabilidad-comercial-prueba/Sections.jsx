'use client'
import { useId, useState } from 'react'
import { tf } from '@/components/tina-copy'

/* Static trust block for the hero: real client logos (same assets as Desarrollo Web, no marquee) and the
   tools named in the approved copy, each in its own brand colour on a white chip. */
export function HeroTrust({ hero, heroCopy }) {
  const logos = hero.logos || []
  const tools = hero.tools || []
  return (
    <div className="tc-trust">
      {logos.length > 0 && (
        <div className="tc-trust-group">
          <p className="tc-trust-label" data-tina-field={tf(heroCopy, 'clientsLabel')}>{hero.clientsLabel}</p>
          <ul className="tc-clients">
            {logos.map((logo, i) => (
              <li key={i}>
                <img src={logo.src} alt={logo.alt} data-size={logo.size || 'normal'} loading="lazy" decoding="async" data-tina-field={tf(heroCopy?.logos?.[i], 'src')} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {tools.length > 0 && (
        <div className="tc-trust-group">
          <p className="tc-trust-label" data-tina-field={tf(heroCopy, 'toolsLabel')}>{hero.toolsLabel}</p>
          <ul className="tc-tools">
            {tools.map((tool, i) => (
              <li key={i} data-tina-field={tf(heroCopy?.tools?.[i], 'name')}>
                <img src={tool.src} alt="" width="18" height="18" />
                <span>{tool.name}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

const SYMPTOM_ICONS = {
  chat: (
    <>
      <path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.5L3 21l2-5.4A8.4 8.4 0 1 1 21 11.5Z" />
      <path d="M12 8v4M12 15.5h.01" />
    </>
  ),
  split: (
    <>
      <path d="M4 20V10M9 20V4" />
      <path d="M15 20v-6M20 20V8" />
      <path d="M12 3v18" strokeDasharray="2 3" />
    </>
  ),
  click: (
    <>
      <path d="m9 9 5 12 1.8-5.2L21 14 9 9Z" />
      <path d="M7.2 2.2 8 5.1M5.1 8 2.2 7.2M14 4.1 12 6.1M6.1 12l-2 2" />
    </>
  ),
  crm: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 9h18M8 13h5M8 16h3" />
      <path d="M16 13.5l3 3M19 13.5l-3 3" />
    </>
  ),
  coin: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9.2c.4-1 1.3-1.5 2.5-1.5 1.5 0 2.4.8 2.4 1.9 0 2.4-4.6 1.4-4.6 3.9 0 1.1 1 1.9 2.5 1.9 1.2 0 2.1-.5 2.5-1.5M12 6v1.7M12 16.3V18" />
    </>
  ),
}

function SymptomIcon({ name }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {SYMPTOM_ICONS[name] || SYMPTOM_ICONS.chat}
    </svg>
  )
}

export function SymptomsSection({ data, tina, items }) {
  return (
    <section className="tc-symptoms" id="senales" aria-labelledby="tc-symptoms-title">
      <div className="v4-wrap tc-symptoms-inner">
        <div className="tc-head">
          <span className="kick" data-tina-field={tf(tina, 'kicker')}>{data.kicker}</span>
          <h2 className="tc-h2" id="tc-symptoms-title" data-tina-field={tf(tina, 'titleLead')}>{data.titleLead} <span className="mark" data-tina-field={tf(tina, 'titleAccent')}>{data.titleAccent}</span></h2>
          <p className="tc-lead" data-tina-field={tf(tina, 'lead')}>{data.lead}</p>
        </div>
        <ul className="tc-symptom-list">
          {items.map((item, i) => {
            const itemCopy = tina?.items?.[i]
            return (
              <li className="tc-symptom" key={i}>
                <span className="tc-symptom-ic" data-tina-field={tf(itemCopy, 'icon')}><SymptomIcon name={item.icon} /></span>
                <div>
                  <h3 data-tina-field={tf(itemCopy, 'title')}>{item.title}</h3>
                  <p data-tina-field={tf(itemCopy, 'text')}>{item.text}</p>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

/* Illustrative dashboard: metric names only, no values. Bars and lines are shapes, not data. */
const SPARKS = [
  'M0 22 L14 18 L28 20 L42 12 L56 14 L70 6 L84 8',
  'M0 16 L14 18 L28 12 L42 14 L56 9 L70 11 L84 5',
  'M0 8 L14 10 L28 9 L42 14 L56 13 L70 18 L84 20',
  'M0 20 L14 14 L28 16 L42 10 L56 12 L70 7 L84 4',
]
const BARS = [92, 74, 58, 41, 27]

export function DashboardMock({ title, note, metrics = [], chartLabel, compact = false, tina }) {
  return (
    <div className={`tc-dash${compact ? ' is-compact' : ''}`} role="img" aria-label={`${title} (${note}): ${metrics.join(', ')}`}>
      <div className="tc-dash-top" aria-hidden="true">
        <span className="tc-dash-dots"><i /><i /><i /></span>
        <b data-tina-field={tf(tina, 'dashboardTitle')}>{title}</b>
        <em data-tina-field={tf(tina, 'dashboardNote')}>{note}</em>
      </div>
      <div className="tc-dash-kpis" aria-hidden="true">
        {metrics.slice(0, 4).map((m, i) => (
          <div className="tc-dash-kpi" key={i} data-tone={i === 2 ? 'rose' : 'blue'}>
            <span className="tc-dash-kpi-label" data-tina-field={tf(tina, 'dashboardMetrics', i)}>{m}</span>
            <span className="tc-dash-skel" />
            <svg viewBox="0 0 84 26" preserveAspectRatio="none" focusable="false"><path d={SPARKS[i % SPARKS.length]} /></svg>
          </div>
        ))}
      </div>
      {!compact && (
        <div className="tc-dash-chart" aria-hidden="true">
          <span className="tc-dash-chart-label" data-tina-field={tf(tina, 'dashboardChartLabel')}>{chartLabel}</span>
          <ul>
            {BARS.map((w, i) => (
              <li key={i}><span className="tc-dash-skel" /><span className="tc-dash-bar" style={{ '--w': `${w}%` }} /></li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function FaqItem({ item, itemCopy, open, onToggle }) {
  const id = useId()
  return (
    <div className="tc-faq-item" data-open={open ? '' : undefined}>
      <h3>
        <button type="button" id={`${id}-q`} aria-expanded={open} aria-controls={`${id}-a`} onClick={onToggle}>
          <span data-tina-field={tf(itemCopy, 'question')}>{item.question}</span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" focusable="false"><path d="M5 12h14M12 5v14" /></svg>
        </button>
      </h3>
      <div className="tc-faq-a" id={`${id}-a`} role="region" aria-labelledby={`${id}-q`} inert={open ? undefined : ''}>
        <div><p data-tina-field={tf(itemCopy, 'answer')}>{item.answer}</p></div>
      </div>
    </div>
  )
}

export function FaqSection({ data, tina, items }) {
  const [open, setOpen] = useState(-1)
  return (
    <section className="tc-faq" id="preguntas" aria-labelledby="tc-faq-title">
      <div className="v4-wrap tc-faq-inner">
        <div className="tc-head">
          <span className="kick" data-tina-field={tf(tina, 'kicker')}>{data.kicker}</span>
          <h2 className="tc-h2" id="tc-faq-title" data-tina-field={tf(tina, 'titleLead')}>{data.titleLead} <span className="mark" data-tina-field={tf(tina, 'titleAccent')}>{data.titleAccent}</span></h2>
        </div>
        <div className="tc-faq-list">
          {items.map((item, i) => (
            <FaqItem key={i} item={item} itemCopy={tina?.items?.[i]} open={open === i} onToggle={() => setOpen((cur) => (cur === i ? -1 : i))} />
          ))}
        </div>
      </div>
    </section>
  )
}
