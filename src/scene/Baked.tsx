import { useLayoutEffect, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { soften } from './look'

/**
 * Collapses every static mesh beneath it into one draw call per material.
 * Models stay readable as JSX parts, but cost almost nothing to render.
 *
 * Skipped (left live): subtrees with `userData.dynamic`, points, text, lights
 * and custom-shader meshes. Only shared/unmapped materials are used in this
 * project, so UVs are dropped and anything sharing a material can merge.
 * Plain boxes and cylinders are swapped for rounded ones on the way (see look.ts).
 */
export function Baked({ children }: { children: ReactNode }) {
  const ref = useRef<THREE.Group>(null)

  useLayoutEffect(() => {
    const root = ref.current
    if (!root) return
    root.updateWorldMatrix(true, true)
    const inverse = root.matrixWorld.clone().invert()
    const buckets = new Map<THREE.Material, { geos: THREE.BufferGeometry[]; cast: boolean; receive: boolean }>()
    const hidden: THREE.Mesh[] = []
    const local = new THREE.Matrix4()

    const visit = (o: THREE.Object3D) => {
      if (o.userData.dynamic) return
      const mesh = o as THREE.Mesh
      const mat = mesh.material as THREE.Material
      if (mesh.isMesh && mesh.visible && !(mesh as THREE.InstancedMesh).isInstancedMesh && (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        const src = mat.vertexColors ? mesh.geometry : soften(mesh.geometry)
        const g = new THREE.BufferGeometry()
        g.setAttribute('position', src.attributes.position.clone())
        g.setAttribute('normal', src.attributes.normal.clone())
        if (mat.vertexColors) g.setAttribute('color', src.attributes.color.clone())
        const index = src.index
          ? Array.from(src.index.array)
          : Array.from({ length: src.attributes.position.count }, (_, i) => i)
        local.multiplyMatrices(inverse, mesh.matrixWorld)
        if (local.determinant() < 0) for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]]
        g.setIndex(index)
        g.applyMatrix4(local)
        const b = buckets.get(mat) ?? { geos: [], cast: false, receive: false }
        b.geos.push(g)
        b.cast ||= mesh.castShadow
        b.receive ||= mesh.receiveShadow
        buckets.set(mat, b)
        hidden.push(mesh)
      }
      o.children.forEach(visit)
    }
    root.children.forEach(visit)

    const merged: THREE.Mesh[] = []
    buckets.forEach((b, mat) => {
      const geo = mergeGeometries(b.geos)
      b.geos.forEach((g) => g.dispose())
      const mesh = new THREE.Mesh(geo, mat)
      mesh.castShadow = b.cast
      mesh.receiveShadow = b.receive
      merged.push(mesh)
    })
    hidden.forEach((m) => (m.visible = false))
    merged.forEach((m) => root.add(m))

    return () => {
      merged.forEach((m) => {
        root.remove(m)
        m.geometry.dispose()
      })
      hidden.forEach((m) => (m.visible = true))
    }
  }, [])

  return <group ref={ref}>{children}</group>
}
