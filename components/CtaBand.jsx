import { PAGE_DEFAULTS, tf, withDefaults } from './tina-copy'

export default function CtaBand({ copy }) {
  const c = withDefaults(copy, PAGE_DEFAULTS.cta)
  return (
    <div className="cta-band reveal">
      <h2 data-tina-field={tf(copy, 'titleLine1')}>
        {c.titleLine1}<br />
        {c.titleLine2Before}<em data-tina-field={tf(copy, 'titleAccent')}>{c.titleAccent}</em>{c.titleLine2After}
      </h2>
    </div>
  )
}
