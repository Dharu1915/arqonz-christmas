import { motion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { destinationById } from '../data/destinations'
import { backToMap, goWish, openGift, selectStep, startFinale, visit } from '../scene/director/director'
import { allVisited, openPlaces, useExperience } from '../state/experienceStore'
import { useNarrow } from './MapPanel'

/** Feature introduction: what it is, its story in steps, and the way to the real product. */
export function DestinationPanel() {
  const id = useExperience((s) => s.selected)
  const step = useExperience((s) => s.step)
  const visited = useExperience((s) => s.visited)
  const reduced = useExperience((s) => s.reducedMotion)
  const title = useRef<HTMLHeadingElement>(null)
  const steps = useRef<HTMLOListElement>(null)
  const d = destinationById(id)
  const gifts = useExperience((s) => s.gifts)
  const opened = gifts.includes(id)
  // Next stop: the first unvisited place after this one. Once all are seen, the wishing star.
  const finaleSeen = useExperience((s) => s.finaleSeen)
  const due = allVisited(visited) && !finaleSeen
  const places = openPlaces({ finaleSeen })
  const index = places.indexOf(d)
  const next = [...places.slice(index + 1), ...places.slice(0, index)].find((o) => !visited.includes(o.id))

  const narrow = useNarrow()
  const now = d.steps[step]
  const detail = now && (
    <p className="step-text">
      {now.text}
      {now.link && (
        <a href={now.link.href} target="_blank" rel="noopener noreferrer">
          {now.link.label}
        </a>
      )}
    </p>
  )

  useEffect(() => title.current?.focus({ preventScroll: true }), [id])
  // Keep the current chip visible on phones, without moving the panel itself.
  useEffect(() => {
    const el = steps.current?.children[step] as HTMLElement | undefined
    if (el && steps.current) steps.current.scrollTo({ left: el.offsetLeft - 24, behavior: reduced ? 'auto' : 'smooth' })
  }, [step, reduced])

  return (
    <motion.section
      key={id}
      className="dest-panel glass"
      aria-labelledby="dest-title"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0, transition: { duration: 0.8, delay: reduced ? 0 : 1.6, ease: [0.16, 1, 0.3, 1] } }}
      exit={{ opacity: 0, y: 12, transition: { duration: 0.3 } }}
    >
      {d.upcoming ? <p className="soon">COMING SOON</p> : <p className="dest-place">{d.place}</p>}
      <h2 id="dest-title" ref={title} tabIndex={-1}>
        {d.title}
      </h2>
      {d.headline && <p className="dest-quote">{d.headline}</p>}
      <p className="dest-copy">{d.copy}</p>
      <ol className="steps" ref={steps}>
        {d.steps.map((s, i) => (
          <li key={s.label}>
            <button className={`step${i === step ? ' is-on' : i < step ? ' is-past' : ''}`} aria-current={i === step ? 'step' : undefined} onClick={() => selectStep(i)}>
              {s.label}
            </button>
            {!narrow && i === step && detail}
          </li>
        ))}
      </ol>
      {narrow && detail}
      {d.note && <p className="dest-note">{d.note}</p>}
      <div className="dest-gift">
        {opened ? (
          <p>
            <strong>{d.gift.name}.</strong> {d.gift.line}
          </p>
        ) : (
          <button className="text-btn" onClick={openGift}>
            Open Santa&rsquo;s gift
          </button>
        )}
      </div>
      <div className={`dest-actions${due ? ' is-due' : ''}`}>
        {due && (
          <button className="btn btn-gold" onClick={startFinale}>
            Light up the village
          </button>
        )}
        {d.link && (
          <a className="btn" href={d.link.href} target="_blank" rel="noopener noreferrer">
            {d.link.label}
            <svg viewBox="0 0 16 16" fill="none" aria-hidden>
              <path d="M5 11l6-6M6 5h5v5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        )}
        {d.link?.note && <p className="dest-note">{d.link.note}</p>}
        <button className="text-btn" onClick={backToMap}>
          Back to the map
        </button>
        {due ? null : next ? (
          <button className="text-btn" onClick={() => visit(next.id)}>
            Next: {next.id === 'marketplace' ? next.place : next.title}
          </button>
        ) : (
          <button className="text-btn" onClick={goWish}>
            Make a wish
          </button>
        )}
      </div>
    </motion.section>
  )
}
