import { Bloom, BrightnessContrast, EffectComposer, HueSaturation, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import type { QualityProfile } from '../../lib/quality'

/**
 * Animated-film grade: soft bloom, a tone curve that keeps colours rich, a
 * touch of extra saturation and only a light vignette. No film grain.
 */
export function PostFX({ quality }: { quality: QualityProfile }) {
  if (quality.postFX === 'lite') {
    return (
      <EffectComposer multisampling={0} enableNormalPass={false}>
        <Bloom mipmapBlur intensity={0.7} luminanceThreshold={1} luminanceSmoothing={0.25} radius={0.72} levels={6} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <HueSaturation saturation={0.16} />
        <BrightnessContrast brightness={0.015} contrast={0.04} />
        <Vignette eskil={false} offset={0.2} darkness={0.42} />
      </EffectComposer>
    )
  }
  return (
    <EffectComposer multisampling={quality.msaa} enableNormalPass={false}>
      <Bloom mipmapBlur intensity={0.8} luminanceThreshold={1} luminanceSmoothing={0.25} radius={0.78} levels={8} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <HueSaturation saturation={0.16} />
      <BrightnessContrast brightness={0.015} contrast={0.04} />
      <Vignette eskil={false} offset={0.2} darkness={0.42} />
    </EffectComposer>
  )
}
