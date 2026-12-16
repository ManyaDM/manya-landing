'use client'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { tf } from '@/components/tina-copy'
import { SceneOverlay } from './JourneyGraph'
import './journey-story.css'

// New section right after the hero: every dot is a lead, born in Meta or Google, that travels through
// Web → WhatsApp → CRM → Venta, drawn as an n8n-style workflow (JourneyGraph). Scroll chooses one of three
// states (Hoy, Manya conecta, Con trazabilidad) while the leads keep moving on a 2D canvas, with a static
// state-3 scene when motion is reduced or no canvas works.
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

// Camera driven by the scroll: [progress, node(s) to frame (null = whole flow), zoom]. It closes in on
// WhatsApp → CRM in «Hoy» (where the origin gets lost), pulls back to the whole connected flow in «Manya
// conecta», closes in on the sale in «Con trazabilidad» and ends on the whole flow, so the frame left
// when the long track is dropped is the overview.
const CAMERA = [
  [0, null, 1],
  [0.17, ['whatsapp', 'crm'], 1.35],
  [0.3, ['whatsapp', 'crm'], 1.35],
  [0.42, null, 1],
  [0.6, null, 1],
  [0.75, 'sale', 1.3],
  [0.88, 'sale', 1.3],
  [1, null, 1],
]
const ease = (t) => t * t * (3 - 2 * t)

// Data panel: on wide screens with a mouse it opens by itself on the node each state is about (and the
// one under the mouse wins); on touch screens it opens on tap. It refreshes with the leads going through
// that node, at most every PANEL_EVERY ms so it stays readable.
const AUTO_PANEL = ['whatsapp', 'crm', 'sale']
const LOSES_ORIGIN = ['whatsapp', 'crm', 'sale']
const PANEL_EVERY = 700
const PANEL_QUERY = '(hover: hover) and (min-width: 769px)'
const TOKEN = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
const token = (n) => Array.from({ length: n }, () => TOKEN[(Math.random() * TOKEN.length) | 0]).join('')
// Fed by the panel itself (gtm listens to the web, ga4 to WhatsApp)
const PANEL_SOURCE = { gtm: 'web', ga4: 'whatsapp' }

// Center, in % of the graph, of what the camera frames for a node: its card, its label, (for the
// sale) the visible output with the campaign bars, and its data panel when it is open. Measured from screen rects relative to the graph,
// so the current zoom cancels out.
function focusOf(graph, key) {
  if (Array.isArray(key)) {
    const all = key.map((k) => focusOf(graph, k))
    return [all.reduce((v, f) => v + f[0], 0) / all.length, all.reduce((v, f) => v + f[1], 0) / all.length]
  }
  const node = key && graph.querySelector(`.jny-node-${key}`)
  if (!node) return [50, 50]
  const g = graph.getBoundingClientRect()
  if (!g.width || !g.height) return [50, 50]
  const parts = [...node.querySelectorAll('.jny-node-box, .jny-node-label, .jny-sale-out')]
  // the open data panel of this node is framed too, so the camera never cuts it
  const pop = graph.querySelector(`.jny-pop-anchored[data-open][data-key="${key}"]`)
  if (pop) parts.push(pop)
  let l = Infinity
  let t = Infinity
  let r = -Infinity
  let btm = -Infinity
  for (const el of parts) {
    const b = el.getBoundingClientRect()
    if (!b.width) continue
    l = Math.min(l, b.left); t = Math.min(t, b.top); r = Math.max(r, b.right); btm = Math.max(btm, b.bottom)
  }
  if (!Number.isFinite(l)) return [50, 50]
  return [(((l + r) / 2 - g.left) / g.width) * 100, (((t + btm) / 2 - g.top) / g.height) * 100]
}

// Frames the graph for a track progress: translate so the focus lands in the middle, kept inside the
// graph edges so the frame never shows empty space past the flow
function placeCamera(graph, p) {
  if (!graph) return
  let i = 0
  while (i < CAMERA.length - 2 && p > CAMERA[i + 1][0]) i += 1
  const [p0, k0, s0] = CAMERA[i]
  const [p1, k1, s1] = CAMERA[i + 1]
  const t = ease(clamp01((p - p0) / ((p1 - p0) || 1)))
  const f0 = focusOf(graph, k0)
  const f1 = focusOf(graph, k1)
  const s = s0 + (s1 - s0) * t
  const fx = f0[0] + (f1[0] - f0[0]) * t
  const fy = f0[1] + (f1[1] - f0[1]) * t
  const keep = (v) => Math.min(0, Math.max(100 - 100 * s, v))
  const tx = keep(50 - s * fx)
  const ty = keep(50 - s * fy)
  graph.style.transform = s === 1 ? '' : `translate(${tx.toFixed(3)}%, ${ty.toFixed(3)}%) scale(${s.toFixed(4)})`
}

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

  const [hoverKey, setHoverKey] = useState(null)
  const [tapKey, setTapKey] = useState(null)
  const [panelWide, setPanelWide] = useState(false)
  const [hintSeen, setHintSeen] = useState(false)
  const [panel, setPanel] = useState(null) // { key, d, seq, dock }
  const openKeyRef = useRef(null)
  const panelAtRef = useRef(0)
  const dockRef = useRef('bottom')
  const openKey = mode === 'pin' ? (hoverKey || tapKey || (panelWide ? AUTO_PANEL[active] : null)) : null
  openKeyRef.current = openKey

  // Follow the layout CSS picked, and again when the window or the motion setting changes
  useIsoLayoutEffect(() => {
    const mq = window.matchMedia(PIN_QUERY)
    const pick = () => setMode(mq.matches ? 'pin' : 'stack')
    pick()
    mq.addEventListener('change', pick)
    return () => mq.removeEventListener('change', pick)
  }, [])

  // Wide screens with a mouse get the self-opening panel; touch screens open it on tap
  useEffect(() => {
    const mq = window.matchMedia(PANEL_QUERY)
    const pick = () => setPanelWide(mq.matches)
    pick()
    mq.addEventListener('change', pick)
    return () => mq.removeEventListener('change', pick)
  }, [])

  // A new node opens (or the state changes under it): show a first lead right away
  useEffect(() => {
    if (!openKey) { setPanel(null); return }
    const src = openKey === 'google' ? 'b' : openKey === 'meta' ? 'a' : (Math.random() < 0.6 ? 'a' : 'b')
    const d = { src, lost: active === 0 && LOSES_ORIGIN.includes(openKey), click: token(10), lead: 1000 + ((Math.random() * 9000) | 0) }
    panelAtRef.current = performance.now()
    setPanel((p) => ({ key: openKey, d, seq: (p?.seq || 0) + 1, dock: dockRef.current }))
  }, [openKey, active])

  // Every lead the engine sends through the open node refreshes the panel (throttled)
  const onPassRef = useRef(null)
  onPassRef.current = (key, d) => {
    const open = openKeyRef.current
    if (!open || key !== (PANEL_SOURCE[open] || open)) return
    const now = performance.now()
    if (now - panelAtRef.current < PANEL_EVERY) return
    panelAtRef.current = now
    setPanel((p) => (p && p.key === open ? { ...p, d: PANEL_SOURCE[open] ? { ...d, lost: false } : d, seq: p.seq + 1 } : p))
  }

  const ix = {
    open: openKey,
    seen: hintSeen,
    onEnter: (k) => { setHoverKey(k); setHintSeen(true) },
    onLeave: (k) => setHoverKey((h) => (h === k ? null : h)),
    onTap: (k, el) => {
      if (!k) { setTapKey(null); return }
      // Docked panel (phones) goes to the half of the stage that does not cover the node
      const stage = stageRef.current
      if (el && stage) {
        const n = el.getBoundingClientRect()
        const st = stage.getBoundingClientRect()
        dockRef.current = n.top + n.height / 2 > st.top + st.height / 2 ? 'top' : 'bottom'
      }
      setHintSeen(true)
      setTapKey((t) => (t === k ? null : k))
    },
  }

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
    placeCamera(stageRef.current?.querySelector('.jny-graph'), 1)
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
      placeCamera(stageRef.current?.querySelector('.jny-graph'), p)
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
          onPass: (key, d) => onPassRef.current?.(key, d),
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
                <SceneOverlay data={copy} tina={tina} state={active} canvasRef={canvasRef} stageRef={stageRef} ix={ix} panel={panel} />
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
