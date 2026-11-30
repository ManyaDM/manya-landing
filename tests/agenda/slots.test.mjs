import { test } from 'node:test'
import assert from 'node:assert/strict'
import { availabilityFromEvents } from '../../lib/agenda/blocks.js'
import { generateStaffSlots, scheduleOf } from '../../lib/agenda/slots.js'

const OWNER = 'patti@manya.pe'
const staff = {
  id: 'patti', email: OWNER, timezone: 'America/Lima',
  meeting_minutes: 30, slot_step_minutes: 30, min_notice_hours: 0, days_ahead: 7, buffer_minutes: 0,
}
const at = (hhmm, day = '2026-12-01') => Date.parse(`${day}T${hhmm}:00-05:00`)
const NOW = at('07:00')
const times = (slots) => slots.map((s) => new Date(s.start - 5 * 3600000).toISOString().slice(11, 16))
const ev = (summary, from, to, extra = {}) => ({
  status: 'confirmed', summary, organizer: { email: OWNER, self: true },
  start: { dateTime: `2026-12-01T${from}:00-05:00` }, end: { dateTime: `2026-12-01T${to}:00-05:00` }, ...extra,
})

test('no blocks → no slots, even with a free calendar', () => {
  assert.deepEqual(generateStaffSlots(staff, [], [], NOW), [])
})

test('slots fit fully inside blocks and skip busy time', () => {
  const { blocks, busy } = availabilityFromEvents([
    ev('30 min con Patti', '09:00', '11:00'),
    ev('Cliente', '09:30', '10:00'),
    ev('30 minutes with Patti', '15:00', '15:45'), // only one 30-min slot fits
  ], OWNER)
  assert.deepEqual(times(generateStaffSlots(staff, blocks, busy, NOW)), ['09:00', '10:00', '10:30', '15:00'])
})

test('a booking inside a block (event with an external guest) removes that slot', () => {
  const { blocks, busy } = availabilityFromEvents([
    ev('30 min con Patti', '09:00', '10:00'),
    ev('30 min con Patti', '09:00', '09:30', { attendees: [{ email: OWNER, self: true }, { email: 'lead@example.com' }] }),
  ], OWNER)
  assert.deepEqual(times(generateStaffSlots(staff, blocks, busy, NOW)), ['09:30'])
})

test('declined and transparent events do not block slots', () => {
  const { blocks, busy } = availabilityFromEvents([
    ev('30 min con Patti', '09:00', '10:00'),
    ev('Foco', '09:00', '09:30', { transparency: 'transparent' }),
    ev('Comité', '09:30', '10:00', {
      organizer: { email: 'boss@manya.pe' },
      attendees: [{ email: OWNER, self: true, responseStatus: 'declined' }, { email: 'boss@manya.pe' }],
    }),
  ], OWNER)
  assert.deepEqual(times(generateStaffSlots(staff, blocks, busy, NOW)), ['09:00', '09:30'])
})

test('existing DB bookings, buffer and minimum notice are honored', () => {
  const blocks = [[at('09:00'), at('12:00')]]
  const booked = [[at('10:00'), at('10:30')]]
  const withBuffer = { ...staff, buffer_minutes: 15, min_notice_hours: 2 } // now 07:00 → earliest 09:00
  assert.deepEqual(times(generateStaffSlots(withBuffer, blocks, booked, NOW)), ['09:00', '11:00', '11:30'])
  assert.deepEqual(times(generateStaffSlots({ ...staff, min_notice_hours: 3 }, blocks, booked, NOW)), ['10:30', '11:00', '11:30'])
})

test('blocks beyond days_ahead are ignored', () => {
  const blocks = [[at('09:00', '2026-12-01'), at('09:30', '2026-12-01')], [at('09:00', '2026-12-03'), at('09:30', '2026-12-03')]]
  assert.equal(generateStaffSlots({ ...staff, days_ahead: 2 }, blocks, [], NOW).length, 1)
  assert.equal(generateStaffSlots({ ...staff, days_ahead: 3 }, blocks, [], NOW).length, 2)
})

test('the default meeting length is 30 minutes when a person has no override', () => {
  assert.equal(scheduleOf({}).meetingMinutes, 30)
})

test('a 30-min block fits one slot; a 2h block fits four', () => {
  const blocks = [[at('09:00'), at('09:30')], [at('11:00'), at('13:00')]]
  assert.deepEqual(times(generateStaffSlots(staff, blocks, [], NOW)), ['09:00', '11:00', '11:30', '12:00', '12:30'])
})

test('an all-day busy event removes every slot on that date', () => {
  const events = [
    ev('30 min con Patti', '09:00', '12:00'),
    { summary: 'Feriado', status: 'confirmed', start: { date: '2026-12-01' }, end: { date: '2026-12-02' } },
  ]
  const { blocks, busy } = availabilityFromEvents(events, OWNER, 'America/Lima')
  assert.deepEqual(times(generateStaffSlots(staff, blocks, busy, NOW)), [])
})
