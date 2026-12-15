// The hero h1 entrance: each rendered line rises out of its own mask, 80ms apart (same behavior as
// Desarrollo Web's heroEntrance, scoped to the traceability landing).
//
// React owns the h1, so its nodes are never touched: a copy split into words is laid over it (same box,
// same width, so the same line breaks) while the real text waits invisible underneath, and the copy is
// removed when the entrance ends. Lines are found by measuring the words, so any width and any text
// edited in Tina work; a resize or a late font re-splits the copy and keeps the running timeline.
//
// CSS (trazabilidad-effects.css) holds the h1 for its first 700ms only (then it rises whole), so
// without script, or with a script later than that, nothing stays hidden; this file takes over only
// while that hold is still waiting.

const EASE = 'cubic-bezier(.22, 1, .36, 1)'
const HOLD = 'tc-h1-hold'

function splitCopy(h1) {
  const copy = document.createElement('div')
  copy.className = 'tc-h1-split'
  copy.setAttribute('aria-hidden', 'true')
  for (const n of h1.childNodes) if (n !== h1.querySelector(':scope > .tc-h1-split')) copy.append(n.cloneNode(true))
  copy.querySelectorAll('[data-tina-field]').forEach((el) => el.removeAttribute('data-tina-field'))
  h1.append(copy)

  const units = []
  const walk = (node) => [...node.childNodes].forEach((n) => {
    if (n.nodeType === 1) {
      // an inline box with its own ground (the highlighted words) rises whole, with its line
      if (getComputedStyle(n).display === 'inline-block') { units.push(n); return }
      walk(n)
      return
    }
    if (n.nodeType !== 3) return
    const frag = document.createDocumentFragment()
    n.textContent.split(/(\s+)/).forEach((part) => {
      if (!part) return
      if (/^\s+$/.test(part)) { frag.append(part); return }
      const w = document.createElement('span')
      w.className = 'tc-h1-w'
      w.textContent = part
      frag.append(w)
      units.push(w)
    })
    n.replaceWith(frag)
  })
  walk(copy)

  // group the words into the lines the browser set them on
  const lines = []
  let mid = null
  units.forEach((u) => {
    const r = u.getBoundingClientRect()
    const m = r.top + r.height / 2
    if (mid === null || Math.abs(m - mid) > r.height * 0.5) { lines.push([]); mid = m }
    lines[lines.length - 1].push(u)
  })
  return { copy, lines }
}

export function playHeroEntrance(h1) {
  if (!h1 || !window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return () => {}
  const hold = h1.getAnimations().find((a) => a.animationName === HOLD)
  // the hold has already let go (a slow load): CSS is showing the h1, leave it
  if (!hold || hold.playState !== 'running' || hold.currentTime >= 650) return () => {}

  const copyEl = h1.closest('.hero-copy')
  let parts = null, anims = [], start = 0, over = false, timer = 0, ro = null

  const build = () => {
    anims.forEach((a) => a.cancel())
    parts?.copy.remove()
    parts = splitCopy(h1)
    const n = parts.lines.length
    const step = Math.min(80, 240 / Math.max(1, n - 1))
    anims = []
    parts.lines.forEach((ws, k) => ws.forEach((w) => {
      // The bottom cut is always the distance still to rise minus .2em, so the visible window stays fixed
      // where the line rests (h + .2em); starting .55em further down hides the accents above the caps too.
      const a = w.animate([
        { transform: 'translateY(calc(100% + .55em))', clipPath: 'inset(-.3em -.4em calc(100% + .35em) -.4em)' },
        { transform: 'none', clipPath: 'inset(-.3em -.4em -.2em -.4em)' },
      ], { duration: 700, delay: 80 + k * step, easing: EASE, fill: 'both' })
      a.currentTime = performance.now() - start
      anims.push(a)
    }))
    // what follows the h1 starts as its last line is half way up
    copyEl?.style.setProperty('--enter-after', `${Math.round(80 + (n - 1) * step + 220)}ms`)
    return 80 + (n - 1) * step + 700
  }

  const finish = (ended = true) => {
    if (over) return
    over = true
    clearTimeout(timer)
    clearTimeout(guard)
    ro?.disconnect()
    document.fonts?.removeEventListener?.('loadingdone', rebuild)
    anims.forEach((a) => a.cancel())
    parts?.copy.remove()
    // a finished entrance marks the h1 for good (the CSS hold must not start again); an unmount does not
    if (ended) h1.setAttribute('data-entered', '')
    h1.removeAttribute('data-split')
  }
  const rebuild = () => { if (!over && parts) build() }

  h1.setAttribute('data-split', '') // ends the CSS hold; the real text waits invisible under the copy
  Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise((r) => setTimeout(r, 250))]).then(() => {
    if (over) return
    start = performance.now()
    const total = build()
    timer = setTimeout(finish, total + 60)
    let width = h1.clientWidth
    ro = new ResizeObserver(() => { if (h1.clientWidth !== width) { width = h1.clientWidth; rebuild() } })
    ro.observe(h1)
    document.fonts?.addEventListener?.('loadingdone', rebuild)
  }).catch(() => finish())
  const guard = setTimeout(finish, 2400) // whatever stalls, the h1 stands after 2.4s
  return () => finish(false)
}
