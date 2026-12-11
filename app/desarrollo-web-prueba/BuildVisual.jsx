// Decorative drawings for the two main services of "Qué construimos" (any icon can be picked in Tina). They share the .pv-* pieces with
// the process strip, so both sections look like the same hand drew them.

const CURSOR = 'M0 0 L13 5.2 L7.2 7.2 L5.2 13 Z'

function Browser({ x = 30, y = 12, w = 180, h = 126 }) {
  return (
    <>
      <rect x={x} y={y} width={w} height={h} rx="9" className="pv-page" />
      <path d={`M${x} ${y + 17} H${x + w}`} className="pv-edge" />
      {[10, 17, 24].map((dx) => <circle key={dx} cx={x + dx} cy={y + 8.5} r="2" className="pv-dot" />)}
    </>
  )
}

const VISUALS = {
  // One message, one action
  layout: (
    <>
      <Browser />
      <rect x="42" y="40" width="156" height="58" rx="6" className="pv-blue" />
      <path d="M78 53 H162 M90 63 H150" className="pv-inv" />
      <rect x="96" y="74" width="48" height="14" rx="7" className="pv-rose" />
      <path d="M44 112 h40 M44 121 h28 M100 112 h40 M100 121 h28 M156 112 h40 M156 121 h28" className="pv-text" />
      <path d={CURSOR} transform="translate(134 82)" className="pv-cursor" />
    </>
  ),
  // Several pages behind one menu
  building: (
    <>
      <rect x="52" y="8" width="176" height="104" rx="9" className="pv-back" />
      <rect x="40" y="18" width="176" height="104" rx="9" className="pv-back" />
      <Browser x={22} y={30} w={180} h={110} />
      <path d="M124 38.5 h16 M148 38.5 h16 M172 38.5 h16" className="pv-text" />
      <rect x="34" y="58" width="74" height="42" rx="5" className="pv-navy" />
      <path d="M42 71 h46 M42 81 h30" className="pv-inv" />
      <path d="M120 64 h68 M120 74 h56 M120 84 h62 M120 94 h34" className="pv-text" />
      <rect x="34" y="108" width="46" height="22" rx="4" className="pv-soft" />
      <rect x="89" y="108" width="46" height="22" rx="4" className="pv-blue" />
      <rect x="144" y="108" width="46" height="22" rx="4" className="pv-soft" />
    </>
  ),
  // Products and a cart that fills
  cart: (
    <>
      <Browser />
      {[42, 96, 150].map((x, i) => (
        <g key={x}>
          <rect x={x} y="44" width="46" height="46" rx="5" className={i === 1 ? 'pv-blue' : 'pv-soft'} />
          <path d={`M${x + 2} 100 h34`} className="pv-text" />
          <rect x={x} y="110" width="46" height="14" rx="7" className={i === 1 ? 'pv-rose' : 'pv-wire'} />
        </g>
      ))}
      <circle cx="206" cy="20" r="15" className="pv-page" />
      <path d="M198 14 h3 l3 10 h8 l2.5 -7 h-12" className="pv-edge" />
      <circle cx="217" cy="9" r="5" className="pv-rose" />
    </>
  ),
  // A product, its views and its price
  tag: (
    <>
      <Browser />
      <rect x="42" y="40" width="72" height="62" rx="6" className="pv-blue" />
      {[42, 67, 92].map((x) => <rect key={x} x={x} y="108" width="22" height="18" rx="4" className="pv-soft" />)}
      <path d="M126 48 h66 M126 58 h44" className="pv-edge" />
      <path d="M126 72 h66 M126 81 h58 M126 90 h62" className="pv-text" />
      <rect x="126" y="106" width="60" height="18" rx="9" className="pv-rose" />
    </>
  ),
  // The same idea in three formats
  sparkles: (
    <>
      <rect x="24" y="18" width="118" height="46" rx="7" className="pv-blue" />
      <path d="M36 34 h52 M36 46 h34" className="pv-inv" />
      <rect x="106" y="42" width="26" height="10" rx="5" className="pv-rose" />
      <rect x="24" y="76" width="56" height="56" rx="7" className="pv-page" />
      <circle cx="52" cy="98" r="10" className="pv-soft" />
      <path d="M36 120 h32" className="pv-text" />
      <rect x="90" y="76" width="52" height="56" rx="7" className="pv-navy" />
      <path d="M100 92 h30 M100 102 h20" className="pv-inv" />
      <rect x="154" y="18" width="62" height="114" rx="9" className="pv-page" />
      <rect x="162" y="27" width="46" height="56" rx="5" className="pv-soft" />
      <path d="M164 96 h40 M164 105 h26" className="pv-text" />
      <rect x="164" y="114" width="42" height="10" rx="5" className="pv-rose" />
    </>
  ),
  // A tool shaped to the business
  app: (
    <>
      <rect x="30" y="12" width="180" height="126" rx="9" className="pv-page" />
      <path d="M72 12 H39 a9 9 0 0 0 -9 9 V129 a9 9 0 0 0 9 9 H72 Z" className="pv-navy" />
      <path d="M40 32 h22 M40 46 h22 M40 60 h22" className="pv-code-line" />
      <path d="M84 28 h44" className="pv-edge" />
      <rect x="84" y="40" width="54" height="30" rx="5" className="pv-soft" />
      <rect x="146" y="40" width="54" height="30" rx="5" className="pv-soft" />
      {[[88, 20], [106, 32], [124, 26], [142, 40], [160, 34], [178, 46]].map(([x, h], i) => (
        <rect key={x} x={x} y={128 - h} width="11" height={h} rx="2.5" className={i === 5 ? 'pv-rose' : 'pv-blue'} />
      ))}
    </>
  ),
}

export default function BuildVisual({ name }) {
  return (
    <div className="dw-build-visual" aria-hidden="true">
      <svg viewBox="0 0 240 150" focusable="false">{VISUALS[name] || VISUALS.layout}</svg>
    </div>
  )
}
