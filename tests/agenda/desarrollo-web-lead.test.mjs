import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateLead } from '../../lib/agenda/validation.js'

// Fields the official manya.pe "desarrollo_form_2" adds on top of the shared lead shape.
const DW = {
  nombre: 'Juana Pérez',
  empresa: 'Empresa SAC',
  correo: 'juana@empresa.pe',
  telefono: '+51999888777',
  cargo: 'CEO',
  necesidad: 'Landing page para captar clientes',
  bitacora: true,
}

test('Desarrollo Web accepts the two closed-list answers and the newsletter', () => {
  const out = validateLead(DW, 'desarrollo-web')
  assert.equal(out.ok, true)
  assert.equal(out.lead.cargo, 'CEO')
  assert.equal(out.lead.necesidad, 'Landing page para captar clientes')
  assert.equal(out.lead.bitacora, true)
})

test('Desarrollo Web rejects an option outside the closed lists', () => {
  const out = validateLead({ ...DW, cargo: 'Jefe', necesidad: 'Otra cosa' }, 'desarrollo-web')
  assert.equal(out.ok, false)
  assert.ok(out.errors.includes('cargo'))
  assert.ok(out.errors.includes('necesidad'))
})

test('Desarrollo Web requires cargo and necesidad', () => {
  const { cargo, necesidad, ...without } = DW
  const out = validateLead(without, 'desarrollo-web')
  assert.equal(out.ok, false)
  assert.deepEqual(out.errors.sort(), ['cargo', 'necesidad'])
})

test('Mapa de Fugas payload stays identical (no new keys, even if sent)', () => {
  const mdf = { nombre: 'Ana Torres', empresa: 'Acme SAC', correo: 'ana@acme.com', telefono: '+51987654321', pauta: '500' }
  const out = validateLead({ ...mdf, cargo: 'CEO', necesidad: 'Otra cosa', bitacora: true })
  assert.equal(out.ok, true)
  assert.deepEqual(out.lead, {
    nombre: 'Ana Torres',
    empresa: 'Acme SAC',
    correo: 'ana@acme.com',
    telefono: '+51987654321',
    pauta: '500',
    lead_id: '',
  })
  assert.equal('cargo' in out.lead, false)
  assert.equal('necesidad' in out.lead, false)
  assert.equal('bitacora' in out.lead, false)
})
