import { useEffect, type RefObject } from 'react'

/** Keeps a bottom-anchored panel above the on-screen keyboard, via the --keyboard variable. */
export function useKeyboardInset(panel: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const view = window.visualViewport
    if (!view) return
    const update = () => {
      // pinch zoom also shrinks the visual viewport; that is not a keyboard
      const hidden = view.scale > 1.05 ? 0 : window.innerHeight - view.height - view.offsetTop
      panel.current?.style.setProperty('--keyboard', `${Math.max(0, Math.round(hidden))}px`)
    }
    update()
    view.addEventListener('resize', update)
    view.addEventListener('scroll', update)
    return () => {
      view.removeEventListener('resize', update)
      view.removeEventListener('scroll', update)
    }
  }, [panel])
}
