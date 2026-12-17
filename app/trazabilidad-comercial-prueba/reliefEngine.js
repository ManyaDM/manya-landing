// WebGL2 engine for the brand moment (ported from Desarrollo Web): one single field of dots. The sea and the Manya wordmark are
// the same grid, so the letters rise out of the very dots that make the waves. Scroll drives the
// story (sea, wordmark, cursors building the page, finished page); time only moves the water and can be
// stops when it leaves the screen. The page is real HTML: the engine moves the logo and the cursors, and reveals each part.

export const LOGO_ASPECT = 3 // 120 × 40
const CAMERA = 3 // camera distance; at z = 0 the viewport is 2 units tall
const FAR = 4.2 // how far the sea reaches behind the logo plane

// The cursors' script, in scroll progress: [cursor, part, action, from, to]
//   drag: takes the logo to the header · draw: pulls the selection box and the part appears inside it
//   fill: the drawn part gets its final colour
const SCRIPT = [
  [0, 'logo', 'drag', 0.40, 0.52],
  [0, 'title', 'draw', 0.53, 0.60],
  [0, 'title', 'fill', 0.66, 0.74],
  [1, 'menu', 'draw', 0.30, 0.37],
  [1, 'sub', 'draw', 0.47, 0.52],
  [1, 'cta', 'draw', 0.54, 0.585],
  [1, 'sub', 'fill', 0.70, 0.73],
  [1, 'cta', 'fill', 0.76, 0.79],
  [2, 'card0', 'draw', 0.28, 0.34],
  [2, 'card1', 'draw', 0.365, 0.425],
  [2, 'card2', 'draw', 0.45, 0.51],
  [2, 'card2', 'fill', 0.68, 0.715],
  [2, 'card1', 'fill', 0.735, 0.77],
  [2, 'card0', 'fill', 0.79, 0.825],
  [2, 'visual', 'draw', 0.54, 0.62],
  [0, 'visual', 'fill', 0.77, 0.82],
]
const PAD = 6 // space between a part and its selection box
const EXIT = [0.84, 0.87] // the cursors leave; the rest of the track is the finished page

export const clamp01 = (v) => Math.min(1, Math.max(0, v))
export const ramp = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const mix = (a, b, t) => a + (b - a) * t

export const FIELD_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
layout(location = 1) in vec4 aRelief; // height, slope x, slope y, coverage
layout(location = 2) in float aSea; // 1 = part of the sea, 0 = only exists in the wordmark
uniform float uAspect, uTilt, uTiltSea, uTime, uWave, uRise, uTrace, uLift, uLogoHalf, uSize, uSea, uText, uNarrow, uLogo;
uniform vec2 uPan;
uniform vec2 uOffset; // moves the whole scene, in clip space
uniform float uRide; // 1 = the wordmark rides the swell with the sea, 0 = it stays still
uniform float uStagger; // 0.45 = the letters rise one after another, 0 = all at once and level
uniform vec2 uViewport; // pin size in CSS px
uniform vec4 uPanel, uBar; // x, y, w, h in CSS px, top-left origin
uniform float uRadius, uBand, uLens; // chart glass: radius, refraction band, 0 = no glass
uniform float uBarRadius, uBarBand, uBarLens; // bottom card bar
out vec4 vColor;
out float vSize;

// Signed distance to a rounded rectangle; negative inside. The curvature lives only near this edge.
float roundedBox(vec2 p, vec4 r, float radius) {
  vec2 q = abs(p - (r.xy + r.zw * 0.5)) - (r.zw * 0.5 - radius);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}

// How far a dot at depth -s moves towards the rim: depth t becomes t^2.4 inside the band,
// stopping a few px short so that no dot is cut by the rim
vec2 squeeze(vec2 p, vec4 r, float radius, float band, float s) {
  float t = clamp(-s / max(band, 1.0), 0.0, 1.0);
  vec2 n = vec2(
    roundedBox(p + vec2(1.0, 0.0), r, radius) - roundedBox(p - vec2(1.0, 0.0), r, radius),
    roundedBox(p + vec2(0.0, 1.0), r, radius) - roundedBox(p - vec2(0.0, 1.0), r, radius));
  return n / max(length(n), 1e-3) * (band * (t - pow(t, 2.4)) - 4.0 * (1.0 - t));
}

// Swells with fixed headings. Each one travels at its own pace (long waves are faster, as in water)
// and gathers the dots towards its crest, so the sea rolls forward instead of spinning.
void swell(vec2 p, vec2 dir, float len, float amp, float lag, inout vec3 move, inout vec2 slope) {
  float k = 6.2832 / len;
  float f = dot(p, dir) * k - uTime * 0.62 * sqrt(k) + lag;
  move += vec3(dir * cos(f) * amp * 0.75, sin(f) * amp);
  slope += dir * cos(f) * amp * k;
}

void main() {
  vec3 move = vec3(0.0);
  vec2 slope = vec2(0.0);
  swell(aPos, vec2(0.32, -0.947), 2.9, 0.170, 0.0, move, slope);
  swell(aPos, vec2(-0.56, -0.828), 2.1, 0.075, 1.9, move, slope);
  swell(aPos, vec2(0.86, -0.51), 1.35, 0.022, 4.0, move, slope);
  // Sets: the swell grows and fades slowly across the water
  float sets = 0.82 + 0.3 * sin(dot(aPos, vec2(0.55, 0.4)) - uTime * 0.16);
  float amp = uWave * sets;
  float crest = clamp(move.z / 0.46 + 0.5, 0.0, 1.0);
  move *= amp;
  slope *= amp;

  // The wordmark rises from left to right out of the same dots
  float along = clamp(aPos.x / uLogoHalf * 0.5 + 0.5, 0.0, 1.0);
  float at = along * uStagger;
  float rise = smoothstep(at, at + 0.55, uRise);
  // Its dots go out in the same direction, each letter once its outline is drawn
  float gone = along * 0.64 + 0.14;
  float logo = aRelief.w * rise * (1.0 - smoothstep(gone, gone + 0.22, uTrace));
  vec3 pos = vec3(aPos, 0.0) + move * (1.0 - logo * (uStagger > 0.0 ? 0.85 : 1.0) * (1.0 - uRide));
  pos.z += aRelief.x * rise * uLift;

  float tilt = mix(uTiltSea, uTilt, logo);
  float c = cos(tilt), s = sin(tilt);
  float y = pos.y * c + pos.z * s;
  float z = pos.z * c - pos.y * s;
  float w = max((${CAMERA.toFixed(1)} - z) / ${CAMERA.toFixed(1)}, 0.05);
  gl_Position = vec4(pos.x / uAspect, y, 0.0, w);
  // Parallax grows with depth; the logo plane (w = 1) never moves
  gl_Position.xy += uPan * (w - 1.0) * w + uOffset * w;
  vec2 ndc = gl_Position.xy / w;

  // Liquid-glass edge: the centre is clean and, in a band along the rounded rim, the dots are squeezed
  // outwards as the curved edge of a lens does. They pile up against the rim and never cross it.
  vec2 px = vec2((ndc.x * 0.5 + 0.5) * uViewport.x, (0.5 - ndc.y * 0.5) * uViewport.y);
  vec2 c1 = uPanel.xy + uPanel.zw * 0.5;
  float s1 = roundedBox(px, uPanel, uRadius);
  float s2 = roundedBox(px, uBar, uBarRadius);
  float in1 = 1.0 - smoothstep(0.0, 1.0, s1);
  float in2 = 1.0 - smoothstep(0.0, 1.0, s2);
  float band1 = in1 * (1.0 - smoothstep(0.0, uBand, max(-s1, 0.0)));
  float band2 = in2 * (1.0 - smoothstep(0.0, uBarBand, max(-s2, 0.0)));
  float l1 = in1 * uLens;
  float l2 = in2 * uBarLens;
  float panelMask = clamp(l1 + l2, 0.0, 1.0);
  float edge = clamp(band1 * uLens + band2 * uBarLens, 0.0, 1.0);
  vec2 dir1 = normalize(px - c1 + vec2(1e-4));
  vec2 shift = squeeze(px, uPanel, uRadius, uBand, s1) * l1 + squeeze(px, uBar, uBarRadius, uBarBand, s2) * l2;
  ndc.x += shift.x / uViewport.x * 2.0;
  ndc.y -= shift.y / uViewport.y * 2.0;
  gl_Position.xy = ndc * w;

  // Dots lie on the water: thinner when seen edge-on, hidden on the far side of a crest
  vec3 n = normalize(vec3(-slope, 1.0));
  n = vec3(n.x, n.y * c + n.z * s, n.z * c - n.y * s);
  vec3 view = normalize(vec3(-pos.x, -y, ${CAMERA.toFixed(1)} - z));
  float facing = dot(n, view);
  float seen = mix(smoothstep(-0.02, 0.12, facing), 1.0, logo);

  float swellSize = mix(1.0, mix(0.5, 1.55, crest), clamp(uWave * 1.6, 0.0, 1.0));
  float size = uSize * mix(swellSize * mix(0.72, 1.0, clamp(facing * 1.6, 0.0, 1.0)), uLogo, logo) / w;

  vec3 low = vec3(0.10, 0.27, 0.56);
  vec3 blue = vec3(0.137, 0.588, 0.996);
  vec3 ice = vec3(0.561, 0.816, 1.0);
  vec3 sea = mix(mix(low, blue, smoothstep(0.1, 0.6, crest)), ice, smoothstep(0.6, 1.0, crest) * 0.8);
  sea = mix(sea, vec3(1.0), pow(1.0 - clamp(facing, 0.0, 1.0), 5.0) * 0.7);
  float light = clamp(0.74 + dot(aRelief.yz, vec2(-0.75, 0.75)), 0.3, 1.0);
  vec3 ink = mix(blue, vec3(1.0), light);

  float far = 1.0 - smoothstep(${(FAR * 0.45).toFixed(2)}, ${(FAR * 0.97).toFixed(2)}, aPos.y);
  float top = 1.0 - smoothstep(0.45, 0.92, ndc.y);
  float side = uNarrow > 0.5 ? 1.0 - smoothstep(-0.5, 0.15, ndc.y) : smoothstep(-0.25, 0.55, ndc.x);
  float water = aSea * uSea * mix(0.34, 1.0, crest) * far * top * mix(1.0, mix(0.1, 1.0, side), uText);
  vColor = vec4(mix(sea, ink, logo), mix(water, mix(0.72, 1.0, light), logo) * seen);

  // Inside the glass the centre drops to 35% so the curve stands; the rim glows and splits ice/rose.
  vec3 edgeTint = mix(ice, vec3(1.0, 0.0, 0.431), smoothstep(-1.0, 1.0, dir1.x));
  vColor.rgb = mix(vColor.rgb, edgeTint, edge * 0.4);
  vColor.a = min(1.0, vColor.a * mix(1.0, mix(0.35, 2.2, edge), panelMask));
  size *= 1.0 + 0.3 * edge;

  // Below ~1.6 px a dot cannot shrink any more, so it fades instead
  float shown = max(size, 1.6);
  vColor.a *= min(1.0, (size * size) / (shown * shown));
  vSize = shown + 1.5;
  gl_PointSize = vSize;
}`

export const FIELD_FS = `#version 300 es
precision mediump float;
in vec4 vColor;
in float vSize;
out vec4 outColor;
void main() {
  float d = length(gl_PointCoord - 0.5) * vSize;
  float r = (vSize - 1.5) * 0.5;
  float a = vColor.a * (1.0 - smoothstep(r - 0.5, r + 0.6, d));
  if (a < 0.004) discard;
  outColor = vec4(vColor.rgb * a, a);
}`

export function createProgram(gl, vs, fs) {
  const p = gl.createProgram()
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type)
    gl.shaderSource(s, src)
    gl.compileShader(s)
    gl.attachShader(p, s)
    gl.deleteShader(s)
  }
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) console.warn('[relief] shader error:', gl.getProgramInfoLog(p))
    return null
  }
  const u = {}
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS)
  for (let i = 0; i < n; i++) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name) }
  return { p, u }
}

// Separable box blur: turns the flat wordmark into rounded letters
function blur(src, cols, rows) {
  const pass = (from, step, count, other, otherStep) => {
    const to = new Float32Array(from.length)
    for (let o = 0; o < other; o++) {
      for (let i = 0; i < count; i++) {
        let sum = 0
        for (let k = -1; k <= 1; k++) sum += from[o * otherStep + Math.min(count - 1, Math.max(0, i + k)) * step]
        to[o * otherStep + i * step] = sum / 3
      }
    }
    return to
  }
  return pass(pass(src, 1, cols, rows, cols), cols, rows, cols, 1)
}

// The grid of dots as vertex data: the sea uses one of every two dots; the wordmark uses them all, so it
// keeps its detail while both stay on the same lattice. Returns how many dots there are.
export function uploadField(gl, vao, vbo, { img, aspect, gap, logo }) {
  const x0 = -aspect * 1.9
  const y0 = -1.7
  const cols = Math.round((aspect * 3.8) / gap)
  const rows = Math.round((FAR - y0) / gap)
  const grid = document.createElement('canvas')
  grid.width = cols
  grid.height = rows
  const g = grid.getContext('2d', { willReadFrequently: true })
  // Row 0 is the nearest one, so the wordmark goes in upside down
  g.translate(0, (logo.y + logo.h / 2 - y0) / gap)
  g.scale(1, -1)
  g.drawImage(img, (-logo.w / 2 - x0) / gap, 0, logo.w / gap, logo.h / gap)
  const rgba = g.getImageData(0, 0, cols, rows).data
  const cover = new Float32Array(cols * rows)
  for (let i = 0; i < cover.length; i++) cover[i] = rgba[i * 4 + 3] / 255
  const height = blur(blur(cover, cols, rows), cols, rows)

  const data = []
  for (let y = 0, i = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++, i++) {
      const ink = clamp01((cover[i] - 0.25) / 0.3)
      const sea = x % 2 === 0 && y % 2 === 0
      if (!sea && !ink) continue
      const l = height[i - (x > 0 ? 1 : 0)]
      const rt = height[i + (x < cols - 1 ? 1 : 0)]
      const d = height[i - (y > 0 ? cols : 0)]
      const u = height[i + (y < rows - 1 ? cols : 0)]
      data.push(x0 + (x + 0.5) * gap, y0 + (y + 0.5) * gap, height[i], rt - l, u - d, ink, sea ? 1 : 0)
    }
  }
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 28, 0)
  gl.enableVertexAttribArray(1)
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 8)
  gl.enableVertexAttribArray(2)
  gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 28, 24)
  gl.bindVertexArray(null)
  return data.length / 7
}

export function createRelief({ section, pin, canvas, img, logoEl, slotEl, figmaEl }) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false })
  if (!gl) return null

  let field = null
  let vao = null
  let vbo = null
  let count = 0
  let W = 0, H = 0, dpr = 1, aspect = 1, size = 2, narrow = false
  let logo = null // world units
  let big = null, slot = null // logo rectangles in CSS px: in the sea, in the header
  const parts = {} // name → { el, box, ink }: border box and visible text, in CSS px from the pin
  let visualPanel = null, barPanel = null, glassRadius = 28, barRadius = 22
  pin.querySelectorAll('[data-part]').forEach((el) => { parts[el.dataset.part] = { el } })
  const cursors = [...figmaEl.querySelectorAll('.tc-cursor')].map((el, i) => ({
    el, tag: el.querySelector('b'), tagW: 0, frame: figmaEl.querySelectorAll('.tc-select')[i], tasks: [],
  }))
  let ready = false
  let visible = false
  let raf = 0
  let last = 0
  let time = 4
  let target = 0
  let done = false // once the page is built it stays built until a reload
  let armed = false // the story was seen before its end: a restored scroll past it does not count as built
  let current = null // smoothed progress; null until the first measure
  let enter = 0 // how much of the section has come into view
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

  function build() {
    const r = pin.getBoundingClientRect()
    if (!r.width || !r.height) return false
    W = r.width
    H = r.height
    aspect = W / H
    narrow = W <= 720
    dpr = Math.min(window.devicePixelRatio || 1, narrow ? 3 : 2)
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
    const unit = H / 2 // CSS px per world unit

    const w = Math.min(W * (narrow ? 0.88 : 0.66), 1040)
    big = { w, h: w / LOGO_ASPECT, x: (W - w) / 2, y: H * (narrow ? 0.44 : 0.47) - w / LOGO_ASPECT / 2 }
    logo = { w: w / unit, h: big.h / unit, y: (H / 2 - big.y - big.h / 2) / unit }
    const s = slotEl.getBoundingClientRect()
    slot = { x: s.left - r.left, y: s.top - r.top, w: s.width }
    logoEl.style.width = `${w}px`

    const gap = (narrow ? 4 : Math.max(6.4, W / 215)) / unit
    const dotFactor = narrow ? Math.max(0.16, (1.65 * dpr - 1.2) / (4 * dpr)) : 0.39
    size = gap * unit * dpr * dotFactor

    count = uploadField(gl, vao, vbo, { img, aspect, gap, logo })
    return true
  }

  function measureParts() {
    const o = pin.getBoundingClientRect()
    const rel = (r) => ({ x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height })
    for (const part of Object.values(parts)) {
      part.box = rel(part.el.getBoundingClientRect())
      part.ink = part.box
    }
    // The two glass panels: the chart and the bottom card bar; radii come from their CSS.
    const barEl = pin.querySelector('.tc-mock-cards')
    const glassEl = pin.querySelector('.tc-glass')
    const cardGlassEl = pin.querySelector('.tc-card-wrap:first-child .tc-card-glass')
    visualPanel = parts.visual?.box || null
    barPanel = barEl ? rel(barEl.getBoundingClientRect()) : null
    glassRadius = glassEl ? parseFloat(getComputedStyle(glassEl).borderTopLeftRadius) || 28 : 28
    barRadius = cardGlassEl ? parseFloat(getComputedStyle(cardGlassEl).borderTopLeftRadius) || 22 : 22
    // A wrapped title is narrower than its block: the selection box hugs the letters
    const range = document.createRange()
    range.selectNodeContents(parts.title.el.lastElementChild)
    const letters = rel(range.getBoundingClientRect())
    if (letters.w) parts.title.ink = letters
    cursors.forEach((c, i) => {
      c.tagW = c.tag.offsetWidth
      c.tasks = SCRIPT.filter(([who, name]) => who === i && (name === 'logo' || parts[name]?.box.w))
        .map(([, name, kind, t0, t1]) => ({ name, kind, t0, t1 }))
    })
  }

  // Where a cursor points at the moment `t` (0 to 1) of a task
  function point({ name, kind }, t) {
    if (kind === 'drag') return { x: logoNow.x + logoNow.w * 0.72, y: logoNow.y + logoNow.h * 0.7 }
    const b = parts[name].ink
    if (kind === 'draw') return { x: mix(b.x - PAD, b.x + b.w + PAD, t), y: mix(b.y - PAD, b.y + b.h + PAD, t) }
    if (name === 'title') return { x: b.x + b.w * t, y: b.y + b.h * 0.86 }
    return { x: b.x + b.w * 0.62, y: b.y + b.h * 0.62 }
  }

  let logoNow = { x: 0, y: 0, w: 0, h: 0 }

  function drawParts(p) {
    for (const [name, { el, box, ink }] of Object.entries(parts)) {
      let g = 1, f = 1
      for (const [, n, kind, t0, t1] of SCRIPT) {
        if (n === name && kind === 'draw') g = ramp(t0, t1, p)
        if (n === name && kind === 'fill') f = ramp(t0, t1, p)
      }
      if (name === 'menu') f = ramp(0.66, 0.71, p)
      el.style.setProperty('--f', f.toFixed(4))
      if (name === 'title') el.style.setProperty('--fw', f === 1 ? '120%' : `${(f * ink.w).toFixed(1)}px`)
      // Only what the selection box has covered so far is visible
      const right = box.w - ((ink.x - box.x + ink.w + PAD * 2) * g - PAD)
      const bottom = box.h - ((box.h + PAD * 2) * g - PAD)
      el.style.clipPath = g === 1 ? 'none' : g === 0 ? 'inset(50%)' : `inset(${-PAD}px ${right.toFixed(1)}px ${bottom.toFixed(1)}px ${-PAD}px)`
    }
  }

  function drawCursors(p) {
    const out = 1 - ramp(EXIT[0], EXIT[1], p)
    const doors = [{ x: W * 0.8, y: H + 40 }, { x: W + 40, y: H * 0.35 }, { x: -90, y: H * 0.6 }]
    cursors.forEach((c, i) => {
      const { tasks } = c
      if (!tasks.length) { c.el.style.opacity = 0; c.frame.style.opacity = 0; return }
      let k = tasks.length - 1
      while (k >= 0 && p < tasks[k].t0) k--
      const now = tasks[k]
      const next = tasks[k + 1]
      const t = now ? ramp(now.t0, now.t1, p) : 0
      let at, shown = out
      if (now && (p <= now.t1 || !next)) at = point(now, t)
      else {
        const from = now ? point(now, 1) : doors[i]
        const start = now ? now.t1 : next.t0 - 0.09
        const go = ramp(start, next.t0, p)
        const to = point(next, 0)
        at = { x: mix(from.x, to.x, go), y: mix(from.y, to.y, go) }
        if (!now) shown = ramp(start, start + 0.03, p)
      }
      // A resting hand is never perfectly still
      const idle = now && p < now.t1 ? 0 : 2.5
      at.x += Math.sin(time * 1.3 + i * 2) * idle
      at.y += Math.cos(time * 1.1 + i * 3) * idle
      const press = now && now.kind === 'fill' && now.name !== 'title' ? 1 - 0.16 * Math.sin(Math.PI * clamp01((p - now.t0) / (now.t1 - now.t0))) : 1
      c.el.style.opacity = shown.toFixed(3)
      c.el.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) scale(${press.toFixed(3)})`
      // The name stays inside the screen when the cursor gets close to the edge
      c.tag.style.transform = `translateX(${-Math.max(0, at.x + 16 + c.tagW + 8 - W).toFixed(1)}px)`

      // Selection box: shows just before the cursor touches the part and goes once it moves on
      const near = next && p >= next.t0 - 0.015 && next.kind !== 'draw' ? next : now
      if (!near) { c.frame.style.opacity = 0; return }
      const b = near.kind === 'drag' ? logoNow : parts[near.name].ink
      const g = near.kind === 'draw' ? ramp(near.t0, near.t1, p) : 1
      c.frame.style.opacity = (out * ramp(near.t0 - 0.015, near.t0, p) * (1 - ramp(near.t1 + 0.004, near.t1 + 0.02, p))).toFixed(3)
      c.frame.style.transform = `translate(${(b.x - PAD).toFixed(1)}px, ${(b.y - PAD).toFixed(1)}px)`
      c.frame.style.width = `${((b.w + PAD * 2) * g).toFixed(1)}px`
      c.frame.style.height = `${((b.h + PAD * 2) * g).toFixed(1)}px`
    })
  }

  function draw(p) {
    const rise = ramp(0.02, 0.18, p)
    const face = ramp(0.16, 0.29, p) // the sea stands up until the wordmark faces the screen
    const trace = clamp01((p - 0.20) / 0.19) // the outline is drawn letter by letter, left to right
    const travel = ramp(SCRIPT[0][3], SCRIPT[0][4], p) // a cursor drags the outline to the header
    const back = ramp(0.50, 0.80, p) // and the sea lies down again behind the page

    section.style.setProperty('--bar', ramp(0.68, 0.825, p).toFixed(4)) // the bar's rim, with the cards' fill
    section.style.setProperty('--rule', ramp(0.30, 0.37, p).toFixed(4))
    section.style.setProperty('--logo-wire', trace.toFixed(4))
    section.style.setProperty('--logo-paint', ramp(0.44, 0.505, p).toFixed(4)) // it lands in full colour

    const k = mix(1, slot.w / big.w, travel)
    logoEl.style.transform = `translate(${mix(big.x, slot.x, travel).toFixed(2)}px, ${mix(big.y, slot.y, travel).toFixed(2)}px) scale(${k.toFixed(5)})`
    // Keep the outline stroke at a constant 2 screen px while the logo scales
    const userScale = (big.w / 120) * k
    logoNow = { x: mix(big.x, slot.x, travel), y: mix(big.y, slot.y, travel), w: big.w * k, h: big.h * k }
    drawParts(p)
    drawCursors(p)
    section.style.setProperty('--logo-stroke', (2 / Math.max(userScale, 1e-4)).toFixed(4) + 'px')

    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.useProgram(field.p)
    const set = (name, v) => gl.uniform1f(field.u[name], v)
    set('uAspect', aspect)
    set('uTiltSea', 1.13)
    set('uTilt', mix(mix(1.13, 0.62, rise), 0, face))
    set('uTime', time + p * 2.5) // scrolling also pushes the water forward
    set('uWave', mix(mix(1, 0.85, face), 0.85, back))
    set('uRise', rise)
    set('uTrace', trace)
    set('uLift', logo.h * 0.24 * (1 - face))
    set('uLogoHalf', logo.w / 2)
    set('uSize', size)
    set('uSea', ramp(0.3, 0.95, enter) * mix(mix(1, 0.75, face), 1, back))
    set('uLogo', narrow ? 1.8 : 1.3)
    set('uText', back)
    set('uNarrow', narrow ? 1 : 0)
    gl.uniform2f(field.u.uPan, pan.x, pan.y)
    set('uStagger', 0.45)
    gl.uniform2f(field.u.uViewport, W, H)
    set('uRadius', glassRadius)
    set('uBand', 34)
    set('uBarRadius', barRadius)
    set('uBarBand', 16)
    set('uLens', visualPanel ? ramp(0.77, 0.82, p) : 0) // with the chart fill
    set('uBarLens', barPanel ? ramp(0.68, 0.80, p) : 0) // with the cards fill
    if (visualPanel) gl.uniform4f(field.u.uPanel, visualPanel.x, visualPanel.y, visualPanel.w, visualPanel.h)
    else gl.uniform4f(field.u.uPanel, 0, 0, 0, 0)
    if (barPanel) gl.uniform4f(field.u.uBar, barPanel.x, barPanel.y, barPanel.w, barPanel.h)
    else gl.uniform4f(field.u.uBar, 0, 0, 0, 0)
    gl.bindVertexArray(vao)
    gl.drawArrays(gl.POINTS, 0, count)
    gl.bindVertexArray(null)
  }

  // Once built, the section drops its long scroll track: one screen, so leaving it takes a single scroll.
  // The scroll position moves back by the track it no longer has, so nothing on screen jumps.
  function settle(r) {
    const root = document.documentElement
    const anchor = root.style.overflowAnchor
    root.style.overflowAnchor = 'none'
    section.setAttribute('data-done', '')
    const lost = r.height - section.getBoundingClientRect().height
    if (r.top < 0 && lost > 0) window.scrollTo({ top: window.scrollY - Math.min(lost, -r.top), behavior: 'instant' })
    root.style.overflowAnchor = anchor
  }

  function measure() {
    const r = section.getBoundingClientRect()
    const track = r.height - H
    enter = clamp01(1 - r.top / H)
    target = track > 0 ? clamp01(-r.top / track) : 1
    if (target < 0.9) armed = true
    else if (armed && !done) { done = true; settle(r) }
    if (done) { target = 1; enter = 1 }
    if (current === null) current = target
  }

  function frame(now) {
    raf = 0
    if (!ready || !visible || document.hidden) return
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016
    last = now
    // Ease wheel steps so the story glides instead of jumping
    current += (target - current) * (1 - Math.exp(-dt * 9))
    if (Math.abs(target - current) < 0.0004) current = target
    const drift = 1 - Math.exp(-dt * 1.8)
    pan.x += (aim.x - pan.x) * drift
    pan.y += (aim.y - pan.y) * drift
    time += dt
    draw(current)
    raf = requestAnimationFrame(frame)
  }
  function wake() {
    if (ready && visible && !raf && !document.hidden) { last = 0; raf = requestAnimationFrame(frame) }
  }

  function relayout() {
    if (gl.isContextLost()) return
    section.setAttribute('data-live', '') // first: the live layout is the one to measure
    if (!build()) { section.removeAttribute('data-live'); return }
    measureParts()
    ready = true
    measure()
    draw(current)
    wake()
  }

  function reset() {
    ready = false
    section.removeAttribute('data-live')
    ;['--bar', '--rule', '--logo-wire', '--logo-paint', '--logo-stroke']
      .forEach((v) => section.style.removeProperty(v))
    logoEl.removeAttribute('style')
    for (const { el } of Object.values(parts)) el.removeAttribute('style')
  }

  // Last scroll direction (+1 down, -1 up), so the settle below never pulls against the reader.
  let lastY = window.scrollY, dir = 0
  const onScroll = () => {
    const y = window.scrollY
    if (y !== lastY) { dir = y > lastY ? 1 : -1; lastY = y }
    if (visible) { measure(); wake() }
    if (done) { clearTimeout(snapTimer); snapTimer = setTimeout(snap, 160) }
  }
  // Built, the section is one screen. Stopping just short of it settles it exactly in view, but only while
  // the reader was moving towards it. 13% of the viewport (~115 px at 900 px tall) catches a scroll that
  // stopped one notch early, yet stays under a single wheel step or swipe, so leaving is never undone.
  const SNAP_RANGE = 0.13
  let snapTimer = 0, touching = false
  const snap = () => {
    if (touching) return
    const top = section.getBoundingClientRect().top
    if (Math.abs(top) <= 2 || Math.abs(top) >= H * SNAP_RANGE) return
    // top < 0: the section has moved up past the viewport top, so scrolling down was leaving it (and vice versa)
    const leaving = (top < 0 && dir > 0) || (top > 0 && dir < 0)
    if (!leaving) window.scrollTo({ top: window.scrollY + top, behavior: 'smooth' })
  }
  const onTouch = (e) => {
    touching = e.type === 'touchstart'
    if (!touching && done) { clearTimeout(snapTimer); snapTimer = setTimeout(snap, 160) }
  }
  const onPointer = (e) => {
    if (!visible) return
    aim.x = (0.5 - e.clientX / window.innerWidth) * 0.16
    aim.y = (e.clientY / window.innerHeight - 0.5) * 0.08
    wake()
  }
  const onLost = (e) => { e.preventDefault(); reset() } // preventDefault lets the context come back
  const onRestored = () => { if (setup()) relayout() }

  if (!setup()) return null
  relayout()

  const ro = new ResizeObserver(() => {
    const r = pin.getBoundingClientRect()
    if (Math.abs(r.width - W) > 0.5 || Math.abs(r.height - H) > 0.5) relayout()
    else if (ready) { measureParts(); draw(current) } // the copy or its font changed
  })
  ro.observe(pin)
  for (const { el } of Object.values(parts)) ro.observe(el)
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting
    if (visible) { measure(); wake() }
  })
  io.observe(section)
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('touchstart', onTouch, { passive: true })
  window.addEventListener('touchend', onTouch, { passive: true })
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
      window.removeEventListener('touchstart', onTouch)
      window.removeEventListener('touchend', onTouch)
      clearTimeout(snapTimer)
      window.removeEventListener('pointermove', onPointer)
      document.removeEventListener('visibilitychange', wake)
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
      gl.deleteBuffer(vbo)
      gl.deleteVertexArray(vao)
      gl.deleteProgram(field.p)
      reset()
    },
  }
}
