import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/**
 * Box geometry whose UVs tile a facade texture at a constant window pitch,
 * so every building keeps the same physical window size while sharing one
 * merged draw call.
 */
export function facadeBox(w: number, h: number, d: number, bay = 3.4, floor = 3.8) {
  const g = new THREE.BoxGeometry(w, h, d)
  const uv = g.attributes.uv as THREE.BufferAttribute
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z (4 verts each)
  const faces = [
    [d / bay, h / floor],
    [d / bay, h / floor],
    [w / bay, d / bay],
    [w / bay, d / bay],
    [w / bay, h / floor],
    [w / bay, h / floor],
  ]
  for (let f = 0; f < 6; f++) {
    const [su, sv] = faces[f]
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v
      uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv)
    }
  }
  uv.needsUpdate = true
  return g
}

export function boxAt(w: number, h: number, d: number, x: number, y: number, z: number, rotY = 0) {
  const g = new THREE.BoxGeometry(w, h, d)
  if (rotY) g.rotateY(rotY)
  g.translate(x, y, z)
  return g
}

export function mergeSafe(geoms: THREE.BufferGeometry[]) {
  if (geoms.length === 0) return null
  // strip attributes that differ between sources
  const cleaned = geoms.map((g) => {
    const c = g.index ? g : g
    const out = new THREE.BufferGeometry()
    out.setAttribute('position', c.attributes.position.clone())
    out.setAttribute('normal', c.attributes.normal.clone())
    const uv = c.attributes.uv
    if (uv) out.setAttribute('uv', uv.clone())
    else {
      const count = c.attributes.position.count
      out.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2))
    }
    if (c.index) out.setIndex(c.index.clone())
    return out
  })
  return mergeGeometries(cleaned, false)
}

export function planeAt(w: number, h: number, x: number, y: number, z: number, rotX = -Math.PI / 2, rotY = 0) {
  const g = new THREE.PlaneGeometry(w, h)
  if (rotX) g.rotateX(rotX)
  if (rotY) g.rotateY(rotY)
  g.translate(x, y, z)
  return g
}

/** Rounded slab used for bridge decks, kerbs and garage floors. */
export function slab(w: number, h: number, d: number, x: number, y: number, z: number) {
  const g = new THREE.BoxGeometry(w, h, d, 1, 1, 1)
  g.translate(x, y, z)
  return g
}
