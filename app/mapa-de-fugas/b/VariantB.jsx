'use client'
import { useEffect, useRef } from 'react'
import { MARKUP } from './markup'
import { mountVariantB } from './variant-b'
import './variant-b.css'

// Stable object: React never rewrites the markup after hydration, so the script owns that DOM subtree.
const HTML = { __html: MARKUP }

/**
 * Variant B of /mapa-de-fugas. Served at /mapa-de-fugas/b and, when the A/B test is on, at
 * /mapa-de-fugas itself through a middleware rewrite. Every lead it sends is tagged variant 'B'.
 */
export default function VariantB() {
  const ref = useRef(null)
  useEffect(() => mountVariantB(ref.current, { variant: 'B' }), [])
  return <div className="mdfb" ref={ref} dangerouslySetInnerHTML={HTML} />
}
