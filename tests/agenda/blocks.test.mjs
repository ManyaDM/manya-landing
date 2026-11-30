import { test } from 'node:test'
import assert from 'node:assert/strict'
import { availabilityFromEvents, isAvailabilityBlock, isAvailabilityTitle, isBusyEvent } from '../../lib/agenda/blocks.js'

const OWNER = 'maddy@manya.pe'
const ev = (summary, start, end, extra = {}) => ({
  id: summary + start, status: 'confirmed', summary,
  start: { dateTime: start }, end: { dateTime: end },
  organizer: { email: OWNER, self: true },
  ...extra,
})

test('title matcher accepts Spanish and English variants, any case, with or without accents', () => {
  for (const t of [
    '30 minutos con Maddy', '30 min con Patti', '30 min with Maddy', '30 minutes with Patti',
    '30min', '30 MIN', '30 Minutos', '30 mins', '30 minuto', 'Reunión de 30 minutos', 'Café · 30 mínutos',
    'Disponible Comercial', 'disponible comercial', 'DISPONIBLE  COMERCIAL',
  ]) assert.equal(isAvailabilityTitle(t), true, t)
})

test('title matcher rejects lookalikes', () => {
  for (const t of [
    'Reunión 1:30', '1:30 min', '300 min', '130 minutos', '2.30 min', '30 minas', '45 min con Maddy',
    'Almuerzo', '', null, undefined, 'min 30',
    'No disponible', 'Disponible', 'Comercial', 'Disponible-Comercial',
  ]) assert.equal(isAvailabilityTitle(t), false, String(t))
})

test('a "30 min" event with only the owner is a block; with a guest it is a meeting (busy)', () => {
  const block = ev('30 min con Maddy', '2026-12-01T09:00:00-05:00', '2026-12-01T12:00:00-05:00', {
    attendees: [{ email: OWNER, self: true, responseStatus: 'accepted' }],
  })
  const booked = ev('30 min con Maddy', '2026-12-01T10:00:00-05:00', '2026-12-01T10:30:00-05:00', {
    attendees: [{ email: OWNER, self: true }, { email: 'lead@example.com' }],
  })
  assert.equal(isAvailabilityBlock(block, OWNER), true)
  assert.equal(isAvailabilityBlock(booked, OWNER), false)
  assert.equal(isBusyEvent(block, OWNER), false)
  assert.equal(isBusyEvent(booked, OWNER), true)
})

test('an invite organized by someone else is never a block', () => {
  const invite = ev('30 min with Maddy', '2026-12-01T09:00:00-05:00', '2026-12-01T09:30:00-05:00', {
    organizer: { email: 'someone@example.com' },
  })
  assert.equal(isAvailabilityBlock(invite, OWNER), false)
  assert.equal(isBusyEvent(invite, OWNER), true)
})

test('cancelled, "free" (transparent) and declined events are ignored', () => {
  const events = [
    ev('30 min', '2026-12-01T09:00:00-05:00', '2026-12-01T10:00:00-05:00', { status: 'cancelled' }),
    { summary: 'Feriado', status: 'confirmed', transparency: 'transparent', start: { date: '2026-12-01' }, end: { date: '2026-12-02' } },
    ev('Foco', '2026-12-01T11:00:00-05:00', '2026-12-01T12:00:00-05:00', { transparency: 'transparent' }),
    ev('Comité', '2026-12-01T12:00:00-05:00', '2026-12-01T13:00:00-05:00', {
      organizer: { email: 'boss@manya.pe' },
      attendees: [{ email: OWNER, self: true, responseStatus: 'declined' }, { email: 'boss@manya.pe' }],
    }),
  ]
  assert.deepEqual(availabilityFromEvents(events, OWNER, 'America/Lima'), { blocks: [], busy: [] })
})

test('an all-day busy event blocks the whole date in the staff time zone', () => {
  const events = [{ summary: 'Feriado', status: 'confirmed', start: { date: '2026-12-01' }, end: { date: '2026-12-02' } }]
  const { blocks, busy } = availabilityFromEvents(events, OWNER, 'America/Lima')
  assert.deepEqual(blocks, [])
  assert.deepEqual(busy, [[Date.parse('2026-12-01T05:00:00Z'), Date.parse('2026-12-02T05:00:00Z')]])
})

test('a multi-day all-day busy event blocks every covered date', () => {
  const events = [{ summary: 'Vacaciones', status: 'confirmed', start: { date: '2026-12-20' }, end: { date: '2026-12-23' } }]
  const { busy } = availabilityFromEvents(events, OWNER, 'America/Lima')
  assert.deepEqual(busy, [[Date.parse('2026-12-20T05:00:00Z'), Date.parse('2026-12-23T05:00:00Z')]])
})

test('all-day busy ranges use the staff member time zone', () => {
  const events = [{ summary: 'Feriado', status: 'confirmed', start: { date: '2026-12-01' }, end: { date: '2026-12-02' } }]
  const { busy } = availabilityFromEvents(events, OWNER, 'Europe/Madrid')
  assert.deepEqual(busy, [[Date.parse('2026-11-30T23:00:00Z'), Date.parse('2026-12-01T23:00:00Z')]])
})

test('all-day declined events are ignored', () => {
  const events = [{
    summary: 'Feriado', status: 'confirmed', start: { date: '2026-12-01' }, end: { date: '2026-12-02' },
    attendees: [{ email: OWNER, self: true, responseStatus: 'declined' }],
  }]
  assert.deepEqual(availabilityFromEvents(events, OWNER, 'America/Lima'), { blocks: [], busy: [] })
})

test('an all-day event titled like a block is busy, never an availability block', () => {
  const events = [{ summary: '30 min', status: 'confirmed', start: { date: '2026-12-01' }, end: { date: '2026-12-02' } }]
  const { blocks, busy } = availabilityFromEvents(events, OWNER, 'America/Lima')
  assert.deepEqual(blocks, [])
  assert.equal(busy.length, 1)
})

test('availabilityFromEvents merges overlapping blocks and keeps opaque meetings as busy', () => {
  const { blocks, busy } = availabilityFromEvents([
    ev('30 min con Maddy', '2026-12-01T09:00:00-05:00', '2026-12-01T10:00:00-05:00'),
    ev('30 minutos con Maddy', '2026-12-01T09:30:00-05:00', '2026-12-01T11:00:00-05:00'),
    ev('Cliente X', '2026-12-01T09:30:00-05:00', '2026-12-01T10:00:00-05:00'),
  ], OWNER)
  assert.deepEqual(blocks, [[Date.parse('2026-12-01T14:00:00Z'), Date.parse('2026-12-01T16:00:00Z')]])
  assert.deepEqual(busy, [[Date.parse('2026-12-01T14:30:00Z'), Date.parse('2026-12-01T15:00:00Z')]])
})
