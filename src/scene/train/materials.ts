import * as THREE from 'three'

/**
 * Shared physically-based materials for the train and station.
 * Created once at module load and reused everywhere (no per-mesh duplicates).
 */
export const MAT = {
  paint: new THREE.MeshPhysicalMaterial({
    color: '#0f8a78', // toy-box teal green from the Arqonz family
    metalness: 0.05,
    roughness: 0.38,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.1,
  }),
  paintDark: new THREE.MeshPhysicalMaterial({ color: '#0a5f5c', metalness: 0.05, roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
  red: new THREE.MeshPhysicalMaterial({ color: '#e02b32', metalness: 0.05, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 1.1 }),
  brass: new THREE.MeshStandardMaterial({ color: '#f2bf5e', metalness: 0.65, roughness: 0.34, envMapIntensity: 1.6 }),
  iron: new THREE.MeshStandardMaterial({ color: '#35456a', metalness: 0.25, roughness: 0.55, envMapIntensity: 0.55 }),
  steel: new THREE.MeshStandardMaterial({ color: '#c9d6e6', metalness: 0.6, roughness: 0.35, envMapIntensity: 1.5 }),
  rubber: new THREE.MeshStandardMaterial({ color: '#232b40', metalness: 0.1, roughness: 0.7 }),
  wood: new THREE.MeshStandardMaterial({ color: '#8a5434', roughness: 0.8 }),
  coal: new THREE.MeshStandardMaterial({ color: '#2c3350', roughness: 0.8 }),
  snow: new THREE.MeshStandardMaterial({ color: '#f7fbff', roughness: 0.85 }),
  pine: new THREE.MeshStandardMaterial({ color: '#2b9463', roughness: 0.85 }),
  glassWarm: new THREE.MeshStandardMaterial({ color: '#6b3d16', emissive: new THREE.Color('#ffb25e'), emissiveIntensity: 2.2, roughness: 0.2 }),
  lens: new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: new THREE.Color('#fff0cf'), emissiveIntensity: 6, roughness: 0.1 }),
  firebox: new THREE.MeshStandardMaterial({ color: '#2a0d00', emissive: new THREE.Color('#ff6a1a'), emissiveIntensity: 3.5 }),
  ribbonRed: new THREE.MeshPhysicalMaterial({ color: '#e8303a', roughness: 0.4, sheen: 1, sheenColor: new THREE.Color('#ff7a7a'), sheenRoughness: 0.4 }),
  ribbonGold: new THREE.MeshStandardMaterial({ color: '#f7c967', metalness: 0.5, roughness: 0.35 }),
}

/** Wrapping-paper palette for gift boxes (brand-led: teal, green, gold, red, white). */
/** Weak GPUs: drop the second specular lobe on lacquered parts. */
export function simplifyMaterials() {
  for (const m of [...Object.values(MAT), ...GIFT_PAPERS]) if (m instanceof THREE.MeshPhysicalMaterial) m.clearcoat = 0
}

export const GIFT_PAPERS = [
  new THREE.MeshPhysicalMaterial({ color: '#00b3a6', roughness: 0.4, clearcoat: 0.6 }),
  new THREE.MeshPhysicalMaterial({ color: '#e0353c', roughness: 0.4, clearcoat: 0.6 }),
  new THREE.MeshPhysicalMaterial({ color: '#fff6e6', roughness: 0.45, clearcoat: 0.4 }),
  new THREE.MeshPhysicalMaterial({ color: '#35b07f', roughness: 0.4, clearcoat: 0.6 }),
  new THREE.MeshPhysicalMaterial({ color: '#f5bd55', metalness: 0.3, roughness: 0.3 }),
  new THREE.MeshPhysicalMaterial({ color: '#3f6fc4', roughness: 0.4, clearcoat: 0.6 }),
]
