import { useMemo } from 'react'
import * as THREE from 'three'
import { fbm, smoothstep } from '../../lib/noise'

const CENTER = new THREE.Vector2(-20, -300)
const R_INNER = 520
const R_OUTER = 2000

/**
 * A full 360° ring of storybook peaks around the valley: big, rounded forms
 * with a thick cap of snow that drips down over blue-violet rock.
 */
export function Mountains({ segments }: { segments: [number, number] }) {
  const geometry = useMemo(() => {
    const [segA, segR] = segments
    const verts = (segA + 1) * (segR + 1)
    const pos = new Float32Array(verts * 3)
    const idx: number[] = []
    for (let r = 0; r <= segR; r++) {
      const tr = r / segR
      const radius = R_INNER + Math.pow(tr, 1.7) * (R_OUTER - R_INNER)
      for (let a = 0; a <= segA; a++) {
        const ang = (a / segA) * Math.PI * 2
        const x = CENTER.x + Math.cos(ang) * radius
        const z = CENTER.y + Math.sin(ang) * radius
        // Taller, more dramatic peaks in the direction we mostly look (−z).
        const facing = 0.55 + 0.45 * smoothstep(-0.2, -1, Math.sin(ang))
        const rise = smoothstep(R_INNER, R_INNER + 520, radius) * (1 - smoothstep(R_OUTER - 300, R_OUTER, radius) * 0.5)
        // Soft, separate humps: two smooth layers, no fine detail.
        const peaks = Math.pow(smoothstep(-0.6, 0.7, fbm(x * 0.0026 + 7.3, z * 0.0026 - 2.1, 2)), 1.25)
        const body = fbm(x * 0.0012, z * 0.0012, 2) * 0.5 + 0.5
        const h = rise * facing * (peaks * 330 + body * 110) - 14
        pos.set([x, h, z], ((r * (segA + 1)) + a) * 3)
      }
    }
    for (let r = 0; r < segR; r++) {
      for (let a = 0; a < segA; a++) {
        const i0 = r * (segA + 1) + a
        const i1 = i0 + 1
        const i2 = i0 + segA + 1
        const i3 = i2 + 1
        idx.push(i0, i1, i2, i1, i3, i2) // counter-clockwise from above → normals face up
      }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()

    const normals = geo.attributes.normal as THREE.BufferAttribute
    const colors = new Float32Array(verts * 3)
    const snow = new THREE.Color('#f4f9ff')
    const rock = new THREE.Color('#5f78ad')
    const forest = new THREE.Color('#1d5566')
    const c = new THREE.Color()
    for (let i = 0; i < verts; i++) {
      const ny = normals.getY(i)
      const y = pos[i * 3 + 1]
      // The snow line wanders, so the caps look poured on.
      const line = 150 + fbm(pos[i * 3] * 0.01, pos[i * 3 + 2] * 0.01, 1) * 60 - (ny - 0.7) * 160
      const snowAmt = smoothstep(line - 12, line + 12, y)
      c.copy(rock).lerp(snow, Math.min(1, snowAmt))
      // Dark tree line on the lower slopes.
      c.lerp(forest, (1 - smoothstep(10, 70, y)) * 0.75)
      colors.set([c.r, c.g, c.b], i * 3)
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    return geo
  }, [segments])

  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, envMapIntensity: 0.25, fog: false })
    // Aerial perspective: valley haze pools around the mountain feet so ranges layer into depth.
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vHazeY;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvHazeY = (modelMatrix * vec4(transformed, 1.0)).y;')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vHazeY;')
        .replace(
          '#include <fog_fragment>',
          `#include <fog_fragment>
           float haze = 0.22 + (1.0 - smoothstep(-10.0, 190.0, vHazeY)) * 0.38;
           gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.045, 0.13, 0.27), haze);`,
        )
    }
    return m
  }, [])

  return <mesh geometry={geometry} material={material} receiveShadow={false} />
}
