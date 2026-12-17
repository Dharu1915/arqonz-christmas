import { Bloom, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing'
import { BlendFunction, ToneMappingMode } from 'postprocessing'
import type { QualityProfile } from '../../lib/quality'

/**
 * Cinematic grade: HDR bloom on lanterns/headlamps/stars, ACES filmic tone
 * mapping, vignette and a whisper of film grain. Mobile keeps bloom + tone
 * mapping only.
 */
export function PostFX({ quality }: { quality: QualityProfile }) {
  if (quality.postFX === 'lite') {
    return (
      <EffectComposer multisampling={0} enableNormalPass={false}>
        <Bloom mipmapBlur intensity={0.9} luminanceThreshold={0.62} luminanceSmoothing={0.25} radius={0.72} levels={6} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <Vignette eskil={false} offset={0.22} darkness={0.75} />
      </EffectComposer>
    )
  }
  return (
    <EffectComposer multisampling={quality.msaa} enableNormalPass={false}>
      <Bloom mipmapBlur intensity={1.15} luminanceThreshold={0.62} luminanceSmoothing={0.25} radius={0.78} levels={8} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette eskil={false} offset={0.22} darkness={0.78} />
      <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.22} />
    </EffectComposer>
  )
}
