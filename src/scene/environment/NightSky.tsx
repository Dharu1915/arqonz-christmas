import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mulberry32 } from '../../lib/noise'
import { stage } from '../director/director'
import { MOON_DIR } from '../world'

const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww; // pin to far plane
  }
`

const skyFragment = /* glsl */ `
  uniform vec3 uMoonDir;
  uniform float uTime;
  uniform float uReveal;
  varying vec3 vDir;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p *= 2.02; a *= 0.5; } return s; }

  void main() {
    vec3 dir = normalize(vDir);
    float h = dir.y;

    vec3 zenith  = vec3(0.012, 0.030, 0.085);
    vec3 upper   = vec3(0.022, 0.095, 0.180);
    vec3 horizon = vec3(0.110, 0.330, 0.400);   // teal afterglow
    vec3 ground  = vec3(0.040, 0.130, 0.180);

    vec3 col = mix(horizon, upper, smoothstep(0.0, 0.22, h));
    col = mix(col, zenith, smoothstep(0.18, 0.75, h));
    col += vec3(0.30, 0.13, 0.12) * exp(-pow((h - 0.03) * 11.0, 2.0)) * 0.55; // rosy glow along the hills
    col = mix(col, ground, smoothstep(0.0, -0.08, h));

    // Moon: crisp disk, soft halo and a wide teal-silver bloom.
    float m = max(dot(dir, normalize(uMoonDir)), 0.0);
    float disk = smoothstep(0.99860, 0.99885, m);
    float halo = pow(m, 220.0) * 0.55 + pow(m, 28.0) * 0.16 + pow(m, 5.0) * 0.05;
    vec3 moonCol = vec3(1.0, 0.95, 0.82);
    // Subtle maria texture on the moon disk
    float maria = smoothstep(0.45, 0.6, fbm(dir.xy * 160.0)) * 0.22;
    col += moonCol * disk * (1.25 - maria) + vec3(0.55, 0.80, 0.85) * halo;

    // Faint turquoise aurora veil, high and slow.
    vec2 ap = vec2(dir.x / max(h + 0.25, 0.05), dir.z / max(h + 0.25, 0.05));
    float band = fbm(ap * 0.9 + vec2(uTime * 0.012, -uTime * 0.006));
    float curtain = smoothstep(0.45, 0.85, band) * smoothstep(0.08, 0.32, h) * smoothstep(0.75, 0.35, h);
    col += vec3(0.0, 0.42, 0.38) * curtain * 0.22;

    // Thin cloud banks that catch moonlight.
    float clouds = fbm(vec2(dir.x * 3.0 + uTime * 0.004, h * 9.0)) ;
    float cloudMask = smoothstep(0.55, 0.8, clouds) * smoothstep(0.02, 0.12, h) * smoothstep(0.45, 0.15, h);
    col = mix(col, col * 0.55 + vec3(0.05, 0.11, 0.12), cloudMask * 0.6);

    col *= uReveal;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

const starVertex = /* glsl */ `
  attribute vec4 aData; // size, phase, speed, warmth
  uniform float uTime;
  uniform float uReveal;
  uniform float uPixelRatio;
  varying float vAlpha;
  varying float vWarm;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_Position.z = gl_Position.w * 0.99999;
    float tw = 0.65 + 0.35 * sin(uTime * aData.z + aData.y);
    // stagger reveal so stars appear one by one
    float appear = smoothstep(aData.y / 6.2832 * 0.8, aData.y / 6.2832 * 0.8 + 0.2, uReveal);
    float horizonFade = smoothstep(0.02, 0.22, normalize(position).y);
    vAlpha = tw * appear * horizonFade;
    vWarm = aData.w;
    gl_PointSize = aData.x * uPixelRatio;
  }
`

const starFragment = /* glsl */ `
  varying float vAlpha;
  varying float vWarm;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float core = smoothstep(0.5, 0.0, d);
    core = pow(core, 2.2);
    vec3 col = mix(vec3(0.78, 0.92, 1.0), vec3(1.0, 0.88, 0.70), vWarm);
    gl_FragColor = vec4(col * 1.6, core * vAlpha);
  }
`

export function NightSky({ starCount }: { starCount: number }) {
  const skyRef = useRef<THREE.Mesh>(null)
  const starsRef = useRef<THREE.Points>(null)

  const skyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: skyVertex,
        fragmentShader: skyFragment,
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uMoonDir: { value: MOON_DIR.clone() },
          uTime: { value: 0 },
          uReveal: { value: 0 },
        },
      }),
    [],
  )

  const { starGeo, starMat } = useMemo(() => {
    const rand = mulberry32(77)
    const pos = new Float32Array(starCount * 3)
    const data = new Float32Array(starCount * 4)
    for (let i = 0; i < starCount; i++) {
      // Uniform over upper hemisphere, biased slightly toward the zenith.
      const u = rand()
      const y = Math.pow(u, 0.8)
      const theta = rand() * Math.PI * 2
      const r = Math.sqrt(1 - y * y)
      pos.set([Math.cos(theta) * r * 1800, y * 1800, Math.sin(theta) * r * 1800], i * 3)
      const bright = rand()
      const size = bright > 0.985 ? 7 + rand() * 4 : bright > 0.9 ? 3.6 + rand() * 1.8 : 1.4 + rand() * 1.6
      data.set([size, rand() * Math.PI * 2, 0.6 + rand() * 2.4, rand() > 0.8 ? rand() : 0], i * 4)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('aData', new THREE.BufferAttribute(data, 4))
    const mat = new THREE.ShaderMaterial({
      vertexShader: starVertex,
      fragmentShader: starFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uReveal: { value: 0 }, uPixelRatio: { value: 1 } },
    })
    return { starGeo: geo, starMat: mat }
  }, [starCount])

  useFrame(({ camera, clock, gl }) => {
    const t = clock.elapsedTime
    skyMat.uniforms.uTime.value = t
    skyMat.uniforms.uReveal.value = 0.06 + 0.94 * stage.exposure
    starMat.uniforms.uTime.value = t
    starMat.uniforms.uReveal.value = stage.stars
    starMat.uniforms.uPixelRatio.value = gl.getPixelRatio()
    skyRef.current?.position.copy(camera.position)
    starsRef.current?.position.copy(camera.position)
  })

  return (
    <>
      <mesh ref={skyRef} material={skyMat} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[2400, 48, 24]} />
      </mesh>
      <points ref={starsRef} geometry={starGeo} material={starMat} renderOrder={-9} frustumCulled={false} />
    </>
  )
}
