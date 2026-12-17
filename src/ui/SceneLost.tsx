import { useExperience } from '../state/experienceStore'
import { GoldStar } from './LoadingScreen'

/** Shown when the device has taken the graphics away from the page. */
export function SceneLost() {
  const lost = useExperience((s) => s.sceneLost)
  if (!lost) return null
  return (
    <div className="loader scene-lost" role="alertdialog" aria-labelledby="lost-title" aria-describedby="lost-text">
      <div className="loader-inner">
        <GoldStar className="loader-star" />
        <h2 id="lost-title">The winter world fell asleep</h2>
        <p id="lost-text">Your device paused the 3D graphics. Your visits, gifts and wishes are safe.</p>
        <button className="btn" autoFocus onClick={() => window.location.reload()}>
          Wake it up
        </button>
      </div>
    </div>
  )
}
