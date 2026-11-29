import * as THREE from 'three'
import type { FacadeVariant } from './layout'
import {
  asphaltRoughness,
  asphaltTexture,
  concreteTexture,
  facadeEmissive,
  facadeTextures,
  glowTexture,
  lightPoolTexture,
  neonTexture,
  waterTexture,
} from './textures'

export interface CityMaterials {
  facadeOffice: THREE.MeshStandardMaterial
  facadeResidential: THREE.MeshStandardMaterial
  facadeIndustrial: THREE.MeshStandardMaterial
  asphalt: THREE.MeshStandardMaterial
  sidewalk: THREE.MeshStandardMaterial
  concrete: THREE.MeshStandardMaterial
  roof: THREE.MeshStandardMaterial
  metal: THREE.MeshStandardMaterial
  railing: THREE.MeshStandardMaterial
  laneWhite: THREE.MeshStandardMaterial
  laneYellow: THREE.MeshStandardMaterial
  bulb: THREE.MeshBasicMaterial
  tail: THREE.MeshBasicMaterial
  warmBulb: THREE.MeshBasicMaterial
  pool: THREE.MeshBasicMaterial
  glow: THREE.MeshBasicMaterial
  canopy: THREE.MeshStandardMaterial
  trunk: THREE.MeshStandardMaterial
  water: THREE.MeshStandardMaterial
  glassTower: THREE.MeshStandardMaterial
  neon: (text: string, hue: number, vertical: boolean) => THREE.Material
}

let cache: CityMaterials | null = null

export function cityMaterials(): CityMaterials {
  if (cache) return cache

  const facade = (variant: FacadeVariant, emissive: string, intensity: number) => {
    const map = facadeTextures(variant)
    return new THREE.MeshStandardMaterial({
      map,
      emissiveMap: facadeEmissive(variant),
      emissive: new THREE.Color(emissive),
      emissiveIntensity: intensity,
      roughness: variant === 'office' ? 0.42 : 0.82,
      metalness: variant === 'office' ? 0.45 : 0.12,
      envMapIntensity: variant === 'office' ? 0.9 : 0.35,
      color: '#ffffff',
    })
  }

  const neonCache = new Map<string, THREE.Material>()
  const neon = (text: string, hue: number, vertical: boolean) => {
    const key = `${text}-${hue}-${vertical}`
    let m = neonCache.get(key)
    if (!m) {
      m = new THREE.MeshBasicMaterial({
        map: neonTexture(text, hue, vertical),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      })
      neonCache.set(key, m)
    }
    return m
  }

  cache = {
    facadeOffice: facade('office', '#9fd6ff', 1.25),
    facadeResidential: facade('residential', '#ffc48a', 1.35),
    facadeIndustrial: facade('industrial', '#9aa6b8', 0.7),
    asphalt: new THREE.MeshStandardMaterial({
      map: asphaltTexture(),
      roughnessMap: asphaltRoughness(),
      color: '#7d8595',
      roughness: 0.55,
      metalness: 0.62,
      envMapIntensity: 1.35,
    }),
    sidewalk: new THREE.MeshStandardMaterial({
      map: concreteTexture(),
      color: '#333a46',
      roughness: 0.85,
      metalness: 0.15,
      envMapIntensity: 0.5,
    }),
    concrete: new THREE.MeshStandardMaterial({
      map: concreteTexture(),
      color: '#2b313c',
      roughness: 0.72,
      metalness: 0.3,
      envMapIntensity: 0.75,
    }),
    roof: new THREE.MeshStandardMaterial({
      map: concreteTexture(),
      color: '#171b23',
      roughness: 0.9,
      metalness: 0.2,
    }),
    metal: new THREE.MeshStandardMaterial({ color: '#2a3140', roughness: 0.45, metalness: 0.85 }),
    railing: new THREE.MeshStandardMaterial({ color: '#39414f', roughness: 0.55, metalness: 0.7 }),
    // Paint used to be near-white with a strong emissive, so a crosswalk seen at a
    // shallow angle read as a solid pale slab in the middle of the road.
    laneWhite: new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      roughness: 0.6,
      metalness: 0.12,
      emissive: new THREE.Color('#4a5566'),
      emissiveIntensity: 0.18,
    }),
    laneYellow: new THREE.MeshStandardMaterial({
      color: '#e2b03c',
      roughness: 0.5,
      metalness: 0.2,
      emissive: new THREE.Color('#7a5a10'),
      emissiveIntensity: 0.4,
    }),
    bulb: new THREE.MeshBasicMaterial({ color: '#eaf6ff', toneMapped: false }),
    tail: new THREE.MeshBasicMaterial({ color: '#ff2a22', toneMapped: false }),
    warmBulb: new THREE.MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false }),
    pool: new THREE.MeshBasicMaterial({
      map: lightPoolTexture(),
      color: '#ffd9a0',
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
    glow: new THREE.MeshBasicMaterial({
      map: glowTexture(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
    canopy: new THREE.MeshStandardMaterial({ color: '#14231a', roughness: 0.95, metalness: 0 }),
    trunk: new THREE.MeshStandardMaterial({ color: '#231a14', roughness: 1 }),
    water: new THREE.MeshStandardMaterial({
      map: waterTexture(),
      color: '#0b1826',
      roughness: 0.16,
      metalness: 0.92,
      envMapIntensity: 1.6,
    }),
    glassTower: new THREE.MeshStandardMaterial({
      color: '#0e1826',
      metalness: 0.9,
      roughness: 0.12,
      envMapIntensity: 2.2,
      emissive: new THREE.Color('#0a2a3a'),
      emissiveIntensity: 0.4,
    }),
    neon,
  }
  return cache
}

export const getNeonMaterial = (text: string, hue: number, vertical: boolean) =>
  cityMaterials().neon(text, hue, vertical)
