import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateModality } from '../../lib/agenda/validation.js'

test('missing modality defaults to virtual (older clients)', () => {
  for (const v of [undefined, null, '']) assert.deepEqual(validateModality(v), { ok: true, modality: 'virtual' })
})

test('presencial and virtual are accepted, trimmed and case-insensitive', () => {
  assert.deepEqual(validateModality('presencial'), { ok: true, modality: 'presencial' })
  assert.deepEqual(validateModality(' Virtual '), { ok: true, modality: 'virtual' })
})

test('anything else is rejected', () => {
  for (const v of ['hibrido', 'in-person', 1, {}, ['presencial'], true]) assert.equal(validateModality(v).ok, false, String(v))
})
