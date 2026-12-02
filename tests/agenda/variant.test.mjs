import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cleanChoice, qualify, validateLead } from '../../lib/agenda/validation.js'
import { bookingEventDescription } from '../../lib/agenda/booking.js'

// Variant A: the full form (company, RUC, investment range).
const A = {
  nombre: 'Ana Torres',
  empresa: 'Acme SAC',
  ruc: '20123456786',
  correo: 'ana@acme.com',
  telefono: '+51987654321',
  pauta: '1000',
  lead_id: '3f2a9c1e-1111-4222-8333-444455556666',
}

// Variant B: the short form (no company, RUC or investment range).
const B = {
  nombre: 'Ana Torres',
  correo: 'ana@acme.com',
  telefono: '+51 987 654 321',
  negocio: 'Una clínica dental',
  recorrido: 'En reunión',
  etapa: 'medios',
  variant: 'B',
  lead_id: '3f2a9c1e-1111-4222-8333-444455556666',
}

test('variant A keeps requiring the company, with or without the variant field', () => {
  for (const variant of [undefined, 'A', 'x', 'b']) {
    const out = validateLead({ ...A, empresa: '', variant })
    assert.equal(out.ok, false)
    assert.deepEqual(out.errors, ['empresa'])
  }
})

test('variant A is forwarded with variant "A" and nothing else changes', () => {
  const out = validateLead({ ...A, variant: 'A' })
  assert.equal(out.ok, true)
  assert.equal(out.lead.variant, 'A')
  assert.deepEqual(Object.keys(out.lead).sort(),
    ['correo', 'empresa', 'lead_id', 'nombre', 'pauta', 'ruc', 'telefono', 'variant'])
})

test('without a variant the lead has no variant key (old clients unchanged)', () => {
  const out = validateLead(A)
  assert.equal(out.ok, true)
  assert.equal('variant' in out.lead, false)
})

test('variant B validates without company, RUC or investment range', () => {
  const out = validateLead(B)
  assert.equal(out.ok, true)
  assert.deepEqual(out.lead, {
    nombre: 'Ana Torres', empresa: '', correo: 'ana@acme.com', telefono: '+51987654321', pauta: '',
    recorrido: 'En reunión', negocio: 'Una clínica dental', etapa: 'medios',
    lead_id: '3f2a9c1e-1111-4222-8333-444455556666', variant: 'B',
  })
  assert.equal(qualify(out.lead).level, 'precalificado')
})

test('variant B still validates the contact fields and a company when one is sent', () => {
  const out = validateLead({ ...B, nombre: '1', correo: 'x', telefono: '12', empresa: '-' })
  assert.equal(out.ok, false)
  assert.deepEqual(out.errors.sort(), ['correo', 'empresa', 'nombre', 'telefono'])
})

test('etapa only accepts stage-like keys and negocio is trimmed and capped', () => {
  const out = validateLead({ ...B, etapa: 'Medios <script>', negocio: ' x'.repeat(200) })
  assert.equal(out.ok, true)
  assert.equal('etapa' in out.lead, false)
  assert.equal(out.lead.negocio.length, 180)
  assert.equal('etapa' in validateLead({ ...B, etapa: null }).lead, false)
})

test('the callback choice is only accepted for variant B', () => {
  assert.equal(cleanChoice('llamada', { variant: 'B' }), 'llamada')
  assert.equal(cleanChoice('llamada', { variant: 'A' }), '')
  assert.equal(cleanChoice('llamada', {}), '')
  assert.equal(cleanChoice('otra', { variant: 'B' }), '')
  assert.equal(cleanChoice(undefined, { variant: 'B' }), '')
})

test('the calendar description lists B extras only when present', () => {
  const lead = validateLead(B).lead
  const desc = bookingEventDescription({ lead, modality: 'presencial', fit: qualify(lead) })
  assert.match(desc, /Negocio: Una clínica dental/)
  assert.match(desc, /Etapa: medios/)
  const descA = bookingEventDescription({ lead: validateLead(A).lead, modality: 'virtual' })
  assert.doesNotMatch(descA, /Negocio:|Etapa:/)
})
