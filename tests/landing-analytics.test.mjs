import { test, beforeEach, after } from 'node:test'
import assert from 'node:assert/strict'
import { createTracker } from '../lib/landing-analytics.js'

beforeEach(() => { globalThis.window = {} })
after(() => { delete globalThis.window })

test('prefixes the event and always tags the service', () => {
  createTracker('dw_', { service: 'desarrollo-web' })('cta_click', { location: 'hero' })
  assert.deepEqual(window.dataLayer, [
    { location: 'hero', event: 'dw_cta_click', service: 'desarrollo-web' },
  ])
})

test('data cannot override the event name or the service', () => {
  createTracker('dw_', { service: 'desarrollo-web' })('form_step', { event: 'x', service: 'mdf', step: 1 })
  assert.equal(window.dataLayer[0].event, 'dw_form_step')
  assert.equal(window.dataLayer[0].service, 'desarrollo-web')
  assert.equal(window.dataLayer[0].step, 1)
})

test('keeps an existing dataLayer and does nothing on the server', () => {
  window.dataLayer = [{ 'gtm.start': 1 }]
  createTracker('dw_', { service: 'desarrollo-web' })('form_step', { step: 2 })
  assert.equal(window.dataLayer.length, 2)
  delete globalThis.window
  assert.doesNotThrow(() => createTracker('dw_', { service: 'desarrollo-web' })('form_step', { step: 1 }))
})
