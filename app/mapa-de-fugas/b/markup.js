// Static markup of variant B, rendered on the server and then driven by ./variant-b.js.
// Built from the original landing (copy and structure unchanged). The funnel artwork and the six stage
// buttons are pre-rendered here so the first paint matches what the script controls afterwards.
import { ASSETS, DEFAULT_PLAN, ICONS, PLANS } from './stages'

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// ---- funnel artwork (geometry of the original diagram; ids prefixed to stay unique on the site)
export const GEOMETRY = { widths: [173, 161, 148, 136, 123, 110, 97], topY: 42, step: 51.5, height: 455 }
const COLORS = ['#ffcc50', '#ffc13a', '#ffb72a', '#ffad1d', '#ffa419', '#ff9a10']
const CENTER = 200

function diagram(count) {
  const { widths, topY, step } = GEOMETRY
  const p = []
  p.push(`<defs>
 <linearGradient id="mdfb-amber" x2="1" y2=".14" gradientUnits="objectBoundingBox"><stop stop-color="#fff" stop-opacity=".37"/><stop offset=".22" stop-color="#ffe9b2" stop-opacity=".06"/><stop offset=".72" stop-color="#ffa600" stop-opacity=".02"/><stop offset="1" stop-color="#aa5100" stop-opacity=".2"/></linearGradient>
 <linearGradient id="mdfb-orange"><stop stop-color="#ffdd64"/><stop offset=".36" stop-color="#ffaf13"/><stop offset="1" stop-color="#f48b0f"/></linearGradient>
 <clipPath id="mdfb-glassclip"><path d="M163 387Q200 380 237 387L233 424Q200 433 167 424Z"/></clipPath>
 <g id="mdfb-patch"><rect x="-13" y="-6" width="26" height="12" rx="4" stroke="#182a46" stroke-width="1.5" fill="#2396fe"/><rect x="-4.5" y="-4.1" width="9" height="8.2" rx="1.4" fill="#cfe8ff"/><path d="M-9 -2v1m1 2v1m16 -4v1m1 2v1" stroke="#1c4068" stroke-width="1.2"/></g>
 </defs><ellipse cx="200" cy="428" rx="53" ry="5" fill="#c7c0a9" opacity=".47"/>`)
  for (let i = 0; i < count; i++) {
    const y = topY + i * step, end = y + step
    const l = CENTER - widths[i], r = CENTER + widths[i], l2 = CENTER - widths[i + 1], r2 = CENTER + widths[i + 1]
    const path = `M${l} ${y} Q200 ${y + 14} ${r} ${y} L${r2} ${end} Q200 ${end + 14} ${l2} ${end}Z`
    p.push(`<path class="band-shape" data-shape="${i}" d="${path}" fill="${COLORS[i]}"/><path d="${path}" fill="url(#mdfb-amber)" stroke="#ffe5a2" stroke-width="1.6"/>`)
  }
  p.push(`<path d="M27 42L103 351Q109 362 174 367Q190 369 190 377Q200 382 210 377Q210 369 226 367Q291 362 297 351L373 42" fill="none" stroke="#272420" stroke-width="2.8" stroke-linejoin="round"/>
<path d="M103 351Q200 365 297 351Q291 361 226 367Q210 370 210 377Q200 382 190 377Q190 370 174 367Q109 362 103 351Z" fill="url(#mdfb-orange)" stroke="#272420" stroke-width="2.4"/>
<ellipse cx="200" cy="42" rx="173" ry="15" fill="#ffcd52" stroke="#272420" stroke-width="3"/><ellipse cx="200" cy="43" rx="155" ry="9.5" fill="#ffa519"/><path d="M63 43Q114 32 161 41M245 40Q292 34 331 43" fill="none" stroke="#ffe68f" stroke-width="3" stroke-linecap="round"/>
<path d="M184 9Q188 17 185 39Q200 45 215 39Q214 20 217 9" fill="url(#mdfb-orange)"/><path d="M191 11Q194 23 191 36M208 10Q205 24 207 35" fill="none" stroke="#ffdb74" stroke-width="2.8" stroke-linecap="round"/>`)
  for (let i = 0; i < count; i++) {
    const x = CENTER - (widths[i] + widths[i + 1]) / 2 + 4, y = topY + (i + 0.5) * step + 4
    p.push(`<g class="flow-leak side-leak leak-${i}" transform="translate(${x} ${y})"><ellipse rx="4" ry="5" fill="#9e5106"/><path d="M0 0Q-12 0 -16 10" fill="none" stroke="#d87306" stroke-width="5" stroke-linecap="round"/><path d="M0 -1Q-11 -1 -15 8" fill="none" stroke="#ffbc2d" stroke-width="3.3" stroke-linecap="round"/><g transform="translate(-19 14)"><path class="droplet" style="--delay:${i * 0.1}s" d="M0 0C0 0 6 6 6 9.2C5 15 -2.5 14 -3.3 10C-3.7 7 0 3 0 0Z" fill="#ffad12" stroke="#ad5a07" stroke-width="1"/></g></g>`)
    p.push(`<g class="flow-fixed repair-${i}" transform="translate(${x} ${y}) rotate(-25)"><g class="repair" style="--delay:${i * 0.07}s"><use href="#mdfb-patch"/></g></g>`)
  }
  p.push(`<path d="M161 387Q200 378 239 387L235 425Q200 435 165 425Z" fill="#e5eef2" fill-opacity=".5" stroke="#292b31" stroke-width="2.3"/>
<g clip-path="url(#mdfb-glassclip)"><g class="liquid"><path d="M160 395Q200 403 240 395V433H160Z" fill="#ffad16"/><ellipse cx="200" cy="396" rx="38" ry="4.5" fill="#ffcb47"/></g></g>
<g transform="translate(200 383)"><path class="droplet" d="M0 0Q6 8 0 9Q-5 8 0 0" fill="#ffad13"/></g>
<ellipse cx="200" cy="387" rx="39" ry="5" fill="none" stroke="#292b31" stroke-width="2"/><path d="M168 393l2 24" stroke="white" stroke-width="2.2" stroke-linecap="round"/>`)
  return p.join('')
}

const stages = PLANS[DEFAULT_PLAN]
const first = stages[0]
const art = diagram(stages.length)
// Both visible slices share the gradients and masks of the top one.
const artLower = art.slice(art.indexOf('</defs>') + 7)
const firstCut = (GEOMETRY.topY + GEOMETRY.step + 6) / GEOMETRY.height

function band(stage, i) {
  const at = (GEOMETRY.topY + i * GEOMETRY.step) / GEOMETRY.height
  const width = (GEOMETRY.widths[i + 1] * 2) / 4
  return `<button class="band${i ? ' below' : ''}" id="band-${stage.key}" type="button" data-stage="${stage.key}" aria-label="${esc(stage.name)}" aria-controls="story" aria-expanded="false" style="--at:${at};--band-width:${width}%"><span class="name">${esc(stage.name)}</span><span class="plus" aria-hidden="true">+</span></button>`
}

const story = `<section class="story" hidden id="story" aria-labelledby="story-title"><h3 id="story-title">${esc(first.question)}</h3>
<div class="storyhead"><div class="switch" role="group" aria-label="Comparar qué ocurre en esta etapa"><button type="button" id="leaks" aria-pressed="true"><span aria-hidden="true">×</span> Se pierde</button><button type="button" id="fixes" aria-pressed="false"><span aria-hidden="true">✓</span> Puede avanzar</button></div></div>
<ol class="journey" aria-label="El recorrido de una posible clienta"><li><span class="character"><img src="${ASSETS}/interes.webp" width="48" height="48" alt=""></span><span id="start-text">${esc(first.start)}</span></li><li><span class="event-icon" id="event-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ICONS[first.icon]}</svg></span><span class="step-copy"><span id="event-text">${esc(first.lost[0])}</span><span id="event-reserve" aria-hidden="true" class="reserve">${esc(first.kept[0])}</span></span></li><li><span class="character"><img id="outcome-art" src="${ASSETS}/salida.webp" width="48" height="48" alt=""></span><span class="step-copy"><span id="result-text">${esc(first.lost[1])}</span><span id="result-reserve" aria-hidden="true" class="reserve">${esc(first.kept[1])}</span></span></li></ol>
<div class="storyfoot"><p id="action">${esc(first.review)}</p><button id="stage-case" type="button" aria-haspopup="dialog" aria-describedby="stage-meeting">${esc(first.cta)}</button><span class="sr" id="stage-meeting">Abre el formulario para pedir una reunión con Manya.</span></div>
</section>`

const MAPS_URL = 'https://www.google.com/maps/search/?api=1&amp;query=Manya%20Av.%20Almte.%20Miguel%20Grau%20629%2C%20Barranco%2015063&amp;query_place_id=ChIJkX1mMB7IBZERVCPHlimm4zo'
const officeCard = `<div class="office-card">
    <a class="office-link" href="${MAPS_URL}" target="_blank" rel="noopener">
      <img src="${ASSETS}/barranco.png" width="100" height="100" alt="Mapa de la oficina de Manya en Barranco" loading="lazy">
      <span class="office-address"><strong>Av. Almirante Miguel Grau 629</strong><span>Oficina 406 · Barranco, Lima</span><span class="map-link-text">Ver en Google Maps<span class="sr"> (abre otra pestaña)</span></span></span>
    </a>
    <small class="map-credit">Mapa © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a></small>
  </div>`

export const MARKUP = `<a class="skip" href="#etapas">Ir al embudo</a>
<header><div class="bar"><a class="brand" href="#" aria-label="Manya, inicio"><img src="${ASSETS}/manya.svg" width="96" height="32" alt=""></a><button type="button" class="navbutton" id="header-case" hidden>Pedir reunión</button></div></header>
<div id="landing" class="layout">
<section class="intro"><h1>Inviertes en marketing.<br><em>Esperabas más ventas.</em></h1>
<p>En la reunión revisamos cómo te encuentran tus clientes, dónde se frenan y qué conviene comprobar primero.</p>
<div class="hero-action"><button type="button" class="primary" id="hero-case">Pedir reunión de diagnóstico</button></div>
<details class="proof"><summary>Cómo una clínica cuadruplicó sus contactos</summary>
<div class="proof-body"><strong>Clínica Dental Alemana</strong><p>La web pedía una cita antes de explicar los tratamientos. Cambiamos la página y ajustamos a quién llegaban las campañas.</p>
<p>En noviembre de 2021 consiguió cuatro veces los contactos de septiembre, a menos de la mitad del costo por contacto.</p><a href="https://manya.pe/que-puede-hacer-una-landing-page-por-tu-negocio-conoce-el-caso-de-clinica-dental-alemana/" target="_blank" rel="noopener">Leer el caso de Manya<span class="sr"> (abre otra pestaña)</span></a></div></details>
</section>
<section class="board" id="etapas" tabindex="-1" aria-label="Embudo de ventas interactivo">
<div class="journey-choose"><span id="route-label">¿Cómo suelen comprarte?</span><div role="group" aria-labelledby="route-label" class="route-switch"><button type="button" data-route="asesoria" aria-pressed="true">En reunión</button><button type="button" data-route="chat" aria-pressed="false">Por chat</button><button type="button" data-route="tienda" aria-pressed="false">Tienda online</button></div></div>
<div class="boardtop"><h2>Toca una etapa para ver la fuga</h2><span class="seen-count" id="seen-count" hidden>0 de 6 vistas</span></div>
<div class="machine" id="machine" style="--cut:${firstCut * 100}%;--cut-frac:${firstCut};--break:0px"><svg id="diagram" class="plot plot-top" aria-hidden="true" focusable="false" viewBox="0 0 400 455" preserveAspectRatio="none">${art}</svg><svg id="diagram-lower" class="plot plot-bottom" aria-hidden="true" focusable="false" viewBox="0 0 400 455" preserveAspectRatio="none">${artLower}</svg>
<div id="bands" role="group" aria-label="Explorar seis etapas">${band(stages[0], 0)}${story}${stages.slice(1).map((s, i) => band(s, i + 1)).join('')}</div>
<div class="sales">Ventas</div></div>
<div id="mode-status" class="sr" role="status">Etapa cerrada.</div>
</section></div>
<noscript><p class="bar">Activa JavaScript para explorar las seis etapas y pedir tu reunión.</p></noscript>
<dialog id="lead" aria-labelledby="lead-title"><div class="sheet"><button class="close" data-close aria-label="Cerrar formulario">×</button><h2 id="lead-title" tabindex="-1">Tu reunión de diagnóstico</h2><p class="sub" id="lead-context"></p>
<form id="form" novalidate>
<label for="name">Tu nombre</label><input id="name" maxlength="90" name="name" required autocomplete="given-name" enterkeyhint="next" aria-describedby="name-err"><p class="error" id="name-err" hidden></p>
<label for="email">Correo electrónico</label><input id="email" type="email" name="email" required autocomplete="email" autocapitalize="none" spellcheck="false" inputmode="email" enterkeyhint="next" maxlength="254" placeholder="nombre@empresa.com" aria-describedby="email-err"><p class="error" id="email-err" hidden></p>
<label for="phone">Teléfono de contacto</label><input id="phone" type="tel" name="phone" required autocomplete="tel" inputmode="tel" enterkeyhint="next" maxlength="32" placeholder="+51 999 000 000" aria-describedby="phone-err"><p class="error" id="phone-err" hidden></p>
<label for="business">¿A qué se dedica tu empresa? <small>(opcional)</small></label><input id="business" name="business" type="text" maxlength="180" placeholder="Por ejemplo, una clínica dental" enterkeyhint="done">
<input class="trap" id="website" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
<label class="accept"><input id="permission" name="permission" type="checkbox" required aria-describedby="permission-err"><span>Acepto que Manya me contacte por esta solicitud. <a href="https://manya.pe/terminos-y-condiciones/" target="_blank" rel="noopener">Privacidad</a></span></label><p class="error" id="permission-err" hidden></p>
<p class="error" id="form-err" role="alert" hidden></p>
<button class="primary full" id="submit-lead" type="submit">Pedir reunión</button><p class="note">Después puedes elegir un horario o pedir una llamada.</p></form></div></dialog>
<div id="after" class="after" hidden>
<div class="receipt">
  <div class="receipt-top">
    <span class="success-mark" aria-hidden="true"></span>
  </div>
  <section id="schedule">
    <h1 id="receipt-title" tabindex="-1">Solicitud <em>lista.</em></h1>
    <p class="sub">Elige cuándo revisar tu caso con Manya. Si lo dejas para después, un asesor te llamará para coordinar.</p>
    <fieldset class="meeting-format"><legend>¿Cómo nos reunimos?</legend>
      <div class="format-options">
        <label><input type="radio" name="meeting-format" value="presencial" checked>Presencial</label>
        <label><input type="radio" name="meeting-format" value="virtual">Virtual</label>
      </div>
    </fieldset>
    <div class="format-context">
      <div id="schedule-office">
  ${officeCard}
</div>
      <aside id="virtual-note" hidden>
        <strong>¿Nos conocemos en Barranco?</strong>
        <p>En persona podemos dibujar juntos el recorrido de una venta que se enfrió. Así conoces al equipo y ves cómo trabaja con un caso tuyo.</p>
      </aside>
    </div>
    <p class="summary" id="slots-status" aria-live="polite" hidden></p>
    <fieldset id="day-field" hidden><legend>Elige un día</legend><div class="choices" id="days"></div></fieldset>
    <fieldset class="hour-field" id="hour-field" hidden><legend>Elige una hora <span>· Lima, Perú</span></legend><div class="choices" id="times"></div></fieldset>
    <p class="summary" id="slot-summary" aria-live="polite"></p>
    <p class="error" id="book-err" role="alert" hidden></p>
    <button class="primary full" id="confirm-slot" type="button" disabled hidden>Confirmar horario</button>
    <button class="quiet full" id="callback" type="button">Prefiero que me llamen</button>
  </section>
  <section id="result" hidden>
    <h1 id="result-title" tabindex="-1"></h1>
    <time id="booking-slot" class="booking-slot" hidden>
      <span class="calendar-tile" aria-hidden="true"><span id="booked-month"></span><strong id="booked-day"></strong></span>
      <span class="booking-details" aria-hidden="true"><strong id="booked-clock"></strong><span>Hora de Lima, Perú</span><span id="booked-format"></span></span>
      <span class="sr" id="booking-label"></span>
    </time>
    <div id="result-office" hidden>
  ${officeCard}
</div>
    <p class="sub" id="result-copy"></p>
    <p class="sub" id="meet-link" hidden><a target="_blank" rel="noopener">Abrir el link de Meet</a></p>
    <a class="primary full" href="#etapas">Volver al embudo</a>
    <button class="quiet full" id="change-choice" type="button"></button>
  </section>
</div></div>`
