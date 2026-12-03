// Behavior of variant B (ported from the original landing's script) wired to the real backend of
// /mapa-de-fugas: the lead goes to /api/agenda/lead, days and hours come from /api/agenda/slots and the
// booking is created by /api/agenda/book, exactly like variant A. It pushes A's dataLayer events (same
// names and fields, ab_variant: 'B') through lib/mdf-analytics.js, so the existing GTM triggers fire here.
//
// mountVariantB(root) drives the static markup of ./markup.js inside `root` and returns a cleanup
// function that removes every listener, observer and timer (React may mount it twice in development).
import { createTracker } from '@/lib/mdf-analytics'
import { eventIds, hashedUserData } from '@/lib/tracking'
import { captureClickIds, captureUtms } from '@/lib/utm'
import { GEOMETRY } from './markup'
import { ASSETS, DEFAULT_PLAN, ICONS, PLANS, PLAN_LABELS } from './stages'

// Only the server-confirmed outcome (no contact data) survives a page refresh, per browser tab.
const RECEIPT_KEY = 'manya-mdf-b-receipt'
const FORMAT_LABELS = { presencial: 'Presencial', virtual: 'Virtual' }
// B asks no investment question, so the server always qualifies its leads as precalificado (qualify()).
const LEVEL = 'precalificado'
const has = (obj, key) => typeof key === 'string' && Object.prototype.hasOwnProperty.call(obj, key)

function newId() {
  const c = globalThis.crypto
  if (c?.randomUUID) return c.randomUUID()
  const b = c.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 15) | 64
  b[8] = (b[8] & 63) | 128
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20)
}

/** POST JSON → { ok, status, data }. ok only when the server answered 2xx with { ok: true }. */
async function post(url, body) {
  try {
    const res = await fetch(url, {
      method: 'POST', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    })
    const data = await res.json().catch(() => ({}))
    return { ok: res.ok && data?.ok === true, status: res.status, data: data || {} }
  } catch {
    return { ok: false, status: 0, data: {} }
  }
}

const errorCode = (res) => res.data.error || (res.status ? 'http_' + res.status : 'network')
// The page URL sent with the lead, without the internal #caso / #paso-* route.
const pageUrl = () => location.href.split('#')[0]

export function mountVariantB(root, { variant = 'B' } = {}) {
  const ac = new AbortController()
  const on = (target, type, fn, opts) => target.addEventListener(type, fn, { ...opts, signal: ac.signal })
  const byId = (id) => root.querySelector('#' + id)
  const header = root.querySelector('header')
  const landing = byId('landing')
  const machine = byId('machine')
  const story = byId('story')
  const dialog = byId('lead')
  const form = byId('form')
  const timers = new Set()
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn() }, ms); timers.add(t); return t }
  const track = createTracker(variant)

  // ---- funnel
  const params = new URLSearchParams(location.search)
  let plan = has(PLANS, params.get('recorrido')) ? params.get('recorrido') : DEFAULT_PLAN
  let stages = PLANS[plan]
  const seenByPlan = new Map()
  const preference = matchMedia('(prefers-reduced-motion: reduce)')
  const { topY, step, height } = GEOMETRY

  stages.forEach((stage, i) => {
    const button = byId('band-' + stage.key)
    for (const [event, active] of [['pointerenter', true], ['focus', true], ['pointerleave', false], ['blur', false]]) {
      on(button, event, () => machine.querySelectorAll('[data-shape="' + i + '"]').forEach((shape) => shape.classList.toggle('glow', active)))
    }
    on(button, 'click', () => chooseStage(stages[i]))
  })

  let motionTimer = null
  function playMotion() {
    if (motionTimer) clearTimeout(motionTimer)
    machine.classList.remove('play')
    if (preference.matches) return
    void machine.offsetWidth
    machine.classList.add('play')
    motionTimer = later(() => machine.classList.remove('play'), 4100)
  }

  let active = stages[0], expanded = false, fixed = false, intent = null, opener = null

  function sizeStory() {
    const gap = expanded ? Math.ceil(story.getBoundingClientRect().height) + 10 : 0
    machine.style.setProperty('--break', gap + 'px')
  }
  const resize = new ResizeObserver(sizeStory)
  resize.observe(story)

  function renderStory(animate) {
    for (const button of root.querySelectorAll('[data-route]')) button.setAttribute('aria-pressed', String(button.dataset.route === plan))
    const index = stages.indexOf(active), cut = (topY + (index + 1) * step + 6) / height
    machine.style.setProperty('--cut', cut * 100 + '%')
    machine.style.setProperty('--cut-frac', cut)
    machine.classList.toggle('fixed', expanded && fixed)
    machine.classList.toggle('opened', expanded)
    story.hidden = !expanded
    if (!seenByPlan.has(plan)) seenByPlan.set(plan, new Set())
    const seen = seenByPlan.get(plan)
    if (expanded) seen.add(active.key)
    const seenCount = byId('seen-count')
    seenCount.hidden = seen.size === 0
    seenCount.textContent = seen.size + ' de ' + stages.length + ' vistas'
    byId('leaks').setAttribute('aria-pressed', String(!fixed))
    byId('fixes').setAttribute('aria-pressed', String(fixed))
    for (const [i, stage] of stages.entries()) {
      const band = byId('band-' + stage.key), chosen = expanded && i === index
      band.setAttribute('aria-expanded', String(chosen))
      band.querySelector('.name').textContent = stage.name
      band.setAttribute('aria-label', stage.name)
      band.classList.toggle('below', i > index)
      band.querySelector('.plus').textContent = chosen ? '−' : '+'
      machine.querySelectorAll('[data-shape="' + i + '"]').forEach((shape) => shape.classList.toggle('chosen', chosen))
      machine.querySelectorAll('.leak-' + i + ', .repair-' + i).forEach((mark) => mark.classList.toggle('at-stage', chosen))
    }
    const currentBand = byId('band-' + active.key)
    if (currentBand.nextElementSibling !== story) currentBand.after(story)
    const steps = fixed ? active.kept : active.lost
    const alternative = fixed ? active.lost : active.kept
    byId('event-reserve').textContent = alternative[0]
    byId('result-reserve').textContent = alternative[1]
    byId('story-title').textContent = active.question
    byId('start-text').textContent = active.start
    byId('event-text').textContent = steps[0]
    byId('result-text').textContent = steps[1]
    byId('event-icon').innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + ICONS[active.icon] + '</svg>'
    byId('outcome-art').src = ASSETS + '/' + (fixed ? 'avance' : 'salida') + '.webp'
    byId('action').textContent = active.review
    byId('stage-case').textContent = active.cta
    byId('mode-status').textContent = expanded
      ? [active.name, fixed ? 'Puede avanzar' : 'Se pierde', active.start, ...steps].join('. ') + '.'
      : 'Etapa cerrada.'
    sizeStory()
    if (animate) playMotion()
  }

  function keepInView() {
    requestAnimationFrame(() => {
      if (ac.signal.aborted) return
      const target = expanded ? story : byId('band-' + active.key), r = target.getBoundingClientRect()
      const sticky = matchMedia('(max-width:799px)').matches ? header.offsetHeight : 0
      const viewport = document.documentElement.clientHeight
      const bandTop = byId('band-' + active.key).getBoundingClientRect().top
      const available = viewport - sticky - 18
      const fits = r.bottom - bandTop <= available
      const minY = fits ? bandTop : r.top
      let dy = 0
      if (minY < sticky + 8) dy = minY - sticky - 8
      else if (r.bottom > viewport - 10) dy = Math.min(r.bottom - viewport + 10, minY - sticky - 8)
      if (dy) window.scrollBy({ top: dy, behavior: 'instant' })
    })
  }

  const handheld = matchMedia('(max-width:799px)')
  let mapPosition = null

  root.querySelectorAll('[data-route]').forEach((button) => on(button, 'click', () => {
    if (button.dataset.route === plan) return
    mapPosition = null
    machine.classList.remove('introduce')
    plan = button.dataset.route
    stages = PLANS[plan]
    active = stages[0]; expanded = false; fixed = false
    const url = new URL(location.href); url.searchParams.set('recorrido', plan); url.hash = ''
    history.replaceState(null, '', url)
    renderStory(true)
    byId('mode-status').textContent = button.textContent + '. Puedes explorar seis etapas.'
  }))

  function chooseStage(stage) {
    machine.classList.remove('introduce')
    const close = expanded && active === stage
    if (!expanded && handheld.matches) mapPosition = window.scrollY
    active = stage; expanded = !close; fixed = false
    const hash = expanded ? '#fuga-' + stage.key : '#etapas'
    history.replaceState(null, '', location.pathname + location.search + hash)
    renderStory(true)
    // Same event A fires when the visitor opens a stage (closing it is not a view).
    if (expanded) track('stage_tab_view', { stage: stage.key })
    if (close && handheld.matches && mapPosition !== null) {
      const previousPosition = mapPosition
      mapPosition = null
      requestAnimationFrame(() => window.scrollTo({ top: previousPosition, behavior: 'instant' }))
    } else {
      keepInView()
    }
  }

  function setMode(value) {
    if (fixed === value) return
    fixed = value
    renderStory(true)
  }
  on(byId('leaks'), 'click', () => setMode(false))
  on(byId('fixes'), 'click', () => setMode(true))
  on(preference, 'change', () => { if (preference.matches) { if (motionTimer) clearTimeout(motionTimer); machine.classList.remove('play') } })
  renderStory(false)

  const entryMotion = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting || entry.intersectionRatio < 0.25) return
    entryMotion.disconnect()
    if (expanded || preference.matches || [...seenByPlan.values()].some((seen) => seen.size)) return
    machine.classList.add('introduce')
    playMotion()
  }, { threshold: 0.25 })
  entryMotion.observe(machine)

  // ---- request state
  // `contact` (the validated form data) lives in memory only; `receipt` is what the after-screen shows.
  let contact = null
  let context = null // { utms, click_ids, honeypot } captured when the form was sent
  let userData = null // hashed contact data for the dataLayer (lib/tracking.js), never plain PII
  let receipt = null
  function newReceipt() {
    return { plan, stage: intent?.key || null, format: 'presencial', day: '', slot: null, choice: '', booking: null }
  }
  function remember() {
    if (!receipt?.choice) return
    const { plan: p, stage, choice, booking } = receipt
    try { sessionStorage.setItem(RECEIPT_KEY, JSON.stringify({ plan: p, stage, choice, booking })) } catch { /* storage unavailable */ }
  }
  try {
    const saved = JSON.parse(sessionStorage.getItem(RECEIPT_KEY))
    const b = saved?.booking
    const validBooking = b && /^\d{4}-\d{2}-\d{2}$/.test(b.day) && /^\d{2}:\d{2}$/.test(b.time) && has(FORMAT_LABELS, b.format)
    if (saved && saved.choice === 'hora' && validBooking) {
      const sourcePlan = has(PLANS, saved.plan) ? saved.plan : plan
      const stage = PLANS[sourcePlan].find((item) => item.key === saved.stage)
      receipt = {
        ...newReceipt(), plan: sourcePlan, stage: stage?.key || null, choice: saved.choice,
        booking: saved.choice === 'hora'
          ? { start: String(b.start || ''), day: b.day, time: b.time, format: b.format, meetLink: /^https:\/\//.test(b.meetLink) ? b.meetLink : '' }
          : null,
      }
    }
  } catch { /* nothing saved */ }

  // ---- dialog
  let returnHash = ''
  function dismiss() {
    const hash = opener ? returnHash : intent ? '#fuga-' + intent.key : ''
    history.replaceState(null, '', location.pathname + location.search + hash)
    dialog.close()
    header.inert = false
    landing.inert = false
    ;(opener && root.contains(opener) ? opener : byId('hero-case')).focus({ preventScroll: true })
  }
  on(dialog.querySelector('[data-close]'), 'click', dismiss)
  on(dialog, 'cancel', (event) => { event.preventDefault(); dismiss() })
  on(dialog, 'click', (event) => {
    if (event.target !== dialog) return
    const r = dialog.getBoundingClientRect()
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dismiss()
  })
  // `cta` uses A's cta_click locations: 'hero', 'header' and 'fuga' (the CTA inside an open stage).
  function openForm(stage, cta) {
    track('cta_click', { location: cta })
    opener = document.activeElement
    returnHash = location.hash
    intent = stage
    location.hash = stage ? 'caso-' + stage.key : 'caso'
  }
  const headerButton = byId('header-case')
  let heroAboveHeader = false
  function updateHeaderButton() {
    headerButton.hidden = !heroAboveHeader || landing.hidden
  }
  const heroWatch = new IntersectionObserver(([entry]) => {
    heroAboveHeader = !entry.isIntersecting && entry.boundingClientRect.top < (entry.rootBounds?.top ?? 68)
    updateHeaderButton()
  }, { rootMargin: '-68px 0px 0px 0px' })
  heroWatch.observe(byId('hero-case'))
  on(headerButton, 'click', () => openForm(null, 'header'))
  on(byId('hero-case'), 'click', () => openForm(null, 'hero'))
  on(byId('stage-case'), 'click', () => openForm(active, 'fuga'))

  // ---- form (short on purpose: no company, RUC or investment questions)
  const phone = byId('phone'), nameField = byId('name'), emailField = byId('email'), business = byId('business')
  const requiredFields = [nameField, emailField, phone]
  const permission = byId('permission')
  const submitButton = byId('submit-lead')
  const formError = byId('form-err')

  function setFieldError(input, message) {
    const hint = byId(input.id + '-err')
    hint.textContent = message
    hint.hidden = !message
    input.setAttribute('aria-invalid', String(Boolean(message)))
  }
  function validate(input) {
    const value = input.value.trim()
    let message = ''
    if (input === nameField && !value) message = 'Escribe tu nombre para continuar.'
    if (input === emailField) {
      if (!value) message = 'Escribe tu correo electrónico.'
      else if (input.validity.typeMismatch || !/^\S+@[^\s@]+\.[^\s@]+$/.test(value)) message = 'Revisa el correo. Por ejemplo, nombre@empresa.com.'
    }
    if (input === phone) {
      const digits = value.replace(/\D/g, '')
      if (!value) message = 'Escribe tu número de contacto.'
      else if (digits.length < 7 || digits.length > 15 || !/^\+?[\d\s().-]+$/.test(value)) message = 'Revisa el número. Puedes usar el código de país, espacios o guiones.'
    }
    setFieldError(input, message)
    return !message
  }
  requiredFields.forEach((input) => on(input, 'input', () => { if (input.getAttribute('aria-invalid') === 'true') validate(input) }))
  on(permission, 'change', () => {
    byId('permission-err').hidden = permission.checked
    permission.setAttribute('aria-invalid', String(!permission.checked))
  })

  // Server-side rules are stricter than the live checks (lib/agenda/validation.js): show their verdict inline.
  const SERVER_FIELD_ERRORS = {
    nombre: [nameField, 'Revisa tu nombre: usa solo letras.'],
    correo: [emailField, 'Revisa el correo. Por ejemplo, nombre@empresa.com.'],
    telefono: [phone, 'Revisa el número. Si no es de Perú, incluye el código de país, por ejemplo +57 300 000 0000.'],
  }

  function setBusy(button, busyText) {
    const idle = button.dataset.idleText || button.textContent
    button.dataset.idleText = idle
    button.disabled = Boolean(busyText)
    button.setAttribute('aria-busy', String(Boolean(busyText)))
    button.textContent = busyText || idle
  }

  let sending = false
  on(form, 'submit', async (event) => {
    event.preventDefault()
    if (sending) return
    formError.hidden = true
    const invalid = requiredFields.filter((field) => !validate(field))
    byId('permission-err').hidden = permission.checked
    if (!permission.checked) {
      byId('permission-err').textContent = 'Marca la autorización para continuar.'
      permission.setAttribute('aria-invalid', 'true')
      invalid.push(permission)
    }
    if (invalid.length) { invalid[0].focus(); return }

    const lead = {
      nombre: nameField.value.trim(),
      correo: emailField.value.trim().toLowerCase(),
      telefono: phone.value.trim(),
      negocio: business.value.trim(),
      recorrido: PLAN_LABELS[plan],
      etapa: intent?.key || null,
      variant,
      lead_id: newId(),
    }
    const sent = { utms: captureUtms(), click_ids: captureClickIds(), honeypot: byId('website').value }
    sending = true
    setBusy(submitButton, 'Enviando…')
    const res = await post('/api/agenda/lead', { lead, utms: sent.utms, click_ids: sent.click_ids, page_url: pageUrl(), honeypot: sent.honeypot })
    sending = false
    if (ac.signal.aborted) return
    setBusy(submitButton, '')
    if (!res.ok) {
      const fields = res.data.error === 'invalid_lead' && Array.isArray(res.data.fields) ? res.data.fields : []
      const known = fields.filter((f) => has(SERVER_FIELD_ERRORS, f))
      for (const f of known) setFieldError(...SERVER_FIELD_ERRORS[f])
      if (known.length) { SERVER_FIELD_ERRORS[known[0]][0].focus(); return }
      formError.textContent = res.data.error === 'rate_limited'
        ? 'Hiciste varios intentos seguidos. Espera unos minutos y vuelve a intentarlo.'
        : 'No pudimos enviar tu solicitud. Revisa tu conexión e inténtalo de nuevo.'
      formError.hidden = false
      return
    }
    contact = lead
    context = sent
    // Same events as A, pushed once the server accepted the lead. form_qualified waits for the hashes;
    // its event_id matches the one Make sends to CAPI / Ads, so both sides deduplicate.
    const leadEventId = eventIds(lead.lead_id).lead
    track('ab_conversion', { conversion: 'lead', level: LEVEL, event_id: leadEventId })
    userData = null
    hashedUserData(lead)
      .then((ud) => { userData = ud; if (!ac.signal.aborted) track('form_qualified', { level: LEVEL, event_id: leadEventId, user_data: ud }) })
      .catch(() => { if (!ac.signal.aborted) track('form_qualified', { level: LEVEL, event_id: leadEventId }) })
    track('form_step', { step: 2 })
    receipt = newReceipt()
    slotsState = 'idle'
    form.reset()
    for (const field of [...requiredFields, permission]) field.removeAttribute('aria-invalid')
    dialog.close()
    location.replace('#paso-siguiente')
  })

  // ---- real agenda (same source as variant A: GET /api/agenda/slots, Lima time)
  const dateLabels = new Intl.DateTimeFormat('es-PE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
  const weekdayShort = new Intl.DateTimeFormat('es-PE', { weekday: 'short', timeZone: 'UTC' })
  const dateShort = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', timeZone: 'UTC' })
  const dateTime = (day) => new Date(day + 'T12:00:00Z')

  let days = []
  let slotsState = 'idle' // idle | loading | ready | empty | error
  let slotsRequest = 0
  const status = byId('slots-status')
  const bookError = byId('book-err')

  function showStatus(text, retry) {
    status.replaceChildren(text)
    if (retry) {
      const b = document.createElement('button')
      b.type = 'button'; b.className = 'quiet'; b.textContent = 'Reintentar'
      on(b, 'click', loadSlots)
      status.append(' ', b)
    }
    status.hidden = !text
  }
  function showBookError(text) {
    bookError.textContent = text
    bookError.hidden = !text
  }

  async function loadSlots() {
    const request = ++slotsRequest
    slotsState = 'loading'
    showStatus('Cargando horarios disponibles…')
    drawChoices()
    let ok = false, data = null
    try {
      const res = await fetch('/api/agenda/slots', { cache: 'no-store', headers: { Accept: 'application/json' } })
      data = await res.json().catch(() => null)
      ok = res.ok
    } catch { ok = false }
    if (request !== slotsRequest || ac.signal.aborted) return
    if (!ok || !Array.isArray(data?.days)) {
      slotsState = 'error'
      showStatus('No pudimos cargar los horarios.', true)
      drawChoices()
      return
    }
    days = data.days
      .filter((d) => d && /^\d{4}-\d{2}-\d{2}$/.test(d.date) && Array.isArray(d.slots) && d.slots.length)
      .map((d) => ({ date: d.date, slots: d.slots.filter((s) => s && typeof s.start === 'string' && /^\d{2}:\d{2}$/.test(s.time)) }))
      .filter((d) => d.slots.length)
      .sort((a, b) => a.date.localeCompare(b.date))
    track('slots_loaded', { days: days.length, slots: days.reduce((n, d) => n + d.slots.length, 0) })
    slotsState = days.length ? 'ready' : 'empty'
    showStatus(days.length ? '' : 'Por ahora no hay horarios disponibles. Vuelve a intentarlo en unas horas.')
    // Keep the visitor's choice only while it is still offered.
    const day = days.find((d) => d.date === receipt?.day)
    if (receipt && !day) { receipt.day = ''; receipt.slot = null }
    if (receipt?.slot && !day?.slots.some((s) => s.start === receipt.slot.start)) receipt.slot = null
    renderDays()
    drawChoices()
  }

  function dayTile(value) {
    const date = dateTime(value)
    const tile = document.createDocumentFragment()
    const weekday = document.createElement('span')
    weekday.textContent = weekdayShort.format(date).replace('.', '')
    const day = document.createElement('strong')
    day.textContent = dateShort.format(date).replace('.', '')
    tile.append(weekday, day)
    return tile
  }
  function choiceButton(value, content, label, act) {
    const b = document.createElement('button')
    b.type = 'button'; b.dataset.value = value; b.append(content)
    b.setAttribute('aria-label', label)
    on(b, 'click', () => { act(); showBookError(''); drawChoices() })
    return b
  }
  // Mobile only: after a choice, scroll just enough to show what comes next (the hours after a day,
  // the confirm button after an hour). Runs on the next frame, once drawChoices has unhidden it.
  function revealNext(id) {
    if (!window.matchMedia('(max-width: 799px)').matches) return
    requestAnimationFrame(() => {
      const el = byId(id)
      if (!el || el.hidden) return
      const r = el.getBoundingClientRect()
      const pad = 16
      const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
      // Taller than the screen: bring its top under the sticky header instead of its bottom up.
      const header = document.querySelector('.mdfb header')?.getBoundingClientRect().bottom || 0
      if (r.height > window.innerHeight - header - pad * 2) window.scrollBy({ top: r.top - header - pad, behavior })
      else if (r.bottom > window.innerHeight - pad) window.scrollBy({ top: r.bottom - window.innerHeight + pad, behavior })
    })
  }
  function renderDays() {
    byId('days').replaceChildren(...days.map((d) => choiceButton(d.date, dayTile(d.date), dateLabels.format(dateTime(d.date)), () => {
      if (receipt.day !== d.date) { receipt.day = d.date; receipt.slot = null }
      revealNext('hour-field')
    })))
    renderedDay = null
  }
  let renderedDay = null
  function renderTimes() {
    if (renderedDay === receipt.day) return
    renderedDay = receipt.day
    const day = days.find((d) => d.date === receipt.day)
    byId('times').replaceChildren(...(day?.slots || []).map((s) => choiceButton(s.start, s.time, s.time + ', hora de Lima', () => {
      receipt.slot = s
      track('slot_selected', { date: receipt.day, time: s.time })
      revealNext('confirm-slot')
    })))
  }

  const formatRadios = root.querySelectorAll('input[name="meeting-format"]')
  for (const radio of formatRadios) {
    on(radio, 'change', () => { receipt.format = radio.value; drawChoices() })
  }

  function drawChoices() {
    if (!receipt) return
    for (const radio of formatRadios) radio.checked = radio.value === receipt.format
    byId('schedule-office').hidden = receipt.format !== 'presencial'
    byId('virtual-note').hidden = receipt.format !== 'virtual'
    const ready = slotsState === 'ready'
    byId('day-field').hidden = !ready
    renderTimes()
    for (const b of byId('days').children) b.setAttribute('aria-pressed', String(b.dataset.value === receipt.day))
    for (const b of byId('times').children) b.setAttribute('aria-pressed', String(b.dataset.value === receipt.slot?.start))
    byId('hour-field').hidden = !ready || !receipt.day
    const confirm = byId('confirm-slot')
    confirm.hidden = !ready || !receipt.slot
    if (confirm.getAttribute('aria-busy') !== 'true') confirm.disabled = !receipt.slot
    byId('slot-summary').textContent = ready && receipt.slot
      ? FORMAT_LABELS[receipt.format] + ' · ' + dateLabels.format(dateTime(receipt.day)) + ' a las ' + receipt.slot.time + ' · Hora de Lima.'
      : ''
  }

  let acting = false
  on(byId('confirm-slot'), 'click', async () => {
    if (acting || !contact || !receipt?.slot) return
    const slot = receipt.slot, day = receipt.day, format = receipt.format
    const button = byId('confirm-slot')
    acting = true
    showBookError('')
    setBusy(button, 'Agendando…')
    const res = await post('/api/agenda/book', {
      start: slot.start, lead: contact, utms: context.utms, click_ids: context.click_ids,
      page_url: pageUrl(), honeypot: context.honeypot, modality: format,
    })
    acting = false
    if (ac.signal.aborted) return
    setBusy(button, '')
    if (res.ok) {
      receipt.booking = {
        start: typeof res.data.start === 'string' ? res.data.start : slot.start, day, time: slot.time,
        format: has(FORMAT_LABELS, res.data.modality) ? res.data.modality : format,
        meetLink: typeof res.data.meet_link === 'string' && /^https:\/\//.test(res.data.meet_link) ? res.data.meet_link : '',
      }
      receipt.choice = 'hora'
      const bookingEventId = eventIds(contact.lead_id).booking
      track('booking_success', {
        date: day, time: slot.time, level: LEVEL,
        event_id: bookingEventId, ...(userData ? { user_data: userData } : {}),
      })
      track('ab_conversion', { conversion: 'booking', level: LEVEL, event_id: bookingEventId })
      track('form_step', { step: 3 })
      remember()
      location.hash = 'paso-reserva'
      return
    }
    const code = errorCode(res)
    track('booking_error', { reason: code })
    if (code === 'slot_taken' || code === 'slot_unavailable') {
      receipt.slot = null
      showBookError('Ese horario acaba de ocuparse. Actualizamos la agenda: elige otro horario.')
      loadSlots()
      return
    }
    drawChoices()
    showBookError(code === 'rate_limited'
      ? 'Hiciste varios intentos seguidos. Espera unos minutos y vuelve a intentarlo.'
      : 'No pudimos agendar tu horario. Inténtalo de nuevo.')
  })

  on(byId('change-choice'), 'click', () => {
    location.hash = contact ? 'paso-siguiente' : 'caso'
  })

  // ---- after-screen
  const weekdayFormat = new Intl.DateTimeFormat('es-PE', { weekday: 'long', timeZone: 'UTC' })
  const monthFormat = new Intl.DateTimeFormat('es-PE', { month: 'short', timeZone: 'UTC' })
  function renderResult() {
    const call = receipt.choice === 'llamada'
    const slot = byId('booking-slot')
    slot.hidden = call
    byId('result-office').hidden = call || receipt.booking?.format !== 'presencial'
    byId('result-title').textContent = call ? 'Elegiste una llamada.' : '¡Horario elegido!'
    // A confirmed booking cannot be changed from here (it is already in the calendar).
    const change = byId('change-choice')
    change.textContent = 'Prefiero elegir horario'
    change.hidden = !call
    const meet = byId('meet-link')
    meet.hidden = true
    if (call) {
      byId('result-copy').textContent = 'El siguiente paso es coordinar tu reunión por teléfono con un asesor de Manya.'
      return
    }
    const { start, day, time, format, meetLink } = receipt.booking
    const formatLabel = FORMAT_LABELS[format] || 'Modalidad por coordinar'
    byId('booked-format').textContent = formatLabel
    const date = dateTime(day)
    slot.dateTime = start || day + 'T' + time + ':00-05:00'
    byId('booked-month').textContent = monthFormat.format(date).replace('.', '')
    byId('booked-day').textContent = String(date.getUTCDate())
    byId('booked-clock').textContent = weekdayFormat.format(date) + ' · ' + time
    byId('booking-label').textContent = dateLabels.format(date) + ' a las ' + time + ', hora de Lima, Perú. ' + formatLabel + '.'
    if (format === 'virtual' && meetLink) {
      meet.querySelector('a').href = meetLink
      meet.hidden = false
    }
    const stage = PLANS[receipt.plan].find((item) => item.key === receipt.stage)
    byId('result-copy').textContent = stage
      ? 'Revisaremos ' + stage.topic + ' y acordaremos qué probar primero.'
      : 'En la reunión veremos dónde se frenan tus ventas y qué conviene probar primero.'
  }

  // ---- hash routes: #fuga-<stage>, #caso[-<stage>] (form), #paso-siguiente (agenda), #paso-reserva, #paso-llamada
  const findStage = (key) => stages.find((s) => s.key === key)
  function route() {
    const path = location.hash.slice(1), stage = path.startsWith('fuga-') ? findStage(path.slice(5)) : null
    const isForm = path === 'caso' || (path.startsWith('caso-') && findStage(path.slice(5)))
    // The agenda needs the contact data in memory; the outcomes only need the confirmed receipt.
    let destination = ''
    if (path === 'paso-siguiente') destination = contact ? path : ''
    else if (path === 'paso-reserva' || path === 'paso-llamada') {
      destination = receipt?.choice === 'llamada' ? 'paso-llamada'
        : receipt?.choice === 'hora' && receipt.booking ? 'paso-reserva'
          : contact ? 'paso-siguiente' : ''
    }
    const isAfter = Boolean(destination)
    landing.hidden = isAfter
    byId('after').hidden = !isAfter
    updateHeaderButton()
    root.querySelector('.skip').hidden = isAfter
    header.inert = Boolean(isForm)
    landing.inert = Boolean(isForm)
    if (isForm) {
      intent = findStage(path.slice(5)) || null
      if (intent && (active !== intent || !expanded)) {
        active = intent
        expanded = true
        renderStory(false)
      }
      byId('lead-context').textContent = intent
        ? 'Revisaremos ' + intent.topic + ' y acordaremos qué probar primero.'
        : '¿Dónde crees que se frenan tus ventas? En la reunión acordamos qué revisar primero.'
      if (!dialog.open) {
        track('form_step', { step: 1 })
        dialog.showModal()
      }
      byId('lead-title').focus({ preventScroll: true })
      return
    }
    if (dialog.open) dialog.close()
    if (stage) { active = stage; expanded = true; renderStory(true); keepInView(); return }
    if (!path || path === 'etapas') {
      mapPosition = null
      expanded = false
      fixed = false
      renderStory(false)
    }
    if (!isAfter) {
      if (path.startsWith('paso-')) history.replaceState(null, '', location.pathname + location.search)
      if (path === 'etapas') { byId('etapas').focus({ preventScroll: true }); byId('etapas').scrollIntoView() }
      return
    }
    if (destination !== path) history.replaceState(null, '', '#' + destination)
    const chosen = destination !== 'paso-siguiente'
    byId('schedule').hidden = chosen
    byId('result').hidden = !chosen
    byId('after').classList.toggle('completed', chosen)
    if (chosen) renderResult()
    else {
      showBookError('')
      if (slotsState === 'idle' || slotsState === 'error') loadSlots()
      else drawChoices()
    }
    byId(chosen ? 'result-title' : 'receipt-title').focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }
  on(window, 'hashchange', route)
  route()

  return () => {
    ac.abort()
    resize.disconnect()
    entryMotion.disconnect()
    heroWatch.disconnect()
    for (const t of timers) clearTimeout(t)
    timers.clear()
    if (dialog.open) dialog.close()
    header.inert = false
    landing.inert = false
  }
}
