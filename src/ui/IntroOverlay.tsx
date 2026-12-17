import { AnimatePresence, motion, type Variants } from 'framer-motion'
import { enterExperience, skipIntro } from '../scene/director/director'
import { useExperience } from '../state/experienceStore'
import { Brand } from './Brand'
import { JourneyOverlay } from './JourneyOverlay'
import { Progress } from './Progress'
import { SoundToggle } from './SoundToggle'

const HEADLINE = 'Somewhere, a little Christmas magic is waiting to be built.'
const HIGHLIGHT = new Set(['Christmas', 'magic'])

const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06, delayChildren: 0.25 } },
}
const word: Variants = {
  hidden: { opacity: 0, y: '0.5em', filter: 'blur(10px)' },
  show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 1.1, ease: [0.16, 1, 0.3, 1] } },
}
const fadeUp: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: (d: number = 0) => ({ opacity: 1, y: 0, transition: { duration: 1, delay: d, ease: [0.16, 1, 0.3, 1] } }),
}

export function IntroOverlay() {
  const phase = useExperience((s) => s.phase)
  const showChrome = phase !== 'boot'

  return (
    <div className="overlay">
      <AnimatePresence>
        {showChrome && (
          <motion.header
            className={`topbar${phase === 'reveal' ? ' is-above' : ''}`}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.4, delay: 1.2 }}
          >
            {/* the closing titles carry the logo themselves */}
            {phase === 'reveal' ? <span /> : <Brand />}
            <Progress />
            <SoundToggle />
          </motion.header>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {phase === 'intro' && (
          <motion.button
            key="skip"
            className="skip"
            onClick={skipIntro}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { delay: 1.5, duration: 1 } }}
            exit={{ opacity: 0 }}
          >
            Skip intro <span aria-hidden />
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {phase === 'ready' && (
          <motion.section
            key="hero"
            className="hero"
            initial="hidden"
            animate="show"
            exit={{ opacity: 0, y: 30, filter: 'blur(8px)', transition: { duration: 0.9, ease: [0.65, 0, 0.35, 1] } }}
            aria-labelledby="hero-title"
          >
            <motion.p className="eyebrow" variants={fadeUp} custom={0}>
              Arqonz · The World of Connections
            </motion.p>
            <motion.h1 id="hero-title" variants={container} aria-label={HEADLINE}>
              {HEADLINE.split(' ').map((w, i) => {
                const bare = w.replace(/[^A-Za-z]/g, '')
                return (
                  <motion.span key={i} className="word" variants={word} aria-hidden>
                    {HIGHLIGHT.has(bare) ? <em>{w}</em> : w}
                    {' '}
                  </motion.span>
                )
              })}
            </motion.h1>
            <motion.p className="hero-sub" variants={fadeUp} custom={1.1}>
              Board Santa&rsquo;s Christmas train for a journey through a winter world where every gift opens a new
              connection.
            </motion.p>
            <motion.button className="cta" variants={fadeUp} custom={1.4} onClick={enterExperience}>
              Enter the experience
              <span className="cta-orb" aria-hidden>
                <svg viewBox="0 0 16 16" fill="none">
                  <path d="M3 8h9M8.5 4l4 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </motion.button>
          </motion.section>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {phase === 'ready' && (
          <motion.div
            key="hint"
            className="scroll-hint"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { delay: 2.4 } }}
            exit={{ opacity: 0 }}
          >
            <span className="dot" aria-hidden /> Move to look around
          </motion.div>
        )}
      </AnimatePresence>

      <JourneyOverlay />
    </div>
  )
}
