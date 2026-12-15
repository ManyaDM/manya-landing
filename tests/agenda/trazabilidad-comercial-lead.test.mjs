import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateLead, TRAZABILIDAD_NECESIDAD_OPTIONS } from '../../lib/agenda/validation.js'

// Fields the Trazabilidad Comercial form adds on top of the shared lead shape.
const TC = {
  nombre: 'Juana Pérez',
  empresa: 'Empresa SAC',
  correo: 'juana@empresa.pe',
  telefono: '+51999888777',
  cargo: 'CEO',
  necesidad: 'Medición y atribución',
  bitacora: true,
}

test('Trazabilidad Comercial accepts the two closed-list answers and the newsletter', () => {
  const out = validateLead(TC, 'trazabilidad-comercial')
  assert.equal(out.ok, true)
  assert.equal(out.lead.cargo, 'CEO')
  assert.equal(out.lead.necesidad, 'Medición y atribución')
  assert.equal(out.lead.bitacora, true)
  assert.deepEqual(TRAZABILIDAD_NECESIDAD_OPTIONS, [
    'Diagnóstico de medición',
    'Medición y atribución',
    'Conexión con CRM y WhatsApp',
    'Tablero comercial',
    'Necesito asesoría para definirlo',
  ])
})

test('Trazabilidad Comercial rejects options outside its own closed lists', () => {
  const out = validateLead({ ...TC, cargo: 'Jefe', necesidad: 'Landing page para captar clientes' }, 'trazabilidad-comercial')
  assert.equal(out.ok, false)
  assert.ok(out.errors.includes('cargo'))
  assert.ok(out.errors.includes('necesidad'))
})

test('Trazabilidad Comercial requires cargo and necesidad', () => {
  const { cargo, necesidad, ...without } = TC
  const out = validateLead(without, 'trazabilidad-comercial')
  assert.equal(out.ok, false)
  assert.deepEqual(out.errors.sort(), ['cargo', 'necesidad'])
})

test('Trazabilidad Comercial defaults the newsletter to false and accepts every option', () => {
  const { bitacora, ...withoutBitacora } = TC
  const out = validateLead(withoutBitacora, 'trazabilidad-comercial')
  assert.equal(out.ok, true)
  assert.equal(out.lead.bitacora, false)
  for (const necesidad of TRAZABILIDAD_NECESIDAD_OPTIONS) {
    assert.equal(validateLead({ ...TC, necesidad }, 'trazabilidad-comercial').ok, true)
  }
})

test('Desarrollo Web keeps its own list and rejects the Trazabilidad options', () => {
  assert.equal(validateLead({ ...TC, necesidad: 'Sitio web corporativo' }, 'desarrollo-web').ok, true)
  assert.equal(validateLead({ ...TC, necesidad: 'Tablero comercial' }, 'desarrollo-web').ok, false)
})
