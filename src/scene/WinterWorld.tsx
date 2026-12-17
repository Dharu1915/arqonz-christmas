import type { QualityProfile } from '../lib/quality'
import { Village } from './destinations/Village'
import { DistantVillage } from './environment/DistantVillage'
import { GroundMist } from './environment/GroundMist'
import { Lighting } from './environment/Lighting'
import { Mountains } from './environment/Mountains'
import { NightSky } from './environment/NightSky'
import { PineForest } from './environment/PineForest'
import { Railway } from './environment/Railway'
import { Snowfall } from './environment/Snowfall'
import { SnowRocks } from './environment/SnowRocks'
import { SnowTerrain } from './environment/SnowTerrain'
import { Connections } from './finale/Connections'
import { GreatTree } from './finale/GreatTree'
import { Station } from './station/Station'
import { WishSky } from './wishes/WishSky'
import { Train } from './train/Train'

/** Composition of the world: environment, station, train and village. Pure scene; no UI here. */
export function WinterWorld({ quality }: { quality: QualityProfile }) {
  return (
    <>
      <Lighting quality={quality} />
      <NightSky starCount={quality.starCount} />
      <Mountains segments={quality.mountainSegments} />
      <SnowTerrain segments={quality.groundSegments} />
      <PineForest count={quality.treeCount} castShadow={quality.shadows} />
      <Railway />
      <SnowRocks count={quality.tier === 'low' ? 70 : 170} />
      <DistantVillage />
      <Station pointLights={quality.tier === 'low' ? 1 : quality.tier === 'medium' ? 2 : 3} />
      <Train quality={quality} />
      <Village />
      <GreatTree bulbs={quality.tier === 'low' ? 520 : 1100} />
      <Connections perLink={quality.tier === 'low' ? 26 : 64} />
      <WishSky />
      <GroundMist />
      {/* fine snowfall + a few large out-of-focus foreground flakes */}
      <Snowfall count={quality.snowCount} />
      <Snowfall count={quality.bokehCount} box={[14, 10, 10]} size={9} speed={0.55} opacity={0.55} seed={23} />
    </>
  )
}
