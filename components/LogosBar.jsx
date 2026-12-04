import { PAGE_DEFAULTS, tf } from './tina-copy'

export default function LogosBar({ copy }) {
  const logos = copy?.items ?? PAGE_DEFAULTS.logos.items
  const track = [...logos, ...logos]
  return (
    <div className="logos-bar">
      <div className="logos-label" data-tina-field={tf(copy, 'label')}>{copy?.label ?? PAGE_DEFAULTS.logos.label}</div>
      <div className="logos-carousel">
        <div className="logos-track">
          {track.map((logo, i) => (
            <div key={i} className="logos-slide">
              <img
                data-tina-field={tf(logo, 'src')}
                src={logo.src}
                alt={logo.alt}
                className="logo-slide-img"
                loading="lazy"
                draggable="false"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
