'use client'
import { useEffect, useRef } from 'react'

// Living dots behind the closing section (ported from Desarrollo Web). It loads only when the section is near the screen; without
// WebGL2 or under reduced motion the still dotted wordmark in the CSS (.tc-final::after) stays.
export default function FinalDots({ word = true }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const section = canvas.parentElement
    const motion = window.matchMedia('(prefers-reduced-motion: no-preference)')
    let engine = null
    let near = false
    let run = 0 // invalidates a load that finishes after a stop

    async function sync() {
      const id = ++run
      engine?.destroy()
      engine = null
      if (!near || !motion.matches) return
      try {
        const img = new Image()
        img.src = '/desarrollo-web/manya-wordmark.svg'
        const [{ createFinalDots }] = await Promise.all([import('./finalDotsEngine'), img.decode()])
        if (id === run) engine = createFinalDots({ section, canvas, img, word })
      } catch { /* the still wordmark stays */ }
    }

    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      near = true
      io.disconnect()
      sync()
    }, { rootMargin: '1600px 0px' }) // load well before it shows, so the dots are ready on arrival
    io.observe(section)
    motion.addEventListener('change', sync)
    return () => {
      run++
      io.disconnect()
      motion.removeEventListener('change', sync)
      engine?.destroy()
    }
  }, [])

  return <canvas ref={canvasRef} className="tc-final-canvas" aria-hidden="true" />
}
