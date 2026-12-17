import * as THREE from 'three'

/**
 * Shared physically-based materials for the train and station.
 * Created once at module load and reused everywhere (no per-mesh duplicates).
 */
export const MAT = {
  paint: new THREE.MeshPhysicalMaterial({
    color: '#0d4a3e', // deep Christmas green, leaning toward the Arqonz teal family
    metalness: 0.35,
    roughness: 0.32,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.1,
  }),
  paintDark: new THREE.MeshPhysicalMaterial({ color: '#082c26', metalness: 0.3, roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
  red: new THREE.MeshPhysicalMaterial({ color: '#a3141b', metalness: 0.25, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 1.1 }),
  brass: new THREE.MeshStandardMaterial({ color: '#d9b77a', metalness: 1, roughness: 0.26, envMapIntensity: 1.6 }),
  iron: new THREE.MeshStandardMaterial({ color: '#1b1f20', metalness: 0.6, roughness: 0.6, envMapIntensity: 0.55 }),
  steel: new THREE.MeshStandardMaterial({ color: '#b9c3c6', metalness: 1, roughness: 0.22, envMapIntensity: 1.5 }),
  rubber: new THREE.MeshStandardMaterial({ color: '#0e1011', metalness: 0.1, roughness: 0.7 }),
  wood: new THREE.MeshStandardMaterial({ color: '#4a3020', roughness: 0.8 }),
  coal: new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.95, flatShading: true }),
  snow: new THREE.MeshStandardMaterial({ color: '#f1f6f8', roughness: 0.85 }),
  pine: new THREE.MeshStandardMaterial({ color: '#1f5a3f', roughness: 0.9, flatShading: true }),
  glassWarm: new THREE.MeshStandardMaterial({ color: '#3a2412', emissive: new THREE.Color('#ffb25e'), emissiveIntensity: 2.2, roughness: 0.2 }),
  lens: new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: new THREE.Color('#fff0cf'), emissiveIntensity: 6, roughness: 0.1 }),
  firebox: new THREE.MeshStandardMaterial({ color: '#2a0d00', emissive: new THREE.Color('#ff6a1a'), emissiveIntensity: 3.5 }),
  ribbonRed: new THREE.MeshPhysicalMaterial({ color: '#b0121c', roughness: 0.35, sheen: 1, sheenColor: new THREE.Color('#ff7a7a'), sheenRoughness: 0.4 }),
  ribbonGold: new THREE.MeshStandardMaterial({ color: '#e2c27f', metalness: 0.9, roughness: 0.25 }),
}

/** Wrapping-paper palette for gift boxes (brand-led: teal, green, gold, red, white). */
/** Weak GPUs: drop the second specular lobe on lacquered parts. */
export function simplifyMaterials() {
  for (const m of [...Object.values(MAT), ...GIFT_PAPERS]) if (m instanceof THREE.MeshPhysicalMaterial) m.clearcoat = 0
}

export const GIFT_PAPERS = [
  new THREE.MeshPhysicalMaterial({ color: '#00857d', roughness: 0.4, clearcoat: 0.6 }),
  new THREE.MeshPhysicalMaterial({ color: '#7f1015', roughness: 0.4, clearcoat: 0.6 }),
  new THREE.MeshPhysicalMaterial({ color: '#f3efe6', roughness: 0.45, clearcoat: 0.4 }),
  new THREE.MeshPhysicalMaterial({ color: '#1f6b52', roughness: 0.4, clearcoat: 0.6 }),
  new THREE.MeshPhysicalMaterial({ color: '#c9a161', metalness: 0.6, roughness: 0.3 }),
  new THREE.MeshPhysicalMaterial({ color: '#0a2f33', roughness: 0.4, clearcoat: 0.6 }),
]
