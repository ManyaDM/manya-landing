'use client'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { tf } from '@/components/tina-copy'
import { SceneOverlay, MAIN_WIRES, lostFor, lostNodes } from './JourneyGraph'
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

// Camera driven by the scroll, like a shot: [progress, what to frame, zoom]. null = the whole flow;
// 'lead' = the lead that leaves Meta in «Hoy», followed along its cable until WhatsApp, where its data
// panel opens with the campaign gone. It pulls back to the whole connected flow in «Manya conecta», dives
// into the sale in «Con trazabilidad» and ends on the whole flow, the frame left once the track drops.
// A node zoom never goes past what fits its card, label, output and open panel (fitScale).
const CAMERA = [
  [0, null, 1],
  [0.07, 'lead', 2.5],
  [0.21, 'lead', 2.5],
  [0.28, 'whatsapp', 2.5],
  [0.33, 'whatsapp', 2.5],
  [0.42, null, 1],
  [0.6, null, 1],
  [0.74, 'sale', 1.9],
  [0.88, 'sale', 1.9],
  [1, null, 1],
]
// The followed lead: travels from Meta to WhatsApp between HERO_FROM and HERO_AT, loses its campaign
// there (its WhatsApp panel opens) and is shown while the camera is on it
const HERO_FROM = 0.04
const HERO_AT = 0.235
const HERO_SHOW = [0.015, 0.35]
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
// Returns [x, y, width, height], all in % of the graph.
function focusOf(graph, key) {
  const node = key && graph.querySelector(`.jny-node-${key}`)
  if (!node) return [50, 50, 100, 100]
  const g = graph.getBoundingClientRect()
  if (!g.width || !g.height) return [50, 50, 100, 100]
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
  if (!Number.isFinite(l)) return [50, 50, 100, 100]
  return [
    (((l + r) / 2 - g.left) / g.width) * 100,
    (((t + btm) / 2 - g.top) / g.height) * 100,
    ((r - l) / g.width) * 100,
    ((btm - t) / g.height) * 100,
  ]
}

// Point of the followed lead, in % of the graph, at share u of Meta → Web → WhatsApp (visible wires)
function heroPoint(graph, u) {
  const svg = [...graph.querySelectorAll('svg.jny-wires')].find((el) => el.getClientRects().length > 0)
  const a = svg?.querySelector('[data-wire="meta-web"]')
  const b = svg?.querySelector('[data-wire="web-wa"]')
  if (!a || !b) return null
  const vb = svg.viewBox.baseVal
  const la = a.getTotalLength()
  const d = u * (la + b.getTotalLength())
  const q = d <= la ? a.getPointAtLength(d) : b.getPointAtLength(d - la)
  return [(q.x / vb.width) * 100, (q.y / vb.height) * 100]
}

// Frames the graph for a track progress: translate so the focus lands in the middle, kept inside the
// graph edges so the frame never shows empty space past the flow
function placeCamera(graph, p, hero) {
  if (!graph) return
  let i = 0
  while (i < CAMERA.length - 2 && p > CAMERA[i + 1][0]) i += 1
  const [p0, k0, z0] = CAMERA[i]
  const [p1, k1, z1] = CAMERA[i + 1]
  const t = ease(clamp01((p - p0) / ((p1 - p0) || 1)))
  // phones (column layout) take a softer zoom: the stage is small and the nodes are already close
  const soft = graph.clientWidth < 520 ? 0.45 : 1
  const at = (key, zoom) => {
    if (key === 'lead') return [hero || [50, 50], 1 + (zoom - 1) * soft]
    const f = focusOf(graph, key)
    const fit = key ? Math.min(90 / f[2], 88 / f[3]) : Infinity
    return [f, Math.max(1, Math.min(1 + (zoom - 1) * soft, fit))]
  }
  const [f0, s0] = at(k0, z0)
  const [f1, s1] = at(k1, z1)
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
  // the followed lead reached WhatsApp: its panel opens there (on every screen), frozen on that lead
  const [heroPanel, setHeroPanel] = useState(false)
  const heroPanelRef = useRef(false)
  const heroRef = useRef(null)
  const heroAtRef = useRef(null)
  const lastPRef = useRef(null)

  // «Pruébalo»: once the story settled, the reader cuts and reconnects the cables
  const [cuts, setCuts] = useState([])
  const [dragFrom, setDragFrom] = useState(null) // { k, targets }
  const [playSeen, setPlaySeen] = useState(false)
  const dragRef = useRef(null)
  const draggedRef = useRef(false)
  const dragOffRef = useRef(null)
  const play = mode === 'pin' && done && live
  const playCuts = play ? cuts : []

  const autoKey = heroPanel ? 'whatsapp' : (panelWide && active > 0 ? AUTO_PANEL[active] : null)
  const openKey = mode === 'pin' ? (hoverKey || tapKey || autoKey) : null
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

  // A new node opens (or the state or the cuts change under it): show a first lead right away
  const cutsKey = playCuts.join()
  useEffect(() => {
    if (!openKey) { setPanel(null); return }
    const hero = heroPanel && openKey === 'whatsapp'
    const src = hero || openKey === 'meta' ? 'a' : openKey === 'google' ? 'b' : (Math.random() < 0.6 ? 'a' : 'b')
    const lost = (active === 0 && LOSES_ORIGIN.includes(openKey)) || lostFor(openKey, src, playCuts)
    const d = { src, lost, click: token(10), lead: 1000 + ((Math.random() * 9000) | 0) }
    panelAtRef.current = performance.now()
    setPanel((p) => ({ key: openKey, d, seq: (p?.seq || 0) + 1, dock: dockRef.current }))
  }, [openKey, active, heroPanel, cutsKey]) // eslint-disable-line react-hooks/exhaustive-deps

  // The camera frames the open panel too: frame again once it has opened, even if the scroll stopped
  useEffect(() => {
    if (mode !== 'pin' || doneRef.current || lastPRef.current === null) return undefined
    const timer = setTimeout(() => {
      if (!doneRef.current) placeCamera(stageRef.current?.querySelector('.jny-graph'), lastPRef.current, heroAtRef.current)
    }, 380)
    return () => clearTimeout(timer)
  }, [panel?.key, mode])

  // Every lead the engine sends through the open node refreshes the panel (throttled)
  const onPassRef = useRef(null)
  onPassRef.current = (key, d) => {
    const open = openKeyRef.current
    if (!open || key !== (PANEL_SOURCE[open] || open)) return
    if (heroPanelRef.current && open === 'whatsapp') return // stays on the followed lead
    const now = performance.now()
    if (now - panelAtRef.current < PANEL_EVERY) return
    panelAtRef.current = now
    setPanel((p) => (p && p.key === open ? { ...p, d: PANEL_SOURCE[open] ? { ...d, lost: false } : d, seq: p.seq + 1 } : p))
  }

  function toggleCut(k) {
    if (cuts.includes(k)) setPlaySeen(true) // reconnecting once is enough to have learnt it
    setCuts((c) => (c.includes(k) ? c.filter((x) => x !== k) : [...c, k]))
  }

  // Mouse: drag from a node to the one at the other end of a cut cable to plug it back in
  function onDown(k, e) {
    if (!play || e.pointerType !== 'mouse' || e.button !== 0) return
    const targets = MAIN_WIRES.filter(([w, a, b]) => cuts.includes(w) && (a === k || b === k)).map(([, a, b]) => (a === k ? b : a))
    const stage = stageRef.current
    const box = e.currentTarget.querySelector('.jny-node-box')
    if (!targets.length || !stage || !box) return
    e.preventDefault()
    const st = stage.getBoundingClientRect()
    const nb = box.getBoundingClientRect()
    const x1 = nb.left + nb.width / 2 - st.left
    const y1 = nb.top + nb.height / 2 - st.top
    const sx = e.clientX
    const sy = e.clientY
    draggedRef.current = false
    setDragFrom({ k, targets })
    const move = (ev) => {
      if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > 4) draggedRef.current = true
      const x2 = ev.clientX - st.left
      const y2 = ev.clientY - st.top
      const d = (x2 - x1) / 2
      dragRef.current?.setAttribute('d', `M${x1} ${y1} C${x1 + d} ${y1} ${x2 - d} ${y2} ${x2} ${y2}`)
    }
    const off = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', off)
      dragOffRef.current = null
      dragRef.current?.setAttribute('d', '')
      setDragFrom(null)
    }
    function up(ev) {
      off()
      const t = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.('.jny-node')?.getAttribute('data-node')
      if (!t || !targets.includes(t)) return
      const wire = MAIN_WIRES.find(([, a, b]) => (a === k && b === t) || (a === t && b === k))?.[0]
      if (wire) { setCuts((c) => c.filter((x) => x !== wire)); setPlaySeen(true) }
    }
    dragOffRef.current = off
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', off)
  }
  useEffect(() => () => dragOffRef.current?.(), [])
  useEffect(() => { engineRef.current?.setCuts(playCuts) }, [cutsKey, live]) // eslint-disable-line react-hooks/exhaustive-deps

  const ix = {
    open: openKey,
    seen: hintSeen,
    heroRef,
    onDown,
    play: play
      ? {
        cuts,
        lost: lostNodes(cuts),
        drop: dragFrom?.targets || [],
        from: dragFrom?.k || null,
        seen: playSeen,
        dragRef,
        onToggle: toggleCut,
        onReset: () => { setCuts([]); setPlaySeen(true) },
      }
      : null,
    onEnter: (k) => { setHoverKey(k); setHintSeen(true) },
    onLeave: (k) => setHoverKey((h) => (h === k ? null : h)),
    onTap: (k, el) => {
      if (draggedRef.current) { draggedRef.current = false; return } // the end of a drag is not a tap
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
    heroRef.current?.removeAttribute('data-show')
    heroPanelRef.current = false
    setHeroPanel(false)
    const lost = r.height - el.getBoundingClientRect().height
    if (r.top < 0 && lost > 0) window.scrollTo({ top: window.scrollY - Math.min(lost, -r.top), behavior: 'instant' })
    html.style.overflowAnchor = anchor
    doneRef.current = true
    storeDone(true)
    root.current?.style.setProperty('--f0', '1')
    root.current?.style.setProperty('--f1', '1')
    root.current?.style.setProperty('--f2', '1')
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
      rootEl.style.setProperty('--f2', clamp01((p - THRESH2) / (SETTLE_AT - THRESH2)).toFixed(4))
      commit(p < THRESH1 ? 0 : p < THRESH2 ? 1 : 2)
      const graph = stageRef.current?.querySelector('.jny-graph')
      const hero = heroRef.current
      heroAtRef.current = null
      if (graph && hero) {
        heroAtRef.current = heroPoint(graph, ease(clamp01((p - HERO_FROM) / (HERO_AT - HERO_FROM))))
        if (heroAtRef.current) {
          hero.style.left = `${heroAtRef.current[0].toFixed(3)}%`
          hero.style.top = `${heroAtRef.current[1].toFixed(3)}%`
        }
        hero.toggleAttribute('data-show', p > HERO_SHOW[0] && p < HERO_SHOW[1])
        hero.toggleAttribute('data-lost', p >= HERO_AT)
      }
      const heroOpen = p >= HERO_AT && p < THRESH1
      if (heroOpen !== heroPanelRef.current) {
        heroPanelRef.current = heroOpen
        if (heroOpen) dockRef.current = 'bottom'
        setHeroPanel(heroOpen)
      }
      lastPRef.current = p
      placeCamera(graph, p, heroAtRef.current)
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
              {/* one sentence split in three: the fragment of the current state lights up and its
                  underline fills with the scroll; a fragment jumps to its state */}
              <p className="jny-sentence">
                {states.map((state, i) => (
                  <span key={i}>
                    <button
                      type="button"
                      className="jny-frag"
                      disabled={done}
                      aria-current={i === active ? 'step' : undefined}
                      data-past={i < active ? '' : undefined}
                      style={{ '--f': `var(--f${i}, 0)` }}
                      onClick={() => go(i)}
                    >
                      <span data-tina-field={tf(tina?.states?.[i], 'phrase')}>{state.phrase}</span>
                    </button>
                    {i < states.length - 1 ? ' ' : null}
                  </span>
                ))}
              </p>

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
