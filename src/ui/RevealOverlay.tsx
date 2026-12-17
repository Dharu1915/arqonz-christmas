import { motion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { restart, returnToVillage } from '../scene/director/director'
import { useExperience } from '../state/experienceStore'
import { BrandLogo, OFFICIAL_SITE } from './Brand'

/** Slow golden dust, drawn on a small 2D canvas while the 3D scene rests. */
function GoldDust() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = ref.current
    const c = el?.getContext('2d')
    if (!el || !c) return
    // one soft dot, stamped many times
    const dot = document.createElement('canvas')
    dot.width = dot.height = 32
    const d = dot.getContext('2d')!
    const g = d.createRadialGradient(16, 16, 0, 16, 16, 16)
    g.addColorStop(0, 'rgba(255,226,168,1)')
    g.addColorStop(0.25, 'rgba(217,183,122,0.55)')
    g.addColorStop(1, 'rgba(217,183,122,0)')
    d.fillStyle = g
    d.fillRect(0, 0, 32, 32)
    const specks = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), r: 1.5 + Math.random() ** 3 * 9, v: 0.006 + Math.random() * 0.016, p: Math.random() * 7 }))
    const fit = () => {
      el.width = el.clientWidth
      el.height = el.clientHeight
    }
    fit()
    window.addEventListener('resize', fit)
    let id = 0
    const draw = (ms: number) => {
      const t = ms / 1000
      c.clearRect(0, 0, el.width, el.height)
      for (const s of specks) {
        const y = 1.05 - ((s.y + t * s.v) % 1.1)
        const x = s.x + Math.sin(t * 0.25 + s.p) * 0.02
        c.globalAlpha = (0.25 + 0.35 * Math.sin(t * 0.9 + s.p * 3) ** 2) * Math.min(1, (1.05 - y) * 4)
        c.drawImage(dot, x * el.width - s.r, y * el.height - s.r, s.r * 2, s.r * 2)
      }
      id = requestAnimationFrame(draw)
    }
    id = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(id)
      window.removeEventListener('resize', fit)
    }
  }, [])
  return <canvas ref={ref} className="reveal-dust" aria-hidden />
}

/** Closing titles: the official logo in golden light, the greeting, and where to go next. */
export function RevealOverlay() {
  const reduced = useExperience((s) => s.reducedMotion)
  const setFinale = useExperience((s) => s.setFinale)
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    title.current?.focus({ preventScroll: true })
    // once the curtain is fully closed, the 3D world behind it can rest
    const id = window.setTimeout(() => setFinale({ covered: true }), 2400)
    return () => window.clearTimeout(id)
  }, [setFinale])
  const rise = (delay: number) => ({
    initial: { opacity: 0, y: reduced ? 0 : 18 },
    animate: { opacity: 1, y: 0, transition: { duration: 1.3, delay: reduced ? 0.2 : delay, ease: [0.16, 1, 0.3, 1] as const } },
  })
  return (
    <motion.section
      className="reveal"
      aria-labelledby="reveal-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: reduced ? 0.6 : 1.8, ease: 'easeInOut' } }}
      exit={{ opacity: 0, transition: { duration: 1 } }}
    >
      {!reduced && <GoldDust />}
      <div className="reveal-inner">
        <div className="reveal-logo">
          <span className="reveal-mask">
            <BrandLogo />
          </span>
          <i className="reveal-light" aria-hidden />
        </div>
        <motion.p className="reveal-tagline" {...rise(3)}>
          ONE PLATFORM. EVERY CONSTRUCTION BUSINESS NEED.
        </motion.p>
        <motion.h2 id="reveal-title" ref={title} tabIndex={-1} {...rise(4)}>
          Merry Christmas &amp; <span>Happy New Year!</span>
        </motion.h2>
        <motion.p className="reveal-wish" {...rise(4.7)}>
          May your ideas grow, your connections strengthen and your dreams take shape.
        </motion.p>
        <motion.p className="reveal-sign" {...rise(5.3)}>
          With love, Team Arqonz.
        </motion.p>
        <motion.div className="reveal-actions" {...rise(6)}>
          <a className="btn btn-gold" href={OFFICIAL_SITE} target="_blank" rel="noopener noreferrer">
            Explore Arqonz
            <span className="sr-only">(opens in a new tab)</span>
          </a>
          <button className="btn" onClick={restart}>
            Replay experience
          </button>
          <button className="text-btn" onClick={returnToVillage}>
            Back to the village
          </button>
        </motion.div>
      </div>
    </motion.section>
  )
}
