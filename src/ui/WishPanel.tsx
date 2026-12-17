import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { backToMap, newWish, sendWish } from '../scene/director/director'
import { useExperience, WISH_LENGTH } from '../state/experienceStore'
import { useKeyboardInset } from './useKeyboardInset'

const swap = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.7, ease: [0.16, 1, 0.3, 1] as const } },
  exit: { opacity: 0, y: 10, transition: { duration: 0.35 } },
}

/** The wish generator: write, watch it rise, find it in the sky. Nothing leaves the browser. */
export function WishPanel() {
  const stage = useExperience((s) => s.wishStage)
  const wishes = useExperience((s) => s.wishes)
  const reduced = useExperience((s) => s.reducedMotion)
  const [text, setText] = useState('')
  const [empty, setEmpty] = useState(false)
  const input = useRef<HTMLTextAreaElement>(null)
  const sent = useRef<HTMLHeadingElement>(null)
  const panel = useRef<HTMLElement>(null)
  useKeyboardInset(panel)

  useEffect(() => {
    if (stage === 'sent') {
      setText('')
      sent.current?.focus({ preventScroll: true })
    }
  }, [stage])

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    if (!text.trim()) {
      setEmpty(true)
      input.current?.focus()
      return
    }
    sendWish(text)
  }
  const last = wishes[wishes.length - 1]

  return (
    <motion.section
      ref={panel}
      className="wish-panel"
      aria-label="Christmas wish"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: 0.8, delay: reduced ? 0 : 1.8 } }}
      exit={{ opacity: 0, transition: { duration: 0.3 } }}
    >
      <AnimatePresence mode="wait">
        {stage === 'writing' && (
          <motion.form key="write" onSubmit={submit} noValidate {...swap}>
            <h2 id="wish-title">What&rsquo;s your Christmas wish?</h2>
            <div className={`wish-field glass${empty ? ' is-empty' : ''}`}>
              <textarea
                ref={input}
                rows={2}
                value={text}
                maxLength={WISH_LENGTH}
                placeholder="I wish for…"
                aria-labelledby="wish-title"
                aria-describedby="wish-help"
                aria-invalid={empty}
                onChange={(e) => {
                  setText(e.target.value)
                  setEmpty(false)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e)
                }}
              />
              <button className="btn wish-send">Send my wish</button>
            </div>
            <p id="wish-help" className="wish-help" role={empty ? 'alert' : undefined}>
              {empty ? 'Write a few words first, then send your wish.' : 'Your wish stays in this browser tab. It is never sent to Arqonz or anyone else.'}
              {!empty && text.length > WISH_LENGTH - 30 && ` ${WISH_LENGTH - text.length} characters left.`}
            </p>
            <button type="button" className="text-btn" onClick={backToMap}>
              Back to the map
            </button>
          </motion.form>
        )}
        {stage === 'sending' && (
          <motion.p key="send" className="wish-rising" role="status" {...swap}>
            Your wish is rising to the star…
          </motion.p>
        )}
        {stage === 'sent' && (
          <motion.div key="sent" {...swap}>
            <h2 ref={sent} tabIndex={-1}>
              Your wish is now part of our Christmas sky.
            </h2>
            <blockquote className="wish-quote">&ldquo;{last}&rdquo;</blockquote>
            <p className="wish-help">
              {wishes.length === 1 ? 'Look for the new golden star.' : `${wishes.length} of your wishes are shining up there.`}
            </p>
            <div className="panel-actions">
              <button className="btn" onClick={newWish}>
                Make another wish
              </button>
              <button className="text-btn" onClick={backToMap}>
                Back to the map
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  )
}
