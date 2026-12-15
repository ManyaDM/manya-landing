import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_SERVICE, normalizeService, serviceConfig } from '../../lib/agenda/service-config.js'
import { qualify } from '../../lib/agenda/validation.js'
import { bookingEventDescription, bookingEventTitle } from '../../lib/agenda/booking.js'
import { eventIds } from '../../lib/tracking.js'

test('missing or unknown service falls back to Mapa de Fugas', () => {
  assert.equal(normalizeService(undefined), DEFAULT_SERVICE)
  assert.equal(normalizeService(null), DEFAULT_SERVICE)
  assert.equal(normalizeService('otro'), DEFAULT_SERVICE)
  assert.equal(normalizeService('desarrollo-web'), 'desarrollo-web')
  assert.equal(normalizeService('trazabilidad-comercial'), 'trazabilidad-comercial')
})

test('Mapa de Fugas keeps its exact Make types, event ids and calendar title', () => {
  const config = serviceConfig(DEFAULT_SERVICE)
  assert.equal(config.makeLeadType, 'mapa_de_fugas_lead')
  assert.equal(config.makeBookingType, 'mapa_de_fugas_booking')
  assert.deepEqual(eventIds('ABC'), { lead: 'mdf-lead-abc', booking: 'mdf-booking-abc' })
  assert.equal(bookingEventTitle({ nombre: 'Maddy', empresa: 'Acme' }, 'virtual'), 'Mapa de Fugas · Maddy (Acme) · Virtual')
})

test('Desarrollo Web gets its own Make types, event ids and calendar title', () => {
  const config = serviceConfig('desarrollo-web')
  assert.equal(config.makeLeadType, 'desarrollo_web_lead')
  assert.equal(config.makeBookingType, 'desarrollo_web_booking')
  assert.deepEqual(eventIds('ABC', 'desarrollo-web'), { lead: 'dweb-lead-abc', booking: 'dweb-booking-abc' })
  assert.equal(bookingEventTitle({ nombre: 'Maddy', empresa: 'Acme' }, 'presencial', 'desarrollo-web'), 'Desarrollo Web · Maddy (Acme) · Presencial')
})

test('Trazabilidad Comercial gets its own Make types, event ids and calendar title', () => {
  const config = serviceConfig('trazabilidad-comercial')
  assert.equal(config.makeLeadType, 'trazabilidad_comercial_lead')
  assert.equal(config.makeBookingType, 'trazabilidad_comercial_booking')
  assert.equal(config.eventPrefix, 'tc')
  assert.equal(config.qualifiesByPauta, false)
  assert.deepEqual(eventIds('ABC', 'trazabilidad-comercial'), { lead: 'tc-lead-abc', booking: 'tc-booking-abc' })
  assert.equal(bookingEventTitle({ nombre: 'Maddy', empresa: 'Acme' }, 'presencial', 'trazabilidad-comercial'), 'Trazabilidad Comercial · Maddy (Acme) · Presencial')
})

test('Desarrollo Web and Trazabilidad Comercial do not qualify by ad spend; Mapa de Fugas still does', () => {
  assert.deepEqual(qualify({ pauta: 'nada' }, 'desarrollo-web'), { level: 'precalificado' })
  assert.deepEqual(qualify({ pauta: 'bajo' }, 'desarrollo-web'), { level: 'precalificado' })
  assert.deepEqual(qualify({ pauta: 'nada' }, 'trazabilidad-comercial'), { level: 'precalificado' })
  assert.deepEqual(qualify({ pauta: 'bajo' }, 'trazabilidad-comercial'), { level: 'precalificado' })
  assert.deepEqual(qualify({ pauta: 'nada' }), { level: 'no_apto' })
  assert.deepEqual(qualify({ pauta: '1000' }), { level: 'precalificado' })
})

test('the calendar description names the right landing', () => {
  const lead = { nombre: 'Ana Torres', correo: 'ana@acme.com', telefono: '+51987654321' }
  const dw = bookingEventDescription({ lead, modality: 'virtual', service: 'desarrollo-web' })
  assert.match(dw, /Reunión de desarrollo web con Manya, agendada desde go\.manya\.pe\/desarrollo-web\./)
  assert.doesNotMatch(dw, /diagn/i)
  const tc = bookingEventDescription({ lead, modality: 'virtual', service: 'trazabilidad-comercial' })
  assert.match(tc, /Reunión de trazabilidad comercial con Manya, agendada desde go\.manya\.pe\/trazabilidad-comercial\./)
  const mdf = bookingEventDescription({ lead, modality: 'virtual' })
  assert.match(mdf, /Evaluación gratuita del Mapa de Fugas, agendada desde go\.manya\.pe\/mapa-de-fugas\./)
})
