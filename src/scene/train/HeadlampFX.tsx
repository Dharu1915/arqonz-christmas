import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { stage } from '../director/director'
import { train } from './trainState'

/**
 * What a steam headlamp looks like through a film lens on a snowy night:
 * hot core + bloom halo, anamorphic streak, a volumetric beam cutting
 * through the snowfall, and a real spot light that paints the rails.
 * Mounted at the lamp lens; local +Z is the beam direction.
 */
const flareVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    // a bright lamp never shrinks below a few pixels: keep a minimum angular size
    float s = max(1.0, -mv.z / 70.0);
    mv.xy += position.xy * s;
    gl_Position = projectionMatrix * mv;
  }
`
const flareFragment = /* glsl */ `
  uniform float uIntensity;
  uniform vec3 uColor;
  uniform float uStreak;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    float core = exp(-r * r * 60.0) * 3.0;
    float glow = exp(-r * r * 6.0) * 0.55;
    float streak = exp(-abs(p.y) * 70.0) * exp(-abs(p.x) * 1.6) * uStreak;
    vec3 col = uColor * (core + glow) + vec3(0.55, 0.95, 1.0) * streak * 0.9;
    gl_FragColor = vec4(col * uIntensity, 1.0);
  }
`
const beamVertex = /* glsl */ `
  varying float vAlong;
  varying vec3 vNormalV;
  varying vec3 vViewPos;
  void main() {
    vAlong = uv.y;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vViewPos = mv.xyz;
    vNormalV = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mv;
  }
`
const beamFragment = /* glsl */ `
  uniform float uIntensity;
  uniform float uTime;
  varying float vAlong;
  varying vec3 vNormalV;
  varying vec3 vViewPos;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    float facing = abs(dot(normalize(-vViewPos), normalize(vNormalV)));
    // MSAA can extrapolate varyings just outside 0..1; pow() of a negative is NaN,
    // and a single NaN pixel makes bloom black out the whole frame.
    float along = clamp(vAlong, 0.0, 1.0);
    float edge = pow(clamp(facing, 0.0, 1.0), 1.6);
    float fall = pow(along, 1.8);
    // fade where the cone meets the lens so the near end never shows a hard rim
    float nearFade = (1.0 - smoothstep(0.94, 1.0, along));
    float dust = 0.85 + 0.15 * hash(floor(gl_FragCoord.xy * 0.5) + floor(uTime * 12.0));
    vec3 col = vec3(1.0, 0.82, 0.55) * edge * fall * nearFade * dust * 0.16 * uIntensity;
    gl_FragColor = vec4(col, 1.0);
  }
`

export function makeFlareMaterial(color: string, streak: number) {
  return new THREE.ShaderMaterial({
    vertexShader: flareVertex,
    fragmentShader: flareFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uIntensity: { value: 0 }, uColor: { value: new THREE.Color(color) }, uStreak: { value: streak } },
  })
}

export function HeadlampFX({ castLight = true, flareSize = 4.6, intensity = 1 }: { castLight?: boolean; flareSize?: number; intensity?: number }) {
  const spot = useRef<THREE.SpotLight>(null)
  const target = useMemo(() => new THREE.Object3D(), [])
  const flare = useMemo(() => makeFlareMaterial('#ffe2b0', 1), [])
  const beamMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: beamVertex,
        fragmentShader: beamFragment,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { uIntensity: { value: 0 }, uTime: { value: 0 } },
      }),
    [],
  )
  const beamGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.22, 8, 60, 32, 1, true)
    g.translate(0, -30, 0)
    g.rotateX(-Math.PI / 2)
    return g
  }, [])

  useFrame(({ clock }) => {
    const k = stage.headlight * train.lights
    const breathe = 0.95 + 0.05 * Math.sin(clock.elapsedTime * 1.7)
    flare.uniforms.uIntensity.value = k * breathe * intensity
    beamMat.uniforms.uIntensity.value = k
    beamMat.uniforms.uTime.value = clock.elapsedTime
    if (spot.current) spot.current.intensity = k * 2200
  })

  return (
    <group>
      <mesh material={flare} frustumCulled={false} renderOrder={8}>
        <planeGeometry args={[flareSize, flareSize]} />
      </mesh>
      <mesh geometry={beamGeo} material={beamMat} renderOrder={7} frustumCulled={false} />
      {castLight && (
        <>
          <primitive object={target} position={[0, -3, 40]} />
          <spotLight ref={spot} position={[0, 0, 0.1]} target={target} angle={0.34} penumbra={0.8} distance={110} decay={1.6} color="#ffd9a3" />
        </>
      )}
    </group>
  )
}

/** Small marker / buffer lamp: just the flare, no beam. */
export function MarkerLamp({ color = '#ffc777', size = 1.6, position }: { color?: string; size?: number; position: [number, number, number] }) {
  const mat = useMemo(() => makeFlareMaterial(color, 0.2), [color])
  useFrame(() => {
    mat.uniforms.uIntensity.value = 0.75 * stage.headlight * train.lights
  })
  return (
    <mesh material={mat} position={position} frustumCulled={false} renderOrder={8}>
      <planeGeometry args={[size, size]} />
    </mesh>
  )
}
