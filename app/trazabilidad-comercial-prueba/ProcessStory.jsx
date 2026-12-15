'use client'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { tf } from '@/components/tina-copy'
import './process-story.css'

// Process stepper with one living scene: the ad, the central lead/opportunity frame, the WhatsApp
// conversation, the sale and the dashboard are the same pieces through the four steps. CSS moves
// them between the states (.at-0 diagnostic, .at-1 measurement on the ad, .at-2 CRM + WhatsApp
// connected, .at-3 sale and dashboard) and draws the attribution lines as each link connects.
//
// Two layouts:
// - pin (any width, with motion): the section pins and the page's own vertical scroll walks the steps.
//   Each step owns one zone of the pinned range (the last one half a zone, then the pin releases); the
//   line to the next step fills with the scroll and the step changes when it is full. The scene and the
//   text swap sides on every step, so the drawing travels across while it morphs into the next state.
//   On phones the scene sits above the text; the swap becomes the scene drifting to the other side and
//   the text sliding in from the opposite one.
//   Nothing intercepts the wheel or snaps: the steps follow wherever the reader stops. Once all steps were
//   shown and the reader scrolls past, the section settles on the last step (the pin track is dropped
//   without moving anything on screen); only «Ver de nuevo» re-arms it.
// - stack (reduced motion, short windows and the server render, so it is also the no-script
//   layout): the four steps one under the other, each with its own state of the scene. Static: no
//   card reveals or entrance animations.

// uid: each scene on the page would need its own gradient id if it had gradients; this scene draws
// only flat fills and strokes, so multiple instances share the same CSS.
function Scene({ at }) {
  return (
    <svg className={`sc at-${at}`} viewBox="0 0 480 300" focusable="false" aria-hidden="true">
      {/* central frame: the lead / opportunity record, centred and always present */}
      <g className="sc-frame">
        <rect x="166" y="54" width="148" height="192" rx="14" className="sc-frame-bg" />
        <path d="M166 88 H314" className="sc-frame-bar" />
        <circle cx="186" cy="71" r="7" className="sc-avatar" />
        <path d="M200 68 h76 M200 76 h48" className="sc-lines" />
        <rect x="182" y="106" width="116" height="12" rx="6" className="sc-field" />
        <rect x="182" y="126" width="86" height="12" rx="6" className="sc-field sc-field-2" />
        {/* origin identifiers (UTM, click ID, first touch) appear once the lead is connected */}
        <g className="sc-chips">
          <rect x="182" y="152" width="116" height="16" rx="8" />
          <rect x="182" y="174" width="92" height="16" rx="8" />
          <rect x="182" y="196" width="104" height="16" rx="8" />
        </g>
        <rect x="182" y="220" width="62" height="14" rx="7" className="sc-status" />
        <g className="sc-check">
          <circle cx="286" cy="227" r="11" />
          <path d="M281 227.5 l3.4 3.4 l6.4 -6.8" />
        </g>
      </g>

      {/* ad campaign card: left, the source of the lead */}
      <g className="sc-ad">
        <rect x="20" y="64" width="118" height="88" rx="10" className="sc-card" />
        <rect x="30" y="74" width="98" height="36" rx="6" className="sc-thumb" />
        <path d="M72 84 l0 16 l14 -8 z" className="sc-play" />
        <path d="M30 120 h70 M30 130 h46" className="sc-lines" />
        <rect x="88" y="126" width="40" height="14" rx="7" className="sc-pill-rose" />
      </g>
      {/* measurement tag attached to the ad from step 2 */}
      <g className="sc-tag">
        <rect x="86" y="34" width="52" height="22" rx="11" />
        <path d="M101 45 l4 4 l8 -8" className="sc-tag-ck" />
      </g>

      {/* WhatsApp conversation: right top, enters from its own edge on phones */}
      <g className="sc-chat">
        <rect x="344" y="60" width="116" height="84" rx="16" className="sc-card" />
        <path d="M358 144 l-6 12 l16 -12 z" className="sc-bubble-tail" />
        <circle cx="364" cy="78" r="7" className="sc-chat-dot" />
        <path d="M378 76 h58 M360 96 h84 M360 110 h60" className="sc-lines" />
        <circle cx="440" cy="126" r="4" className="sc-chat-ok" />
      </g>

      {/* sale: right bottom, appears at step 4 */}
      <g className="sc-sale">
        <rect x="344" y="190" width="116" height="70" rx="12" className="sc-card" />
        <circle cx="368" cy="225" r="13" className="sc-sale-ring" />
        <path d="M362 225.5 l4 4 l7.5 -8" className="sc-sale-ck" />
        <path d="M390 216 h52 M390 230 h38" className="sc-lines" />
      </g>

      {/* commercial dashboard: left bottom, appears at step 4 */}
      <g className="sc-chart">
        <rect x="20" y="190" width="126" height="84" rx="12" className="sc-card" />
        <path d="M36 248 h94 M36 224 h94 M36 200 h94" className="sc-grid" />
        <path d="M38 252 L62 236 L82 243 L112 210" pathLength="1" className="sc-chart-line" />
        <circle cx="112" cy="210" r="5" className="sc-chart-dot" />
      </g>

      {/* attribution wires: dashed while the link is missing, solid blue once it connects */}
      <g className="sc-att">
        <path d="M138 108 H166" className="sc-wire" />
        <path d="M138 108 H166" pathLength="1" className="sc-flow sc-flow-0" />
        <path d="M314 100 H344" className="sc-wire" />
        <path d="M314 100 H344" pathLength="1" className="sc-flow sc-flow-1" />
        <path d="M314 225 H344" className="sc-wire" />
        <path d="M314 225 H344" pathLength="1" className="sc-flow sc-flow-2" />
        <path d="M146 232 H166" className="sc-wire" />
        <path d="M146 232 H166" pathLength="1" className="sc-flow sc-flow-3" />
      </g>

      {/* magnifier: diagnostic step only */}
      <g className="sc-lens">
        <circle cx="240" cy="150" r="34" />
        <path d="M264 174 l20 20" />
        <path d="M232 150 h16 M240 142 v16" className="sc-lens-plus" />
      </g>
    </svg>
  )
}

const clamp01 = (v) => Math.min(1, Math.max(0, v))
// Layout effects run before paint on the client; on the server they would only warn
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect
// Pinned at every width (phones too) unless motion is reduced or the window is too short for the frame.
// The same query picks the layout in process-story.css, so the first paint is already the right one.
const PIN_QUERY = '(prefers-reduced-motion: no-preference) and (min-height: 560px) and (scripting: enabled)'

// Remembers that the section already settled in this tab. A reload while below the section (after it
// was settled and the long track was dropped) restores it completed at step 4 instead of landing
// inside the long track; «Ver de nuevo» clears the flag.
const DONE_KEY = 'manya_tc_process_done'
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

export default function ProcessStory({ copy, tina, items, itemsCopy }) {
  const root = useRef(null) // the pinned stepper
  const section = useRef(null)
  const track = useRef(null)
  const pin = useRef(null)
  const [mode, setMode] = useState('pin') // drives the logic only; CSS shows the matching layout
  const [active, setActive] = useState(0)
  const [checked, setChecked] = useState(-1) // the step whose check is showing for a second
  const [done, setDone] = useState(false) // walked through and left: the pin is gone until «Ver de nuevo»
  const activeRef = useRef(0)
  const doneRef = useRef(false)
  const checkTimer = useRef(null)
  const last = items.length - 1
  const zones = last + 0.5 // one zone per step, half a zone for the last one

  // Follow the layout CSS picked, and again when the window or the motion setting changes
  useIsoLayoutEffect(() => {
    const mq = window.matchMedia(PIN_QUERY)
    const pick = () => setMode(mq.matches ? 'pin' : 'stack')
    pick()
    mq.addEventListener('change', pick)
    return () => mq.removeEventListener('change', pick)
  }, [])

  // Reload after the section was settled: apply the stored completed state only when, once the
  // browser has restored the scroll position, the section ends up above the viewport (the reader was
  // below it). For a reload at the top, a reload near the section or any other navigation, drop the
  // mark and leave the story normal. While the restored scroll travels, the completed layout is kept
  // tentatively so the long track is already dropped and the steps are not replayed.
  useIsoLayoutEffect(() => {
    if (!hasStoredDone() || !section.current) return undefined
    if (!isReloadNavigation()) {
      storeDone(false)
      return undefined
    }
    const el = section.current
    const ps = root.current
    el.setAttribute('data-done', '')
    doneRef.current = true
    activeRef.current = last
    setDone(true)
    setActive(last)
    setChecked(-1)
    if (ps) {
      ps.setAttribute('data-ready', '')
      ps.setAttribute('data-instant', '')
      window.setTimeout(() => ps.removeAttribute('data-instant'), 150)
    }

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
      // Measured in the settled layout already applied above: bottom <= 0 means the section sits
      // entirely above the viewport, i.e. the restored position is below the section.
      if (section.current.getBoundingClientRect().bottom <= 0) {
        stop()
        return
      }
      stop()
      el.removeAttribute('data-done')
      storeDone(false)
      doneRef.current = false
      activeRef.current = 0
      setDone(false)
      setActive(0)
      setChecked(-1)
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

  // Every change of step goes through commit: the just-finished step flashes a check, then its number.
  function commit(next) {
    const prev = activeRef.current
    if (next === prev) return
    activeRef.current = next
    setActive(next)
    if (next > prev && canMove()) {
      setChecked(prev)
      clearTimeout(checkTimer.current)
      checkTimer.current = setTimeout(() => setChecked(-1), 1000)
    }
  }
  function canMove() {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: no-preference)').matches
  }
  useEffect(() => () => clearTimeout(checkTimer.current), [])

  // Once every step was shown and the reader has scrolled past the pin, the section settles on the last step:
  // the track drops to one window, and the scroll position moves back by the length it lost, so nothing on
  // screen jumps and scrolling back up no longer walks the steps (only «Ver de nuevo» re-arms it).
  function settle() {
    // Measure the section's bottom, not the track: everything below follows it, so moving the scroll by
    // exactly its shift keeps whatever is on screen in place.
    const before = section.current.getBoundingClientRect().bottom
    const html = document.documentElement
    const anchor = html.style.overflowAnchor
    html.style.overflowAnchor = 'none'
    section.current.setAttribute('data-done', '')
    const shift = section.current.getBoundingClientRect().bottom - before
    if (shift) window.scrollTo({ top: window.scrollY + shift, behavior: 'instant' })
    html.style.overflowAnchor = anchor
    doneRef.current = true
    storeDone(true)
    setDone(true)
  }

  // «Ver de nuevo»: re-arm the pin and put the reader at its start, with the frame where it was on screen
  function replay() {
    const html = document.documentElement
    const anchor = html.style.overflowAnchor
    html.style.overflowAnchor = 'none'
    const frameTop = pin.current.getBoundingClientRect().top
    doneRef.current = false
    storeDone(false)
    section.current.removeAttribute('data-done')
    activeRef.current = 0
    setDone(false)
    setActive(0)
    setChecked(-1)
    const trackTop = window.scrollY + track.current.getBoundingClientRect().top
    window.scrollTo({ top: trackTop - Math.max(0, frameTop), behavior: 'instant' })
    html.style.overflowAnchor = anchor
  }

  // settled: the lines follow the step that is shown
  useEffect(() => {
    if (!done || !root.current) return
    for (let i = 0; i < last; i++) root.current.style.setProperty(`--f${i}`, i < active ? '1' : '0')
  }, [done, active, last])

  // pin: the scroll position inside the track drives the step and the fill of each line
  useEffect(() => {
    if (mode !== 'pin' || done || doneRef.current) return undefined
    const el = track.current
    let raf = 0, instantTimer = 0, settleTimer = 0
    // The first sync (a reload restored mid-page, or back/forward) jumps straight to the step: no travel
    const ps = root.current
    ps.setAttribute('data-instant', '')
    const release = () => { clearTimeout(instantTimer); instantTimer = setTimeout(() => ps.removeAttribute('data-instant'), 150) }
    if (document.readyState === 'complete') release()
    else window.addEventListener('load', release, { once: true })
    const update = () => {
      raf = 0
      if (doneRef.current) return // settled in this same pass (the re-render has not dropped this effect yet)
      const r = el.getBoundingClientRect()
      const range = r.height - window.innerHeight
      const t = (range > 0 ? clamp01(-r.top / range) : 0) * zones
      for (let i = 0; i < last; i++) root.current.style.setProperty(`--f${i}`, clamp01(t - i).toFixed(4))
      commit(Math.min(last, Math.floor(t)))
      // Settle only once the whole track is above the window and the scroll has come to rest: dropping the
      // track and moving the scroll position while the frame is on screen, or mid wheel/momentum scroll,
      // reads as the page reloading.
      clearTimeout(settleTimer)
      if (activeRef.current === last && r.bottom <= 0) settleTimer = setTimeout(trySettle, 220)
    }
    const trySettle = () => {
      if (doneRef.current || activeRef.current !== last) return
      if (el.getBoundingClientRect().bottom <= 0) settle()
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update) }
    update()
    ps.setAttribute('data-ready', '') // synced with the scroll position: the CSS wait can end
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    window.addEventListener('load', onScroll)
    window.addEventListener('pageshow', onScroll)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(instantTimer)
      clearTimeout(settleTimer)
      ps.removeAttribute('data-instant')
      window.removeEventListener('load', release)
      window.removeEventListener('load', onScroll)
      window.removeEventListener('pageshow', onScroll)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [mode, done, zones, last]) // eslint-disable-line react-hooks/exhaustive-deps

  // A step button scrolls the page to where that step starts and the scroll does the rest; once the section
  // has settled it just shows that step
  function go(i) {
    const el = track.current
    if (mode !== 'pin' || doneRef.current || !el) { commit(i); return }
    const r = el.getBoundingClientRect()
    const range = r.height - window.innerHeight
    const top = window.scrollY + r.top + (i === 0 ? 0 : (range / zones) * i + 2)
    window.scrollTo({ top, behavior: canMove() ? 'smooth' : 'auto' })
  }

  return (
    <section className="tc-light tc-process" id="proceso" ref={section} data-mode={mode} data-done={done ? '' : undefined}>
      <div className="ps-track" ref={track} style={{ '--zones': zones }}>
        <div className="ps-pin" ref={pin}>
          <div className="v4-wrap">
            <div className="tc-head">
              <span className="kick" data-tina-field={tf(tina, 'kicker')}>{copy.kicker}</span>
              <h2 className="tc-h2" data-tina-field={tf(tina, 'titleLead')}>{copy.titleLead} <span className="mark" data-tina-field={tf(tina, 'titleAccent')}>{copy.titleAccent}</span></h2>
            </div>

            {/* Both layouts are rendered; CSS shows one (the same query as PIN_QUERY) */}
            <div className="ps" ref={root}>
              <ol className="ps-steps" role="list">
                {items.map((item, i) => (
                  <li key={i} data-state={i === active ? 'on' : i < active ? 'done' : 'todo'} data-check={checked === i ? '' : undefined}>
                    <button type="button" aria-current={i === active ? 'step' : undefined} aria-controls="ps-panel" aria-label={`${item.n || i + 1} ${item.short ? `${item.short}: ` : ''}${item.title}`} onClick={() => go(i)}>
                      <span className="ps-n">
                        <span className="ps-num" data-tina-field={tf(itemsCopy?.[i], 'n')}>{item.n}</span>
                        <svg className="ps-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" /></svg>
                      </span>
                      <span className="ps-short" data-tina-field={tf(itemsCopy?.[i], 'short')}>{item.short || item.title}</span>
                    </button>
                    {i < last && (
                      <span className="ps-line" aria-hidden="true">
                        <i style={{ transform: `scaleX(var(--f${i}, 0))` }} />
                      </span>
                    )}
                  </li>
                ))}
              </ol>

              <div className="ps-panel" id="ps-panel" data-side={active % 2}>
                <div className="ps-stage"><Scene at={Math.min(active, 3)} /></div>
                <div className="ps-copy" aria-live="polite">
                  {items.map((item, i) => (
                    <div key={i} className="ps-text" data-on={i === active ? '' : undefined}>
                      <h3 data-tina-field={tf(itemsCopy?.[i], 'title')}>{item.title}</h3>
                      <p data-tina-field={tf(itemsCopy?.[i], 'text')}>{item.text}</p>
                    </div>
                  ))}
                  {/* Only on the last step; on the others it keeps its room hidden (visibility: hidden is out of the
                      tab order and the accessibility tree), so the frame does not jump when it appears */}
                  <button type="button" className="ps-next" onClick={replay} data-off={active === last ? undefined : ''}>
                    <span data-tina-field={tf(tina, 'restart')}>{copy.restart}</span>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5" /></svg>
                  </button>
                </div>
              </div>
            </div>

            <ol className="ps-stack" role="list">
              {items.map((item, i) => (
                <li key={i} className="ps-panel ps-card" data-side={i % 2}>
                  <div className="ps-stage"><Scene at={Math.min(i, 3)} /></div>
                  <div className="ps-copy">
                    <p className="ps-label">
                      <span className="ps-n" data-tina-field={tf(itemsCopy?.[i], 'n')}>{item.n || i + 1}</span>
                      <span data-tina-field={tf(itemsCopy?.[i], 'short')}>{item.short}</span>
                    </p>
                    <h3 data-tina-field={tf(itemsCopy?.[i], 'title')}>{item.title}</h3>
                    <p data-tina-field={tf(itemsCopy?.[i], 'text')}>{item.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  )
}
