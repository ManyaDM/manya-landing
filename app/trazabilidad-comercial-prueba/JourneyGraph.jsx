import { tf } from '@/components/tina-copy'

// Scene of «El camino de una venta» drawn as an n8n-style workflow: logo nodes with ports, bezier wires
// between them, round sub-nodes (Tag Manager on the web, GA4 on WhatsApp) and a CAPI wire that returns from the CRM to Meta.
// Nodes are HTML placed in % of the graph box and the wires are an SVG with preserveAspectRatio="none"
// in the same coordinates, so they stay attached at any aspect ratio. journeyEngine.js walks its leads
// along the visible SVG wires (data-wire). Two layouts: wide (row) and tall (column, phones).

const LAYOUTS = {
  wide: {
    vb: [1000, 400],
    dir: 'h',
    at: {
      meta: [115, 118], google: [115, 282], web: [312, 200], whatsapp: [510, 200], crm: [708, 200], sale: [881, 200],
      gtm: [312, 330], ga4: [510, 330],
    },
    capi: 'M708 200 C708 34 115 18 115 118',
  },
  tall: {
    vb: [360, 500],
    dir: 'v',
    at: {
      meta: [104, 40], google: [256, 40], web: [180, 136], whatsapp: [180, 226], crm: [180, 316], sale: [180, 420],
      gtm: [300, 136], ga4: [300, 226],
    },
    capi: 'M180 316 C36 316 30 40 104 40',
  },
}

export const MAIN_WIRES = [
  ['meta-web', 'meta', 'web'],
  ['google-web', 'google', 'web'],
  ['web-wa', 'web', 'whatsapp'],
  ['wa-crm', 'whatsapp', 'crm'],
  ['crm-sale', 'crm', 'sale'],
]
const SUB_WIRES = [['web-gtm', 'web', 'gtm'], ['wa-ga4', 'whatsapp', 'ga4']]
// Wires each lead rides, and the node at the end of each of them
const ROUTES = { a: ['meta-web', 'web-wa', 'wa-crm', 'crm-sale'], b: ['google-web', 'web-wa', 'wa-crm', 'crm-sale'] }
const ROUTE_NODES = ['web', 'whatsapp', 'crm', 'sale']
// «Pruébalo» mode: a lead from src reaches key without its origin when a wire before key is cut
export function lostFor(key, src, cuts) {
  const i = ROUTE_NODES.indexOf(key)
  if (i < 0 || !cuts.length) return false
  const cut = ROUTES[src].findIndex((k) => cuts.includes(k))
  return cut >= 0 && i >= cut
}
// Nodes no lead reaches with its origin
export const lostNodes = (cuts) => ROUTE_NODES.filter((k) => lostFor(k, 'a', cuts) && lostFor(k, 'b', cuts))

// Which leads ride each wire in the fixed image: Meta → pink (a), Google → blue (b), both after the web
const WIRE_LEADS = { 'meta-web': ['a'], 'google-web': ['b'] }

function curve([x1, y1], [x2, y2], dir) {
  if (dir === 'h') {
    const d = (x2 - x1) / 2
    return `M${x1} ${y1} C${x1 + d} ${y1} ${x2 - d} ${y2} ${x2} ${y2}`
  }
  const d = (y2 - y1) / 2
  return `M${x1} ${y1} C${x1} ${y1 + d} ${x2} ${y2 - d} ${x2} ${y2}`
}

function Wires({ name, cuts = [] }) {
  const { vb, dir, at, capi } = LAYOUTS[name]
  const subDir = dir === 'h' ? 'v' : 'h'
  return (
    <svg className={`jny-wires jny-wires-${name}`} viewBox={`0 0 ${vb[0]} ${vb[1]}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path className="jny-wire-capi" d={capi} />
      {SUB_WIRES.map(([k, a, b]) => (
        <path key={k} className="jny-wire jny-wire-sub" pathLength="1" d={curve(at[a], at[b], subDir)} />
      ))}
      {MAIN_WIRES.map(([k, a, b]) => (
        <path key={k} data-wire={k} data-cut={cuts.includes(k) ? '' : undefined} className={`jny-wire jny-wire-${k}`} d={curve(at[a], at[b], dir)} />
      ))}
      {MAIN_WIRES.map(([k, a, b]) => (WIRE_LEADS[k] || ['a', 'b']).map((lead) => (
        <path key={`${k}-${lead}`} className={`jny-dots jny-dots-${lead}`} d={curve(at[a], at[b], dir)} />
      )))}
    </svg>
  )
}

const pct = (v, max) => `${((v / max) * 100).toFixed(3)}%`
function place(key) {
  const w = LAYOUTS.wide
  const t = LAYOUTS.tall
  return {
    '--wx': pct(w.at[key][0], w.vb[0]),
    '--wy': pct(w.at[key][1], w.vb[1]),
    '--tx': pct(t.at[key][0], t.vb[0]),
    '--ty': pct(t.at[key][1], t.vb[1]),
  }
}
// Middle of the wire between two nodes. The curves are point-symmetric, so it is the average of the ends.
function middle(a, b) {
  const w = LAYOUTS.wide
  const t = LAYOUTS.tall
  return {
    '--wx': pct((w.at[a][0] + w.at[b][0]) / 2, w.vb[0]),
    '--wy': pct((w.at[a][1] + w.at[b][1]) / 2, w.vb[1]),
    '--tx': pct((t.at[a][0] + t.at[b][0]) / 2, t.vb[0]),
    '--ty': pct((t.at[a][1] + t.at[b][1]) / 2, t.vb[1]),
  }
}

// Lucide shapes (ISC): app-window, users, circle-dollar-sign, scissors, plug
const ICONS = {
  web: (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="2" y="4" width="20" height="16" rx="2" /><path d="M10 4v4M2 8h20M6 4v4" />
    </svg>
  ),
  crm: (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  sale: (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="10" /><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8M12 18V6" />
    </svg>
  ),
  cut: (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="6" cy="6" r="3" /><path d="M8.12 8.12 12 12M20 4 8.12 15.88" /><circle cx="6" cy="18" r="3" /><path d="M14.8 14.8 20 20" />
    </svg>
  ),
  join: (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 22v-5M9 8V2M15 8V2" /><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z" />
    </svg>
  ),
}

function Node({ k, kind = 'main', label, labelField, icon, ix, children }) {
  const live = !!ix
  return (
    <div
      className={`jny-node jny-node-${k} is-${kind}`}
      style={place(k)}
      data-node={k}
      data-open={live && ix.open === k ? '' : undefined}
      data-lost={live && ix.play?.lost.includes(k) ? '' : undefined}
      data-drop={live && ix.play?.drop.includes(k) ? '' : undefined}
      data-drag={live && ix.play?.from === k ? '' : undefined}
      onPointerDown={live ? (e) => ix.onDown(k, e) : undefined}
      onPointerEnter={live ? (e) => { if (e.pointerType === 'mouse') ix.onEnter(k) } : undefined}
      onPointerLeave={live ? (e) => { if (e.pointerType === 'mouse') ix.onLeave(k) } : undefined}
      onClick={live ? (e) => { e.stopPropagation(); ix.onTap(k, e.currentTarget) } : undefined}
    >
      <span className="jny-node-box">
        {icon}
        <i className="jny-badge" aria-hidden="true" />
      </span>
      <span className="jny-node-label" data-tina-field={labelField}>{label}</span>
      {children}
    </div>
  )
}

// Where the anchored panel opens next to each node on wide screens
const PANEL_SIDE = { meta: 'right', google: 'right', gtm: 'right', ga4: 'right', sale: 'top-end' }

const slug = (s = '') => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

// Mock payload a lead carries at each node, n8n-output style. Keys are data identifiers (like in a
// real tracking setup); values come from the lead that just went through. null = origin lost.
export function panelFields(key, d, campaigns) {
  const camp = slug(campaigns[d.src === 'a' ? 0 : 1])
  const source = d.src === 'a' ? 'meta' : 'google'
  const clickKey = d.src === 'a' ? 'fbclid' : 'gclid'
  const kept = (v) => (d.lost ? null : v)
  switch (key) {
    case 'meta':
    case 'google': return [['utm_source', source], ['utm_campaign', camp], [clickKey, d.click]]
    case 'web': return [['utm_source', source], ['utm_campaign', camp], [clickKey, d.click], ['event', 'form_submit']]
    case 'whatsapp': return [['event', 'chat_started'], ['utm_campaign', kept(camp)], [clickKey, kept(d.click)]]
    case 'crm': return [['lead_id', `L-${d.lead}`], ['utm_campaign', kept(camp)], ['status', 'qualified']]
    case 'sale': return [['lead_id', `L-${d.lead}`], ['utm_campaign', kept(camp)], ['status', 'won']]
    case 'gtm': return [['event', 'form_submit'], ['sent_to', 'GA4 · Meta CAPI']]
    case 'ga4': return [['event', 'chat_started'], ['utm_campaign', camp]]
    default: return []
  }
}

// Data panel: the same content anchored to the node (wide screens) or docked in the stage (phones).
// Every update remounts the values so they sweep in again; it is illustrative, so hidden from AT.
function Panel({ variant, panel, labels, data, campaigns }) {
  const { key, d, seq } = panel || {}
  const open = !!key && !!d
  const fields = open ? panelFields(key, d, campaigns) : []
  return (
    <div
      className={`jny-pop jny-pop-${variant}`}
      data-open={open ? '' : undefined}
      data-side={key ? (PANEL_SIDE[key] || 'top') : undefined}
      data-dock={panel?.dock}
      data-key={key}
      style={variant === 'anchored' && key ? place(key) : undefined}
      aria-hidden="true"
    >
      {open && (
        <>
          <div className="jny-pop-head">
            <i className={`jny-pop-run is-${d.src}`} key={`run-${seq}`} />
            <b>{labels[key]}</b>
            <span className={`jny-pop-pill ${d.lost ? 'is-lost' : 'is-ok'}`}>{d.lost ? data.panelLost : data.panelKept}</span>
          </div>
          <dl className="jny-pop-rows">
            {fields.map(([k, v], i) => (
              <div className="jny-pop-row" key={k}>
                <dt>{k}</dt>
                <dd key={`${seq}-${k}`} className={v === null ? 'is-null' : undefined} style={{ '--i': i }}>{v === null ? 'null' : v}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </div>
  )
}

const logo = (src) => <img src={src} alt="" width="28" height="28" loading="lazy" decoding="async" />

export function SceneOverlay({ data, tina, state, staticOnly = false, canvasRef, stageRef, ix, panel }) {
  const tools = data.tools || []
  const nodes = data.nodes || []
  const sources = data.sources || []
  const campaigns = data.campaigns || []
  const tool = (i, fallback) => tools[i]?.src || fallback
  const summary = `${sources.join(' y ')} → ${nodes.join(' → ')}`
  const live = !staticOnly && ix ? ix : undefined
  const labels = {
    meta: sources[0], google: sources[1], web: nodes[0], whatsapp: nodes[1], crm: nodes[2], sale: nodes[3],
    gtm: tools[1]?.name, ga4: tools[0]?.name,
  }

  const play = live?.play
  const cuts = play?.cuts || []

  return (
    <div
      className={`jny-stage${staticOnly ? ' is-static' : ''}`}
      data-state={staticOnly ? 2 : state}
      data-panel={live && panel?.key ? '' : undefined}
      data-play={play ? '' : undefined}
      data-dragging={play?.from ? '' : undefined}
      data-sale-lost={play?.lost.includes('sale') ? '' : undefined}
      ref={stageRef}
      onClick={live ? () => ix.onTap(null) : undefined}
    >
      {/* in «Pruébalo» the graph holds buttons (the cable cuts), so it is a labelled group instead of an image */}
      <div className="jny-graph" role={play ? 'group' : 'img'} aria-label={summary}>
        <Wires name="wide" cuts={cuts} />
        <Wires name="tall" cuts={cuts} />
        {!staticOnly && <canvas ref={canvasRef} className="jny-canvas" aria-hidden="true" />}

        {data.toolsLabel && (
          <span className="jny-tools-label" data-tina-field={tf(tina, 'toolsLabel')}>{data.toolsLabel}</span>
        )}

        <Node ix={live} k="meta" kind="source" label={sources[0]} labelField={tf(tina, 'sources', 0)} icon={logo(tool(2, '/trazabilidad-comercial/meta.svg'))} />
        <Node ix={live} k="google" kind="source" label={sources[1]} labelField={tf(tina, 'sources', 1)} icon={logo('/trazabilidad-comercial/google-ads.svg')} />
        <Node ix={live} k="web" label={nodes[0]} labelField={tf(tina, 'nodes', 0)} icon={ICONS.web} />
        <Node ix={live} k="whatsapp" label={nodes[1]} labelField={tf(tina, 'nodes', 1)} icon={logo(tool(3, '/trazabilidad-comercial/whatsapp.svg'))} />
        <Node ix={live} k="crm" label={nodes[2]} labelField={tf(tina, 'nodes', 2)} icon={ICONS.crm} />
        <Node ix={live} k="sale" label={nodes[3]} labelField={tf(tina, 'nodes', 3)} icon={ICONS.sale}>
          <div className="jny-sale-out">
            <div className="jny-sale-lost">
              <b aria-hidden="true">?</b>
              <span data-tina-field={tf(tina, 'lostQuestion')}>{data.lostQuestion}</span>
            </div>
            <div className="jny-sale-stack">
              {campaigns.slice(0, 2).map((campaign, i) => (
                <span key={i} className={`jny-camp ${i === 0 ? 'is-a' : 'is-b'}`}>
                  <i aria-hidden="true" />
                  <b data-tina-field={tf(tina, 'campaigns', i)}>{campaign}</b>
                  <em aria-hidden="true"><s /></em>
                </span>
              ))}
            </div>
          </div>
        </Node>
        <Node ix={live} k="gtm" kind="sub" label={tools[1]?.name} labelField={tf(tina?.tools?.[1], 'name')} icon={logo(tool(1, '/trazabilidad-comercial/google-tag-manager.svg'))} />
        <Node ix={live} k="ga4" kind="sub" label={tools[0]?.name} labelField={tf(tina?.tools?.[0], 'name')} icon={logo(tool(0, '/trazabilidad-comercial/google-analytics.svg'))} />

        {/* the lead the camera follows in «Hoy», placed by JourneyStory along Meta → Web → WhatsApp */}
        {live && !play && (
          <span className="jny-hero" ref={live.heroRef} aria-hidden="true">
            <i />
            <b className="is-kept">{campaigns[0]}</b>
            <b className="is-lost">{data.panelLost}</b>
          </span>
        )}

        {play && MAIN_WIRES.map(([k, a, b]) => {
          const cut = cuts.includes(k)
          return (
            <button
              key={k}
              type="button"
              className="jny-cut"
              data-cut={cut ? '' : undefined}
              style={middle(a, b)}
              aria-label={`${cut ? data.playJoin : data.playCut}: ${labels[a]} → ${labels[b]}`}
              onClick={(e) => { e.stopPropagation(); play.onToggle(k) }}
            >
              {cut ? ICONS.join : ICONS.cut}
            </button>
          )
        })}

        {live && <Panel variant="anchored" panel={panel} labels={labels} data={data} campaigns={campaigns} />}
      </div>

      {play && (
        <svg className="jny-drag" aria-hidden="true" focusable="false"><path ref={play.dragRef} /></svg>
      )}
      {live && <Panel variant="docked" panel={panel} labels={labels} data={data} campaigns={campaigns} />}
      {live && !play && (
        <p className="jny-hint" data-seen={ix.seen ? '' : undefined} aria-hidden="true">
          <span className="jny-hint-mouse" data-tina-field={tf(tina, 'panelHint')}>{data.panelHint}</span>
          <span className="jny-hint-touch" data-tina-field={tf(tina, 'panelHintTouch')}>{data.panelHintTouch}</span>
        </p>
      )}
      {play && (
        <p className="jny-hint is-play" data-seen={play.seen ? '' : undefined}>
          <b data-tina-field={tf(tina, 'playKicker')}>{data.playKicker}</b>
          <span className="jny-hint-mouse" data-tina-field={tf(tina, 'playHint')}>{data.playHint}</span>
          <span className="jny-hint-touch" data-tina-field={tf(tina, 'playHintTouch')}>{data.playHintTouch}</span>
        </p>
      )}
      {play && cuts.length > 0 && (
        <button type="button" className="jny-reset" onClick={(e) => { e.stopPropagation(); play.onReset() }} data-tina-field={tf(tina, 'playReset')}>
          {ICONS.join}
          {data.playReset}
        </button>
      )}
    </div>
  )
}
