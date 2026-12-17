import { Component, type ReactNode } from 'react'
import { BrandLogo, OFFICIAL_SITE } from './Brand'

/** Shown when WebGL is unavailable or the 3D scene fails to start. */
export function WebGLFallback({ reason }: { reason?: string }) {
  return (
    <main className="fallback">
      <section className="hero">
        <p className="eyebrow">
          <BrandLogo /> &nbsp;·&nbsp; Christmas 2026
        </p>
        <h1>
          Somewhere, a little <em>Christmas magic</em> is waiting to be built.
        </h1>
        <p className="hero-sub" style={{ marginInline: 'auto' }}>
          This experience needs a browser with 3D graphics (WebGL) enabled. You can still explore everything Arqonz offers.
        </p>
        <a className="cta" href={OFFICIAL_SITE} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
          Explore Arqonz
        </a>
        {reason && <p className="fallback-note">{reason}</p>}
      </section>
    </main>
  )
}

export class SceneErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  componentDidCatch(error: Error) {
    console.error('[scene] failed to start', error)
  }
  render() {
    if (this.state.error) return <WebGLFallback reason="The 3D scene could not start on this device." />
    return this.props.children
  }
}
