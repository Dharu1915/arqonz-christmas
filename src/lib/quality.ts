export type QualityTier = 'high' | 'medium' | 'low'

export interface QualityProfile {
  tier: QualityTier
  dpr: [number, number]
  shadows: boolean
  shadowMapSize: number
  snowCount: number
  bokehCount: number
  starCount: number
  treeCount: number
  groundSegments: number
  mountainSegments: [number, number]
  pointLights: number
  postFX: 'full' | 'lite'
  msaa: number
}

const PROFILES: Record<QualityTier, QualityProfile> = {
  high: {
    tier: 'high',
    dpr: [1, 1.75],
    shadows: true,
    shadowMapSize: 2048,
    snowCount: 14000,
    bokehCount: 260,
    starCount: 5200,
    treeCount: 2600,
    groundSegments: 300,
    mountainSegments: [1024, 140],
    pointLights: 6,
    postFX: 'full',
    msaa: 4,
  },
  medium: {
    tier: 'medium',
    dpr: [1, 1.5],
    shadows: true,
    shadowMapSize: 1024,
    snowCount: 8000,
    bokehCount: 140,
    starCount: 3600,
    treeCount: 1600,
    groundSegments: 220,
    mountainSegments: [720, 96],
    pointLights: 4,
    postFX: 'full',
    msaa: 2,
  },
  low: {
    tier: 'low',
    dpr: [1, 1.25],
    shadows: false,
    shadowMapSize: 512,
    snowCount: 3200,
    bokehCount: 60,
    starCount: 2200,
    treeCount: 850,
    groundSegments: 150,
    mountainSegments: [440, 60],
    pointLights: 2,
    postFX: 'lite',
    msaa: 0,
  },
}

/** One throwaway context answers both questions: is there WebGL 2 (three needs it), and which GPU. */
const probe = { webgl: false, integrated: false }
function probeGpu() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    if (!gl) return
    probe.webgl = true
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    // the driver string matters: core count alone overrates thin laptops
    probe.integrated = /Intel.*\b(U?HD) Graphics|SwiftShader|Basic Render|llvmpipe/i.test(name)
  } catch {
    /* no WebGL: the fallback page takes over */
  }
}
if (typeof document !== 'undefined') probeGpu()

export function detectQuality(): QualityProfile {
  if (typeof window === 'undefined') return PROFILES.medium
  const params = new URLSearchParams(window.location.search)
  const forced = params.get('quality') as QualityTier | null
  if (forced && forced in PROFILES) return PROFILES[forced]

  const coarse = window.matchMedia('(pointer: coarse)').matches
  const small = Math.min(window.innerWidth, window.innerHeight) < 600
  const cores = navigator.hardwareConcurrency ?? 4
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8

  // Integrated graphics are pixel-bound: start below native resolution (UI text stays crisp).
  if (probe.integrated) return { ...PROFILES.low, dpr: small ? [0.9, 1.1] : [0.6, 0.75], pointLights: 1 }
  // Phones keep the light scene but can afford sharper pixels; the performance
  // monitor lowers this on its own if the frame rate drops.
  if (coarse && small) return { ...PROFILES.low, dpr: [1, cores >= 6 ? 1.7 : 1.4] }
  if (cores <= 4 || memory <= 3) return PROFILES.low
  if (coarse || cores <= 6 || memory <= 4) return PROFILES.medium
  return PROFILES.high
}

export const hasWebGL = () => probe.webgl

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
