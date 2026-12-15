'use client'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { tf } from '@/components/tina-copy'
import './process-story.css'

// Process stepper with one living scene: the same five blocks are loose notes, then a blueprint, then a
// half-painted page with its code, then the published site. CSS moves everything between the states
// (.at-0 to .at-3).
//
// Two layouts:
// - pin (any width, with motion): the section pins and the page's own vertical scroll walks the steps.
//   Each step owns one zone of the pinned range (the last one half a zone, then the pin releases); the
//   line to the next step fills with the scroll and the step changes when it is full. The scene and the
//   text swap sides on every step, so the drawing travels across while it morphs into the next state.
//   On phones the scene sits above the text; the swap becomes the scene drifting to the other side and
//   the text sliding in from the opposite one.
//   Nothing intercepts the wheel or snaps: the steps follow wherever the reader stops. Once all steps were
//   shown and the reader scrolls past, the section settles on the last step (the pin track is dropped
//   without moving anything on screen); only «Ver de nuevo» re-arms it.
// - stack (reduced motion, short windows and the server render, so it is also the no-script
//   layout): the four steps one under the other, each with its own state of the scene. With motion each
//   card slides in from alternating sides and its scene morphs from the previous step's state.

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

// uid: each scene on the page needs its own gradient id (a hidden layout's gradient would not paint)
function Scene({ at, names, uid }) {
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
            <linearGradient id={uid} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" /><stop offset=".5" /><stop offset="1" />
            </linearGradient>
          )}
          <path d={ARROW} style={i === 2 ? { fill: `url(#${uid})` } : undefined} />
          <foreignObject x="11" y="13" width="90" height="26"><span>{name}</span></foreignObject>
        </g>
      ))}
      <path d={ARROW} className="sc-visitor" />
    </svg>
  )
}

const clamp01 = (v) => Math.min(1, Math.max(0, v))
// Layout effects run before paint on the client; on the server they would only warn
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect
// Pinned at every width (phones too) unless motion is reduced or the window is too short for the frame.
// The same query picks the layout in process-story.css, so the first paint is already the right one.
const PIN_QUERY = '(prefers-reduced-motion: no-preference) and (min-height: 560px) and (scripting: enabled)'

export default function ProcessStory({ copy, tina, items, itemsCopy, cursors }) {
  const root = useRef(null) // the pinned stepper
  const stackRoot = useRef(null)
  const section = useRef(null)
  const track = useRef(null)
  const pin = useRef(null)
  const [mode, setMode] = useState('pin') // drives the logic only; CSS shows the matching layout
  const [active, setActive] = useState(0)
  const [checked, setChecked] = useState(-1) // the step whose check is showing for a second
  const [armed, setArmed] = useState(false) // stacked cards wait for their entrance (motion only)
  const [shown, setShown] = useState(() => items.map(() => false))
  const [done, setDone] = useState(false) // walked through and left: the pin is gone until «Ver de nuevo»
  const activeRef = useRef(0)
  const doneRef = useRef(false)
  const checkTimer = useRef(null)
  const last = items.length - 1
  const zones = last + 0.5 // one zone per step, half a zone for the last one

  // Follow the layout CSS picked, and again when the window or the motion setting changes
  useIsoLayoutEffect(() => {
    const mq = window.matchMedia(PIN_QUERY)
    const pick = () => {
      const next = mq.matches ? 'pin' : 'stack'
      setMode(next)
      setArmed(next === 'stack' && canMove())
    }
    pick()
    mq.addEventListener('change', pick)
    return () => mq.removeEventListener('change', pick)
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

  // Once every step was shown and the reader has scrolled past the pin, the section settles on the last step:
  // the track drops to one window, and the scroll position moves back by the length it lost, so nothing on
  // screen jumps and scrolling back up no longer walks the steps (only «Ver de nuevo» re-arms it).
  function settle() {
    // Measure the section's bottom, not the track: everything below follows it, so moving the scroll by
    // exactly its shift keeps whatever is on screen in place.
    const before = section.current.getBoundingClientRect().bottom
    const html = document.documentElement
    const anchor = html.style.overflowAnchor
    html.style.overflowAnchor = 'none'
    section.current.setAttribute('data-done', '')
    const shift = section.current.getBoundingClientRect().bottom - before
    if (shift) window.scrollTo({ top: window.scrollY + shift, behavior: 'instant' })
    html.style.overflowAnchor = anchor
    doneRef.current = true
    setDone(true)
  }

  // «Ver de nuevo»: re-arm the pin and put the reader at its start, with the frame where it was on screen
  function replay() {
    const html = document.documentElement
    const anchor = html.style.overflowAnchor
    html.style.overflowAnchor = 'none'
    const frameTop = pin.current.getBoundingClientRect().top
    doneRef.current = false
    section.current.removeAttribute('data-done')
    activeRef.current = 0
    setDone(false)
    setActive(0)
    setChecked(-1)
    const trackTop = window.scrollY + track.current.getBoundingClientRect().top
    window.scrollTo({ top: trackTop - Math.max(0, frameTop), behavior: 'instant' })
    html.style.overflowAnchor = anchor
  }

  // settled: the lines follow the step that is shown
  useEffect(() => {
    if (!done || !root.current) return
    for (let i = 0; i < last; i++) root.current.style.setProperty(`--f${i}`, i < active ? '1' : '0')
  }, [done, active, last])

  // pin: the scroll position inside the track drives the step and the fill of each line
  useEffect(() => {
    if (mode !== 'pin' || done) return undefined
    const el = track.current
    let raf = 0, instantTimer = 0, settleTimer = 0
    // The first sync (a reload restored mid-page, or back/forward) jumps straight to the step: no travel
    const ps = root.current
    ps.setAttribute('data-instant', '')
    const release = () => { clearTimeout(instantTimer); instantTimer = setTimeout(() => ps.removeAttribute('data-instant'), 150) }
    if (document.readyState === 'complete') release()
    else window.addEventListener('load', release, { once: true })
    const update = () => {
      raf = 0
      if (doneRef.current) return // settled in this same pass (the re-render has not dropped this effect yet)
      const r = el.getBoundingClientRect()
      const range = r.height - window.innerHeight
      const t = (range > 0 ? clamp01(-r.top / range) : 0) * zones
      for (let i = 0; i < last; i++) root.current.style.setProperty(`--f${i}`, clamp01(t - i).toFixed(4))
      commit(Math.min(last, Math.floor(t)))
      // Settle only once the whole track is above the window and the scroll has come to rest: dropping the
      // track and moving the scroll position while the frame is on screen, or mid wheel/momentum scroll,
      // reads as the page reloading.
      clearTimeout(settleTimer)
      if (activeRef.current === last && r.bottom <= 0) settleTimer = setTimeout(trySettle, 220)
    }
    const trySettle = () => {
      if (doneRef.current || activeRef.current !== last) return
      if (el.getBoundingClientRect().bottom <= 0) settle()
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update) }
    update()
    ps.setAttribute('data-ready', '') // synced with the scroll position: the CSS wait can end
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    window.addEventListener('load', onScroll)
    window.addEventListener('pageshow', onScroll)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(instantTimer)
      clearTimeout(settleTimer)
      ps.removeAttribute('data-instant')
      window.removeEventListener('load', release)
      window.removeEventListener('load', onScroll)
      window.removeEventListener('pageshow', onScroll)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [mode, done, zones, last]) // eslint-disable-line react-hooks/exhaustive-deps

  // stack with motion: each card enters once, when a third of it is in view
  useEffect(() => {
    if (mode !== 'stack' || !armed) return undefined
    const cards = [...stackRoot.current.querySelectorAll('.ps-card')]
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return
        const i = cards.indexOf(e.target)
        setShown((s) => (s[i] ? s : s.map((v, k) => v || k === i)))
        io.unobserve(e.target)
      })
    }, { threshold: 0.3 })
    cards.forEach((c) => io.observe(c))
    return () => io.disconnect()
  }, [mode, armed])

  // A step button scrolls the page to where that step starts and the scroll does the rest; once the section
  // has settled it just shows that step
  function go(i) {
    const el = track.current
    if (mode !== 'pin' || doneRef.current || !el) { commit(i); return }
    const r = el.getBoundingClientRect()
    const range = r.height - window.innerHeight
    const top = window.scrollY + r.top + (i === 0 ? 0 : (range / zones) * i + 2)
    window.scrollTo({ top, behavior: canMove() ? 'smooth' : 'auto' })
  }

  const names = String(cursors || '').split('·').map((s) => s.trim()).filter(Boolean).slice(0, 3)

  return (
    <section className="dw-light dw-process" id="proceso" ref={section} data-mode={mode} data-done={done ? '' : undefined}>
      <div className="ps-track" ref={track} style={{ '--zones': zones }}>
        <div className="ps-pin" ref={pin}>
          <div className="v4-wrap">
            <div className="dw-head">
              <span className="kick" data-tina-field={tf(tina, 'kicker')}>{copy.kicker}</span>
              <h2 className="dw-h2" data-tina-field={tf(tina, 'titleLead')}>{copy.titleLead} <span className="mark" data-tina-field={tf(tina, 'titleAccent')}>{copy.titleAccent}</span></h2>
            </div>

            {/* Both layouts are rendered; CSS shows one (the same query as PIN_QUERY) */}
              <div className="ps" ref={root}>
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
                          <i style={{ transform: `scaleX(var(--f${i}, 0))` }} />
                        </span>
                      )}
                    </li>
                  ))}
                </ol>

                <div className="ps-panel" id="ps-panel" data-side={active % 2}>
                  <div className="ps-stage"><Scene at={Math.min(active, 3)} names={names} uid="scAiArrow" /></div>
                  <div className="ps-copy" aria-live="polite">
                    {items.map((item, i) => (
                      <div key={i} className="ps-text" data-on={i === active ? '' : undefined}>
                        <h3 data-tina-field={tf(itemsCopy?.[i], 'title')}>{item.title}</h3>
                        <p data-tina-field={tf(itemsCopy?.[i], 'text')}>{item.text}</p>
                      </div>
                    ))}
                    {/* Only on the last step; on the others it keeps its room hidden (visibility: hidden is out of the
                        tab order and the accessibility tree), so the frame does not jump when it appears */}
                    <button type="button" className="ps-next" onClick={replay} data-off={active === last ? undefined : ''}>
                      <span data-tina-field={tf(tina, 'restart')}>{copy.restart}</span>
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5" /></svg>
                    </button>
                  </div>
                </div>
              </div>
              <ol className="ps-stack" role="list" ref={stackRoot} data-armed={armed ? '' : undefined}>
                {items.map((item, i) => {
                  const inView = !armed || shown[i]
                  return (
                    <li key={i} className="ps-panel ps-card" data-side={i % 2} data-in={inView ? '' : undefined}>
                      <div className="ps-stage"><Scene at={Math.min(inView ? i : Math.max(0, i - 1), 3)} names={names} uid={`scAiArrow${i}`} /></div>
                      <div className="ps-copy">
                        <p className="ps-label">
                          <span className="ps-n" data-tina-field={tf(itemsCopy?.[i], 'n')}>{item.n || i + 1}</span>
                          <span data-tina-field={tf(itemsCopy?.[i], 'short')}>{item.short}</span>
                        </p>
                        <h3 data-tina-field={tf(itemsCopy?.[i], 'title')}>{item.title}</h3>
                        <p data-tina-field={tf(itemsCopy?.[i], 'text')}>{item.text}</p>
                      </div>
                    </li>
                  )
                })}
              </ol>
          </div>
        </div>
      </div>
    </section>
  )
}
