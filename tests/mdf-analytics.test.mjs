import { test, beforeEach, after } from 'node:test'
import assert from 'node:assert/strict'
import { createTracker } from '../lib/mdf-analytics.js'

beforeEach(() => { globalThis.window = {} })
after(() => { delete globalThis.window })

test('every push is prefixed mdf_ and tagged with its variant', () => {
  createTracker('A')('cta_click', { location: 'hero' })
  createTracker('B')('ab_conversion', { conversion: 'lead', event_id: 'mdf-lead-1' })
  assert.deepEqual(window.dataLayer, [
    { event: 'mdf_cta_click', location: 'hero', ab_variant: 'A' },
    { event: 'mdf_ab_conversion', conversion: 'lead', event_id: 'mdf-lead-1', ab_variant: 'B' },
  ])
})

test('ab_variant cannot be overridden by the data and unknown variants fall back to A', () => {
  createTracker('B')('form_step', { step: 1, ab_variant: 'A' })
  createTracker('x')('form_step', { step: 1 })
  assert.equal(window.dataLayer[0].ab_variant, 'B')
  assert.equal(window.dataLayer[1].ab_variant, 'A')
})

test('keeps an existing dataLayer (GTM may have created it first)', () => {
  window.dataLayer = [{ 'gtm.start': 1 }]
  createTracker('A')('form_step', { step: 2 })
  assert.equal(window.dataLayer.length, 2)
})

test('does nothing on the server', () => {
  delete globalThis.window
  assert.doesNotThrow(() => createTracker('A')('form_step', { step: 1 }))
})
