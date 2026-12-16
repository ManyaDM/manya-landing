// Particle flow for the "El camino de una venta" section. Every dot is a lead born in Meta or Google
// and walks through Web → WhatsApp → CRM → Venta. Scroll chooses the state: in "Hoy" (0) dots turn gray
// at WhatsApp; in "Con trazabilidad" (2) they keep their source color to the sale. One WebGL context at
// most, a canvas 2D fallback when WebGL is unavailable, and null when neither context can be created so
// the section keeps its static state-3 image. Rendering pauses offscreen and while the tab is hidden.

const META = [1, 0, 0.431] // #FF006E
const GOOGLE = [0.137, 0.588, 0.996] // #2396FE
const LOST = [0.54, 0.61, 0.753] // #8a9cc0
const FLOW_KEYS = ['web', 'whatsapp', 'crm', 'sale']
const TAU = Math.PI * 2

const clamp01 = (v) => Math.min(1, Math.max(0, v))
const mix = (a, b, t) => a + (b - a) * t
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

function makeShader(gl, type, src) {
  const s = gl.createShader(type)
  gl.shaderSource(s, src)
  gl.compileShader(s)
  return s
}

function createWebGL(canvas) {
  let gl = null
  try {
    gl = canvas.getContext('webgl', {
      alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, powerPreference: 'low-power',
    })
  } catch { gl = null }
  if (!gl) return null

  const vs = makeShader(gl, gl.VERTEX_SHADER, `
    attribute vec2 aPos;
    attribute float aSize;
    attribute vec4 aColor;
    uniform vec2 uRes;
    varying vec4 vColor;
    void main() {
      vec2 p = aPos / uRes;
      gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
      gl_PointSize = aSize;
      vColor = aColor;
    }
  `)
  const fs = makeShader(gl, gl.FRAGMENT_SHADER, `
    precision mediump float;
    varying vec4 vColor;
    void main() {
      float d = length(gl_PointCoord - vec2(0.5));
      float a = smoothstep(0.5, 0.24, d);
      if (a < 0.01) discard;
      gl_FragColor = vec4(vColor.rgb, vColor.a * a);
    }
  `)
  const prog = gl.createProgram()
  gl.attachShader(prog, vs)
  gl.attachShader(prog, fs)
  gl.linkProgram(prog)
  gl.deleteShader(vs)
  gl.deleteShader(fs)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null

  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  const aPos = gl.getAttribLocation(prog, 'aPos')
  const aSize = gl.getAttribLocation(prog, 'aSize')
  const aColor = gl.getAttribLocation(prog, 'aColor')
  const uRes = gl.getUniformLocation(prog, 'uRes')
  const stride = 7 * 4
  gl.enableVertexAttribArray(aPos)
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, stride, 0)
  gl.enableVertexAttribArray(aSize)
  gl.vertexAttribPointer(aSize, 1, gl.FLOAT, false, stride, 8)
  gl.enableVertexAttribArray(aColor)
  gl.vertexAttribPointer(aColor, 4, gl.FLOAT, false, stride, 12)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
  gl.disable(gl.DEPTH_TEST)

  return {
    kind: 'webgl',
    resize(w, h, dpr) {
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.useProgram(prog)
      gl.uniform2f(uRes, w, h)
    },
    draw(data, count) {
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.useProgram(prog)
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * 7), gl.DYNAMIC_DRAW)
      gl.drawArrays(gl.POINTS, 0, count)
    },
    destroy() {
      gl.deleteBuffer(buf)
      gl.deleteProgram(prog)
      try { gl.getExtension('WEBGL_lose_context')?.loseContext() } catch { /* already gone */ }
    },
  }
}

function create2D(canvas) {
  let ctx = null
  try { ctx = canvas.getContext('2d', { alpha: true }) } catch { ctx = null }
  if (!ctx) return null
  let dpr = 1
  return {
    kind: '2d',
    resize(w, h, nextDpr) {
      dpr = nextDpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    },
    draw(data, count) {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      for (let i = 0; i < count; i++) {
        const o = i * 7
        const x = data[o], y = data[o + 1], size = data[o + 2]
        const r = Math.round(data[o + 3] * 255)
        const g = Math.round(data[o + 4] * 255)
        const b = Math.round(data[o + 5] * 255)
        const a = data[o + 6]
        if (a <= 0.01) continue
        ctx.fillStyle = `rgba(${r},${g},${b},${a})`
        ctx.beginPath()
        ctx.arc(x, y, size * 0.5, 0, TAU)
        ctx.fill()
      }
    },
    destroy() {},
  }
}

function buildPaths(stage) {
  const sr = stage.getBoundingClientRect()
  if (sr.width < 20 || sr.height < 20) return null
  const center = (el) => {
    const r = el.getBoundingClientRect()
    return { x: r.left - sr.left + r.width / 2, y: r.top - sr.top + r.height / 2 }
  }
  const nodes = FLOW_KEYS.map((key) => {
    const el = stage.querySelector(`[data-node="${key}"]`)
    return el ? center(el) : null
  })
  if (nodes.some((n) => !n)) return null
  const paths = ['meta', 'google'].map((key, index) => {
    const el = stage.querySelector(`[data-src="${key}"]`)
    const origin = el ? center(el) : { x: 26, y: sr.height * (index ? 0.66 : 0.34) }
    const pts = [origin, ...nodes]
    const cum = [0]
    for (let i = 0; i < pts.length - 1; i++) {
      cum.push(cum[i] + Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y))
    }
    const total = cum[cum.length - 1] || 1
    return { pts, cum, total, whatsAt: cum[2] / total }
  })
  return { paths, width: sr.width, height: sr.height }
}

function samplePath(path, t, lane) {
  const dist = t * path.total
  let i = 0
  while (i < path.cum.length - 2 && dist > path.cum[i + 1]) i++
  const segLen = path.cum[i + 1] - path.cum[i] || 1
  const f = clamp01((dist - path.cum[i]) / segLen)
  const a = path.pts[i]
  const b = path.pts[i + 1]
  const dx = b.x - a.x
  const dy = b.y - a.y
  const nx = segLen ? -dy / segLen : 0
  const ny = segLen ? dx / segLen : 0
  return { x: a.x + dx * f + nx * lane, y: a.y + dy * f + ny * lane }
}

function buildParticles(narrow) {
  let seed = 1337
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
  const count = narrow ? 58 : 96
  return Array.from({ length: count }, (_, i) => ({
    source: i % 2, // alternate: one dot from Meta, one from Google
    phase: rand(),
    speed: 0.082 + rand() * 0.062,
    lane: (rand() - 0.5) * (narrow ? 13 : 22),
    size: (narrow ? 3.1 : 3.6) + rand() * 2.1,
  }))
}

export function createJourneyEngine({ stage, canvas, onFail }) {
  let renderer = null
  try {
    const glRenderer = createWebGL(canvas)
    renderer = glRenderer || create2D(canvas)
  } catch { renderer = null }
  if (!renderer) return null

  let alive = true
  let visible = false
  let raf = 0
  let last = 0
  let time = 0
  let stateIndex = 0
  let W = 0
  let H = 0
  let dpr = 1
  let narrow = false
  let paths = null
  let particles = null
  let data = null
  let count = 0

  function resize() {
    const sr = stage.getBoundingClientRect()
    if (!sr.width || !sr.height) return false
    W = sr.width
    H = sr.height
    const nextNarrow = W < 620
    if (!particles || nextNarrow !== narrow) {
      narrow = nextNarrow
      particles = buildParticles(narrow)
      data = new Float32Array(particles.length * 7)
    }
    dpr = Math.min(window.devicePixelRatio || 1, narrow ? 2.5 : 2)
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
    renderer.resize(W, H, dpr)
    paths = buildPaths(stage)
    return true
  }

  function renderFrame() {
    if (!paths || !particles) return
    count = particles.length
    const sizeScale = renderer.kind === 'webgl' ? dpr : 1
    for (let i = 0; i < count; i++) {
      const p = particles[i]
      const path = paths.paths[p.source]
      const t = (p.phase + time * p.speed) % 1
      const pos = samplePath(path, t, p.lane)
      const base = p.source === 0 ? META : GOOGLE
      const lost = stateIndex >= 2 ? 0 : smooth(path.whatsAt - 0.01, path.whatsAt + 0.07, t)
      const alpha = smooth(0, 0.035, t) * (1 - smooth(0.965, 1, t)) * (stateIndex === 1 ? 0.82 : 0.95)
      const o = i * 7
      data[o] = pos.x
      data[o + 1] = pos.y
      data[o + 2] = p.size * sizeScale
      data[o + 3] = mix(base[0], LOST[0], lost)
      data[o + 4] = mix(base[1], LOST[1], lost)
      data[o + 5] = mix(base[2], LOST[2], lost)
      data[o + 6] = alpha
    }
    renderer.draw(data, count)
  }

  function frame(now) {
    raf = 0
    if (!alive || !visible || document.hidden) return
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016
    last = now
    time += dt
    renderFrame()
    raf = requestAnimationFrame(frame)
  }

  function wake() {
    if (!alive || !visible || document.hidden || raf) return
    last = 0
    raf = requestAnimationFrame(frame)
  }

  function stop() {
    if (raf) cancelAnimationFrame(raf)
    raf = 0
  }

  const onVisibility = () => {
    if (document.hidden) stop()
    else wake()
  }

  const onLost = (event) => {
    event.preventDefault()
    alive = false
    stop()
    if (typeof onFail === 'function') onFail()
  }

  const ro = new ResizeObserver(() => {
    if (!alive) return
    if (resize()) {
      if (!raf) renderFrame()
      wake()
    }
  })
  ro.observe(stage)
  const io = new IntersectionObserver(([entry]) => {
    visible = !!entry.isIntersecting
    if (!visible) stop()
    else {
      if (!raf) renderFrame()
      wake()
    }
  })
  io.observe(stage)
  document.addEventListener('visibilitychange', onVisibility)
  if (renderer.kind === 'webgl') canvas.addEventListener('webglcontextlost', onLost)

  if (resize()) renderFrame()
  wake()
  if (document.fonts?.ready) document.fonts.ready.then(() => { if (alive && resize()) { if (!raf) renderFrame(); wake() } }).catch(() => {})
  const onLoad = () => { if (alive && resize()) { if (!raf) renderFrame(); wake() } }
  window.addEventListener('load', onLoad, { once: true })

  return {
    setState(next) {
      stateIndex = Math.min(2, Math.max(0, next))
      if (!raf && visible && !document.hidden) renderFrame()
    },
    destroy() {
      alive = false
      stop()
      ro.disconnect()
      io.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('load', onLoad)
      if (renderer.kind === 'webgl') canvas.removeEventListener('webglcontextlost', onLost)
      renderer.destroy()
    },
  }
}
