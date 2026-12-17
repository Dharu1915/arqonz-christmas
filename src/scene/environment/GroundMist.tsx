import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import { stage } from '../director/director'

/**
 * Layered volumetric-style mist: stacked horizontal sheets of drifting
 * noise that the camera looks across at a grazing angle. Cheap, but reads as
 * depth-filled valley fog. Sheets follow the camera in XZ; noise is sampled
 * in world space so the mist itself stays put.
 */
const vertex = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`
const fragment = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uColor;
  uniform float uSeed;
  varying vec3 vWorld;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.07; a *= 0.5; } return s; }
  void main() {
    vec2 p = vWorld.xz * 0.018 + vec2(uTime * 0.012 + uSeed, uTime * 0.004);
    float n = fbm(p + fbm(p * 1.7 + uSeed) * 0.8);
    float density = smoothstep(0.35, 0.85, n);
    float dist = length(vWorld.xz - cameraPosition.xz);
    float nearFade = smoothstep(4.0, 30.0, dist);
    float farFade = 1.0 - smoothstep(380.0, 620.0, dist);
    float a = density * nearFade * farFade * uOpacity;
    gl_FragColor = vec4(uColor * a, a);
  }
`

const LAYERS = [
  { y: 0.9, opacity: 0.22, seed: 0 },
  { y: 3.2, opacity: 0.16, seed: 3.7 },
  { y: 8.0, opacity: 0.1, seed: 9.1 },
]

export function GroundMist() {
  const mats = useMemo(
    () =>
      LAYERS.map(
        (l) =>
          new THREE.ShaderMaterial({
            vertexShader: vertex,
            fragmentShader: fragment,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.CustomBlending,
            blendSrc: THREE.OneFactor,
            blendDst: THREE.OneMinusSrcAlphaFactor,
            uniforms: {
              uTime: { value: 0 },
              uOpacity: { value: 0 },
              uColor: { value: new THREE.Color('#7fb3b8') },
              uSeed: { value: l.seed },
            },
          }),
      ),
    [],
  )
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1400, 1400, 1, 1)
    g.rotateX(-Math.PI / 2)
    return g
  }, [])

  const refs = useMemo(() => LAYERS.map(() => ({ current: null as THREE.Mesh | null })), [])

  useFrame(({ clock, camera }) => {
    mats.forEach((m, i) => {
      m.uniforms.uTime.value = clock.elapsedTime
      m.uniforms.uOpacity.value = LAYERS[i].opacity * stage.mist
      const mesh = refs[i].current
      if (mesh) mesh.position.set(camera.position.x, LAYERS[i].y, camera.position.z - 300)
    })
  })

  return (
    <>
      {LAYERS.map((l, i) => (
        <mesh
          key={l.seed}
          ref={(m) => {
            refs[i].current = m
          }}
          geometry={geo}
          material={mats[i]}
          renderOrder={4}
          frustumCulled={false}
        />
      ))}
    </>
  )
}
