import { PAGE_DEFAULTS, tf, withDefaults } from './tina-copy'

export default function ProcesoSection({ steps, copy }) {
  const c = withDefaults(copy, PAGE_DEFAULTS.proceso)
  return (
    <section className="proceso-section" id="proceso">
      <div className="proceso-header reveal">
        <div className="section-num" data-tina-field={tf(copy, 'eyebrow')}>{c.eyebrow}</div>
        <h2 className="section-title" data-tina-field={tf(copy, 'title')}>{c.title}</h2>
        <p className="section-sub" data-tina-field={tf(copy, 'intro')}>
          {c.intro}
        </p>
      </div>
      <div className="proceso-steps reveal">
        {steps.map((step) => (
          <div key={step.num} className={`proceso-step${step.active ? ' active' : ''}`}>
            <div className="step-circle" data-tina-field={tf(step, 'num')}>{step.num}</div>
            <div className="step-title" data-tina-field={tf(step, 'title')}>{step.title}</div>
            <p className="step-desc" data-tina-field={tf(step, 'desc')}>{step.desc}</p>
            <span className="step-tag" data-tina-field={tf(step, 'tag')}>{step.tag}</span>
          </div>
        ))}
      </div>
    </section>
  )
}
