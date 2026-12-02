'use client'
// Embudo de /mapa-de-fugas (variante A). Nace de FunnelLabV3: misma tarjeta, etapas y paso 3.
// La página controla journey/marked y la agenda; este componente controla la apertura, la vista y el progreso.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { J, JOURNEY_LABELS, STAGE_ICONS } from './funnel-stages'
import { ICONS } from './funnel-icons'

const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`

const IC_MID = {
  reunion: svg('<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/>'),
  chat: svg('<path d="M20 12a7.5 7.5 0 0 1-10.9 6.7L4 20l1.3-4.2A7.5 7.5 0 1 1 20 12z"/>'),
  tienda: svg('<path d="M3 4h2.2l2.3 10.4a1.6 1.6 0 0 0 1.6 1.3h7.6a1.6 1.6 0 0 0 1.6-1.2L20 7.5H6"/><circle cx="10" cy="19.4" r="1.2"/><circle cx="17" cy="19.4" r="1.2"/>'),
}

// Each stage tells the same three-beat story: where the client starts, the turn ("Pero…" / "Y…"), how it
// ends. STAGE_ICONS = [situation, «Pero…», lose result, «Y…», win result].
function beatIcon(stageKey, view, j) {
  const set = STAGE_ICONS[stageKey]
  const name = j === 0 ? set[0] : view === 'lose' ? set[j] : set[j + 2]
  // pathLength="1" on every shape lets CSS draw each stroke with stroke-dashoffset 1 → 0
  return svg((ICONS[name] || '').replace(/<(path|circle|rect|line|polyline|polygon|ellipse)\b/g, '<$1 pathLength="1"'))
}

// React compares dangerouslySetInnerHTML by object identity: a fresh { __html } on every render rewrites the
// SVG and restarts its draw animation. One cached object per icon keeps the DOM.
const HTML_CACHE = new Map()
function html(id, make) {
  if (!HTML_CACHE.has(id)) HTML_CACHE.set(id, { __html: make() })
  return HTML_CACHE.get(id)
}

const EMPTY = { reunion: {}, chat: {}, tienda: {} }
const MOTION_MS = 450

// cubic-bezier(x1, y1, x2, y2) as a JS easing, so the page scroll can follow the exact curve of the
// accordion (--ease in mapa-de-fugas.css). With the same curve and duration, the layout change and
// the scroll cancel out frame by frame and the stage glides straight to the center, no back-step.
function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by
  const sx = (t) => ((ax * t + bx) * t + cx) * t
  const sy = (t) => ((ay * t + by) * t + cy) * t
  const dx = (t) => (3 * ax * t + 2 * bx) * t + cx
  return (x) => {
    let t = x
    for (let n = 0; n < 8; n++) {
      const e = sx(t) - x
      if (Math.abs(e) < 1e-5) break
      const d = dx(t)
      if (Math.abs(d) < 1e-6) break
      t -= e / d
    }
    if (t < 0 || t > 1 || Math.abs(sx(t) - x) > 1e-4) {
      let lo = 0, hi = 1
      t = x
      for (let n = 0; n < 30; n++) { const v = sx(t); if (Math.abs(v - x) < 1e-5) break; if (v < x) lo = t; else hi = t; t = (lo + hi) / 2 }
    }
    return sy(t)
  }
}
const EASE = bezier(0.16, 1, 0.3, 1)
// useLayoutEffect warns during SSR; this component only needs it in the browser.
const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export default function FunnelMapa({
  journey = 'chat',
  marked = EMPTY,
  onJourneyChange,
  onMark,
  onStageView,
  onBook,
}) {
  const stages = J[journey]
  const last = stages.length - 1
  const [open, setOpen] = useState(null)
  const [view, setView] = useState('lose')
  // true while a stage is opening (header animates first); false after a tab switch (steps start at once)
  const [intro, setIntro] = useState(true)
  const [seen, setSeen] = useState(() => ({ ...EMPTY }))
  const [done, setDone] = useState(false)
  // stages whose "Ganas la venta" side was opened: the win tab stops nudging there
  const [winSeen, setWinSeen] = useState({})
  // counter drop: `drops` replays the falling drop, `lag` holds the old number until it lands,
  // `bump` replays the number's pop on landing
  const [drops, setDrops] = useState(0)
  const [lag, setLag] = useState(0)
  const [bump, setBump] = useState(0)
  const stageRefs = useRef([])
  const btnRefs = useRef([])
  const summaryRef = useRef(null)
  const funnelRef = useRef(null)
  // stage index waiting to be centered once React has committed its new open state
  const pendingCenterRef = useRef(null)
  const autoScrollRef = useRef({ id: 0, timer: null, cleanup: null, started: false })

  const leaks = stages.filter((s) => marked?.[journey]?.[s.k])
  const seenCount = stages.filter((s) => seen?.[journey]?.[s.k]).length

  // Keep the progress bar honest if ?recorrido= changes the journey after mount. With no stage
  // open (the new initial state), this is a no-op.
  useEffect(() => {
    if (open !== null && stages[open]) markSeen(journey, open)
  }, [journey]) // eslint-disable-line react-hooks/exhaustive-deps

  // Runs after the open/close transition, so scroll positions are measured on the final layout.
  const afterMotion = (fn) => setTimeout(fn, reducedMotion() ? 0 : MOTION_MS)

  function cancelAutoScroll() {
    const state = autoScrollRef.current
    state.id += 1
    if (state.timer) { clearTimeout(state.timer); state.timer = null }
    if (state.raf) { cancelAnimationFrame(state.raf); state.raf = null }
    if (state.cleanup) { state.cleanup(); state.cleanup = null }
    if (state.started) {
      state.started = false
      window.scrollTo({ top: window.scrollY, behavior: 'instant' })
    }
  }

  // Margin above a stage taller than the viewport (it is top-aligned instead of centered).
  const edgeMargin = () => (window.matchMedia('(min-width: 768px)').matches ? 24 : 16)

  // Final layout of the funnel, read before the accordion has moved: an invisible copy of the
  // already-committed DOM with every transition off settles at once, so it holds the exact end state
  // (open stage margins, taller header, panel, a newly shown booking button…).
  function measureFinal(i) {
    const funnel = funnelRef.current
    if (!funnel) return null
    const width = funnel.getBoundingClientRect().width
    const clone = funnel.cloneNode(true)
    clone.classList.add('l3-measure')
    clone.setAttribute('aria-hidden', 'true')
    Object.assign(clone.style, { position: 'absolute', left: '0', top: '0', width: `${width}px`, visibility: 'hidden', pointerEvents: 'none' })
    funnel.parentElement.appendChild(clone)
    const cr = clone.getBoundingClientRect()
    const sr = clone.querySelectorAll('.l3-stage')[i]?.getBoundingClientRect()
    clone.remove()
    if (!sr) return null
    return { offset: sr.top - cr.top, height: sr.height, total: cr.height }
  }

  function targetForStage(i) {
    const funnel = funnelRef.current
    const fin = measureFinal(i)
    if (!funnel || !fin) return null
    const vh = window.innerHeight
    const margin = edgeMargin()
    const fr = funnel.getBoundingClientRect()
    const finalTop = window.scrollY + fr.top + fin.offset
    const desired = fin.height > vh ? margin : Math.max(margin, (vh - fin.height) / 2)
    const finalDocH = document.documentElement.scrollHeight + (fin.total - fr.height)
    const max = Math.max(0, finalDocH - vh)
    return { top: Math.max(0, Math.min(max, finalTop - desired)) }
  }

  function animateScrollTo(target, state, id) {
    const start = window.scrollY
    const delta = target - start
    state.started = true
    if (reducedMotion() || Math.abs(delta) < 1) {
      window.scrollTo({ top: target, behavior: 'instant' })
      return
    }
    const t0 = performance.now()
    const step = (now) => {
      if (state.id !== id) return
      const t = Math.min(1, (now - t0) / MOTION_MS)
      window.scrollTo({ top: start + delta * EASE(t), behavior: 'instant' })
      if (t < 1) state.raf = requestAnimationFrame(step)
      else state.raf = null
    }
    state.raf = requestAnimationFrame(step)
  }

  function correctCenter(i, state, id) {
    if (state.id !== id) return
    state.timer = null
    const el = stageRefs.current[i]
    if (!el) return
    const rect = el.getBoundingClientRect()
    const vh = window.innerHeight
    const margin = edgeMargin()
    const tall = rect.height > vh
    const desired = tall ? margin : Math.max(margin, (vh - rect.height) / 2)
    const diff = tall ? rect.top - margin : (rect.top + rect.height / 2) - vh / 2
    if (Math.abs(diff) <= 8) return
    const max = Math.max(0, document.documentElement.scrollHeight - vh)
    const top = Math.max(0, Math.min(max, window.scrollY + rect.top - desired))
    state.started = true
    window.scrollTo({ top, behavior: reducedMotion() || Math.abs(diff) < 24 ? 'instant' : 'smooth' })
  }

  // Start the scroll in the same frame as the tap, using the precomputed final layout,
  // then correct by a few pixels after the accordion transition if needed.
  function scheduleCenter(i) {
    cancelAutoScroll()
    const state = autoScrollRef.current
    const id = state.id
    // Browser scroll anchoring would shift scrollY on its own while the stages above resize,
    // fighting the animation; switch it off until the move has settled.
    const root = document.documentElement
    root.style.overflowAnchor = 'none'
    const target = targetForStage(i)
    if (target) {
      animateScrollTo(target.top, state, id)
      state.timer = setTimeout(() => {
        correctCenter(i, state, id)
        // A second read after the closing/opening layout has fully settled catches late shifts.
        if (state.id === id) state.timer = setTimeout(() => correctCenter(i, state, id), 300)
      }, MOTION_MS + 40)
    }

    const onUser = () => cancelAutoScroll()
    const onKey = (e) => {
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key)) cancelAutoScroll()
    }
    window.addEventListener('wheel', onUser, { passive: true, once: true })
    window.addEventListener('touchstart', onUser, { passive: true, once: true })
    window.addEventListener('pointerdown', onUser, { passive: true, once: true })
    window.addEventListener('keydown', onKey)
    const cleanup = () => {
      window.removeEventListener('wheel', onUser)
      window.removeEventListener('touchstart', onUser)
      window.removeEventListener('pointerdown', onUser)
      window.removeEventListener('keydown', onKey)
      root.style.overflowAnchor = ''
      if (state.cleanup === cleanup) state.cleanup = null
    }
    state.cleanup = cleanup
    setTimeout(() => { if (state.id === id) cleanup() }, 1200)
  }

  useEffect(() => () => cancelAutoScroll(), []) // eslint-disable-line react-hooks/exhaustive-deps

  // Center right after React commits the new open stage, before paint: the accordion transitions
  // and the scroll start in the same frame, and the final layout can be measured from the DOM.
  useIsoLayoutEffect(() => {
    const i = pendingCenterRef.current
    if (i === null) return
    pendingCenterRef.current = null
    scheduleCenter(i)
  })

  function bringIntoView(el) {
    if (!el) return
    const top = el.getBoundingClientRect().top
    // Only scroll when the target is hidden under the top edge or sits low on the screen.
    if (top < 90 || top > window.innerHeight * 0.45) {
      el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' })
    }
  }

  function markSeen(j, i) {
    const k = J[j][i].k
    setSeen((prev) => ({ ...prev, [j]: { ...prev[j], [k]: true } }))
  }

  function show(i, { move = false } = {}) {
    setOpen(i)
    setView('lose')
    setIntro(true)
    markSeen(journey, i)
    // Same event the old inline funnel fired when a stage was opened. The initial auto-open is
    // not a user view, so it stays untracked (same baseline as the old closed-on-load funnel).
    onStageView?.(stages[i].k)
    if (move) btnRefs.current[i]?.focus({ preventScroll: true })
    // Every user-opened stage is centered in the viewport, on mobile and desktop (after commit).
    cancelAutoScroll()
    pendingCenterRef.current = i
  }

  function toggle(i) {
    if (open === i) { cancelAutoScroll(); setOpen(null); return }
    setDone(false)
    show(i)
  }

  function setMark(k, on) {
    onMark?.(k, on)
  }

  function next(i) {
    if (i < last) show(i + 1, { move: true })
    else finish()
  }

  // "Sí" marks the stage as a leak and, like "No", moves on to the next stage. What Manya reviews
  // for each leak is shown once, in the final map.
  function answer(i, yes) {
    setMark(stages[i].k, yes)
    if (yes) dropOnCounter()
    next(i)
  }

  function finish() {
    cancelAutoScroll()
    setOpen(null)
    setDone(true)
    afterMotion(() => {
      bringIntoView(summaryRef.current)
      summaryRef.current?.querySelector('h3')?.focus({ preventScroll: true })
    })
  }

  function changeJourney(j) {
    if (j === journey) return
    cancelAutoScroll()
    setOpen(null)
    setView('lose')
    setIntro(true)
    setDone(false)
    onJourneyChange?.(j)
  }

  function onTabKey(e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const v = view === 'lose' ? 'win' : 'lose'
    pick(v)
    e.currentTarget.parentElement.querySelector(`[data-v="${v}"]`)?.focus()
  }

  function pick(v) {
    setView(v)
    setIntro(false)
    if (v === 'win' && open !== null) setWinSeen((prev) => ({ ...prev, [stages[open].k]: true }))
  }

  // A small drop fades in just above the counter's number and falls onto it; the number changes as it lands.
  // Reduced motion: no drop.
  const DROP_MS = 420
  function dropOnCounter() {
    if (reducedMotion()) { setBump((b) => b + 1); return }
    setLag(1)
    setDrops((d) => d + 1)
    setTimeout(() => { setLag(0); setBump((b) => b + 1) }, DROP_MS)
  }

  const progress = done
    ? 'Recorrido completo'
    : open !== null ? `Etapa ${open + 1} de ${stages.length}` : `${seenCount} de ${stages.length} revisadas`
  const shownCount = Math.max(0, leaks.length - lag)
  const leakTxt = leaks.length ? ` · ${leaks.length} ${leaks.length === 1 ? 'fuga' : 'fugas'}` : ''

  return (
    <section className="fn-wrap l3-card" id="embudo" aria-labelledby="l3-title">
      <header className="l3-head">
        <h2 id="l3-title" className="l3-title">¿Dónde se te frena la venta?</h2>
        <p className="l3-lead">Marca dónde se te escapa la venta y arma tu mapa de fugas.</p>
      </header>

      <div className="l3-step">
        <p className="l3-step-lbl" id="l3-s1"><span className="l3-step-n" aria-hidden="true">1</span>¿Cómo te compran?</p>
        <div className="tabs" role="group" aria-labelledby="l3-s1">
          {Object.keys(JOURNEY_LABELS).map((j) => (
            <button key={j} type="button" className="tab" aria-pressed={journey === j} onClick={() => changeJourney(j)}>
              <span className="tab-ico" aria-hidden="true" dangerouslySetInnerHTML={html(`tab|${j}`, () => IC_MID[j])} />
              {JOURNEY_LABELS[j]}
            </button>
          ))}
        </div>
      </div>

      <div className="l3-step">
        <div className="l3-step-row">
          <p className="l3-step-lbl" id="l3-s2"><span className="l3-step-n" aria-hidden="true">2</span>Revisa cada etapa</p>
          {/* The bar below is the only visible progress; the text stays for screen readers. */}
          <p className="sr-only" aria-live="polite">{progress}{leakTxt}</p>
          {/* Always mounted (hidden at 0) so the drop has somewhere to fall, even on the first leak. */}
          <span className="l3-count" data-empty={shownCount ? undefined : ''} aria-hidden="true">
            {drops > 0 && <span key={`drop-${drops}`} className="l3-count-drop" />}
            {/* the plural "s" slides in/out instead of swapping the word, so 1 → 2 widens the pill smoothly */}
            <b key={`n-${bump}`} className="l3-count-n" data-bump={bump ? '' : undefined}>{shownCount}</b> fuga<span className="l3-count-s" data-off={shownCount === 1 ? '' : undefined}>s</span>
          </span>
        </div>
        <ol className="l3-progress" aria-hidden="true">
          {stages.map((s, i) => (
            <li key={s.k} data-state={marked?.[journey]?.[s.k] ? 'mine' : open === i ? 'now' : seen?.[journey]?.[s.k] ? 'seen' : 'todo'} />
          ))}
        </ol>

        <div className="l3-funnel" role="group" aria-labelledby="l3-s2" ref={funnelRef}>
          {stages.map((s, i) => {
            const isOpen = open === i
            const mine = Boolean(marked?.[journey]?.[s.k])
            const wasSeen = Boolean(seen?.[journey]?.[s.k])
            return (
              <div
                key={`${journey}-${s.k}`}
                className="l3-stage"
                style={{ '--i': i }}
                ref={(el) => { stageRefs.current[i] = el }}
                data-open={isOpen ? '1' : undefined}
                data-mine={mine ? '1' : undefined}
              >
                <h3 className="l3-sh-h">
                  <button
                    type="button"
                    className="l3-sh"
                    ref={(el) => { btnRefs.current[i] = el }}
                    aria-expanded={isOpen}
                    onClick={() => toggle(i)}
                  >
                    <span className="l3-shape">
                      <span className="l3-n" aria-hidden="true">{i + 1}</span>
                      <span className="l3-st"><span className="sr-only">Etapa {i + 1} de {stages.length}: </span>{s.t}</span>
                      <span className="l3-status" aria-hidden="true">
                        {mine ? <span className="l3-tag">Fuga</span> : wasSeen && !isOpen ? <span className="l3-seen">✓</span> : null}
                        <span className="l3-chev" />
                      </span>
                      {mine && <span className="sr-only">, marcada como fuga</span>}
                    </span>
                  </button>
                </h3>

                <div className="l3-panel" inert={isOpen ? undefined : ''}>
                  <div className="l3-clip">
                    <div className="l3-pc" data-v={view} data-nudge={isOpen && view === 'lose' && !winSeen[s.k] ? '' : undefined}>
                      {/* Centered two-half switch; the win half pulses once after the lose story ends. */}
                      <div className="tabs2" role="tablist" aria-label="Qué ocurre en esta etapa">
                        <button type="button" className="tab2" data-v="lose" role="tab" aria-selected={view === 'lose'} tabIndex={view === 'lose' ? 0 : -1} onKeyDown={onTabKey} onClick={() => pick('lose')}><span className="ck" aria-hidden="true">✕</span>Pierdes la venta</button>
                        <button type="button" className="tab2" data-v="win" role="tab" aria-selected={view === 'win'} tabIndex={view === 'win' ? 0 : -1} onKeyDown={onTabKey} onClick={() => pick('win')}><span className="ck" aria-hidden="true">✓</span>Ganas la venta</button>
                      </div>
                      <ol className="l3-path" data-v={view} data-intro={intro ? '' : undefined} role="tabpanel" aria-label={view === 'lose' ? 'Pierdes la venta' : 'Ganas la venta'} key={`${view}-${isOpen}`}>
                        {s[view].map((t, j) => (
                          <li className="l3-node" key={j}>
                            <span className="l3-ic" aria-hidden="true" dangerouslySetInnerHTML={html(`beat|${s.k}|${view}|${j}`, () => beatIcon(s.k, view, j))} />
                            <span className="l3-txt">
                              <span className="l3-tx">{t}</span>
                            </span>
                          </li>
                        ))}
                      </ol>
                      <div className="l3-ask">
                        {mine ? (
                          // Revisiting a stage already marked as a leak: move on, book, or undo the mark.
                          <div className="l3-reward">
                            {leaks.length >= 2 ? (
                              <div className="l3-btns l3-btns-stack">
                                <button type="button" className="l3-btn l3-btn-book" onClick={() => onBook?.('fuga')}>Agendar mi cita</button>
                                <button type="button" className="l3-btn l3-btn-sec" onClick={() => next(i)}>{i < last ? 'Siguiente etapa' : 'Ver mi mapa'} →</button>
                              </div>
                            ) : (
                              <button type="button" className="l3-btn l3-btn-pri l3-btn-full" onClick={() => next(i)}>{i < last ? 'Siguiente etapa' : 'Ver mi mapa'} →</button>
                            )}
                            <button type="button" className="l3-link l3-unmark" onClick={() => setMark(s.k, false)}>Quitar marca</button>
                          </div>
                        ) : (
                          <>
                            {/* Asked about the stage, not the story on screen, so it reads the same on both tabs. */}
                            <p className="l3-ask-q">¿Pierdes la venta en esta etapa?</p>
                            <div className="l3-btns">
                              <button type="button" className="l3-btn l3-btn-pri" onClick={() => answer(i, true)}>Sí, pierdo la venta</button>
                              <button type="button" className="l3-btn l3-btn-sec" onClick={() => answer(i, false)}>{i < last ? 'No, siguiente etapa' : 'No, ver mi mapa'}</button>
                            </div>
                            {/* With 2+ leaks the visitor can book right away; the button books the meeting, it
                                does not "review" the leaks by itself, so it says what it does. */}
                            {leaks.length >= 2 && (
                              <button type="button" className="l3-btn l3-btn-book l3-btn-full l3-book-now" onClick={() => onBook?.('fuga')}>Agendar mi cita</button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {!done && leaks.length > 0 && (
          <button type="button" className="l3-link l3-skip" onClick={finish}>Ver mi mapa ahora →</button>
        )}
      </div>

      {done && (
        <section className="l3-step l3-sum" ref={summaryRef} aria-labelledby="l3-sum-title">
          <p className="l3-step-lbl"><span className="l3-step-n" aria-hidden="true">3</span>Tu mapa de fugas</p>
          <h3 id="l3-sum-title" tabIndex={-1}>
            {leaks.length
              ? `Marcaste ${leaks.length} ${leaks.length === 1 ? 'etapa' : 'etapas'} donde se frena tu venta`
              : 'No marcaste ninguna etapa'}
          </h3>
          {leaks.length ? (
            // The map is a funnel in miniature made of the leaks, each with what the prediagnosis reviews there.
            <ol className="l3-map">
              {leaks.map((s, i) => (
                <li key={s.k} className="l3-map-row" data-leak="" style={{ '--i': i }}>
                  <span className="l3-map-bar">
                    <span className="l3-map-n" aria-hidden="true">{stages.indexOf(s) + 1}</span>
                    <span className="l3-map-t">{s.t}</span>
                    <span className="l3-map-drop" aria-hidden="true" />
                  </span>
                  <p className="l3-map-rev">{s.r}</p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="l3-sum-txt">Igual podemos revisar tu recorrido completo y confirmar si hay una fuga que no se ve a simple vista.</p>
          )}
          <p className="l3-sum-txt">En la reunión revisamos {leaks.length === 1 ? 'esa etapa' : leaks.length ? 'esas etapas' : 'tu recorrido'} contigo y te decimos qué conviene comprobar primero.</p>
          <button type="button" className="v4-btn v4-btn-pri v4-btn-full" onClick={() => onBook?.('fuga')}>
            {leaks.length ? 'Agendar mi cita' : 'Agendar prediagnóstico'}
          </button>
          <p className="l3-sum-meta">Presencial en Barranco o por Google Meet</p>
          <button type="button" className="l3-link l3-again" onClick={() => { setDone(false); show(0, { move: true }) }}>Volver a revisar las etapas</button>
        </section>
      )}
    </section>
  )
}
