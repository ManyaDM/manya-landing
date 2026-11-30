import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateLead } from '../../lib/agenda/validation.js'

const VALID = {
  nombre: 'Ana Torres',
  empresa: 'Acme SAC',
  correo: 'ana@acme.com',
  telefono: '+51987654321',
  cargo: 'Otro rol',
  rubro: 'salud',
  ticket: '500',
  modelo: 'b2b',
  pauta: '1000',
  equipo: 'equipo',
  medicion: 'kommo',
  urgencia: 'ya',
  web: 'acme.com',
}

test('keeps optional RUC, leaks and recorrido when the landing sends them', () => {
  const out = validateLead({
    ...VALID,
    ruc: '20-123456789',
    fugas: ['atraer', 'cerrar'],
    recorrido: 'Landing → WhatsApp → CRM',
  })
  assert.equal(out.ok, true)
  assert.equal(out.lead.ruc, '20123456789')
  assert.deepEqual(out.lead.fugas, ['Atraer', 'Cerrar'])
  assert.equal(out.lead.recorrido, 'Landing → WhatsApp → CRM')
})

test('accepts leaks as a comma-separated string and drops unknown lead keys', () => {
  const out = validateLead({ ...VALID, fugas: 'atraer, cerrar', click_ids: { gclid: 'x' } })
  assert.equal(out.ok, true)
  assert.deepEqual(out.lead.fugas, ['Atraer', 'Cerrar'])
  assert.equal('click_ids' in out.lead, false)
})

test('does not add the optional keys when they are absent', () => {
  const out = validateLead(VALID)
  assert.equal(out.ok, true)
  assert.equal('ruc' in out.lead, false)
  assert.equal('fugas' in out.lead, false)
  assert.equal('recorrido' in out.lead, false)
})
