import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BOOKING_TITLE_MAX, bookingEventDescription, bookingEventTitle } from '../../lib/agenda/booking.js'
import { isAvailabilityTitle } from '../../lib/agenda/blocks.js'
import { OFFICE_ADDRESS } from '../../lib/agenda/validation.js'

const LEAD = {
  nombre: 'Ana Torres',
  empresa: 'Acme SAC',
  correo: 'ana@acme.com',
  telefono: '+51987654321',
  cargo: 'Dueño/a o socio/a',
  pauta: '1000',
  ruc: '20123456789',
  fugas: ['Atraer', 'Cerrar'],
  recorrido: 'Landing → WhatsApp → CRM',
}

test('names the booking after the client, company and modality', () => {
  assert.equal(bookingEventTitle({ nombre: 'Maddy', empresa: 'Acme' }, 'virtual'), 'Mapa de Fugas · Maddy (Acme) · Virtual')
  assert.equal(bookingEventTitle({ nombre: 'Maddy', empresa: 'Acme' }, 'presencial'), 'Mapa de Fugas · Maddy (Acme) · Presencial')
})

test('omits the company when it is empty and trims the parts', () => {
  assert.equal(bookingEventTitle({ nombre: '  Maddy  ', empresa: '   ' }, 'virtual'), 'Mapa de Fugas · Maddy · Virtual')
})

test('a client whose name looks like an availability block cannot be re-read as one', () => {
  const title = bookingEventTitle({ nombre: '30 minutos SAC', empresa: '30 min with Patti' }, 'virtual')
  assert.equal(isAvailabilityTitle(title), false)
  assert.match(title, /^Mapa de Fugas · /)
  assert.match(title, /30-min/) // the token was disarmed, not dropped
})

test('a client named like "Disponible Comercial" cannot be re-read as availability', () => {
  const title = bookingEventTitle({ nombre: 'Disponible Comercial SAC', empresa: '' }, 'presencial')
  assert.equal(isAvailabilityTitle(title), false)
  assert.match(title, /Disponible-Comercial/)
})

test('caps the title without dropping the modality', () => {
  const title = bookingEventTitle({ nombre: 'A'.repeat(300), empresa: 'B'.repeat(300) }, 'presencial')
  assert.ok(title.length <= BOOKING_TITLE_MAX, title.length + ' chars')
  assert.ok(title.endsWith('· Presencial'))
})

test('description includes modality, contact, RUC, leaks, recorrido and the office address (in person)', () => {
  const description = bookingEventDescription({ lead: LEAD, modality: 'presencial', fit: { level: 'precalificado' } })
  assert.match(description, /Modalidad: Presencial/)
  assert.match(description, new RegExp(OFFICE_ADDRESS.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  assert.match(description, /WhatsApp: \+51987654321/)
  assert.match(description, /Correo: ana@acme\.com/)
  assert.match(description, /RUC: 20123456789/)
  assert.match(description, /Fugas seleccionadas: Atraer, Cerrar/)
  assert.match(description, /Recorrido: Landing → WhatsApp → CRM/)
  assert.match(description, /Calificación: precalificado/)
})

test('virtual description carries the Meet link and no tracking/click ids', () => {
  const lead = { ...LEAD, utms: { utm_source: 'meta' }, click_ids: { gclid: 'secret-gclid' } }
  const description = bookingEventDescription({ lead, modality: 'virtual', meetLink: 'https://meet.google.com/abc-defg-hij', fit: { level: 'precalificado' } })
  assert.match(description, /Virtual \(Google Meet\)/)
  assert.match(description, /Meet: https:\/\/meet\.google\.com\/abc-defg-hij/)
  assert.doesNotMatch(description, /Presencial/)
  assert.doesNotMatch(description, /gclid|secret-gclid|utm_source/)
})

test('optional extras are omitted when the lead does not carry them', () => {
  const description = bookingEventDescription({ lead: { nombre: 'Ana', correo: 'ana@acme.com', telefono: '+51987654321' }, modality: 'virtual' })
  assert.doesNotMatch(description, /RUC:/)
  assert.doesNotMatch(description, /Fugas seleccionadas:/)
  assert.doesNotMatch(description, /Recorrido:/)
  assert.doesNotMatch(description, /Meet:/) // no link yet on creation
})
