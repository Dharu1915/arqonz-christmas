import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { QualityProfile } from '../../lib/quality'
import { Santa } from '../santa/Santa'
import { Baked } from '../Baked'
import { Coach, Tender } from './Cars'
import { Locomotive } from './Locomotive'
import { simplifyShapes } from '../look'
import { simplifyMaterials } from './materials'
import { SteamSmoke } from './SteamSmoke'
import { CONSIST, carFrontS, poseCar, train } from './trainState'

/**
 * The Christmas train: each car is posed on the curved track from its own
 * two bogie positions every frame, so the consist snakes naturally through
 * the S-bends. Santa rides in the locomotive cab.
 */
export function Train({ quality }: { quality: QualityProfile }) {
  const cars = useRef<(THREE.Group | null)[]>([])
  const last = useRef(train.s)
  useMemo(() => {
    if (quality.tier !== 'low') return
    simplifyMaterials()
    simplifyShapes()
  }, [quality.tier])

  useFrame((_, delta) => {
    // odometer & speed from the Director-driven position
    const ds = last.current - train.s
    last.current = train.s
    if (Math.abs(ds) > 12) {
      train.speed = 0 // skip / replay teleport, not motion
    } else {
      train.distance += ds
      const inst = delta > 0 ? ds / delta : 0
      train.speed += (inst - train.speed) * Math.min(1, delta * 6)
    }
    CONSIST.forEach((spec, i) => {
      const g = cars.current[i]
      if (g) poseCar(g, spec, carFrontS(i))
    })
  })

  const set = (i: number) => (g: THREE.Group | null) => {
    cars.current[i] = g
  }

  return (
    <group>
      <group ref={set(0)}>
        <Baked>
          <Locomotive quality={quality.tier}>
            <Santa />
          </Locomotive>
        </Baked>
      </group>
      <group ref={set(1)}>
        <Baked><Tender /></Baked>
      </group>
      <group ref={set(2)}>
        <Baked><Coach seed={1} /></Baked>
      </group>
      <group ref={set(3)}>
        <Baked><Coach seed={2} /></Baked>
      </group>
      <SteamSmoke max={quality.tier === 'low' ? 90 : 200} />
    </group>
  )
}
