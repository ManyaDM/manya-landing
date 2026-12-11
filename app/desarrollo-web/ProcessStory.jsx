'use client'
import { useEffect, useRef, useState } from 'react'
import { tf } from '@/components/tina-copy'
import './process-story.css'

// Process stepper with one living scene: the same five blocks are loose notes, then a blueprint, then a
// half-painted page with its code, then the published site. CSS moves everything between the states
// (.at-0 to .at-3). It plays by itself once, when it comes into view; the line to the next step is the
// timer (its animation ends → next step). Any click takes over, and it can be paused.

// Blocks at their final place on the page, and how far they lie while they are still ideas
const BLOCKS = [
  { name: 'hero', box: [106, 66, 176, 80], loose: ['-62px', '-34px', '-7deg'] },
  { name: 'side', box: [294, 66, 80, 80], loose: ['58px', '-26px', '9deg'] },
  { name: 'card1', box: [106, 160, 80, 66], loose: ['-70px', '26px', '8deg'] },
  { name: 'card2', box: [200, 160, 80, 66], loose: ['-14px', '34px', '-6deg'] },
  { name: 'card3', box: [294, 160, 80, 66], loose: ['64px', '20px', '-9deg'] },
]
const CODE = [[314, 52], [324, 78], [324, 44], [334, 62], [324, 70], [314, 34]]
const canMove = () => window.matchMedia('(prefers-reduced-motion: no-preference)').matches
const ARROW = 'M0 0 L15 6 L8.3 8.3 L6 15 Z'

function Scene({ at, names }) {
  return (
    <svg className={`sc at-${at}`} viewBox="0 0 480 300" focusable="false" aria-hidden="true">
      <rect x="90" y="26" width="300" height="236" rx="12" className="sc-page" />
      <g className="sc-bar">
        <path d="M90 50 H390" />
        {[104, 114, 124].map((cx) => <circle key={cx} cx={cx} cy="38" r="2.8" />)}
      </g>
      <path d="M106 242 H226 M106 251 H180" className="sc-foot" />

      {BLOCKS.map(({ name, box: [x, y, w, h], loose }, i) => (
        <g key={name} className={`sc-block sc-${name}`} style={{ '--i': i, '--x': loose[0], '--y': loose[1], '--r': loose[2] }}>
          <g className="sc-float">
            <rect x={x} y={y} width={w} height={h} rx="8" />
            <path d={`M${x + 12} ${y + 20} h${w - 34} M${x + 12} ${y + 34} h${(w - 34) * 0.62}`} className="sc-lines" />
          </g>
        </g>
      ))}

      <g className="sc-select">
        <rect x="100" y="60" width="188" height="92" />
        {[[100, 60], [288, 60], [100, 152], [288, 152]].map(([x, y]) => <rect key={`${x}-${y}`} x={x - 3.5} y={y - 3.5} width="7" height="7" className="sc-handle" />)}
      </g>

      <rect x="118" y="114" width="56" height="18" rx="9" className="sc-button" />
      <circle cx="160" cy="126" r="9" className="sc-ripple" />

      <g className="sc-code">
        <rect x="298" y="134" width="150" height="138" rx="11" />
        {CODE.map(([x, w], i) => <path key={i} d={`M${x} ${160 + i * 17} h${w}`} pathLength="1" style={{ '--i': i }} />)}
      </g>

      <g className="sc-phone">
        <rect x="376" y="96" width="78" height="154" rx="13" className="sc-card" />
        <rect x="385" y="108" width="60" height="48" rx="6" className="sc-fill" />
        <path d="M387 172 h54 M387 184 h36" className="sc-lines" />
        <rect x="385" y="218" width="60" height="18" rx="9" className="sc-fill-rose" />
      </g>
      <g className="sc-chart">
        <rect x="22" y="172" width="124" height="92" rx="12" className="sc-card" />
        <path d="M38 244 L64 222 L86 231 L126 190" pathLength="1" />
        <circle cx="126" cy="190" r="5" />
      </g>

      {names.map((name, i) => (
        <g key={i} className={`sc-cursor sc-cursor-${i}`}>
          {i === 2 && (
            <linearGradient id="scAiArrow" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" /><stop offset=".5" /><stop offset="1" />
            </linearGradient>
          )}
          <path d={ARROW} />
          <foreignObject x="11" y="13" width="90" height="26"><span>{name}</span></foreignObject>
        </g>
      ))}
      <path d={ARROW} className="sc-visitor" />
    </svg>
  )
}

export default function ProcessStory({ copy, tina, items, itemsCopy, cursors, pauseLabel, playLabel }) {
  const root = useRef(null)
  const [active, setActive] = useState(0)
  const [auto, setAuto] = useState(false) // still playing by itself (until it ends or someone clicks)
  const [paused, setPaused] = useState(false)
  const [seen, setSeen] = useState(false)
  const [checked, setChecked] = useState(-1) // the step whose check is showing for a second
  const activeRef = useRef(0)
  const checkTimer = useRef(null)
  const last = items.length - 1

  useEffect(() => {
    if (!canMove()) return undefined
    setAuto(true)
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.45 })
    io.observe(root.current)
    return () => io.disconnect()
  }, [])

  // Every change of step goes through commit: the just-finished step flashes a check, then its number.
  function commit(next) {
    const prev = activeRef.current
    if (next === prev) return
    activeRef.current = next
    setActive(next)
    if (next > prev && canMove()) {
      setChecked(prev)
      clearTimeout(checkTimer.current)
      checkTimer.current = setTimeout(() => setChecked(-1), 1000)
    }
  }
  useEffect(() => () => clearTimeout(checkTimer.current), [])

  function go(i) {
    setAuto(false)
    commit(i)
  }
  function replay() {
    commit(0)
    setPaused(false)
    setAuto(canMove())
  }

  const names = String(cursors || '').split('·').map((s) => s.trim()).filter(Boolean).slice(0, 3)
  const playing = auto && active < last

  return (
    <section className="dw-light dw-process" id="proceso">
      <div className="v4-wrap">
        <div className="dw-head">
          <span className="kick" data-tina-field={tf(tina, 'kicker')}>{copy.kicker}</span>
          <h2 className="dw-h2" data-tina-field={tf(tina, 'titleLead')}>{copy.titleLead} <span className="mark" data-tina-field={tf(tina, 'titleAccent')}>{copy.titleAccent}</span></h2>
        </div>

        <div className="ps" ref={root} data-play={playing ? '' : undefined} data-hold={paused || !seen ? '' : undefined}>
          <ol className="ps-steps" role="list">
            {items.map((item, i) => (
              <li key={i} data-state={i === active ? 'on' : i < active ? 'done' : 'todo'} data-check={checked === i ? '' : undefined}>
                <button type="button" aria-current={i === active ? 'step' : undefined} aria-controls="ps-panel" aria-label={`${item.n || i + 1} ${item.short ? `${item.short}: ` : ''}${item.title}`} onClick={() => go(i)}>
                  <span className="ps-n">
                    <span className="ps-num" data-tina-field={tf(itemsCopy?.[i], 'n')}>{item.n}</span>
                    <svg className="ps-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" /></svg>
                  </span>
                  <span className="ps-short" data-tina-field={tf(itemsCopy?.[i], 'short')}>{item.short || item.title}</span>
                </button>
                {i < last && (
                  <span className="ps-line" aria-hidden="true">
                    <i onAnimationEnd={() => commit(i + 1)} />
                  </span>
                )}
              </li>
            ))}
          </ol>

          <div className="ps-panel" id="ps-panel">
            <Scene at={Math.min(active, 3)} names={names} />
            <div className="ps-copy" aria-live={auto ? 'off' : 'polite'}>
              {items.map((item, i) => (
                <div key={i} className="ps-text" data-on={i === active ? '' : undefined}>
                  <h3 data-tina-field={tf(itemsCopy?.[i], 'title')}>{item.title}</h3>
                  <p data-tina-field={tf(itemsCopy?.[i], 'text')}>{item.text}</p>
                </div>
              ))}
              <button type="button" className="ps-next" onClick={() => (active === last ? replay() : go(active + 1))}>
                <span data-tina-field={tf(tina, active === last ? 'restart' : 'next')}>{active === last ? copy.restart : copy.next}</span>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d={active === last ? 'M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5' : 'M5 12h14M13 6l6 6-6 6'} /></svg>
              </button>
            </div>
            {playing && (
              <button type="button" className="ps-pause" onClick={() => setPaused(!paused)} aria-label={paused ? playLabel : pauseLabel} title={paused ? playLabel : pauseLabel}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d={paused ? 'M8 5l11 7-11 7z' : 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z'} fill="currentColor" /></svg>
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
