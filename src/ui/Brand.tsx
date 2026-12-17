import { useState } from 'react'

/**
 * Official Arqonz logo slot. Loads /brand/arqonz-logo.svg (supplied by
 * Arqonz). We never draw a substitute logo: if the asset is missing, the
 * plain company name is shown as text until the file is added.
 */
export const OFFICIAL_SITE = 'https://www.arqonz.com'
export const LOGO_SRC = '/brand/arqonz-logo.svg'

export function BrandLogo({ className }: { className?: string }) {
  const [missing, setMissing] = useState(false)
  if (missing) {
    return (
      <span className={`brand-wordmark ${className ?? ''}`} title="Add public/brand/arqonz-logo.svg">
        ARQONZ
      </span>
    )
  }
  return <img className={className} src={LOGO_SRC} alt="Arqonz" onError={() => setMissing(true)} />
}

export function Brand() {
  return (
    <a className="brand" href={OFFICIAL_SITE} target="_blank" rel="noopener noreferrer" aria-label="Arqonz website">
      <BrandLogo />
      <span className="brand-divider" aria-hidden />
      <span className="brand-tag">Christmas 2026</span>
    </a>
  )
}
