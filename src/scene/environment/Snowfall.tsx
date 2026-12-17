import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import { mulberry32 } from '../../lib/noise'
import { stage } from '../director/director'

/**
 * GPU snowfall. Every flake lives in a box that wraps around the camera,
 * so a fixed number of particles fills the world wherever we look. All
 * motion (fall, flutter, wind) is computed in the vertex shader.
 */
const vertex = /* glsl */ `
  attribute vec4 aRand;
  uniform float uTime;
  uniform vec3 uCam;
  uniform vec3 uBox;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uSpeed;
  uniform float uReveal;
  varying float vAlpha;
  varying float vBlur;
  void main() {
    vec3 p = position;
    float t = uTime * uSpeed;
    p.y -= t * (0.55 + aRand.x * 0.9);
    p.x += t * 0.35 + sin(t * (0.6 + aRand.y) + aRand.z * 6.2832) * (0.35 + aRand.w * 0.5);
    p.z += cos(t * (0.4 + aRand.z * 0.5) + aRand.y * 6.2832) * 0.35;
    vec3 rel = mod(p - uCam + uBox * 0.5, uBox) - uBox * 0.5;
    vec3 world = uCam + rel;
    vec4 mv = viewMatrix * vec4(world, 1.0);
    gl_Position = projectionMatrix * mv;
    float depth = -mv.z;
    gl_PointSize = uSize * (0.55 + aRand.w) * uPixelRatio * (30.0 / max(depth, 0.1));
    // fade at the box edges so wrapping is invisible; fade right at the lens
    float edge = 1.0 - smoothstep(0.38, 0.5, max(abs(rel.x) / uBox.x, max(abs(rel.y) / uBox.y, abs(rel.z) / uBox.z)));
    float near = smoothstep(0.6, 2.2, depth);
    // reveal flakes progressively by their random seed
    float appear = smoothstep(aRand.x, aRand.x + 0.15, uReveal * 1.15);
    vAlpha = edge * near * appear;
    vBlur = clamp(gl_PointSize / 40.0, 0.0, 1.0);
  }
`

const fragment = /* glsl */ `
  uniform float uOpacity;
  uniform vec3 uColor;
  varying float vAlpha;
  varying float vBlur;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float soft = mix(0.12, 0.45, vBlur);
    float a = 1.0 - smoothstep(0.5 - soft, 0.5, d);
    a *= mix(1.0, 0.35, vBlur); // big near flakes are out of focus, dimmer
    if (a < 0.01) discard;
    gl_FragColor = vec4(uColor, a * vAlpha * uOpacity);
  }
`

interface SnowfallProps {
  count: number
  box?: [number, number, number]
  size?: number
  speed?: number
  opacity?: number
  seed?: number
}

export function Snowfall({ count, box = [90, 45, 90], size = 2.2, speed = 1, opacity = 0.9, seed = 11 }: SnowfallProps) {
  const { geo, mat } = useMemo(() => {
    const rand = mulberry32(seed)
    const pos = new Float32Array(count * 3)
    const rnd = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      pos.set([(rand() - 0.5) * box[0], (rand() - 0.5) * box[1], (rand() - 0.5) * box[2]], i * 3)
      rnd.set([rand(), rand(), rand(), rand()], i * 4)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aRand', new THREE.BufferAttribute(rnd, 4))
    const m = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uCam: { value: new THREE.Vector3() },
        uBox: { value: new THREE.Vector3(...box) },
        uSize: { value: size },
        uPixelRatio: { value: 1 },
        uSpeed: { value: speed },
        uReveal: { value: 0 },
        uOpacity: { value: opacity },
        uColor: { value: new THREE.Color('#e9f6f8') },
      },
    })
    return { geo: g, mat: m }
  }, [count, box[0], box[1], box[2], size, speed, opacity, seed])

  useFrame(({ clock, camera, gl }) => {
    mat.uniforms.uTime.value = clock.elapsedTime
    mat.uniforms.uCam.value.copy(camera.position)
    mat.uniforms.uPixelRatio.value = gl.getPixelRatio()
    mat.uniforms.uReveal.value = stage.snow
  })

  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={5} />
}
