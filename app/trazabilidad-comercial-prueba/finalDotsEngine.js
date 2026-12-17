// Closing section: the same field of dots as the brand moment. As the section scrolls into view the
// Manya wordmark rises a little from the sea, all its letters level, and lies there while the water moves.
import { FIELD_FS, FIELD_VS, LOGO_ASPECT, clamp01, createProgram, ramp, uploadField } from './reliefEngine'

const RISEN = 0.68 // how far the letters come out of the sea (1 = fully)
const LYING = 1.13 // final tilt of the wordmark: the same as the water, so it is part of the wave (0 = facing the screen)

// word: false keeps only the sea (here the dashboard sits where the wordmark would rise).
export function createFinalDots({ section, canvas, img, word = true }) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false })
  if (!gl) return null

  let field = null, vao = null, vbo = null, count = 0
  let W = 0, H = 0, aspect = 1, size = 2, narrow = false
  let logo = { w: 1, h: 1, y: 0 }
  const offset = { x: 0, y: 0 }
  let visible = false, raf = 0, last = 0, time = 9
  let target = 0, current = null
  const aim = { x: 0, y: 0 }
  const pan = { x: 0, y: 0 }
  const finePointer = window.matchMedia('(pointer: fine)').matches

  function setup() {
    field = createProgram(gl, FIELD_VS, FIELD_FS)
    if (!field) return false
    vao = gl.createVertexArray()
    vbo = gl.createBuffer()
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    return true
  }

  function layout() {
    const r = section.getBoundingClientRect()
    if (!r.width || !r.height || gl.isContextLost()) return
    W = r.width
    H = r.height
    aspect = W / H
    narrow = W <= 720
    const dpr = Math.min(window.devicePixelRatio || 1, narrow ? 3 : 2)
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
    const unit = H / 2 // CSS px per world unit
    const w = narrow ? Math.min(W * 0.84, 420) : Math.min(W * 0.42, 780)
    logo = { w: w / unit, h: w / LOGO_ASPECT / unit, y: 0 }
    // Centre of the wordmark: right half on wide screens, below the button on phones
    const cx = narrow ? W / 2 : W * (W < 1000 ? 0.775 : 0.71)
    const cy = narrow ? H - 112 : H * 0.5
    offset.x = (cx / W) * 2 - 1
    offset.y = 1 - (cy / H) * 2
    const gapPx = narrow ? 3.8 : Math.max(5.2, w / 125)
    size = gapPx * dpr * (narrow ? Math.max(0.16, (1.65 * dpr - 1.2) / (4 * dpr)) : 0.42)
    count = uploadField(gl, vao, vbo, { img, aspect, gap: gapPx / unit, logo })
    measure()
    draw()
    wake()
  }

  function measure() {
    const r = section.getBoundingClientRect()
    target = clamp01((window.innerHeight - r.top) / Math.min(H, window.innerHeight))
    if (current === null) current = target
  }

  function draw() {
    const rise = ramp(0.35, 0.95, current)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.useProgram(field.p)
    const set = (name, v) => gl.uniform1f(field.u[name], v)
    set('uAspect', aspect)
    set('uTiltSea', 1.13)
    set('uTilt', 1.13 + (LYING - 1.13) * rise)
    set('uTime', time)
    set('uWave', 0.9)
    set('uRise', narrow || !word ? 0 : 0.55 * rise * RISEN) // on phones the word is too small to read: only the sea
    set('uStagger', 0)
    set('uRide', 1)
    set('uTrace', 0)
    set('uLift', logo.h * 0.09)
    set('uLogoHalf', logo.w / 2)
    set('uSize', size)
    set('uSea', ramp(0.05, 0.6, current) * (1 - 0.4 * rise))
    set('uLogo', narrow ? 1.35 : 1.05)
    set('uText', 1)
    set('uNarrow', narrow ? 1 : 0)
    gl.uniform2f(field.u.uPan, pan.x, pan.y)
    gl.uniform2f(field.u.uOffset, offset.x, offset.y)
    gl.uniform2f(field.u.uViewport, W, H)
    gl.bindVertexArray(vao)
    gl.drawArrays(gl.POINTS, 0, count)
    gl.bindVertexArray(null)
  }

  function frame(now) {
    raf = 0
    if (!visible || document.hidden || !count) return
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016
    last = now
    current += (target - current) * (1 - Math.exp(-dt * 5))
    const drift = 1 - Math.exp(-dt * 1.8)
    pan.x += (aim.x - pan.x) * drift
    pan.y += (aim.y - pan.y) * drift
    time += dt
    draw()
    raf = requestAnimationFrame(frame)
  }
  function wake() {
    if (visible && !raf && !document.hidden) { last = 0; raf = requestAnimationFrame(frame) }
  }

  const onScroll = () => { if (visible) measure() }
  const onPointer = (e) => {
    if (!visible) return
    aim.x = (0.5 - e.clientX / window.innerWidth) * 0.16
    aim.y = (e.clientY / window.innerHeight - 0.5) * 0.08
  }
  const onLost = (e) => { e.preventDefault(); count = 0; section.removeAttribute('data-dots') }
  const onRestored = () => { if (setup()) { layout(); section.setAttribute('data-dots', '') } }

  if (!setup()) return null
  layout()
  section.setAttribute('data-dots', '')

  const ro = new ResizeObserver(() => {
    const r = section.getBoundingClientRect()
    if (Math.abs(r.width - W) > 0.5 || Math.abs(r.height - H) > 0.5) layout()
  })
  ro.observe(section)
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting
    if (visible) { measure(); wake() }
  })
  io.observe(section)
  window.addEventListener('scroll', onScroll, { passive: true })
  if (finePointer) window.addEventListener('pointermove', onPointer, { passive: true })
  document.addEventListener('visibilitychange', wake)
  canvas.addEventListener('webglcontextlost', onLost)
  canvas.addEventListener('webglcontextrestored', onRestored)

  return {
    destroy() {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('pointermove', onPointer)
      document.removeEventListener('visibilitychange', wake)
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
      gl.deleteBuffer(vbo)
      gl.deleteVertexArray(vao)
      gl.deleteProgram(field.p)
      section.removeAttribute('data-dots')
    },
  }
}
