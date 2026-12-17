import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import { fbm } from '../../lib/noise'
import { wake } from '../finale/finaleState'
import { distToTrack, groundHeight } from '../world'

export const GROUND_SIZE = { width: 1000, depth: 1000, centerZ: -410 }

/**
 * The snowfield the railway runs through. Vertex colours add cool blue
 * hollows and compacted snow along the track bed; a small shader patch adds
 * view-dependent glitter so the snow sparkles in the lantern light.
 */
export function SnowTerrain({ segments }: { segments: number }) {
  const geometry = useMemo(() => {
    const { width, depth, centerZ } = GROUND_SIZE
    // Non-uniform grid: denser near the camera, coarser toward the horizon.
    const segX = segments
    const segZ = Math.round(segments * 1.1)
    const geo = new THREE.PlaneGeometry(width, depth, segX, segZ)
    geo.rotateX(-Math.PI / 2)
    const pos = geo.attributes.position as THREE.BufferAttribute
    const colors = new Float32Array(pos.count * 3)
    const snow = new THREE.Color('#f3f8ff')
    const hollow = new THREE.Color('#a8c8f0')
    const bed = new THREE.Color('#cfdcee')
    const c = new THREE.Color()
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      // Remap z so rows bunch up near the viewer (z ≈ +40) — more detail where it is seen.
      const v = (pos.getZ(i) + depth / 2) / depth // 0 (far) .. 1 (near)
      const z = centerZ + depth / 2 - Math.pow(1 - v, 1.6) * depth
      const d = distToTrack(x, z)
      const h = groundHeight(x, z, d)
      pos.setXYZ(i, x, h, z)
      const n = fbm(x * 0.03, z * 0.03, 3)
      c.copy(snow).lerp(hollow, THREE.MathUtils.clamp(0.35 - n * 0.9, 0, 0.7))
      if (d < 7) c.lerp(bed, 1 - THREE.MathUtils.smoothstep(d, 2.5, 7))
      colors.set([c.r, c.g, c.b], i * 3)
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    return geo
  }, [segments])

  const material = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.82,
      metalness: 0,
      envMapIntensity: 0.4,
    })
    const uniforms = { uTime: { value: 0 } }
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uniforms.uTime
      Object.assign(shader.uniforms, wake)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vSparkPos;')
        .replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nvSparkPos = (modelMatrix * vec4(transformed, 1.0)).xyz;',
        )
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vSparkPos;
           uniform float uTime;
           uniform float uWave;
           uniform float uRing;
           uniform vec2 uWaveFrom;
           float sparkHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           {
             vec2 cell = floor(vSparkPos.xz * 14.0);
             float h = sparkHash(cell);
             vec2 f = fract(vSparkPos.xz * 14.0) - 0.5;
             float dotMask = smoothstep(0.22, 0.0, length(f));
             vec3 viewDir = normalize(cameraPosition - vSparkPos);
             float glint = pow(max(0.0, sin(h * 91.0 + dot(viewDir, vec3(37.0, 11.0, 23.0)) + uTime * 0.6)), 24.0);
             float distFade = 1.0 - smoothstep(6.0, 45.0, length(cameraPosition - vSparkPos));
             totalEmissiveRadiance += vec3(0.85, 0.95, 1.0) * step(0.93, h) * dotMask * glint * distFade * 2.4;
             // finale: a ring of light runs outward across the snow, leaving a fading wake
             float past = uWave - distance(vSparkPos.xz, uWaveFrom);
             float edge = exp(-past * past / 10.0);
             float trail = step(0.0, past) * exp(-max(past, 0.0) / 26.0);
             totalEmissiveRadiance += (vec3(1.0, 0.78, 0.42) * edge * 0.9 + vec3(0.0, 0.42, 0.4) * trail * 0.5) * uRing;
           }`,
        )
    }
    mat.userData.uniforms = uniforms
    return mat
  }, [])

  useFrame(({ clock }) => {
    material.userData.uniforms.uTime.value = clock.elapsedTime
  })

  return <mesh geometry={geometry} material={material} receiveShadow />
}
