import { useEffect } from 'react'
import { backToMap, nudgeStep, panMap, selectNeighbour, skipFinale, zoomMap } from '../scene/director/director'
import { useExperience } from '../state/experienceStore'

/**
 * Drag, scroll, swipe and arrow keys for the village.
 *  - map: drag to look around, scroll to move closer, arrows (or swipe on phones) to change place
 *  - destination: scroll, swipe or arrows to move through the story; Escape returns to the map
 */
export function useVillageControls() {
  useEffect(() => {
    const state = () => useExperience.getState()
    const onCanvas = (e: Event) => e.target instanceof HTMLCanvasElement
    const oneAtATime = () => window.matchMedia('(max-width: 720px), (max-aspect-ratio: 4/5)').matches

    let drag: { id: number; x: number; y: number; x0: number; y0: number } | null = null
    const down = (e: PointerEvent) => {
      if (e.isPrimary && e.button === 0 && onCanvas(e)) drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }
    }
    const move = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return
      if (state().phase === 'map' && !oneAtATime() && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 5) {
        panMap(e.clientX - drag.x, e.clientY - drag.y)
        document.body.classList.add('is-dragging')
      }
      drag.x = e.clientX
      drag.y = e.clientY
    }
    const up = (e: PointerEvent) => {
      document.body.classList.remove('is-dragging')
      if (!drag || e.pointerId !== drag.id) return
      const dx = e.clientX - drag.x0
      const dy = e.clientY - drag.y0
      drag = null
      if (e.type === 'pointercancel' || e.pointerType === 'mouse' || Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.3) return
      const by = dx < 0 ? 1 : -1
      if (state().phase === 'destination') nudgeStep(by)
      else if (state().phase === 'map' && oneAtATime()) selectNeighbour(by)
    }

    let travel = 0
    let quietUntil = 0
    const wheel = (e: WheelEvent) => {
      if (!onCanvas(e)) return // panels keep their own scrolling
      const { phase } = state()
      if (phase === 'map') return zoomMap(-e.deltaY * 0.0012)
      if (phase !== 'destination' || e.timeStamp < quietUntil) return
      travel = Math.sign(travel) === Math.sign(e.deltaY) ? travel + e.deltaY : e.deltaY
      if (Math.abs(travel) < 60) return
      nudgeStep(Math.sign(travel))
      travel = 0
      quietUntil = e.timeStamp + 650
    }

    const key = (e: KeyboardEvent) => {
      const { phase, wishStage } = state()
      if (e.key === 'Escape' && (phase === 'destination' || (phase === 'wish' && wishStage !== 'sending'))) return backToMap()
      if (e.key === 'Escape' && phase === 'finale') return skipFinale()
      if (e.altKey || e.ctrlKey || e.metaKey || (e.target instanceof HTMLElement && e.target.matches('input, textarea'))) return
      const by = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
      if (!by) return
      if (phase === 'map') selectNeighbour(by)
      else if (phase === 'destination') nudgeStep(by)
      else return
      e.preventDefault()
    }

    window.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    window.addEventListener('wheel', wheel, { passive: true })
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('wheel', wheel)
      window.removeEventListener('keydown', key)
      document.body.classList.remove('is-dragging')
    }
  }, [])
}
