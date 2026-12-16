// Lead flow for «El camino de una venta». Every dot is a lead born in Meta (pink) or Google (blue) that
// rides the wires JourneyGraph draws: source → Web → WhatsApp → CRM → Venta. The scroll picks the state:
// in «Hoy» (0) the lead loses its color at WhatsApp (a pink burst and a «?» float up); from «Manya
// conecta» (1) it keeps its color up to the sale. Entering «Manya conecta» sends one bright pulse per
// route, like an n8n execution. Each lead lights the node it passes; in «Con trazabilidad» (2) every
// sale adds to its campaign bar (--fa / --fb on the stage) with a «+1». In «Pruébalo» (setCuts) a cut
// wire takes the origin away from the leads that cross its middle, so only attributed sales are counted.
// Canvas 2D only (no WebGL context to spend), paused offscreen and while the tab is hidden.
// Returns null when there is no 2D context, so the section shows its static image instead.

const COLOR = { a: [255, 0, 110], b: [35, 150, 254] }
const LOST = [138, 156, 192]
const TAU = Math.PI * 2
const SPEED = 0.15 // share of the route per second
const PULSE_SPEED = 1.05 // the connection pulse crosses the route in about a second
const SPAWN_EVERY = 0.17 // seconds
// Campaña A brings more sales than B (3 of every 5 leads), so its bar always leads
const MIX = ['a', 'a', 'b', 'a', 'b']
const MAX_LEADS = 80
const SAMPLES = 48 // points per wire
const NODE_KEYS = ['web', 'whatsapp', 'crm', 'sale'] // node at the end of each wire after the source
const ROUTE_WIRES = { a: ['meta-web', 'web-wa', 'wa-crm', 'crm-sale'], b: ['google-web', 'web-wa', 'wa-crm', 'crm-sale'] }
const BAR_FULL = 16 // sales that fill a campaign bar
const HIT_GAP = 160 // ms between two highlights of the same node
const QUESTION_GAP = 0.9 // s between two «?» at WhatsApp
const PLUS_GAP = 0.32 // s between two «+1» at the sale

// onPass(nodeKey, { src, lost, click, lead }) reports every lead that goes through a node (data panel)
const TOKEN = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
const token = (n) => Array.from({ length: n }, () => TOKEN[(Math.random() * TOKEN.length) | 0]).join('')

export function createJourneyEngine({ stage, canvas, onPass }) {
  let ctx = null
  try { ctx = canvas.getContext('2d') } catch { ctx = null }
  if (!ctx) return null

  let state = 0
  let raf = 0
  let last = 0
  let spawnAcc = 0
  let questionAcc = QUESTION_GAP
  let plusAcc = PLUS_GAP
  let onScreen = true
  let w = 0
  let h = 0
  let routes = null
  let measureRaf = 0
  let font = 'sans-serif'
  const leads = []
  const effects = [] // bursts, «?» and «+1» drawn on the canvas
  const sales = { a: 0, b: 0 }
  let mixAt = 0
  let cuts = []

  const boxes = {}
  for (const key of ['meta', 'google', ...NODE_KEYS]) boxes[key] = stage.querySelector(`.jny-node-${key} .jny-node-box`)
  const hitAt = {}
  const hitTimers = {}

  // Lights a node for a moment with the color of the lead that just went through it
  function hit(key, tone) {
    const el = boxes[key]
    const now = performance.now()
    if (!el || now - (hitAt[key] || 0) < HIT_GAP) return
    hitAt[key] = now
    el.setAttribute('data-hit', tone)
    clearTimeout(hitTimers[key])
    hitTimers[key] = setTimeout(() => el.removeAttribute('data-hit'), 260)
  }

  function setBars() {
    stage.style.setProperty('--fa', Math.min(1, sales.a / BAR_FULL).toFixed(3))
    // B never passes A: lead speeds vary, so the arrival order alone does not guarantee it
    // (with a cut cable each bar shows only what still arrives with its campaign)
    const b = cuts.length ? sales.b : Math.min(sales.b, sales.a * 0.7)
    stage.style.setProperty('--fb', Math.min(1, b / BAR_FULL).toFixed(3))
  }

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

  // Joins the wires of one route and remembers where each node sits on it (share of the route)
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
    const marks = ends.map((e) => cum[e] / total)
    return { pts, cum, total, marks, cutAt: null }
  }

  // Middle of the first cut wire of each route (share of the route), null when the route is whole
  function applyCuts() {
    if (!routes) return
    for (const src of ['a', 'b']) {
      const route = routes[src]
      const i = ROUTE_WIRES[src].findIndex((k) => cuts.includes(k))
      route.cutAt = i < 0 ? null : ((i === 0 ? 0 : route.marks[i - 1]) + route.marks[i]) / 2
    }
  }

  // Where a lead loses its origin: at WhatsApp in «Hoy», at the middle of a cut wire, or never
  function lostPoint(lead, route) {
    if (lead.pulse) return null
    let at = route.cutAt
    if (state === 0) at = at === null ? route.marks[1] : Math.min(at, route.marks[1])
    return at
  }

  // Layout sizes, not screen rects: the camera scales the whole graph (canvas, wires and nodes together),
  // so the canvas keeps drawing in its own untransformed pixels. Canvas and wires both fill the graph.
  function measure() {
    measureRaf = 0
    w = canvas.clientWidth
    h = canvas.clientHeight
    // extra resolution so the leads stay sharp while the camera zooms in
    const dpr = Math.min(3, (window.devicePixelRatio || 1) * 1.5)
    canvas.width = Math.max(1, Math.round(w * dpr))
    canvas.height = Math.max(1, Math.round(h * dpr))
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    font = getComputedStyle(stage).fontFamily || font
    // Only the layout CSS is showing (wide row or tall column) has a box
    const svg = [...stage.querySelectorAll('svg.jny-wires')].find((el) => el.getClientRects().length > 0)
    if (!svg || !w || !h) { routes = null; return }
    const vb = svg.viewBox.baseVal
    const box = { sx: w / vb.width, sy: h / vb.height, ox: 0, oy: 0 }
    const tail = ['web-wa', 'wa-crm', 'crm-sale'].map((k) => sample(svg, k, box))
    routes = {
      a: build([sample(svg, 'meta-web', box), ...tail]),
      b: build([sample(svg, 'google-web', box), ...tail]),
    }
    applyCuts()
    effects.length = 0
    if (!raf) draw()
  }

  function pointAt(route, t) {
    const { cum, pts } = route
    const d = Math.min(1, Math.max(0, t)) * route.total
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

  function spawn(t = 0, src) {
    if (leads.length >= MAX_LEADS) return
    const lead = { src: src || MIX[mixAt++ % MIX.length], t, v: SPEED * (0.8 + Math.random() * 0.45), r: 2.6 + Math.random() * 1.4, next: 0, click: token(10), lead: 1000 + ((Math.random() * 9000) | 0) }
    if (routes) lead.next = routes[lead.src].marks.findIndex((m) => m > t)
    if (lead.next < 0) lead.next = NODE_KEYS.length
    leads.push(lead)
    if (t === 0) {
      const key = lead.src === 'a' ? 'meta' : 'google'
      hit(key, lead.src)
      onPass?.(key, { src: lead.src, lost: false, click: lead.click, lead: lead.lead })
    }
  }
  for (let i = 0; i < 34; i++) spawn(Math.random())

  // One bright lead per route that lights every node on its way (entering «Manya conecta»)
  function pulse() {
    for (const src of ['a', 'b']) leads.push({ src, t: 0, v: PULSE_SPEED, r: 4.2, next: 0, pulse: true })
    hit('meta', 'a')
    hit('google', 'b')
  }

  // The lead reaches the node at the end of wire i
  function arrive(lead, i, route) {
    const key = NODE_KEYS[i]
    const at = lostPoint(lead, route)
    const lost = at !== null && route.marks[i] >= at - 1e-6
    hit(key, lost ? 'lost' : lead.src)
    if (!lead.pulse) onPass?.(key, { src: lead.src, lost, click: lead.click, lead: lead.lead })
    const p = pointAt(route, route.marks[i])
    if (key === 'whatsapp' && lost && state === 0) {
      effects.push({ kind: 'burst', x: p.x, y: p.y, age: 0, life: 0.6 })
      if (questionAcc >= QUESTION_GAP) {
        questionAcc = 0
        effects.push({ kind: 'question', x: p.x + (Math.random() - 0.5) * 18, y: p.y, age: 0, life: 1.1 })
      }
    }
    // Counting stops once a bar is full, so the other one keeps its shorter share
    if (key === 'sale' && state === 2 && !lead.pulse && !lost && Math.max(sales.a, sales.b) < BAR_FULL) {
      sales[lead.src] += 1
      setBars()
      if (plusAcc >= PLUS_GAP) {
        plusAcc = 0
        effects.push({ kind: 'plus', src: lead.src, x: p.x + (Math.random() - 0.5) * 14, y: p.y, age: 0, life: 0.9 })
      }
    }
  }

  function colorOf(lead, route) {
    const c = COLOR[lead.src]
    const at = lostPoint(lead, route)
    if (at === null) return c
    const k = Math.min(1, Math.max(0, (lead.t - at) / 0.05))
    return [c[0] + (LOST[0] - c[0]) * k, c[1] + (LOST[1] - c[1]) * k, c[2] + (LOST[2] - c[2]) * k]
  }

  function drawEffects() {
    for (const e of effects) {
      const k = e.age / e.life
      const fade = 1 - k
      if (e.kind === 'burst') {
        ctx.strokeStyle = `rgba(255,0,110,${0.7 * fade})`
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(e.x, e.y, 6 + k * 22, 0, TAU)
        ctx.stroke()
      } else {
        const rise = e.kind === 'question' ? 34 : 26
        const x = e.kind === 'plus' ? e.x + 22 : e.x
        const y = e.y - 30 - k * rise
        const alpha = Math.min(1, fade * 1.6)
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        if (e.kind === 'question') {
          ctx.fillStyle = `rgba(255,0,110,${alpha})`
          ctx.beginPath()
          ctx.arc(x, y, 10, 0, TAU)
          ctx.fill()
          ctx.font = `800 13px ${font}`
          ctx.fillStyle = `rgba(255,255,255,${alpha})`
          ctx.fillText('?', x, y + 0.5)
        } else {
          const [r, g, b] = COLOR[e.src]
          ctx.font = `800 13px ${font}`
          ctx.fillStyle = `rgba(${r},${g},${b},${alpha})`
          ctx.fillText('+1', x, y)
        }
      }
    }
  }

  function draw() {
    ctx.clearRect(0, 0, w, h)
    if (!routes) return
    for (const lead of leads) {
      const route = routes[lead.src]
      const p = pointAt(route, lead.t)
      const [r, g, b] = colorOf(lead, route).map((v) => v | 0)
      const a = lead.pulse ? 1 : Math.max(0, Math.min(1, lead.t / 0.03, (1 - lead.t) / 0.04))
      ctx.fillStyle = `rgba(${r},${g},${b},${(lead.pulse ? 0.32 : 0.2) * a})`
      ctx.beginPath()
      ctx.arc(p.x, p.y, lead.r * (lead.pulse ? 3.6 : 2.6), 0, TAU)
      ctx.fill()
      ctx.fillStyle = lead.pulse ? '#fff' : `rgba(${r},${g},${b},${a})`
      ctx.beginPath()
      ctx.arc(p.x, p.y, lead.r, 0, TAU)
      ctx.fill()
    }
    drawEffects()
  }

  const running = () => onScreen && !document.hidden

  function frame(now) {
    raf = 0
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0
    last = now
    spawnAcc += dt
    questionAcc += dt
    plusAcc += dt
    while (spawnAcc > SPAWN_EVERY) { spawnAcc -= SPAWN_EVERY; spawn(0) }
    for (let i = leads.length - 1; i >= 0; i--) {
      const lead = leads[i]
      lead.t += lead.v * dt
      if (routes) {
        const route = routes[lead.src]
        // crossing a cut cable: the origin breaks right there
        if (!lead.pulse && route.cutAt !== null && !lead.cut && lead.t >= route.cutAt) {
          lead.cut = true
          const p = pointAt(route, route.cutAt)
          effects.push({ kind: 'burst', x: p.x, y: p.y, age: 0, life: 0.6 })
          if (questionAcc >= QUESTION_GAP) {
            questionAcc = 0
            effects.push({ kind: 'question', x: p.x + (Math.random() - 0.5) * 18, y: p.y, age: 0, life: 1.1 })
          }
        }
        while (lead.next < NODE_KEYS.length && lead.t >= route.marks[lead.next]) {
          arrive(lead, lead.next, route)
          lead.next += 1
        }
      }
      if (lead.t >= 1) leads.splice(i, 1)
    }
    for (let i = effects.length - 1; i >= 0; i--) {
      effects[i].age += dt
      if (effects[i].age >= effects[i].life) effects.splice(i, 1)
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
  leads.forEach((lead) => {
    if (!routes) return
    const i = routes[lead.src].marks.findIndex((m) => m > lead.t)
    lead.next = i < 0 ? NODE_KEYS.length : i
  })
  stage.setAttribute('data-engine', '')
  setBars()
  start()

  return {
    setState(next) {
      const prev = state
      if (next === prev) return
      state = next
      if (prev === 0 && next >= 1 && running()) pulse()
      // The bars start empty each time the story reaches «Con trazabilidad» and fill with the sales
      if (next === 2) { sales.a = 0; sales.b = 0; setBars() }
      if (!raf) draw()
    },
    // «Pruébalo»: the wires the reader cut. Leads already past a cut lose their origin at once; the bars
    // count again from zero, and reconnecting sends the connection pulse through the flow.
    setCuts(next) {
      const list = [...(next || [])]
      if (list.length === cuts.length && list.every((k) => cuts.includes(k))) return
      const joined = cuts.some((k) => !list.includes(k))
      cuts = list
      applyCuts()
      for (const lead of leads) {
        const route = routes?.[lead.src]
        lead.cut = !!route && route.cutAt !== null && lead.t >= route.cutAt
      }
      sales.a = 0
      sales.b = 0
      setBars()
      if (joined && running()) pulse()
      if (!raf) draw()
    },
    destroy() {
      stop()
      cancelAnimationFrame(measureRaf)
      Object.values(hitTimers).forEach(clearTimeout)
      Object.values(boxes).forEach((el) => el?.removeAttribute('data-hit'))
      stage.removeAttribute('data-engine')
      stage.style.removeProperty('--fa')
      stage.style.removeProperty('--fb')
      ro?.disconnect()
      io?.disconnect()
      window.removeEventListener('resize', scheduleMeasure)
      document.removeEventListener('visibilitychange', onVisibility)
      ctx.clearRect(0, 0, w, h)
    },
  }
}
