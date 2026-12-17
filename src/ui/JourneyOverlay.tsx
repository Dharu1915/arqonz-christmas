import { AnimatePresence, motion } from 'framer-motion'
import { exploreWorld, hintExplore, santaInteract, skipJourney } from '../scene/director/director'
import { useExperience } from '../state/experienceStore'
import { DestinationPanel } from './DestinationPanel'
import { FinaleOverlay } from './FinaleOverlay'
import { MapPanel } from './MapPanel'
import { RevealOverlay } from './RevealOverlay'
import { useVillageControls } from './useVillageControls'
import { WishPanel } from './WishPanel'

const EASE = [0.16, 1, 0.3, 1] as const
const panel = {
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0, transition: { duration: 1, delay: 0.4, ease: EASE } },
  exit: { opacity: 0, y: 16, transition: { duration: 0.5 } },
}

/** Everything on screen from boarding the train to exploring the village. */
export function JourneyOverlay() {
  const phase = useExperience((s) => s.phase)
  const says = useExperience((s) => s.santaSays)
  useVillageControls()

  return (
    <>
      <AnimatePresence>
        {(phase === 'journey' || phase === 'finale') &&
          (['top', 'bottom'] as const).map((edge) => (
            <motion.div
              key={edge}
              className={`letterbox ${edge}`}
              aria-hidden
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1, transition: { duration: 1.2, ease: EASE } }}
              exit={{ scaleY: 0, transition: { duration: 1, ease: EASE } }}
            />
          ))}
        {phase === 'journey' && (
          <motion.button
            key="skip-journey"
            className="skip"
            onClick={skipJourney}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { delay: 1.5, duration: 1 } }}
            exit={{ opacity: 0 }}
          >
            Skip to the station <span aria-hidden />
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {phase === 'station' && (
          <motion.section key="station" className="station-panel" aria-labelledby="station-title" {...panel}>
            <h2 id="station-title">Santa has a special journey for you!</h2>
            <p>Follow him into a winter world where every gift opens a new connection.</p>
            <div className="panel-actions">
              <button className="cta" onClick={exploreWorld} onPointerEnter={hintExplore} onFocus={hintExplore}>
                Explore the world
                <span className="cta-orb" aria-hidden>
                  <svg viewBox="0 0 16 16" fill="none">
                    <path d="M3 8h9M8.5 4l4 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              </button>
              <button className="text-btn" onClick={santaInteract}>
                Say hello to Santa
              </button>
            </div>
          </motion.section>
        )}
        {phase === 'map' && <MapPanel key="map" />}
        {phase === 'wish' && <WishPanel key="wish" />}
        {phase === 'finale' && <FinaleOverlay key="finale" />}
        {phase === 'reveal' && <RevealOverlay key="reveal" />}
        {phase === 'destination' && <DestinationPanel key="destination" />}
      </AnimatePresence>

      {/* Santa's speech bubble lives in the canvas layer; mirror it for screen readers. */}
      <p className="sr-only" role="status">
        {says ? `Santa says: ${says}` : ''}
      </p>
    </>
  )
}
