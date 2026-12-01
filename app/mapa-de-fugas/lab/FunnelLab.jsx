'use client'
// Laboratorio del embudo: copia visual de la sección "¿Cómo te compran?" de ../MapaDeFugas.jsx con los
// ajustes de lectura propuestos. No envía eventos a GTM ni abre la agenda: es solo para probar.
import { useRef, useState } from 'react'
import { DM_Mono } from 'next/font/google'
import { J, JOURNEY_LABELS } from './stages'
import '../mapa-de-fugas.css'
import './funnel-lab.css'

const dmMono = DM_Mono({ subsets: ['latin'], weight: ['400', '500'], display: 'swap', variable: '--mdf-dmmono' })

const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`

const IC_MID = {
  reunion: svg('<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/>'),
  chat: svg('<path d="M20 12a7.5 7.5 0 0 1-10.9 6.7L4 20l1.3-4.2A7.5 7.5 0 1 1 20 12z"/>'),
  tienda: svg('<path d="M3 4h2.2l2.3 10.4a1.6 1.6 0 0 0 1.6 1.3h7.6a1.6 1.6 0 0 0 1.6-1.2L20 7.5H6"/><circle cx="10" cy="19.4" r="1.2"/><circle cx="17" cy="19.4" r="1.2"/>'),
}

// Each stage tells the same three-beat story: where the client starts, what happens next, how it ends.
// Only beats 2 and 3 get a label: the starting point reads as such on its own, so the eye goes straight
// to the step that matters.
const ROLES = {
  lose: ['', 'Aquí se frena', 'Resultado'],
  win: ['', 'Qué cambia', 'Resultado'],
}
const ICONS = {
  lose: [
    svg('<circle cx="12" cy="8" r="3.6"/><path d="M4.8 20a7.2 7.2 0 0 1 14.4 0"/>'),
    svg('<path d="M12 4.2 2.9 19.5h18.2z"/><path d="M12 10v4.2M12 17h.01"/>'),
    svg('<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M9.5 16 5.5 12l4-4M5.5 12H15"/>'),
  ],
  win: [
    svg('<circle cx="12" cy="8" r="3.6"/><path d="M4.8 20a7.2 7.2 0 0 1 14.4 0"/>'),
    svg('<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12h7M12.5 8.8l3.2 3.2-3.2 3.2"/>'),
    svg('<circle cx="12" cy="12" r="8.5"/><path d="m8.4 12.3 2.5 2.5 4.8-5.1"/>'),
  ],
}

const EMPTY = { reunion: {}, chat: {}, tienda: {} }
// Matches the panel's grid-template-rows transition in funnel-lab.css.
const MOTION_MS = 360

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export default function FunnelLab() {
  const [journey, setJourney] = useState('chat')
  const [open, setOpen] = useState(0)
  const [view, setView] = useState('lose')
  const [marked, setMarked] = useState(EMPTY)
  const [seen, setSeen] = useState({ ...EMPTY, chat: { medios: true } })
  const [done, setDone] = useState(false)
  const [labNote, setLabNote] = useState(false)
  const stageRefs = useRef([])
  const btnRefs = useRef([])
  const summaryRef = useRef(null)

  const stages = J[journey]
  const last = stages.length - 1
  const leaks = stages.filter((s) => marked[journey][s.k])
  const seenCount = stages.filter((s) => seen[journey][s.k]).length

  // Runs after the open/close transition, so scroll positions are measured on the final layout.
  const afterMotion = (fn) => setTimeout(fn, reducedMotion() ? 0 : MOTION_MS)

  function bringIntoView(el) {
    if (!el) return
    const top = el.getBoundingClientRect().top
    // Only scroll when the target is hidden under the header or sits low on the screen.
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
    markSeen(journey, i)
    if (move) {
      btnRefs.current[i]?.focus({ preventScroll: true })
      afterMotion(() => bringIntoView(stageRefs.current[i]))
    }
  }

  function toggle(i) {
    if (open === i) { setOpen(null); return }
    setDone(false)
    show(i)
  }

  function setMark(k, on) {
    setMarked((prev) => {
      const next = { ...prev, [journey]: { ...prev[journey] } }
      if (on) next[journey][k] = true
      else delete next[journey][k]
      return next
    })
  }

  function next(i) {
    if (i < last) show(i + 1, { move: true })
    else finish()
  }

  // "Sí" marks the stage and stays on it to show what we would review; "No" moves on.
  function answer(i, yes) {
    setMark(stages[i].k, yes)
    if (!yes) { next(i); return }
    // The pressed button is replaced by "Siguiente etapa": keep keyboard focus on the new button.
    setTimeout(() => stageRefs.current[i]?.querySelector('.lab-reward .lab-btn-pri')?.focus({ preventScroll: true }), 0)
  }

  function finish() {
    setOpen(null)
    setDone(true)
    setLabNote(false)
    afterMotion(() => {
      bringIntoView(summaryRef.current)
      summaryRef.current?.querySelector('h3')?.focus({ preventScroll: true })
    })
  }

  function changeJourney(j) {
    setJourney(j)
    setOpen(0)
    setView('lose')
    setDone(false)
    markSeen(j, 0)
  }

  function onTabKey(e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const v = view === 'lose' ? 'win' : 'lose'
    setView(v)
    e.currentTarget.parentElement.querySelector(`[data-v="${v}"]`)?.focus()
  }

  const progress = done
    ? 'Recorrido completo'
    : open !== null ? `Etapa ${open + 1} de ${stages.length}` : `${seenCount} de ${stages.length} revisadas`
  const leakTxt = leaks.length ? ` · ${leaks.length} ${leaks.length === 1 ? 'fuga' : 'fugas'}` : ''

  return (
    <div className={`mdf-v4 ${dmMono.variable}`}>
      <main className="lab-page">
        <div className="lab-col">
          <p className="lab-flag">
            <span className="lab-flag-tag">Laboratorio</span>
            Versión de prueba del embudo. <a href="/mapa-de-fugas">Ver la versión actual →</a>
          </p>

          <section className="fn-wrap lab-card" aria-labelledby="lab-title">
            <header className="lab-head">
              <h2 id="lab-title" className="lab-title">¿Dónde se te frena la venta?</h2>
              <p className="lab-lead">Recorre las 6 etapas por las que pasa un cliente y marca las que te suenan. Al final verás tu mapa de fugas.</p>
            </header>

            <div className="lab-step">
              <p className="lab-step-lbl" id="lab-s1"><span className="lab-step-n" aria-hidden="true">1</span>¿Cómo te compran?</p>
              <div className="tabs" role="group" aria-labelledby="lab-s1">
                {Object.keys(JOURNEY_LABELS).map((j) => (
                  <button key={j} type="button" className="tab" aria-pressed={journey === j} onClick={() => changeJourney(j)}>
                    <span className="tab-ico" aria-hidden="true" dangerouslySetInnerHTML={{ __html: IC_MID[j] }} />
                    {JOURNEY_LABELS[j]}
                  </button>
                ))}
              </div>
            </div>

            <div className="lab-step">
              <div className="lab-step-row">
                <p className="lab-step-lbl" id="lab-s2"><span className="lab-step-n" aria-hidden="true">2</span>Revisa cada etapa</p>
                {/* The bar below is the only visible progress; the text stays for screen readers. */}
                <p className="sr-only" aria-live="polite">{progress}{leakTxt}</p>
                {leaks.length > 0 && (
                  <span className="lab-count" aria-hidden="true">{leaks.length} {leaks.length === 1 ? 'fuga' : 'fugas'}</span>
                )}
              </div>
              <ol className="lab-progress" aria-hidden="true">
                {stages.map((s, i) => (
                  <li key={s.k} data-state={marked[journey][s.k] ? 'mine' : open === i ? 'now' : seen[journey][s.k] ? 'seen' : 'todo'} />
                ))}
              </ol>

              <div className="lab-funnel" role="group" aria-labelledby="lab-s2">
                {stages.map((s, i) => {
                  const isOpen = open === i
                  const mine = Boolean(marked[journey][s.k])
                  const wasSeen = Boolean(seen[journey][s.k])
                  return (
                    <div
                      key={`${journey}-${s.k}`}
                      className="lab-stage"
                      style={{ '--i': i }}
                      ref={(el) => { stageRefs.current[i] = el }}
                      data-open={isOpen ? '1' : undefined}
                      data-mine={mine ? '1' : undefined}
                    >
                      <h3 className="lab-sh-h">
                        <button
                          type="button"
                          className="lab-sh"
                          ref={(el) => { btnRefs.current[i] = el }}
                          aria-expanded={isOpen}
                          onClick={() => toggle(i)}
                        >
                          <span className="lab-shape">
                            <span className="lab-n" aria-hidden="true">{i + 1}</span>
                            <span className="lab-st"><span className="sr-only">Etapa {i + 1} de {stages.length}: </span>{s.t}</span>
                            <span className="lab-status" aria-hidden="true">
                              {mine ? <span className="lab-tag">Fuga</span> : wasSeen && !isOpen ? <span className="lab-seen">✓</span> : null}
                              <span className="lab-chev" />
                            </span>
                            {mine && <span className="sr-only">, marcada como fuga</span>}
                          </span>
                        </button>
                      </h3>

                      <div className="lab-panel" inert={isOpen ? undefined : ''}>
                        <div className="lab-clip">
                          <div className="lab-pc" data-v={view}>
                            {/* No repeated question: the stage header ("¿Te ven?") already names it. */}
                            <div className="tabs2" role="tablist" aria-label="Qué ocurre en esta etapa">
                              <button type="button" className="tab2" data-v="lose" role="tab" aria-selected={view === 'lose'} tabIndex={view === 'lose' ? 0 : -1} onKeyDown={onTabKey} onClick={() => setView('lose')}><span className="ck" aria-hidden="true">✕</span>Pierdes la venta:</button>
                              <button type="button" className="tab2" data-v="win" role="tab" aria-selected={view === 'win'} tabIndex={view === 'win' ? 0 : -1} onKeyDown={onTabKey} onClick={() => setView('win')}><span className="ck" aria-hidden="true">✓</span>Ganas la venta:</button>
                            </div>
                            <ol className="lab-path" data-v={view} role="tabpanel" aria-label={view === 'lose' ? 'Pierdes la venta' : 'Ganas la venta'} key={`${view}-${isOpen}`}>
                              {s[view].map((t, j) => (
                                <li className="lab-node" key={j}>
                                  <span className="lab-ic" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[view][j] }} />
                                  {/* The sentence comes first so "Pero…" reads straight on from the step before;
                                      the label follows as a caption naming what just happened. */}
                                  <span className="lab-txt">
                                    <span className="lab-tx">{t}</span>
                                    {ROLES[view][j] && <span className="lab-role">{ROLES[view][j]}</span>}
                                  </span>
                                </li>
                              ))}
                            </ol>
                            <div className="lab-ask">
                              {mine ? (
                                // "Sí, me pasa" answers with what Manya would review: the explanation arrives
                                // as a response to the visitor's choice, not as reading before it.
                                <div className="lab-reward">
                                  <p className="lab-rev"><b>En el prediagnóstico:</b> {s.r}</p>
                                  <button type="button" className="lab-btn lab-btn-pri lab-btn-full" onClick={() => next(i)}>{i < last ? 'Siguiente etapa' : 'Ver mi mapa'} →</button>
                                  <button type="button" className="lab-link lab-unmark" onClick={() => setMark(s.k, false)}>Quitar marca</button>
                                </div>
                              ) : (
                                <>
                                  <p className="lab-ask-q">¿Te pasa algo parecido?</p>
                                  <div className="lab-btns">
                                    <button type="button" className="lab-btn lab-btn-pri" onClick={() => answer(i, true)}>Sí, me pasa</button>
                                    <button type="button" className="lab-btn lab-btn-sec" onClick={() => answer(i, false)}>{i < last ? 'No, siguiente etapa' : 'No, ver mi mapa'}</button>
                                  </div>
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
                <button type="button" className="lab-link lab-skip" onClick={finish}>Ver mi mapa ahora →</button>
              )}
            </div>

            {done && (
              <section className="lab-step lab-sum" ref={summaryRef} aria-labelledby="lab-sum-title">
                <p className="lab-step-lbl"><span className="lab-step-n" aria-hidden="true">3</span>Tu mapa de fugas</p>
                <h3 id="lab-sum-title" tabIndex={-1}>
                  {leaks.length
                    ? `Marcaste ${leaks.length} ${leaks.length === 1 ? 'etapa' : 'etapas'} donde se frena tu venta`
                    : 'No marcaste ninguna etapa'}
                </h3>
                {leaks.length ? (
                  <ul className="lab-sum-list">
                    {leaks.map((s) => (
                      <li key={s.k}><span className="lab-sum-n">{stages.indexOf(s) + 1}</span>{s.t}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="lab-sum-txt">Igual podemos revisar tu recorrido completo y confirmar si hay una fuga que no se ve a simple vista.</p>
                )}
                <p className="lab-sum-txt">En 30 minutos revisamos {leaks.length === 1 ? 'esa etapa' : leaks.length ? 'esas etapas' : 'tu recorrido'} contigo y te decimos qué conviene comprobar primero.</p>
                <button type="button" className="v4-btn v4-btn-pri v4-btn-full" onClick={() => setLabNote(true)}>
                  {leaks.length ? `Revisar ${leaks.length === 1 ? 'mi fuga' : `mis ${leaks.length} fugas`} gratis` : 'Agendar prediagnóstico gratis'}
                </button>
                <p className="lab-sum-meta">Presencial en Barranco o por Google Meet</p>
                {labNote && (
                  <p className="lab-note" role="status">Laboratorio: en la versión final este botón abre la agenda con tus fugas ya cargadas.</p>
                )}
                <button type="button" className="lab-link lab-again" onClick={() => { setDone(false); show(0, { move: true }) }}>Volver a revisar las etapas</button>
              </section>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}
