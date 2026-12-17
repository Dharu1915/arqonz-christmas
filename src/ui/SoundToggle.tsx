import { useEffect } from 'react'
import { mixer } from '../lib/audio'
import { useExperience } from '../state/experienceStore'

export function SoundToggle() {
  const soundOn = useExperience((s) => s.soundOn)
  const toggle = useExperience((s) => s.toggleSound)

  useEffect(() => {
    void mixer.setEnabled(soundOn)
  }, [soundOn])

  return (
    <button className="icon-btn" onClick={toggle} aria-pressed={soundOn} aria-label={soundOn ? 'Mute sound' : 'Turn sound on'}>
      <span className={`sound-bars ${soundOn ? 'on' : ''}`} aria-hidden>
        <i /> <i /> <i />
      </span>
      <span className="sound-label">{soundOn ? 'Sound on' : 'Sound off'}</span>
    </button>
  )
}
