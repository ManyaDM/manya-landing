'use client'
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { tf } from '@/components/tina-copy'
import './journey-story.css'

// New section right after the hero: every dot is a lead, born in Meta or Google, that travels through
// Web → WhatsApp → CRM → Venta. Scroll chooses one of three states (Hoy, Manya conecta, Con trazabilidad)
// while the particle flow keeps moving on its own canvas. One WebGL context at most, canvas 2D fallback,
// and a static state-3 scene when motion is reduced or no canvas works.
// Pinned layout + settle/snap rules follow LogoRelief: the section drops its long track once the story
// is seen and compensates the scroll; after that it snaps to the top only when approaching, within 13%
// of the viewport and in the scroll direction, so it never pulls the reader back.

const clamp01 = (v) => Math.min(1, Math.max(0, v))
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect
const PIN_QUERY = '(prefers-reduced-motion: no-preference) and (min-height: 560px) and (scripting: enabled)'

const THRESH1 = 0.36 // progress where "Manya conecta" starts
const THRESH2 = 0.68 // progress where "Con trazabilidad" starts
const SETTLE_AT = 1 // story seen through the track: drop the long one-screen pin
const SNAP_RANGE = 0.13 // stop within 13% of the viewport top: settle only when approaching

// Remembers the settled state for this tab. A reload below the section restores it completed instead
// of landing inside the long track and replaying when scrolling up.
const DONE_KEY = 'manya_tc_journey_done'
function hasStoredDone() {
  try { return window.sessionStorage.getItem(DONE_KEY) === '1' } catch { return false }
}
function storeDone(done) {
  try {
    if (done) window.sessionStorage.setItem(DONE_KEY, '1')
    else window.sessionStorage.removeItem(DONE_KEY)
  } catch { /* storage blocked */ }
}
function isReloadNavigation() {
  try {
    const nav = performance.getEntriesByType('navigation')[0]
    return !!nav && nav.type === 'reload'
  } catch { return false }
}

const FLOW_KEYS = ['web', 'whatsapp', 'crm', 'sale']

// Static dot field used as the fixed state-3 image (reduced motion, no JS, or no canvas context).
const STATIC_DOTS = Array.from({ length: 28 }, (_, i) => {
  const t = i / 27
  const lane = i % 2 === 0 ? -1 : 1
  return {
    x: 36 + t * 568,
    y: 166 + Math.sin(t * Math.PI * 2.2) * 54 + lane * (16 + (i % 4) * 5),
    r: 2.6 + (i % 3) * 0.9,
    tone: i % 2 === 0 ? 'a' : 'b',
  }
})

function SceneOverlay({ data, tina, state, staticOnly = false, canvasRef, stageRef }) {
  const tools = data.tools || []
  const nodes = data.nodes || []
  const sources = data.sources || []
  const campaigns = data.campaigns || []
  return (
    <div className={`jny-stage${staticOnly ? ' is-static' : ''}`} data-state={staticOnly ? 2 : state} ref={stageRef}>
      {!staticOnly && <canvas ref={canvasRef} className="jny-canvas" aria-hidden="true" />}

      {/* Fixed state-3 image: colored dots from both sources reaching the sale stack */}
      <svg className="jny-static-svg" viewBox="0 0 640 320" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path className="jny-static-trail" d="M30 176 C170 96 270 228 396 142 S536 96 612 152" />
        {STATIC_DOTS.map((d, i) => (
          <circle key={i} cx={d.x} cy={d.y} r={d.r} className={d.tone === 'a' ? 'is-a' : 'is-b'} />
        ))}
      </svg>

      <div className="jny-tools">
        {data.toolsLabel && (
          <span className="jny-tools-label" data-tina-field={tf(tina, 'toolsLabel')}>{data.toolsLabel}</span>
        )}
        <ul className="jny-tool-list">
          {tools.map((tool, i) => (
            <li className="jny-tool" key={i}>
              <img src={tool.src} alt="" width="20" height="20" loading="lazy" decoding="async" data-tina-field={tf(tina?.tools?.[i], 'src')} />
              <span className="jny-tool-name" data-tina-field={tf(tina?.tools?.[i], 'name')}>{tool.name}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="jny-flow">
        <div className="jny-sources">
          {sources.map((name, i) => (
            <span key={i} className={`jny-source ${i === 0 ? 'is-meta' : 'is-google'}`} data-src={i === 0 ? 'meta' : 'google'}>
              <i aria-hidden="true" />
              <span data-tina-field={tf(tina, 'sources', i)}>{name}</span>
            </span>
          ))}
        </div>
        <div className="jny-connector" aria-hidden="true" />
        {nodes.map((name, i) => (
          <Fragment key={i}>
            {i > 0 && <div className="jny-connector" aria-hidden="true" />}
            <div className={`jny-node jny-node-${FLOW_KEYS[i] || i}`} data-node={FLOW_KEYS[i] || `node-${i}`}>
              <span className="jny-node-label" data-tina-field={tf(tina, 'nodes', i)}>{name}</span>
              {i === nodes.length - 1 && (
                <div className="jny-sale-extra">
                  <div className="jny-sale-lost">
                    <span className="jny-sale-pile" aria-hidden="true"><i /><i /><i /></span>
                    <span className="jny-lost-q" data-tina-field={tf(tina, 'lostQuestion')}>{data.lostQuestion}</span>
                  </div>
                  <div className="jny-sale-stack">
                    <span className="jny-stack-bars" aria-hidden="true">
                      {[0, 1, 2, 3].map((k) => <i key={k} className={k % 2 === 0 ? 'is-a' : 'is-b'} />)}
                    </span>
                    <span className="jny-stack-legend">
                      {campaigns.slice(0, 2).map((campaign, k) => (
                        <span key={k} className={k === 0 ? 'is-a' : 'is-b'}>
                          <i aria-hidden="true" />
                          <b data-tina-field={tf(tina, 'campaigns', k)}>{campaign}</b>
                        </span>
                      ))}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </Fragment>
        ))}
      </div>
    </div>
  )
}

export default function JourneyStory({ copy, tina, states }) {
  const section = useRef(null)
  const track = useRef(null)
  const root = useRef(null)
  const stageRef = useRef(null)
  const canvasRef = useRef(null)
  const engineRef = useRef(null)
  const [mode, setMode] = useState('pin') // drives the logic only; CSS picks the matching layout
  const [active, setActive] = useState(0)
  const [done, setDone] = useState(false)
  const [live, setLive] = useState(false)
  const [failed, setFailed] = useState(false)
  const activeRef = useRef(0)
  const doneRef = useRef(false)
  const armedRef = useRef(false)
  const last = Math.max(0, states.length - 1)

  // Follow the layout CSS picked, and again when the window or the motion setting changes
  useIsoLayoutEffect(() => {
    const mq = window.matchMedia(PIN_QUERY)
    const pick = () => setMode(mq.matches ? 'pin' : 'stack')
    pick()
    mq.addEventListener('change', pick)
    return () => mq.removeEventListener('change', pick)
  }, [])

  // Reload below a section that already settled: restore it completed at the last state instead of
  // replaying on the way back up. A reload mid-section clears the mark and syncs to the scroll position.
  useIsoLayoutEffect(() => {
    if (!hasStoredDone() || !section.current) return undefined
    if (!isReloadNavigation()) {
      storeDone(false)
      return undefined
    }
    const el = section.current
    el.setAttribute('data-done', '')
    doneRef.current = true
    activeRef.current = last
    setDone(true)
    setActive(last)

    let timer = 0
    let stopped = false
    const stop = () => {
      stopped = true
      clearTimeout(timer)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('load', schedule)
      window.removeEventListener('pageshow', schedule)
    }
    function decide() {
      if (stopped) return
      if (!section.current) { stop(); return }
      if (section.current.getBoundingClientRect().bottom <= 0) {
        stop()
        root.current?.setAttribute('data-ready', '')
        return
      }
      stop()
      el.removeAttribute('data-done')
      storeDone(false)
      doneRef.current = false
      activeRef.current = 0
      setDone(false)
      setActive(0)
    }
    function schedule() {
      if (stopped) return
      clearTimeout(timer)
      timer = window.setTimeout(decide, 220)
    }
    schedule()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule, { passive: true })
    window.addEventListener('load', schedule)
    window.addEventListener('pageshow', schedule)
    return () => {
      stopped = true
      clearTimeout(timer)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('load', schedule)
      window.removeEventListener('pageshow', schedule)
    }
  }, [last])

  useEffect(() => {
    if (done) root.current?.setAttribute('data-ready', '')
  }, [done])

  function commit(next) {
    const clamped = Math.min(last, Math.max(0, next))
    if (clamped === activeRef.current) return
    activeRef.current = clamped
    setActive(clamped)
  }

  // Once the story was seen, drop the long track and compensate the scroll by the height it lost
  // (clamped to how far the section is above the top), so the pinned frame stays where it was.
  function settle(r) {
    const el = section.current
    if (!el) return
    const html = document.documentElement
    const anchor = html.style.overflowAnchor
    html.style.overflowAnchor = 'none'
    el.setAttribute('data-done', '')
    const lost = r.height - el.getBoundingClientRect().height
    if (r.top < 0 && lost > 0) window.scrollTo({ top: window.scrollY - Math.min(lost, -r.top), behavior: 'instant' })
    html.style.overflowAnchor = anchor
    doneRef.current = true
    storeDone(true)
    root.current?.style.setProperty('--f0', '1')
    root.current?.style.setProperty('--f1', '1')
    activeRef.current = last
    setActive(last)
    setDone(true)
  }

  // pin: the scroll position inside the track drives the active state and the stepper fill
  useEffect(() => {
    if (mode !== 'pin' || done || doneRef.current) return undefined
    const el = track.current
    const rootEl = root.current
    if (!el || !rootEl) return undefined
    let raf = 0
    let instantTimer = 0
    // The first sync (reload restored mid-page, or back/forward) jumps straight to the state: no travel
    rootEl.setAttribute('data-instant', '')
    const release = () => { clearTimeout(instantTimer); instantTimer = setTimeout(() => rootEl.removeAttribute('data-instant'), 150) }
    if (document.readyState === 'complete') release()
    else window.addEventListener('load', release, { once: true })
    const update = () => {
      raf = 0
      if (doneRef.current) return
      const r = el.getBoundingClientRect()
      const range = r.height - window.innerHeight
      const p = range > 0 ? clamp01(-r.top / range) : 0
      rootEl.style.setProperty('--f0', clamp01(p / THRESH1).toFixed(4))
      rootEl.style.setProperty('--f1', clamp01((p - THRESH1) / (THRESH2 - THRESH1)).toFixed(4))
      commit(p < THRESH1 ? 0 : p < THRESH2 ? 1 : 2)
      if (p < SETTLE_AT) armedRef.current = true
      else if (armedRef.current && !doneRef.current && section.current) settle(section.current.getBoundingClientRect())
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update) }
    update()
    rootEl.setAttribute('data-ready', '') // synced with the scroll position: the CSS wait can end
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    window.addEventListener('load', onScroll)
    window.addEventListener('pageshow', onScroll)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(instantTimer)
      rootEl.removeAttribute('data-instant')
      window.removeEventListener('load', release)
      window.removeEventListener('load', onScroll)
      window.removeEventListener('pageshow', onScroll)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [mode, done]) // eslint-disable-line react-hooks/exhaustive-deps

  // Settled: snapping only when approaching the section, within 13% of the viewport and in the
  // direction of the scroll. It never pulls the reader back against the last scroll direction.
  useEffect(() => {
    if (!done || mode !== 'pin') return undefined
    let lastY = window.scrollY
    let dir = 0
    let snapTimer = 0
    let touching = false
    const snap = () => {
      if (touching || !section.current) return
      const top = section.current.getBoundingClientRect().top
      const h = window.innerHeight
      if (Math.abs(top) <= 2 || Math.abs(top) >= h * SNAP_RANGE) return
      const leaving = (top < 0 && dir > 0) || (top > 0 && dir < 0)
      if (!leaving) window.scrollTo({ top: window.scrollY + top, behavior: 'smooth' })
    }
    const onScroll = () => {
      const y = window.scrollY
      if (y !== lastY) { dir = y > lastY ? 1 : -1; lastY = y }
      clearTimeout(snapTimer)
      snapTimer = setTimeout(snap, 160)
    }
    const onTouch = (e) => {
      touching = e.type === 'touchstart'
      if (!touching) { clearTimeout(snapTimer); snapTimer = setTimeout(snap, 160) }
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('touchstart', onTouch, { passive: true })
    window.addEventListener('touchend', onTouch, { passive: true })
    return () => {
      clearTimeout(snapTimer)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('touchstart', onTouch)
      window.removeEventListener('touchend', onTouch)
    }
  }, [done, mode])

  // Particle engine: starts right after mount in pin mode; only one context, paused offscreen or hidden
  useEffect(() => {
    if (mode !== 'pin') return undefined
    let cancelled = false
    let engine = null
    let timer = 0
    const start = async () => {
      const stage = stageRef.current
      const canvas = canvasRef.current
      if (!stage || !canvas) return
      try {
        const mod = await import('./journeyEngine')
        if (cancelled) return
        engine = mod.createJourneyEngine({
          stage,
          canvas,
          onFail: () => { if (!cancelled) setFailed(true) },
        })
      } catch { engine = null }
      if (cancelled) { engine?.destroy(); return }
      if (engine) {
        engineRef.current = engine
        engine.setState(activeRef.current)
        setLive(true)
        setFailed(false)
      } else {
        setLive(false)
        setFailed(true)
      }
    }
    timer = window.setTimeout(start, 0)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      engine?.destroy()
      engineRef.current = null
      setLive(false)
    }
  }, [mode])

  useEffect(() => { engineRef.current?.setState(active) }, [active])

  // A step button scrolls the page to where that state starts; the scroll does the rest
  function go(i) {
    if (mode !== 'pin' || doneRef.current || !track.current) return
    const r = track.current.getBoundingClientRect()
    const range = r.height - window.innerHeight
    const starts = [0, THRESH1, THRESH2]
    const top = window.scrollY + r.top + (i === 0 ? 0 : range * starts[i] + 2)
    const smooth = window.matchMedia('(prefers-reduced-motion: no-preference)').matches
    window.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' })
  }

  return (
    <section
      className="tc-journey"
      id="recorrido"
      ref={section}
      data-mode={mode}
      data-state={active}
      data-done={done ? '' : undefined}
      data-live={live ? '' : undefined}
      data-static={failed ? '' : undefined}
      aria-labelledby="jny-title"
    >
      <div className="jny-track" ref={track}>
        <div className="jny-pin">
          <div className="v4-wrap">
            <div className="tc-head jny-head">
              <span className="kick" data-tina-field={tf(tina, 'kicker')}>{copy.kicker}</span>
              <h2 className="tc-h2" id="jny-title" data-tina-field={tf(tina, 'titleLead')}>{copy.titleLead} <span className="mark" data-tina-field={tf(tina, 'titleAccent')}>{copy.titleAccent}</span></h2>
            </div>

            {/* Pinned layout (motion + script + tall enough window) */}
            <div className="jny" ref={root}>
              <ol className="jny-steps" role="list">
                {states.map((state, i) => (
                  <li key={i} className="jny-step-item">
                    <button
                      type="button"
                      className="jny-step-btn"
                      disabled={done}
                      aria-current={i === active ? 'step' : undefined}
                      onClick={() => go(i)}
                    >
                      <span className="jny-step-n">{i + 1}</span>
                      <span className="jny-step-label" data-tina-field={tf(tina?.states?.[i], 'label')}>{state.label}</span>
                    </button>
                    {i < states.length - 1 && (
                      <span className="jny-step-line" aria-hidden="true">
                        <i style={{ transform: `scaleX(var(--f${i}, 0))` }} />
                      </span>
                    )}
                  </li>
                ))}
              </ol>

              <div className="jny-panel">
                <SceneOverlay data={copy} tina={tina} state={active} canvasRef={canvasRef} stageRef={stageRef} />
                <div className="jny-copy" aria-live="polite">
                  {states.map((state, i) => (
                    <div key={i} className="jny-text" data-on={i === active ? '' : undefined}>
                      <span className="jny-state-label" data-tina-field={tf(tina?.states?.[i], 'label')}>{state.label}</span>
                      <h3 data-tina-field={tf(tina?.states?.[i], 'title')}>{state.title}</h3>
                      <p data-tina-field={tf(tina?.states?.[i], 'text')}>{state.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Stacked / static layout: reduced motion, short windows and no script (also the fallback) */}
            <div className="jny-stack">
              <div className="jny-stack-scene">
                <SceneOverlay data={copy} tina={tina} staticOnly />
              </div>
              <ol className="jny-stack-states">
                {states.map((state, i) => (
                  <li key={i} className="jny-stack-state">
                    <div className="jny-text" data-on>
                      <span className="jny-state-label" data-tina-field={tf(tina?.states?.[i], 'label')}>{state.label}</span>
                      <h3 data-tina-field={tf(tina?.states?.[i], 'title')}>{state.title}</h3>
                      <p data-tina-field={tf(tina?.states?.[i], 'text')}>{state.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
