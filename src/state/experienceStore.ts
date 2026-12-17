import { create } from 'zustand'
import { ALL_DESTINATIONS, DESTINATIONS, type DestinationId } from '../data/destinations'
import { detectQuality, prefersReducedMotion, type QualityProfile } from '../lib/quality'

/**
 * UI-facing experience state. High-frequency animation values (camera,
 * light intensities, reveal progress) deliberately do NOT live here; they
 * live in the director's mutable timeline objects so React never re-renders
 * per frame.
 *
 * Phases are the backbone of the whole story:
 * boot → intro → ready → journey → station → map ⇄ destination / wish → finale → reveal
 */
export type Phase = 'boot' | 'intro' | 'ready' | 'journey' | 'station' | 'map' | 'destination' | 'wish' | 'finale' | 'reveal'

/**
 * Progress and wishes live in this browser tab only, and never leave it.
 * (sessionStorage: cleared when the tab closes; nothing is sent anywhere.)
 */
function load<T>(key: string, keep: (v: unknown) => v is T): T[] {
  try {
    const raw: unknown = JSON.parse(sessionStorage.getItem(key) ?? '[]')
    return Array.isArray(raw) ? raw.filter(keep) : []
  } catch {
    return []
  }
}
function save(key: string, value: unknown) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* private mode: progress simply lasts until reload */
  }
}
const isPlace = (v: unknown): v is DestinationId => ALL_DESTINATIONS.some((d) => d.id === v)
const isText = (v: unknown): v is string => typeof v === 'string' && v.length > 0

export const WISH_LENGTH = 120
const MAX_WISHES = 24

/** Places the visitor can currently travel to. The two previews arrive with the finale. */
export const openPlaces = (s: { finaleSeen: boolean }) => (s.finaleSeen ? ALL_DESTINATIONS : DESTINATIONS)
export const allVisited = (visited: DestinationId[]) => DESTINATIONS.every((d) => visited.includes(d.id))

interface ExperienceState {
  phase: Phase
  quality: QualityProfile
  reducedMotion: boolean
  soundOn: boolean
  sceneReady: boolean
  /** The device took the graphics context away. */
  sceneLost: boolean
  /** Speech bubble above Santa, or null. */
  santaSays: string | null
  /** Highlighted on the map, or open when phase is 'destination'. */
  selected: DestinationId
  visited: DestinationId[]
  /** Gifts opened. Opening one also needs the place to be visited. */
  gifts: DestinationId[]
  wishes: string[]
  wishStage: 'writing' | 'sending' | 'sent'
  /** The Grand Transformation has played (or was skipped) in this session. */
  finaleSeen: boolean
  /** Closing line of the finale is on screen. */
  finaleLine: boolean
  /** The brand reveal fully covers the 3D scene, so the scene can rest. */
  covered: boolean
  /** Current story step inside the open destination. */
  step: number
  select: (id: DestinationId) => void
  markVisited: (id: DestinationId) => void
  openGift: (id: DestinationId) => void
  addWish: (wish: string) => void
  setWishStage: (stage: ExperienceState['wishStage']) => void
  setStep: (step: number) => void
  setFinale: (f: Partial<Pick<ExperienceState, 'finaleSeen' | 'finaleLine' | 'covered'>>) => void
  /** Begin again: places and gifts are wrapped anew. Wishes stay in the sky. */
  resetProgress: () => void
  setSantaSays: (line: string | null) => void
  setPhase: (phase: Phase) => void
  setSceneReady: () => void
  setSceneLost: () => void
  toggleSound: () => void
  degradeQuality: () => void
}

export const useExperience = create<ExperienceState>((set, get) => ({
  phase: 'boot',
  quality: detectQuality(),
  reducedMotion: prefersReducedMotion(),
  soundOn: false,
  sceneReady: false,
  sceneLost: false,
  santaSays: null,
  selected: DESTINATIONS[0].id,
  visited: load('arqonz-visited', isPlace),
  step: 0,
  finaleSeen: load('arqonz-finale', isText).length > 0,
  finaleLine: false,
  covered: false,
  setFinale: (f) => {
    if (f.finaleSeen) save('arqonz-finale', ['seen'])
    set(f)
  },
  resetProgress: () => {
    for (const key of ['arqonz-visited', 'arqonz-gifts', 'arqonz-finale']) save(key, [])
    set({ visited: [], gifts: [], finaleSeen: false, finaleLine: false, selected: DESTINATIONS[0].id })
  },
  select: (selected) => set({ selected }),
  markVisited: (id) => {
    if (get().visited.includes(id)) return
    const visited = [...get().visited, id]
    save('arqonz-visited', visited)
    set({ visited })
  },
  gifts: load('arqonz-gifts', isPlace),
  wishes: load('arqonz-wishes', isText),
  wishStage: 'writing',
  openGift: (id) => {
    if (get().gifts.includes(id)) return
    const gifts = [...get().gifts, id]
    save('arqonz-gifts', gifts)
    set({ gifts })
  },
  addWish: (wish) => {
    const wishes = [...get().wishes, wish].slice(-MAX_WISHES)
    save('arqonz-wishes', wishes)
    set({ wishes })
  },
  setWishStage: (wishStage) => set({ wishStage }),
  setStep: (step) => set({ step }),
  setSantaSays: (santaSays) => set({ santaSays }),
  setPhase: (phase) => set({ phase }),
  setSceneReady: () => {
    if (!get().sceneReady) set({ sceneReady: true })
  },
  setSceneLost: () => set({ sceneLost: true, soundOn: false }),
  toggleSound: () => set((s) => ({ soundOn: !s.soundOn })),
  // Called by the performance monitor when FPS stays low: trim DPR first.
  degradeQuality: () =>
    set((s) => {
      const max = Math.max(0.6, s.quality.dpr[1] - 0.2)
      return { quality: { ...s.quality, dpr: [Math.min(s.quality.dpr[0], max), max] } }
    }),
}))
