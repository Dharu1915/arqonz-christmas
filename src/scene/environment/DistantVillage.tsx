import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { mulberry32 } from '../../lib/noise'
import { stage } from '../director/director'
import { groundHeight } from '../world'

/**
 * Far-off hamlets glowing on the valley slopes — the promise of the
 * village that the journey will lead to. Simple gabled cottages with
 * snowy roofs plus warm window lights rendered as soft point sprites.
 */
const CLUSTERS = [
  { x: -150, z: -340, n: 16, spread: 24 },
  { x: 92, z: -470, n: 20, spread: 34 },
  { x: -60, z: -640, n: 14, spread: 30 },
  { x: 170, z: -230, n: 8, spread: 20 },
]

function cottageGeometry() {
  const body = new THREE.BoxGeometry(5, 3.2, 4).toNonIndexed()
  body.translate(0, 1.6, 0)
  const roof = new THREE.CylinderGeometry(0.01, 3.9, 2.6, 4, 1).toNonIndexed()
  roof.rotateY(Math.PI / 4)
  roof.scale(1, 1, 0.82)
  roof.translate(0, 3.2 + 1.3, 0)
  const paint = (g: THREE.BufferGeometry, c: string) => {
    const col = new THREE.Color(c)
    const arr = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < g.attributes.position.count; i++) arr.set([col.r, col.g, col.b], i * 3)
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3))
  }
  paint(body, '#3a2a22')
  paint(roof, '#e4eef2')
  const g = mergeGeometries([body, roof])!
  g.computeVertexNormals()
  return g
}

const windowVertex = /* glsl */ `
  attribute vec2 aSeed;
  uniform float uReveal;
  uniform float uTime;
  uniform float uPixelRatio;
  varying float vA;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float on = smoothstep(aSeed.x * 0.9, aSeed.x * 0.9 + 0.1, uReveal);
    vA = on * (0.85 + 0.15 * sin(uTime * (0.5 + aSeed.y) + aSeed.y * 40.0));
    gl_PointSize = (aSeed.y > 0.85 ? 900.0 : 420.0) * uPixelRatio / max(-mv.z, 1.0);
  }
`
const windowFragment = /* glsl */ `
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = exp(-d * d * 12.0) * 1.6 + exp(-d * d * 2.5) * 0.25;
    gl_FragColor = vec4(vec3(1.0, 0.66, 0.32) * a * vA, 1.0);
  }
`

export function DistantVillage() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const geo = useMemo(() => cottageGeometry(), [])

  const { houses, windows } = useMemo(() => {
    const rand = mulberry32(42)
    const houses: THREE.Matrix4[] = []
    const win: number[] = []
    const seeds: number[] = []
    const q = new THREE.Quaternion()
    for (const c of CLUSTERS) {
      for (let i = 0; i < c.n; i++) {
        const x = c.x + (rand() - 0.5) * c.spread * 2
        const z = c.z + (rand() - 0.5) * c.spread * 2
        const y = groundHeight(x, z) - 0.3
        const yaw = rand() * Math.PI
        const s = 0.8 + rand() * 0.6
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
        houses.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s)))
        // 1–3 windows per cottage, on the faces
        const nWin = 1 + Math.floor(rand() * 3)
        for (let w = 0; w < nWin; w++) {
          const local = new THREE.Vector3((rand() - 0.5) * 3.4, 1.4 + rand() * 0.8, rand() > 0.5 ? 2.05 : -2.05)
          local.multiplyScalar(s).applyQuaternion(q).add(new THREE.Vector3(x, y, z))
          win.push(local.x, local.y, local.z)
          seeds.push(rand(), rand())
        }
      }
    }
    const wg = new THREE.BufferGeometry()
    wg.setAttribute('position', new THREE.Float32BufferAttribute(win, 3))
    wg.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 2))
    return { houses, windows: wg }
  }, [])

  const winMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: windowVertex,
        fragmentShader: windowFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uReveal: { value: 0 }, uTime: { value: 0 }, uPixelRatio: { value: 1 } },
      }),
    [],
  )

  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    houses.forEach((h, i) => m.setMatrixAt(i, h))
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }, [houses])

  useFrame(({ clock, gl }) => {
    winMat.uniforms.uReveal.value = stage.village
    winMat.uniforms.uTime.value = clock.elapsedTime
    winMat.uniforms.uPixelRatio.value = gl.getPixelRatio()
  })

  return (
    <group>
      <instancedMesh ref={ref} args={[geo, undefined, houses.length]}>
        <meshStandardMaterial vertexColors roughness={0.9} />
      </instancedMesh>
      <points geometry={windows} material={winMat} renderOrder={6} />
    </group>
  )
}
