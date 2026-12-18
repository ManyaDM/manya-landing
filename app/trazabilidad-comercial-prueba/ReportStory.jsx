'use client'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { tf } from '@/components/tina-copy'
import './report-story.css'

// Section 2 «El camino de una venta» told with what the client actually looks at: the sales list of
// their CRM. In «Hoy» the report is grey and «Llegó por» and «Campaña» are blank; in «Manya conecta» the
// colour spreads out of the Manya logo and Manya's cursor fills both cells, row by row; in «Con trazabilidad» the rows sort by campaign and
// the totals per campaign fill their bars. The scroll drives it inside a pinned frame.
// Pin, settle and snap follow JourneyStory (and LogoRelief): the long track drops once the story is seen
// and the scroll is compensated; after that it snaps only when approaching, within 13% of the viewport.
// Reduced motion, short windows and no script get the finished report with the three texts.

const clamp01 = (v) => Math.min(1, Math.max(0, v))
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect
const PIN_QUERY = '(prefers-reduced-motion: no-preference) and (min-height: 560px) and (scripting: enabled)'
// Phones: fewer rows, so the pinned report leaves room for the browser bars
const COMPACT_QUERY = '(max-width: 560px)'
const COMPACT_ROWS = 5

const THRESH1 = 0.32 // «Manya conecta»: the first row gets its campaign
const FILL_END = 0.64 // the last row gets its campaign
const THRESH2 = 0.72 // «Con trazabilidad»: rows sort by campaign, totals fill
const SETTLE_AT = 1
const SNAP_RANGE = 0.13
const COUNT_MS = 900

const money = (n) => `S/ ${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`

// Remembers the settled state for this tab (same contract as JourneyStory)
const DONE_KEY = 'manya_tc_report_done'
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

// Campaign totals in order of first appearance; the first campaign is pink, the next ones blue
function groupByCampaign(rows) {
  const out = []
  for (const row of rows) {
    let g = out.find((x) => x.name === row.campaign)
    if (!g) { g = { name: row.campaign, total: 0, count: 0, tone: out.length === 0 ? 'a' : 'b' }; out.push(g) }
    g.total += Number(row.amount) || 0
    g.count += 1
  }
  return out
}

// Soft avatar colors, one per row (light background, dark initial)
const AVATARS = [
  ['#ffe4ef', '#c4005a'], ['#e1efff', '#0b5fb8'], ['#e6f7ec', '#15803d'], ['#fff1dc', '#b45309'],
  ['#efe8ff', '#6d28d9'], ['#e0f6f6', '#0f766e'], ['#fde8e8', '#b91c1c'], ['#e8ecf6', '#3a4a6d'],
]

// Lucide app-window (ISC): a lead that came from the web form
const WEB_ICON = (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <rect x="2" y="4" width="20" height="16" rx="2" /><path d="M10 4v4M2 8h20M6 4v4" />
  </svg>
)

function Report({ copy, tina, rows, state, filled, count, logos }) {
  const cols = copy.cols || []
  const tools = copy.tools || []
  const groups = groupByCampaign(rows)
  const top = Math.max(1, ...groups.map((g) => g.total))
  const sum = rows.reduce((v, row) => v + (Number(row.amount) || 0), 0) || 1
  const tone = Object.fromEntries(groups.map((g) => [g.name, g.tone]))
  // «Con trazabilidad»: rows sort by campaign (best first), then by amount
  const order = rows
    .map((row, i) => ({ i, g: groups.findIndex((x) => x.name === row.campaign), amount: Number(row.amount) || 0 }))
    .sort((a, b) => a.g - b.g || b.amount - a.amount)
    .map((x) => x.i)
  // «Hoy» and «Manya conecta»: money sold without a campaign, going down as the cells fill
  const blindRows = state === 2 ? [] : rows.slice(filled)
  const blind = blindRows.reduce((v, row) => v + (Number(row.amount) || 0), 0)
  const tracked = Math.round(((sum - blind) / sum) * 100)
  const blindCount = (copy.blindCount || '').replace('{n}', blindRows.length).replace('{total}', rows.length)
  const colClass = ['is-name', 'is-date', 'is-channel', 'is-amount', 'is-camp']

  return (
    <div className="rpt-window" data-state={state} style={{ '--rows': rows.length }}>
      <div className="rpt-bar">
        <span className="rpt-dots" aria-hidden="true"><i /><i /><i /></span>
        <b data-tina-field={tf(tina, 'reportTitle')}>{copy.reportTitle}</b>
        <span className="rpt-tag" data-tina-field={tf(tina, 'reportTag')}>{copy.reportTag}</span>
        <div className="rpt-tools">
          <span className="rpt-tools-label">
            <span className="is-off" data-tina-field={tf(tina, 'reportOff')}>{copy.reportOff}</span>
            <span className="is-on">
              <span data-tina-field={tf(tina, 'reportOn')}>{copy.reportOn}</span>
              <img className="rpt-on-logo" src="/mapa-de-fugas-b/manya.svg" alt="Manya" width="54" height="18" />
            </span>
          </span>
          <ul>
            {tools.map((tool, i) => (
              <li key={i} style={{ '--i': i }} title={tool.name}>
                <img src={tool.src} alt={tool.name} width="18" height="18" loading="lazy" decoding="async" />
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* the table takes the window; the totals sit beside it on wide screens and under it on phones */}
      <div className="rpt-main">
        <div className="rpt-table" role="table" aria-label={copy.reportTitle}>
          <div className="rpt-thead" role="row">
            {cols.map((col, i) => (
              <span key={i} role="columnheader" className={colClass[i]} data-tina-field={tf(tina, 'cols', i)}>{col}</span>
            ))}
          </div>
          <div className="rpt-body" role="rowgroup">
            {rows.map((row, i) => {
              const isFilled = i < filled
              const t = tone[row.campaign]
              const [bg, fg] = AVATARS[i % AVATARS.length]
              const web = row.channel === 'web'
              return (
                <div
                  key={i}
                  className="rpt-row"
                  role="row"
                  data-filled={isFilled ? '' : undefined}
                  data-tone={t}
                  style={{ '--pos': state === 2 ? order.indexOf(i) : i }}
                >
                  <span role="cell" className="rpt-name">
                    <i aria-hidden="true" style={{ background: bg, color: fg }}>{(row.name || '?').slice(0, 1)}</i>
                    <span data-tina-field={tf(tina?.rows?.[i], 'name')}>{row.name}</span>
                  </span>
                  <span role="cell" className="rpt-date" data-tina-field={tf(tina?.rows?.[i], 'date')}>{row.date}</span>
                  {/* «Llegó por» and «Campaña» start blank: Manya's cursor fills both, row by row */}
                  <span role="cell" className="rpt-channel">
                    <span className="rpt-blank" aria-hidden="true" />
                    {!isFilled && <span className="rpt-sr">{copy.emptyCell}</span>}
                    <span className={`rpt-via ${web ? 'is-web' : 'is-wa'}`} aria-hidden={isFilled ? undefined : 'true'}>
                      {web ? WEB_ICON : <img src={tools[3]?.src || '/trazabilidad-comercial/whatsapp.svg'} alt="" width="14" height="14" loading="lazy" decoding="async" />}
                      <span data-tina-field={tf(tina, web ? 'channelWeb' : 'channelWhatsapp')}>{web ? copy.channelWeb : copy.channelWhatsapp}</span>
                    </span>
                  </span>
                  <span role="cell" className="rpt-amount" data-tina-field={tf(tina?.rows?.[i], 'amount')}>{money(row.amount)}</span>
                  <span role="cell" className="rpt-camp">
                    <span className="rpt-blank" aria-hidden="true" />
                    {!isFilled && <span className="rpt-sr" data-tina-field={tf(tina, 'emptyCell')}>{copy.emptyCell}</span>}
                    <span className={`rpt-chip is-${t}`} aria-hidden={isFilled ? undefined : 'true'}>
                      <img src={logos[row.source] || logos.meta} alt="" width="14" height="14" loading="lazy" decoding="async" />
                      <span data-tina-field={tf(tina?.rows?.[i], 'campaign')}>{row.campaign}</span>
                    </span>
                  </span>
                </div>
              )
            })}
            {/* «Manya conecta»: a Figma-style cursor taps «Llegó por», then «Campaña», on each row */}
            <div className="rpt-lane" aria-hidden="true" data-on={state === 1 ? '' : undefined} style={{ '--cur': Math.max(0, Math.min(filled, rows.length) - 1) }}>
              <span className="rpt-cursor" key={filled}>
                <svg viewBox="0 0 16 18" width="16" height="18"><path d="M1.5 1.5v13.2l3.6-3.4 2.4 5.2 2.3-1-2.4-5.1h5z" /></svg>
                <b data-tina-field={tf(tina, 'cursorName')}>{copy.cursorName || 'Manya'}</b>
              </span>
            </div>
          </div>
          <div className="rpt-foot" role="row">
            <span role="cell" data-tina-field={tf(tina, 'totalLabel')}>{(copy.totalLabel || '').replace('{n}', rows.length)}</span>
            <span role="cell" className="rpt-amount">{money(sum)}</span>
          </div>
        </div>

        <div className="rpt-sum" data-blind={blindRows.length ? '' : undefined}>
          <div className="rpt-blind">
            <span className="rpt-sum-title" data-tina-field={tf(tina, 'blindLabel')}>{copy.blindLabel}</span>
            <strong>{money(blind)}</strong>
            <span className="rpt-blind-count" data-tina-field={tf(tina, 'blindCount')}>{blindCount}</span>
            {/* how much of the month already carries its campaign: 0% in «Hoy», it grows with each row */}
            <div className="rpt-meter" style={{ '--t': tracked / 100 }}>
              <span data-tina-field={tf(tina, 'trackedLabel')}>{copy.trackedLabel}</span>
              <b>{tracked}%</b>
              <em aria-hidden="true"><s /></em>
            </div>
          </div>
          <div className="rpt-totals">
            <span className="rpt-sum-title" data-tina-field={tf(tina, 'totalsTitle')}>{copy.totalsTitle}</span>
            <ul>
              {groups.map((g) => (
                <li key={g.name} className={`is-${g.tone}`} style={{ '--w': (g.total / top).toFixed(3) }}>
                  <span className="rpt-sum-name">{g.name}<small>{(copy.campaignCount || '').replace('{n}', g.count).replace('{p}', Math.round((g.total / sum) * 100))}</small></span>
                  <em aria-hidden="true"><s /></em>
                  <b>{state === 2 ? money(g.total * count) : '—'}</b>
                </li>
              ))}
            </ul>
            <p className="rpt-verdict" data-tina-field={tf(tina, 'verdict')}>{copy.verdict}</p>
          </div>
        </div>
      </div>
      {/* «Hoy» is grey; from «Manya conecta» the colour spreads out of the Manya logo like paint */}
      <div className="rpt-paint" aria-hidden="true" />
    </div>
  )
}

export default function ReportStory({ copy, tina, states }) {
  const section = useRef(null)
  const track = useRef(null)
  const root = useRef(null)
  const [mode, setMode] = useState('pin')
  const [active, setActive] = useState(0)
  const [filled, setFilled] = useState(0)
  const [done, setDone] = useState(false)
  const [count, setCount] = useState(1)
  const [compact, setCompact] = useState(false)
  const activeRef = useRef(0)
  const filledRef = useRef(0)
  const doneRef = useRef(false)
  const armedRef = useRef(false)
  const last = Math.max(0, states.length - 1)
  const allRows = copy.rows || []
  const rows = compact ? allRows.slice(0, COMPACT_ROWS) : allRows
  const tools = copy.tools || []
  const logos = { meta: tools[2]?.src || '/trazabilidad-comercial/meta.svg', google: '/trazabilidad-comercial/google-ads.svg' }

  useIsoLayoutEffect(() => {
    const mq = window.matchMedia(PIN_QUERY)
    const small = window.matchMedia(COMPACT_QUERY)
    const pick = () => { setMode(mq.matches ? 'pin' : 'stack'); setCompact(small.matches) }
    pick()
    mq.addEventListener('change', pick)
    small.addEventListener('change', pick)
    return () => { mq.removeEventListener('change', pick); small.removeEventListener('change', pick) }
  }, [])

  // Reload below a settled section: restore it completed instead of replaying on the way back up
  useIsoLayoutEffect(() => {
    if (!hasStoredDone() || !section.current) return undefined
    if (!isReloadNavigation()) { storeDone(false); return undefined }
    const el = section.current
    el.setAttribute('data-done', '')
    doneRef.current = true
    activeRef.current = last
    filledRef.current = rows.length
    setDone(true)
    setActive(last)
    setFilled(rows.length)
    let timer = 0
    let stopped = false
    const events = ['scroll', 'resize', 'load', 'pageshow']
    const stop = () => {
      stopped = true
      clearTimeout(timer)
      events.forEach((e) => window.removeEventListener(e, schedule))
    }
    function decide() {
      if (stopped || !section.current) { stop(); return }
      stop()
      if (section.current.getBoundingClientRect().bottom <= 0) { root.current?.setAttribute('data-ready', ''); return }
      el.removeAttribute('data-done')
      storeDone(false)
      doneRef.current = false
      activeRef.current = 0
      filledRef.current = 0
      setDone(false)
      setActive(0)
      setFilled(0)
    }
    function schedule() {
      if (stopped) return
      clearTimeout(timer)
      timer = window.setTimeout(decide, 220)
    }
    schedule()
    events.forEach((e) => window.addEventListener(e, schedule, { passive: true }))
    return stop
  }, [last, rows.length])

  useEffect(() => { if (done) root.current?.setAttribute('data-ready', '') }, [done])

  // The colour floods out of «Conectado por Manya»: keep the flood origin and its reach on the pinned report
  useEffect(() => {
    if (mode !== 'pin') return undefined
    const rootEl = root.current
    if (!rootEl) return undefined
    const place = () => {
      const src = [...rootEl.querySelectorAll('.rpt-window .rpt-on-logo, .rpt-window .rpt-tools ul')]
        .find((el) => el.getBoundingClientRect().width > 0)
      if (!src) return
      const b = src.getBoundingClientRect()
      const cx = b.left + b.width / 2
      const cy = b.top + b.height / 2
      // one grey layer in the window and one in the health card, both flooding from the same point
      rootEl.querySelectorAll('.rpt-paint').forEach((paint) => {
        const a = paint.getBoundingClientRect()
        const x = cx - a.left
        const y = cy - a.top
        const reach = Math.hypot(Math.max(Math.abs(x), Math.abs(a.width - x)), Math.max(Math.abs(y), Math.abs(a.height - y))) + 140
        paint.style.setProperty('--ox', `${Math.round(x)}px`)
        paint.style.setProperty('--oy', `${Math.round(y)}px`)
        paint.style.setProperty('--reach', `${Math.round(reach)}px`)
      })
    }
    place()
    const ro = new ResizeObserver(place)
    ro.observe(rootEl)
    return () => ro.disconnect()
  }, [mode])

  // Totals count up each time the report reaches «Con trazabilidad»
  useEffect(() => {
    if (mode !== 'pin' || active !== 2) return undefined
    let raf = 0
    const t0 = performance.now()
    const tick = (now) => {
      const k = clamp01((now - t0) / COUNT_MS)
      setCount(1 - (1 - k) ** 3)
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    setCount(0)
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [active, mode])

  function sync(p) {
    const n = rows.length
    const f = p < THRESH1 ? 0 : Math.min(n, Math.floor(((p - THRESH1) / (FILL_END - THRESH1)) * n) + 1)
    if (f !== filledRef.current) { filledRef.current = f; setFilled(f) }
    const a = Math.min(last, p < THRESH1 ? 0 : p < THRESH2 ? 1 : 2)
    if (a !== activeRef.current) { activeRef.current = a; setActive(a) }
  }

  function settle(r) {
    const el = section.current
    if (!el) return
    const html = document.documentElement
    const anchor = html.style.overflowAnchor
    html.style.overflowAnchor = 'none'
    el.setAttribute('data-done', '')
    const lost = r.height - el.getBoundingClientRect().height
    if (r.top < 0 && lost > 0) window.scrollTo({ top: window.scrollY - Math.min(lost, -r.top), behavior: 'instant' })
    html.style.overflowAnchor = anchor
    doneRef.current = true
    storeDone(true)
    root.current?.style.setProperty('--p', '1')
    sync(1)
    setDone(true)
  }

  // pin: the scroll position inside the track drives the state, the filled rows and the progress
  useEffect(() => {
    if (mode !== 'pin' || done || doneRef.current) return undefined
    const el = track.current
    const rootEl = root.current
    if (!el || !rootEl) return undefined
    let raf = 0
    let instantTimer = 0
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
      rootEl.style.setProperty('--p', p.toFixed(4))
      sync(p)
      if (p < SETTLE_AT) armedRef.current = true
      else if (armedRef.current && !doneRef.current && section.current) settle(section.current.getBoundingClientRect())
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update) }
    update()
    rootEl.setAttribute('data-ready', '')
    const events = ['scroll', 'resize', 'load', 'pageshow']
    events.forEach((e) => window.addEventListener(e, onScroll, { passive: true }))
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(instantTimer)
      rootEl.removeAttribute('data-instant')
      window.removeEventListener('load', release)
      events.forEach((e) => window.removeEventListener(e, onScroll))
    }
  }, [mode, done]) // eslint-disable-line react-hooks/exhaustive-deps

  // Settled: snap only when approaching the section, in the scroll direction
  useEffect(() => {
    if (!done || mode !== 'pin') return undefined
    let lastY = window.scrollY
    let dir = 0
    let snapTimer = 0
    let touching = false
    const snap = () => {
      if (touching || !section.current) return
      const top = section.current.getBoundingClientRect().top
      if (Math.abs(top) <= 2 || Math.abs(top) >= window.innerHeight * SNAP_RANGE) return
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

  return (
    <section
      className="tc-report"
      id="recorrido"
      ref={section}
      data-mode={mode}
      data-state={active}
      data-done={done ? '' : undefined}
      aria-labelledby="rpt-title"
    >
      <div className="rpt-track" ref={track}>
        <div className="rpt-pin">
          <div className="v4-wrap">
            <div className="tc-head rpt-head">
              <span className="kick" data-tina-field={tf(tina, 'kicker')}>{copy.kicker}</span>
              <h2 className="tc-h2" id="rpt-title" data-tina-field={tf(tina, 'titleLead')}>{copy.titleLead} <span className="mark" data-tina-field={tf(tina, 'titleAccent')}>{copy.titleAccent}</span></h2>
            </div>

            {/* Pinned layout */}
            <div className="rpt" ref={root}>
              <div className="rpt-copy">
                {/* traceability health: sad without tracking, healthy once Manya connects everything */}
                <div className="rpt-health" data-level={active}>
                  <span className="rpt-health-title" data-tina-field={tf(tina, 'healthLabel')}>{copy.healthLabel}</span>
                  <div className="rpt-health-main">
                    {/* one face that changes its mouth: sad → neutral → smiling */}
                    <span className="rpt-face" aria-hidden="true">
                      <svg viewBox="0 0 24 24" focusable="false">
                        <circle cx="12" cy="12" r="10" /><path d="M9 9h.01M15 9h.01" />
                        <path className="rpt-mouth is-0" d="M16 16s-1.5-2-4-2-4 2-4 2" />
                        <path className="rpt-mouth is-1" d="M8 15h8" />
                        <path className="rpt-mouth is-2" d="M8 14s1.5 2 4 2 4-2 4-2" />
                      </svg>
                    </span>
                    <div className="rpt-health-read">
                      <span className="rpt-health-levels">
                        {states.map((state, i) => (
                          <b key={i} data-on={i === active ? '' : undefined} data-tina-field={tf(tina?.states?.[i], 'label')}>{state.label}</b>
                        ))}
                      </span>
                      <span className="rpt-health-bar" aria-hidden="true"><s /></span>
                    </div>
                    {/* from «Media» on, Manya sticks its name on the meter */}
                    <span className="rpt-sticker" aria-hidden={active ? undefined : 'true'}>
                      <span data-tina-field={tf(tina, 'stickerLabel')}>{copy.stickerLabel}</span>
                      <img src="/mapa-de-fugas-b/manya.svg" alt="Manya" width="60" height="20" />
                    </span>
                  </div>
                  <div className="rpt-paint" aria-hidden="true" />
                </div>
                <div className="rpt-texts" aria-live="polite">
                  {states.map((state, i) => (
                    <div key={i} className="rpt-text" data-on={i === active ? '' : undefined}>
                      <h3 data-tina-field={tf(tina?.states?.[i], 'title')}>{state.title}</h3>
                      <p data-tina-field={tf(tina?.states?.[i], 'text')}>{state.text}</p>
                    </div>
                  ))}
                </div>
              </div>
              <Report copy={copy} tina={tina} rows={rows} state={active} filled={filled} count={count} logos={logos} />
            </div>

            {/* Stacked / static layout: the finished report and the three texts */}
            <div className="rpt-stack">
              <Report copy={copy} tina={tina} rows={rows} state={2} filled={rows.length} count={1} logos={logos} />
              <ol className="rpt-stack-states">
                {states.map((state, i) => (
                  <li key={i}>
                    <span className="rpt-label" data-tina-field={tf(tina?.states?.[i], 'label')}>{state.label}</span>
                    <h3 data-tina-field={tf(tina?.states?.[i], 'title')}>{state.title}</h3>
                    <p data-tina-field={tf(tina?.states?.[i], 'text')}>{state.text}</p>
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
