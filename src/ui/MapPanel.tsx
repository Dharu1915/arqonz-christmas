import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import type { Destination } from '../data/destinations'
import { centreMap, goWish, replay, returnToStation, selectNeighbour, startFinale, visit } from '../scene/director/director'
import { allVisited, openPlaces, useExperience } from '../state/experienceStore'

const NARROW = '(max-width: 720px), (max-aspect-ratio: 4/5)'
export function useNarrow() {
  const [narrow, set] = useState(() => matchMedia(NARROW).matches)
  useEffect(() => {
    const q = matchMedia(NARROW)
    const on = () => set(q.matches)
    q.addEventListener('change', on)
    return () => q.removeEventListener('change', on)
  }, [])
  return narrow
}

const fade = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.8, delay: 0.5, ease: [0.16, 1, 0.3, 1] as const } },
  exit: { opacity: 0, y: 12, transition: { duration: 0.3 } },
}

const Foot = ({ finale = false }) => (
  <div className="map-foot">
    {finale && (
      <button className="text-btn" onClick={startFinale}>
        Watch finale
      </button>
    )}
    <button className="text-btn" onClick={returnToStation}>
      Back to Santa
    </button>
    <button className="text-btn" onClick={replay}>
      {finale ? 'Replay journey' : 'Replay the journey'}
    </button>
  </div>
)

const Chevron = ({ flip = false }) => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden style={flip ? { transform: 'scaleX(-1)' } : undefined}>
    <path d="M6 3l5 5-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const WishButton = () => (
  <button className="btn btn-gold" onClick={goWish}>
    <svg viewBox="0 0 16 16" aria-hidden>
      <path d="M8 .8l1.7 5.5L15.2 8l-5.5 1.7L8 15.2 6.3 9.7.8 8l5.5-1.7z" fill="currentColor" />
    </svg>
    Make a Christmas wish
  </button>
)

const FinaleButton = () => (
  <button className="btn btn-gold" onClick={startFinale}>
    Light up the village
  </button>
)

/** Floating navigation for the village: a list on desktop, one card at a time on phones. */
export function MapPanel() {
  const selected = useExperience((s) => s.selected)
  const visited = useExperience((s) => s.visited)
  const gifts = useExperience((s) => s.gifts)
  const select = useExperience((s) => s.select)
  const finaleSeen = useExperience((s) => s.finaleSeen)
  const narrow = useNarrow()
  const places = openPlaces({ finaleSeen })
  const done = allVisited(visited)
  const due = done && !finaleSeen // everything visited, finale not watched yet
  const status = (d: Destination) => {
    const seen = visited.includes(d.id)
    const label = d.upcoming ? 'Coming soon' : gifts.includes(d.id) ? 'Gift opened' : seen ? 'Visited' : 'Not visited'
    const tone = d.upcoming || gifts.includes(d.id) ? ' is-gold' : seen ? ' is-visited' : ''
    return <span className={`status${tone}`}>{label}</span>
  }

  if (narrow) {
    const d = places.find((p) => p.id === selected) ?? places[0]
    return (
      <motion.section className="map-card glass" aria-label="Village map" {...fade}>
        <div aria-live="polite">
          <h3>{d.place}</h3>
          {status(d)}
          <p>{d.short}</p>
        </div>
        <div className="map-card-actions">
          <button className="round" onClick={() => selectNeighbour(-1)} aria-label="Previous destination">
            <Chevron flip />
          </button>
          <button className="btn" onClick={() => visit(d.id)}>
            {d.upcoming ? 'Take a peek' : 'Explore'}
          </button>
          <button className="round" onClick={() => selectNeighbour(1)} aria-label="Next destination">
            <Chevron />
          </button>
        </div>
        {due ? <FinaleButton /> : <WishButton />}
        <Foot finale={finaleSeen} />
      </motion.section>
    )
  }

  return (
    <motion.nav className="map-panel glass" aria-labelledby="map-title" {...fade}>
      <h2 id="map-title">{due ? 'The village is ready' : done ? 'You explored it all!' : 'Choose a gift to open'}</h2>
      <p className="map-hint">
        {due ? 'You have visited every place. Now see what happens when they all connect.' : done ? 'Two new lights have appeared: a peek at what Arqonz is building next.' : 'Drag to look around. Scroll to move closer.'}
      </p>
      <ul className="map-list">
        {places.map((d) => {
          const open = d.id === selected
          return (
            <li key={d.id} className={open ? 'is-selected' : ''}>
              <button
                className="map-row"
                aria-expanded={open}
                onClick={() => {
                  select(d.id)
                  centreMap()
                }}
              >
                {d.place}
                {status(d)}
              </button>
              {open && (
                <div className="map-detail">
                  <p>{d.short}</p>
                  <button className="btn" onClick={() => visit(d.id)} aria-label={`Explore ${d.place}`}>
                    {d.upcoming ? 'Take a peek' : 'Explore'}
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {due ? <FinaleButton /> : <WishButton />}
      <Foot finale={finaleSeen} />
    </motion.nav>
  )
}
