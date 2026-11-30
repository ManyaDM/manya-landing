// Availability from calendar blocks (pure, no I/O).
// Staff publish their availability day by day by adding events titled like "30 minutos con Maddy" or
// "30 min with Patti" to their own primary calendar. Ownership comes from whose calendar the event is in,
// never from the title (two people may use the same title).
// Busy time is computed from the same events.list result instead of freeBusy: the blocks themselves are
// usually opaque ("busy"), so freeBusy would report the whole block as busy and cancel it.
import { DISPLAY_TZ, zonedToUtc } from './slots.js'

/**
 * Title rule for an availability block, applied to the normalized summary (lowercase, no accents).
 * Matches "30 min", "30min", "30 mins", "30 minutos", "30 minuto", "30 minutes", "30 minute",
 * and "Disponible Comercial" (the sales team's own availability events).
 * The lookbehind rejects "300 min", "1:30 min", "2.30 min". Change only this regex to change the rule.
 */
export const AVAILABILITY_TITLE_RE = /(?<![\d:.,])\b30\s*min(?:s|utos?|utes?)?\b|\bdisponible\s+comercial\b/

/** Lowercase, accent-free version of an event title ("Reunión" → "reunion"). */
export function normalizeTitle(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

export function isAvailabilityTitle(summary) {
  return AVAILABILITY_TITLE_RE.test(normalizeTitle(summary))
}

/** [startMs, endMs] of a timed event, or null for all-day events and malformed times. */
export function eventRange(ev) {
  const s = Date.parse(ev?.start?.dateTime), e = Date.parse(ev?.end?.dateTime)
  return Number.isFinite(s) && Number.isFinite(e) && e > s ? [s, e] : null
}

const isOwner = (a, ownerEmail) => Boolean(a && (a.self || (ownerEmail && String(a.email || '').toLowerCase() === ownerEmail)))

/**
 * An availability block: timed, not cancelled, title matches, created by the owner and with no attendee other
 * than the owner (rooms ignored). A "30 min" event with a guest is a real meeting (e.g. one this system booked)
 * and therefore busy time.
 */
export function isAvailabilityBlock(ev, ownerEmail = '') {
  if (!ev || ev.status === 'cancelled' || !eventRange(ev) || !isAvailabilityTitle(ev.summary)) return false
  const owner = String(ownerEmail || '').toLowerCase()
  if (ev.organizer && !isOwner(ev.organizer, owner)) return false
  return !(ev.attendees || []).some((a) => !a.resource && !isOwner(a, owner))
}

/** Busy time: timed, not cancelled, not a block, not marked "free" and not declined by the owner. */
export function isBusyEvent(ev, ownerEmail = '') {
  if (!ev || ev.status === 'cancelled' || !eventRange(ev)) return false
  if (ev.transparency === 'transparent') return false
  const owner = String(ownerEmail || '').toLowerCase()
  const me = (ev.attendees || []).find((a) => isOwner(a, owner))
  if (me && me.responseStatus === 'declined') return false
  return !isAvailabilityBlock(ev, owner)
}

/**
 * All-day busy events (holidays, vacations) block the whole date. They are never availability blocks:
 * a block must be a timed event whose title matches the "30 min" rule.
 */
export function isAllDayEvent(ev) {
  return Boolean(ev?.start?.date) && !ev?.start?.dateTime
}

/** [startMs, endMs) of an all-day event in the staff member's time zone. Google's end.date is exclusive. */
export function allDayRange(ev, timezone = DISPLAY_TZ) {
  const parse = (s) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''))
    return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null
  }
  const start = parse(ev?.start?.date), end = parse(ev?.end?.date || ev?.start?.date)
  if (!start || !end) return null
  const startMs = zonedToUtc(start[0], start[1], start[2], 0, timezone)
  const endMs = zonedToUtc(end[0], end[1], end[2], 0, timezone)
  return endMs > startMs ? [startMs, endMs] : null
}

/** An all-day event that blocks the date: not cancelled, not marked "free" and not declined by the owner. */
export function isAllDayBusy(ev, ownerEmail = '') {
  if (!ev || ev.status === 'cancelled' || !isAllDayEvent(ev)) return false
  if (ev.transparency === 'transparent') return false
  const owner = String(ownerEmail || '').toLowerCase()
  const me = (ev.attendees || []).find((a) => isOwner(a, owner))
  return !(me && me.responseStatus === 'declined')
}

/** Sorts and merges overlapping or touching ranges. */
export function mergeRanges(ranges) {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0])
  const out = []
  for (const [s, e] of sorted) {
    const last = out[out.length - 1]
    if (last && s <= last[1]) last[1] = Math.max(last[1], e)
    else out.push([s, e])
  }
  return out
}

/**
 * Splits one staff member's calendar events (events.list items of their primary calendar).
 * Timed events are blocks or busy time; an all-day busy event blocks every slot on its date(s) in
 * `timezone` (holidays, vacations). All-day "free" and declined events are ignored.
 * @param timezone staff member's time zone, used to turn an all-day date into an instant range
 * @returns { blocks: [[startMs, endMs]] merged, busy: [[startMs, endMs]] }
 */
export function availabilityFromEvents(events, ownerEmail = '', timezone = DISPLAY_TZ) {
  const blocks = [], busy = []
  for (const ev of events || []) {
    if (isAvailabilityBlock(ev, ownerEmail)) blocks.push(eventRange(ev))
    else if (isAllDayEvent(ev)) {
      if (isAllDayBusy(ev, ownerEmail)) {
        const range = allDayRange(ev, timezone)
        if (range) busy.push(range)
      }
    } else if (isBusyEvent(ev, ownerEmail)) busy.push(eventRange(ev))
  }
  return { blocks: mergeRanges(blocks), busy }
}
