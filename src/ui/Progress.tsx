import { DESTINATIONS } from '../data/destinations'
import { useExperience } from '../state/experienceStore'

/** Progress across the village, shown in the top bar from the map onwards. */
export function Progress() {
  const phase = useExperience((s) => s.phase)
  const visited = useExperience((s) => s.visited)
  const gifts = useExperience((s) => s.gifts)
  if (phase !== 'map' && phase !== 'destination' && phase !== 'wish') return null
  const seen = DESTINATIONS.filter((d) => visited.includes(d.id)).length
  const open = DESTINATIONS.filter((d) => gifts.includes(d.id)).length
  return (
    <div className="progress" role="img" aria-label={`${seen} of ${DESTINATIONS.length} places explored, ${open} of ${DESTINATIONS.length} gifts opened`}>
      <span className="progress-gifts">
        {DESTINATIONS.map((d) => (
          <svg key={d.id} viewBox="0 0 20 20" className={gifts.includes(d.id) ? 'is-open' : visited.includes(d.id) ? 'is-visited' : ''}>
            <path d="M3 9h14v8.5H3zM2 5.8h16V9H2zM10 5.8V17.5M10 5.6C8.6 2.2 5 2.2 5.4 4.2c.2 1.1 2.4 1.5 4.6 1.4 2.2.1 4.4-.3 4.6-1.4.4-2-3.2-2-4.6 1.4z" />
          </svg>
        ))}
      </span>
      <span className="progress-text">
        {seen} of {DESTINATIONS.length} explored
      </span>
    </div>
  )
}
