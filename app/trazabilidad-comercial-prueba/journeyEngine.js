// Lead flow for «El camino de una venta». Every dot is a lead born in Meta (pink) or Google (blue) that
// rides the wires JourneyGraph draws: source → Web → WhatsApp → CRM → Venta. The scroll picks the state:
// in «Hoy» (0) the lead turns gray after WhatsApp; from «Manya conecta» (1) it keeps its color up to the
// sale. Canvas 2D only (no WebGL context to spend), paused offscreen and while the tab is hidden.
// Returns null when there is no 2D context, so the section shows its static image instead.

const COLOR = { a: [255, 0, 110], b: [35, 150, 254] }
const LOST = [138, 156, 192]
const TAU = Math.PI * 2
const SPEED = 0.15 // share of the route per second
const SPAWN_EVERY = 0.17 // seconds
const MAX_LEADS = 80
const SAMPLES = 48 // points per wire

export function createJourneyEngine({ stage, canvas }) {
  let ctx = null
  try { ctx = canvas.getContext('2d') } catch { ctx = null }
  if (!ctx) return null

  let state = 0
  let raf = 0
  let last = 0
  let spawnAcc = 0
  let onScreen = true
  let w = 0
  let h = 0
  let routes = null
  let measureRaf = 0
  const leads = []

  function sample(svg, key, box) {
    const path = svg.querySelector(`[data-wire="${key}"]`)
    if (!path) return []
    const len = path.getTotalLength()
    const out = []
    for (let i = 0; i <= SAMPLES; i++) {
      const q = path.getPointAtLength((len * i) / SAMPLES)
      out.push({ x: box.ox + q.x * box.sx, y: box.oy + q.y * box.sy })
    }
    return out
  }

  // Joins the wires of one route and remembers where WhatsApp is (end of the web → WhatsApp wire)
  function build(segments) {
    const pts = []
    const ends = []
    segments.forEach((seg, i) => {
      ;(i === 0 ? seg : seg.slice(1)).forEach((p) => pts.push(p))
      ends.push(pts.length - 1)
    })
    const cum = [0]
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y))
    const total = cum[cum.length - 1] || 1
    return { pts, cum, total, lostAt: cum[ends[1]] / total }
  }

  function measure() {
    measureRaf = 0
    const r = canvas.getBoundingClientRect()
    w = r.width
    h = r.height
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.max(1, Math.round(w * dpr))
    canvas.height = Math.max(1, Math.round(h * dpr))
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    // Only the layout CSS is showing (wide row or tall column) has a box
    const svg = [...stage.querySelectorAll('svg.jny-wires')].find((s) => s.getClientRects().length > 0)
    if (!svg || !w || !h) { routes = null; return }
    const vb = svg.viewBox.baseVal
    const s = svg.getBoundingClientRect()
    const box = { sx: s.width / vb.width, sy: s.height / vb.height, ox: s.left - r.left, oy: s.top - r.top }
    const tail = ['web-wa', 'wa-crm', 'crm-sale'].map((k) => sample(svg, k, box))
    routes = {
      a: build([sample(svg, 'meta-web', box), ...tail]),
      b: build([sample(svg, 'google-web', box), ...tail]),
    }
    if (!raf) draw()
  }

  function pointAt(route, t) {
    const { cum, pts } = route
    const d = t * route.total
    let lo = 0
    let hi = cum.length - 1
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1
      if (cum[m] < d) lo = m
      else hi = m
    }
    const f = (d - cum[lo]) / ((cum[hi] - cum[lo]) || 1)
    return { x: pts[lo].x + (pts[hi].x - pts[lo].x) * f, y: pts[lo].y + (pts[hi].y - pts[lo].y) * f }
  }

  function spawn(t = 0) {
    if (leads.length >= MAX_LEADS) return
    leads.push({ src: Math.random() < 0.5 ? 'a' : 'b', t, v: SPEED * (0.8 + Math.random() * 0.45), r: 2.6 + Math.random() * 1.4 })
  }
  for (let i = 0; i < 34; i++) spawn(Math.random())

  function colorOf(lead, route) {
    const c = COLOR[lead.src]
    if (state >= 1) return c
    const k = Math.min(1, Math.max(0, (lead.t - route.lostAt) / 0.05))
    return [c[0] + (LOST[0] - c[0]) * k, c[1] + (LOST[1] - c[1]) * k, c[2] + (LOST[2] - c[2]) * k]
  }

  function draw() {
    ctx.clearRect(0, 0, w, h)
    if (!routes) return
    for (const lead of leads) {
      const route = routes[lead.src]
      const p = pointAt(route, lead.t)
      const [r, g, b] = colorOf(lead, route).map((v) => v | 0)
      const a = Math.max(0, Math.min(1, lead.t / 0.03, (1 - lead.t) / 0.04))
      ctx.fillStyle = `rgba(${r},${g},${b},${0.2 * a})`
      ctx.beginPath()
      ctx.arc(p.x, p.y, lead.r * 2.6, 0, TAU)
      ctx.fill()
      ctx.fillStyle = `rgba(${r},${g},${b},${a})`
      ctx.beginPath()
      ctx.arc(p.x, p.y, lead.r, 0, TAU)
      ctx.fill()
    }
  }

  const running = () => onScreen && !document.hidden

  function frame(now) {
    raf = 0
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0
    last = now
    spawnAcc += dt
    while (spawnAcc > SPAWN_EVERY) { spawnAcc -= SPAWN_EVERY; spawn(0) }
    for (let i = leads.length - 1; i >= 0; i--) {
      leads[i].t += leads[i].v * dt
      if (leads[i].t >= 1) leads.splice(i, 1)
    }
    draw()
    if (running()) raf = requestAnimationFrame(frame)
  }

  function start() {
    if (raf || !running()) return
    last = 0
    raf = requestAnimationFrame(frame)
  }
  function stop() {
    cancelAnimationFrame(raf)
    raf = 0
  }

  const scheduleMeasure = () => { if (!measureRaf) measureRaf = requestAnimationFrame(measure) }
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleMeasure) : null
  ro?.observe(stage)
  window.addEventListener('resize', scheduleMeasure, { passive: true })

  const io = typeof IntersectionObserver !== 'undefined'
    ? new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting
      if (onScreen) start()
      else stop()
    })
    : null
  io?.observe(stage)

  const onVisibility = () => { if (document.hidden) stop(); else start() }
  document.addEventListener('visibilitychange', onVisibility)

  measure()
  start()

  return {
    setState(next) {
      state = next
      if (!raf) draw()
    },
    destroy() {
      stop()
      cancelAnimationFrame(measureRaf)
      ro?.disconnect()
      io?.disconnect()
      window.removeEventListener('resize', scheduleMeasure)
      document.removeEventListener('visibilitychange', onVisibility)
      ctx.clearRect(0, 0, w, h)
    },
  }
}
