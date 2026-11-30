import { test } from 'node:test'
import assert from 'node:assert/strict'
import { rucOk, validateLead } from '../../lib/agenda/validation.js'

const VALID_LEAD = { nombre: 'Ana Torres', empresa: 'Acme SAC', correo: 'ana@acme.com', telefono: '+51987654321', pauta: '500' }

test('rucOk accepts valid SUNAT RUCs for every allowed prefix', () => {
  for (const ruc of ['20123456786', '10123456781', '15123456782', '17123456785']) {
    assert.equal(rucOk(ruc), true, ruc)
  }
})

test('rucOk rejects a wrong check digit, a bad prefix or a malformed value', () => {
  for (const ruc of ['20123456789', '30123456786', '2012345678', '201234567861', 'ABC', '', null, undefined]) {
    assert.equal(rucOk(ruc), false, String(ruc))
  }
})

test('rucOk ignores separators (digits are what matters)', () => {
  assert.equal(rucOk('20-1234567-86'), true)
  assert.equal(rucOk('20.123.456.786'), true)
})

test('validateLead keeps a valid RUC and rejects an invalid one when present', () => {
  const ok = validateLead({ ...VALID_LEAD, ruc: '20-123456786' })
  assert.equal(ok.ok, true)
  assert.equal(ok.lead.ruc, '20123456786')

  const bad = validateLead({ ...VALID_LEAD, ruc: '20123456789' })
  assert.equal(bad.ok, false)
  assert.ok(bad.errors.includes('ruc'))
})
