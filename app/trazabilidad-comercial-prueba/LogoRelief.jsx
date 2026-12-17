'use client'
import { useEffect, useRef } from 'react'
import { tf } from '@/components/tina-copy'
import { MANYA_PATHS } from './logoPaths'
import './logo-relief.css'

// Brand moment (ported from Desarrollo Web, same engine and script): the Manya wordmark rises from a sea of dots, its outline is traced and three
// Figma-style cursors build the page with it: they drag the logo to the header, draw every real
// element (title, button, cards...) inside its selection box and then fill it in.
// The markup is the finished page, which is what shows without JS, without WebGL2 or under reduced
// motion. The engine loads once the browser is idle, so it never competes with the form.

const LOGO_SRC = '/desarrollo-web/manya-wordmark.svg' // shared brand asset
const MOTION_QUERY = '(prefers-reduced-motion: no-preference)'

// One rising line with a shallow dip in the middle; the area is the same line closed at the baseline.
// Wireframe image placeholder: a sun over two hills, the way a mockup marks where a picture goes
function ImagePlaceholder() {
  return (
    <g transform="translate(200 150) scale(.6) translate(-200 -150)">
      <circle className="tc-img-sun" cx="250" cy="100" r="22" />
      <path className="tc-img-hills" d="M92 222 L166 138 Q172 131 178 138 L226 192 L256 160 Q262 153 268 160 L314 222 Z" />
    </g>
  )
}

// Exact Lucide strokes from lucide-static v0.460.0 (ISC): message-square-text, image,
// mouse-pointer-click. Copied from the package SVGs, not redrawn.
const CARD_ICONS = [
  <svg key="message" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /><path d="M13 8H7" /><path d="M17 12H7" /></svg>,
  <svg key="image" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><rect width="18" height="18" x="3" y="3" rx="2" ry="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" /></svg>,
  <svg key="cursor" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="M14 4.1 12 6" /><path d="m5.1 8-2.9-.8" /><path d="m6 12-1.9 2" /><path d="M7.2 2.2 8 5.1" /><path d="M9.037 9.69a.498.498 0 0 1 .653-.653l11 4.5a.5.5 0 0 1-.074.949l-4.349 1.041a1 1 0 0 0-.74.739l-1.04 4.35a.5.5 0 0 1-.95.074z" /></svg>,
]

function Wire({ radius = 0 }) {
  return (
    <svg className="tc-wire" aria-hidden="true">
      <rect x="0" y="0" width="100%" height="100%" rx={radius} />
    </svg>
  )
}

// Reading order of the paths in the file (M, A, N, A, Y): the outline is drawn letter by letter
const READING = [0, 1, 2, 4, 3]

function LogoMark() {
  return (
    <svg className="tc-logo-svg" viewBox="0 0 120 40" focusable="false" aria-hidden="true">
      <g className="tc-logo-outline">
        {MANYA_PATHS.map((d, i) => <path key={i} d={d} pathLength="1" style={{ '--n': READING[i] }} />)}
      </g>
      <g className="tc-logo-fill">
        {MANYA_PATHS.map((d, i) => <path key={i} d={d} />)}
      </g>
    </svg>
  )
}

export default function LogoRelief({ copy, tina, buttonLabel, buttonTina, onBook }) {
  const sectionRef = useRef(null)
  const pinRef = useRef(null)
  const canvasRef = useRef(null)
  const logoRef = useRef(null)
  const slotRef = useRef(null)
  const figmaRef = useRef(null)
  const engineRef = useRef(null)

  useEffect(() => {
    const section = sectionRef.current
    const motion = window.matchMedia(MOTION_QUERY)
    let run = 0 // invalidates a load that finishes after a stop

    async function start() {
      const id = ++run
      let engine = null
      try {
        const img = new Image()
        img.src = LOGO_SRC
        const [{ createRelief }] = await Promise.all([import('./reliefEngine'), img.decode()])
        if (id !== run) return
        engine = createRelief({
          section, img, pin: pinRef.current, canvas: canvasRef.current, logoEl: logoRef.current, slotEl: slotRef.current, figmaEl: figmaRef.current,
        })
      } catch { /* the finished page stays */ }
      if (id !== run) { engine?.destroy(); return }
      engineRef.current = engine
      section.toggleAttribute('data-static', !engine)
      section.removeAttribute('data-wait')
    }
    function stop() {
      run++
      engineRef.current?.destroy()
      engineRef.current = null
    }
    const sync = () => { stop(); if (motion.matches) start(); else section.removeAttribute('data-wait') }

    // Start right after mount: waiting for an idle moment left the section blank for seconds on slow phones
    const idle = window.setTimeout(sync, 0)
    motion.addEventListener('change', sync)
    return () => {
      window.clearTimeout(idle)
      motion.removeEventListener('change', sync)
      stop()
    }
  }, [])

  const menu = String(copy.menu || '').split('·').map((s) => s.trim()).filter(Boolean)
  const cards = copy.cards || []
  const cursors = String(copy.cursors || '').split('·').map((s) => s.trim()).filter(Boolean).slice(0, 3)

  return (
    <section className="tc-relief" ref={sectionRef} aria-labelledby="tc-mock-title" data-wait="">
      <div className="tc-relief-pin" ref={pinRef}>
        <canvas ref={canvasRef} className="tc-relief-canvas" aria-hidden="true" />

        <div className="tc-mock">
          <div className="tc-mock-head" aria-hidden="true">
            <span className="tc-mock-slot" ref={slotRef} />
            <ul className="tc-mock-nav" data-part="menu">
              {menu.map((item, i) => (
                <li key={item} className="tc-menu-item">{item}</li>
              ))}
            </ul>
            <span className="tc-mock-rule" />
          </div>

          <div className="tc-mock-hero">
            <div className="tc-mock-copy">
              <h2 className="tc-mock-title" id="tc-mock-title" data-part="title">
                <span className="tc-title-wire" aria-hidden="true">{copy.title}</span>
                <span className="tc-title-fill" data-tina-field={tf(tina, 'title')}>{copy.title}</span>
              </h2>
              <p className="tc-mock-sub" data-part="sub" data-tina-field={tf(tina, 'caption')}>{copy.caption}</p>
              <div className="tc-mock-cta" data-part="cta">
                <span className="tc-cta-frame" aria-hidden="true"><Wire radius={27} /></span>
                <button type="button" className="v4-btn v4-btn-pri tc-cta" onClick={onBook} data-tina-field={tf(buttonTina, 'button')}>{buttonLabel}</button>
              </div>
            </div>

            <div className="tc-mock-visual" data-part="visual" aria-hidden="true">
              <Wire radius={28} />
              <svg className="tc-glass-wire" viewBox="0 0 400 300" aria-hidden="true">
                <ImagePlaceholder />
              </svg>
              <div className="tc-glass">
                <svg className="tc-glass-cross" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M0 0 L400 300 M400 0 L0 300" />
                </svg>
                <svg className="tc-glass-img" viewBox="0 0 400 300" aria-hidden="true">
                  <ImagePlaceholder />
                </svg>
              </div>
            </div>
          </div>

          <ul className="tc-mock-cards" aria-hidden="true">
            {cards.map((card, i) => (
              <li key={i} className="tc-card-wrap" data-part={`card${i}`}>
                <span className="tc-card-frame" aria-hidden="true" />
                <div className="tc-mock-card">
                  <span className="tc-card-glass" aria-hidden="true" />
                  <span className="tc-card-icon" aria-hidden="true">{CARD_ICONS[i]}</span>
                  <span className="tc-card-body">
                    <b className="tc-card-title">
                      <span className="tc-card-title-wire" aria-hidden="true">{card.title}</span>
                      <span className="tc-card-title-fill" data-tina-field={tf(tina?.cards?.[i], 'title')}>{card.title}</span>
                    </b>
                    <span className="tc-card-text">
                      <span className="tc-card-text-in" data-tina-field={tf(tina?.cards?.[i], 'text')}>{card.text}</span>
                      <span className="tc-card-lines" />
                    </span>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="tc-mock-logo" ref={logoRef} aria-hidden="true">
          <LogoMark />
        </div>

        <div className="tc-figma" ref={figmaRef} aria-hidden="true">
          {cursors.map((name, i) => <span key={`s${i}`} className="tc-select" data-who={i}><i /><i /><i /><i /></span>)}
          {cursors.map((name, i) => (
            <span key={`c${i}`} className="tc-cursor" data-who={i}>
              <svg viewBox="0 0 20 20">
                {i === 2 && (
                  <linearGradient id="tcAiArrow" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" /><stop offset=".5" /><stop offset="1" />
                  </linearGradient>
                )}
                <path d="M2 2 L18 8.4 L10.8 10.8 L8.4 18 Z" />
              </svg>
              <b data-tina-field={tf(tina, 'cursors')}>{name}</b>
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}
