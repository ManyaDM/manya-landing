import { test } from 'node:test'
import assert from 'node:assert/strict'
import { leadLabels, qualify, validateLead } from '../../lib/agenda/validation.js'

const BASE = {
  nombre: 'Ana Torres',
  empresa: 'Acme SAC',
  ruc: '20123456786',
  correo: 'ana@acme.com',
  telefono: '+51987654321',
  pauta: '1000',
  lead_id: '3f2a9c1e-1111-4222-8333-444455556666',
}

test('the lead keeps only the fields the current form sends', () => {
  const out = validateLead({
    ...BASE,
    fugas: ['atraer'],
    recorrido: 'En reunión',
    // Fields from the previous form version: must be dropped, not forwarded empty.
    cargo: 'Otro rol', rubro: 'salud', ticket: '500', modelo: 'b2b', equipo: 'nadie', medicion: 'kommo',
    urgencia: 'explorando', web: 'acme.com', facebook: 'x', linkedin: 'x', instagram: 'acme', tiktok: 'acme',
  })
  assert.equal(out.ok, true)
  assert.deepEqual(Object.keys(out.lead).sort(),
    ['correo', 'empresa', 'fugas', 'lead_id', 'nombre', 'pauta', 'recorrido', 'ruc', 'telefono'])
})

test('pauta labels match the ranges shown in the form', () => {
  const label = (pauta) => leadLabels({ pauta }).pauta
  assert.equal(label('nada'), 'Todavía no invierto')
  assert.equal(label('bajo'), 'Menos de USD 500')
  assert.equal(label('500'), 'USD 500 – 1,500')
  assert.equal(label('1000'), 'USD 1,500 – 5,000')
  assert.equal(label('2000'), 'USD 5,000 – 15,000')
  assert.equal(label('5000'), 'Más de USD 15,000')
  assert.equal(label(''), '')
})

test('lead_labels only carries pauta', () => {
  assert.deepEqual(Object.keys(leadLabels(BASE)), ['pauta'])
})

test('an unknown pauta code is rejected', () => {
  const out = validateLead({ ...BASE, pauta: '1500-5000' })
  assert.equal(out.ok, false)
  assert.deepEqual(out.errors, ['pauta'])
})

test('fit is only { level }, decided by pauta', () => {
  assert.deepEqual(qualify({ pauta: 'nada' }), { level: 'no_apto' })
  assert.deepEqual(qualify({ pauta: 'bajo' }), { level: 'no_apto' })
  assert.deepEqual(qualify({ pauta: '500' }), { level: 'precalificado' })
  assert.deepEqual(qualify({ pauta: '5000' }), { level: 'precalificado' })
})
