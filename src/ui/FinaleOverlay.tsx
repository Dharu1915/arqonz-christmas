import { AnimatePresence, motion } from 'framer-motion'
import { skipFinale } from '../scene/director/director'
import { useExperience } from '../state/experienceStore'

const LINE = 'EVERY CONNECTION BUILDS SOMETHING GREATER.'

/** The Grand Transformation on screen: one line, and a way to skip. */
export function FinaleOverlay() {
  const show = useExperience((s) => s.finaleLine)
  const reduced = useExperience((s) => s.reducedMotion)
  return (
    <motion.div className="finale" exit={{ opacity: 0, transition: { duration: 1 } }}>
      <AnimatePresence>
        {show && (
          <motion.h2 key="line" className="finale-line" aria-label={LINE} exit={{ opacity: 0, transition: { duration: 0.8 } }}>
            {LINE.split(' ').map((w, i) => (
              <motion.span
                key={i}
                aria-hidden
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 22, filter: 'blur(12px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 1.5, delay: reduced ? 0 : i * 0.24, ease: [0.16, 1, 0.3, 1] } }}
              >
                {w}{' '}
              </motion.span>
            ))}
          </motion.h2>
        )}
      </AnimatePresence>
      <motion.button className="skip" onClick={skipFinale} initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 2, duration: 1 } }}>
        Skip to the greeting <span aria-hidden />
      </motion.button>
    </motion.div>
  )
}
