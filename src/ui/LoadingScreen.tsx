import { AnimatePresence, motion } from 'framer-motion'
import { useExperience } from '../state/experienceStore'

export function GoldStar({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden>
      <path d="M24 2 L27.2 20.8 L46 24 L27.2 27.2 L24 46 L20.8 27.2 L2 24 L20.8 20.8 Z" fill="currentColor" />
      <circle cx="24" cy="24" r="3" fill="#fff6e0" />
    </svg>
  )
}

/** index.html paints the same markup before any script has loaded; keep the two in step. */
export function LoadingScreen() {
  const ready = useExperience((s) => s.sceneReady)
  return (
    <AnimatePresence>
      {!ready && (
        <motion.div
          className="loader"
          role="status"
          aria-live="polite"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 1.2, ease: [0.65, 0, 0.35, 1] } }}
        >
          <div className="loader-inner">
            <GoldStar className="loader-star" />
            <div className="loader-label">Preparing the winter world</div>
            <div className="loader-track">
              <i />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
