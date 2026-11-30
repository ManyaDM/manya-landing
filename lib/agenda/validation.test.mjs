// Unit tests for the tracking helpers used by /api/agenda/*: ad click ids and coded option labels.
// Run with: npm test
import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanClickIds, leadLabels } from './validation.js'

const ALL_CLICK_KEYS = ['fbc', 'fbclid', 'fbp', 'gbraid', 'gclid', 'ttclid', 'ttp', 'wbraid']
const ALL_OPTION_KEYS = ['cargo', 'equipo', 'medicion', 'modelo', 'pauta', 'rubro', 'ticket', 'urgencia']

test('cleanClickIds keeps known click ids and always returns every key', () => {
  const out = cleanClickIds({ gclid: 'G-1', fbclid: 'TEST', fbc: 'fb.1.1700000000.TEST', evil: 'drop-me' })
  assert.deepEqual(out, {
    gclid: 'G-1',
    gbraid: '',
    wbraid: '',
    fbclid: 'TEST',
    fbc: 'fb.1.1700000000.TEST',
    fbp: '',
    ttclid: '',
    ttp: '',
  })
  assert.equal('evil' in out, false)
  assert.deepEqual(Object.keys(out).sort(), ALL_CLICK_KEYS)
})

test('cleanClickIds blanks malformed, empty, or oversized values', () => {
  const out = cleanClickIds({
    gclid: 'has space', // invalid char (space)
    fbclid: 'a'.repeat(501), // over the 500-char limit
    ttclid: '', // empty
    msclkid: 'not-a-known-key', // unknown key dropped
  })
  assert.equal(out.gclid, '')
  assert.equal(out.fbclid, '')
  assert.equal(out.ttclid, '')
  assert.equal('msclkid' in out, false)
})

test('cleanClickIds handles missing or non-object input', () => {
  const empty = { gclid: '', gbraid: '', wbraid: '', fbclid: '', fbc: '', fbp: '', ttclid: '', ttp: '' }
  for (const input of [undefined, null, 'nope', 42, []]) {
    assert.deepEqual(cleanClickIds(input), empty)
  }
})

test('leadLabels maps coded answers to their option labels', () => {
  const out = leadLabels({ ticket: '500', pauta: '1000', equipo: 'persona', cargo: 'Otro rol', urgencia: 'nope' })
  assert.equal(out.ticket, 'S/ 500 – 1,999')
  assert.equal(out.pauta, 'USD 1,000 – 1,999')
  assert.equal(out.equipo, 'Una persona dedicada')
  assert.equal(out.cargo, 'Otro rol')
  assert.equal(out.urgencia, '') // unknown value → no label
  assert.deepEqual(Object.keys(out).sort(), ALL_OPTION_KEYS)
})

test('leadLabels returns every option key, empty when the lead omits it', () => {
  const out = leadLabels({})
  assert.deepEqual(Object.keys(out).sort(), ALL_OPTION_KEYS)
  for (const k of Object.keys(out)) assert.equal(out[k], '')
})
