import { useMemo } from 'react'
import * as THREE from 'three'
import { wheelAnchorY, type BodyStyle, type VehicleDef } from '../config'

type Pt = [number, number]

interface BodyProfile {
  lower: Pt[]
  cabin: Pt[]
}

/** Side silhouettes in metres for a nominal 4.45 m car; scaled per vehicle. */
const PROFILES: Record<BodyStyle, BodyProfile> = {
  coupe: {
    lower: [
      [-2.24, 0.03],
      [-2.27, 0.24],
      [-2.12, 0.4],
      [-1.5, 0.48],
      [-0.62, 0.55],
      [0.62, 0.57],
      [1.5, 0.6],
      [2.12, 0.62],
      [2.25, 0.5],
      [2.26, 0.12],
    ],
    cabin: [
      [-0.78, 0.54],
      [-0.1, 0.98],
      [0.52, 1.0],
      [1.18, 0.58],
    ],
  },
  sedan: {
    lower: [
      [-2.3, 0.04],
      [-2.33, 0.28],
      [-2.16, 0.46],
      [-1.4, 0.52],
      [-0.5, 0.58],
      [0.9, 0.6],
      [1.9, 0.64],
      [2.3, 0.5],
      [2.32, 0.12],
    ],
    cabin: [
      [-0.85, 0.56],
      [-0.2, 1.0],
      [0.95, 1.02],
      [1.55, 0.6],
    ],
  },
  muscle: {
    lower: [
      [-2.4, 0.04],
      [-2.42, 0.3],
      [-2.2, 0.5],
      [-1.35, 0.58],
      [-0.4, 0.62],
      [0.85, 0.64],
      [1.95, 0.68],
      [2.4, 0.56],
      [2.42, 0.12],
    ],
    cabin: [
      [-1.05, 0.6],
      [-0.35, 1.06],
      [0.78, 1.08],
      [1.55, 0.64],
    ],
  },
  hyper: {
    lower: [
      [-2.3, 0.03],
      [-2.34, 0.2],
      [-2.05, 0.36],
      [-1.1, 0.42],
      [-0.4, 0.5],
      [0.8, 0.52],
      [1.85, 0.56],
      [2.28, 0.48],
      [2.3, 0.1],
    ],
    cabin: [
      [-1.0, 0.46],
      [-0.25, 0.86],
      [0.42, 0.88],
      [1.15, 0.52],
    ],
  },
}

function archShape(points: Pt[], arches: { z: number; r: number }[]): THREE.Shape {
  const shape = new THREE.Shape()
  shape.moveTo(points[0][0], points[0][1])
  for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1])
  // bottom edge, rear -> front, with wheel wells cut in
  const sorted = [...arches].sort((a, b) => b.z - a.z)
  const floor = 0.02
  for (const a of sorted) {
    shape.lineTo(a.z + a.r, floor)
    shape.absarc(a.z, floor, a.r, 0, Math.PI, false)
  }
  shape.lineTo(points[0][0], floor)
  shape.closePath()
  return shape
}

function extrude(shape: THREE.Shape, width: number, bevel: number) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 14,
  })
  geo.rotateY(-Math.PI / 2)
  geo.translate(width / 2, 0, 0)
  geo.computeVertexNormals()
  return geo
}

interface WheelProps {
  radius: number
  width: number
  spokes: number
  rimColor: string
}

function Wheel({ radius, width, spokes, rimColor }: WheelProps) {
  const spokesArr = useMemo(() => Array.from({ length: spokes }, (_, i) => (i / spokes) * Math.PI * 2), [spokes])
  return (
    <group>
      <mesh castShadow rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[radius, radius, width, 20, 1]} />
        <meshStandardMaterial color="#0a0b0e" roughness={0.88} metalness={0.05} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[radius * 0.66, radius * 0.66, width + 0.012, 18, 1]} />
        <meshStandardMaterial color={rimColor} metalness={0.95} roughness={0.24} envMapIntensity={1.6} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * width * 0.5, 0, 0]}>
          {spokesArr.map((a, i) => (
            <mesh key={i} rotation={[a, 0, 0]} position={[0, Math.cos(a) * radius * 0.3, Math.sin(a) * radius * 0.3]}>
              <boxGeometry args={[0.035, radius * 0.72, 0.055]} />
              <meshStandardMaterial color={rimColor} metalness={0.9} roughness={0.3} />
            </mesh>
          ))}
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[radius * 0.17, radius * 0.17, 0.05, 10]} />
            <meshStandardMaterial color="#161a20" metalness={0.8} roughness={0.4} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

export interface CarMeshProps {
  def: VehicleDef
  paint: string
  rimColor: string
  spokes: number
  tint: number
  spoiler: boolean
  underglow: boolean
  underglowColor: string
  steerRefs?: React.MutableRefObject<(THREE.Group | null)[]>
  spinRefs?: React.MutableRefObject<(THREE.Group | null)[]>
  wheelRadius: number
  wheelWidth?: number
}

export function CarMesh({
  def,
  paint,
  rimColor,
  spokes,
  tint,
  spoiler,
  underglow,
  underglowColor,
  steerRefs,
  spinRefs,
  wheelRadius,
  wheelWidth = 0.28,
}: CarMeshProps) {
  const prof = PROFILES[def.bodyStyle]
  const zScale = def.length / 4.6
  const yScale = def.height / 1.22
  const halfL = def.length / 2
  const halfW = def.width / 2
  const wheelZ = def.wheelBase / 2
  const bodyBottom = -def.height * 0.3

  const { lowerGeo, cabinGeo, paintMat, glassMat, trimMat, roofMat, roofGeo } = useMemo(() => {
    const lower = prof.lower.map(([z, y]) => [z * zScale, y * yScale * 1.15] as Pt)
    const archR = wheelRadius + 0.045
    const shape = archShape(lower, [
      { z: -wheelZ * 0.98, r: archR },
      { z: wheelZ * 0.98, r: archR },
    ])
    const lowerGeo = extrude(shape, def.width * 0.94, 0.035)
    lowerGeo.translate(0, 0, 0)

    const cabin = prof.cabin.map(([z, y]) => [z * zScale, y * yScale * 1.15] as Pt)
    const cabinShape = new THREE.Shape()
    cabinShape.moveTo(cabin[0][0], cabin[0][1])
    for (let i = 1; i < cabin.length; i++) cabinShape.lineTo(cabin[i][0], cabin[i][1])
    cabinShape.closePath()
    const cabinGeo = extrude(cabinShape, def.width * 0.82, 0.02)
    cabinGeo.translate(0, 0.01, 0)

    const roofWidth = def.width * 0.8
    const roofLen = Math.abs(cabin[2][0] - cabin[1][0]) * 1.02
    const roofGeo = new THREE.BoxGeometry(roofWidth, 0.035, roofLen)
    roofGeo.translate(0, cabin[2][1] + 0.005, (cabin[1][0] + cabin[2][0]) / 2)

    const paintMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(paint),
      metalness: 0.62,
      roughness: 0.24,
      clearcoat: 1,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.15,
      reflectivity: 0.9,
    })
    // The rear window used to read as a flat white slab: a mirror-smooth surface with a
    // 2.4x environment map blows out under the car's hero light at night.
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#070c14'),
      metalness: 0.35,
      roughness: 0.24,
      transparent: true,
      opacity: Math.max(0.42, Math.min(0.92, tint)),
      envMapIntensity: 0.7,
      clearcoat: 0.4,
      clearcoatRoughness: 0.3,
    })
    const trimMat = new THREE.MeshStandardMaterial({ color: '#0b0e13', roughness: 0.55, metalness: 0.65 })
    // The roof panel is a flat horizontal surface right under the car's hero light; in body
    // paint it caught the highlight and read as a pale slab stuck to the rear of the car.
    const roofMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#0a0f17'),
      metalness: 0.65,
      roughness: 0.38,
      clearcoat: 0.5,
      clearcoatRoughness: 0.35,
      envMapIntensity: 0.7,
    })
    return { lowerGeo, cabinGeo, paintMat, glassMat, trimMat, roofMat, roofGeo }
  }, [def, paint, tint, wheelRadius, wheelZ, zScale, yScale, prof])

  const underglowMap = useMemo(() => getGlowMap(), [])

  const headMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#eaf6ff', toneMapped: false }),
    [],
  )
  const tailMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#ff2418', toneMapped: false }),
    [],
  )

  const wheelXs = [-(def.wheelTrack / 2) * 0.94, (def.wheelTrack / 2) * 0.94]
  const wheelZs = [-wheelZ, wheelZ]

  return (
    <group>
      <group position={[0, bodyBottom, 0]}>
      <mesh geometry={lowerGeo} material={paintMat} castShadow receiveShadow />
      <mesh geometry={cabinGeo} material={glassMat} castShadow />
      <mesh geometry={roofGeo} material={roofMat} />

      {/* skirts / splitter / diffuser */}
      <mesh position={[0, 0.09, -halfL + 0.12]}>
        <boxGeometry args={[def.width * 0.92, 0.07, 0.42]} />
        <primitive object={trimMat} attach="material" />
      </mesh>
      <mesh position={[0, 0.1, halfL - 0.14]}>
        <boxGeometry args={[def.width * 0.86, 0.09, 0.38]} />
        <primitive object={trimMat} attach="material" />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (halfW - 0.06), 0.13, 0]}>
          <boxGeometry args={[0.09, 0.13, def.wheelBase * 0.92]} />
          <primitive object={trimMat} attach="material" />
        </mesh>
      ))}

      {/* mirrors */}
      {[-1, 1].map((s) => (
        <mesh key={`m${s}`} position={[s * (def.width * 0.48), 0.56 * yScale + 0.06, -0.32]}>
          <boxGeometry args={[0.2, 0.09, 0.11]} />
          <primitive object={paintMat} attach="material" />
        </mesh>
      ))}

      {/* headlights */}
      {[-1, 1].map((s) => (
        <group key={`h${s}`} position={[s * (def.width * 0.3), 0.3 * yScale + 0.04, -halfL + 0.05]}>
          <mesh>
            <boxGeometry args={[0.44, 0.11, 0.09]} />
            <primitive object={headMat} attach="material" />
          </mesh>

        </group>
      ))}

      {/* tail light bar */}
      <mesh position={[0, 0.34 * yScale + 0.02, halfL - 0.04]}>
        <boxGeometry args={[def.width * 0.8, 0.07, 0.06]} />
        <primitive object={tailMat} attach="material" />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={`t${s}`} position={[s * (def.width * 0.33), 0.36 * yScale + 0.02, halfL - 0.05]}>
          <boxGeometry args={[0.36, 0.12, 0.06]} />
          <primitive object={tailMat} attach="material" />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={`e${s}`} position={[s * 0.34, 0.11, halfL - 0.02]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.07, 0.075, 0.14, 8]} />
          <primitive object={trimMat} attach="material" />
        </mesh>
      ))}

      {spoiler && (
        <group position={[0, 0.66 * yScale + 0.04, halfL - 0.42]}>
          <mesh>
            <boxGeometry args={[def.width * 0.82, 0.05, 0.34]} />
            <primitive object={trimMat} attach="material" />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * def.width * 0.32, -0.07, 0]}>
              <boxGeometry args={[0.05, 0.16, 0.2]} />
              <primitive object={trimMat} attach="material" />
            </mesh>
          ))}
        </group>
      )}

      {underglow && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.16, 0]}>
          <planeGeometry args={[def.width * 1.9, def.length * 1.15]} />
          <meshBasicMaterial
            color={underglowColor}
            transparent
            opacity={0.32}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
            map={underglowMap}
          />
        </mesh>
      )}
      </group>

      {/* wheels */}
      {wheelXs.map((x, xi) =>
        wheelZs.map((z, zi) => {
          const index = zi * 2 + xi
          return (
            <group
              key={`${xi}-${zi}`}
              ref={(node) => {
                if (steerRefs) steerRefs.current[index] = node
              }}
              position={[x, wheelAnchorY(def) - def.suspensionRest, z]}
            >
              <group
                ref={(node) => {
                  if (spinRefs) spinRefs.current[index] = node
                }}
              >
                <Wheel radius={wheelRadius} width={wheelWidth} spokes={spokes} rimColor={rimColor} />
              </group>
            </group>
          )
        }),
      )}
    </group>
  )
}

let glowMap: THREE.Texture | null = null
function getGlowMap() {
  if (!glowMap) {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const ctx = c.getContext('2d')!
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62)
    g.addColorStop(0, 'rgba(255,255,255,0.95)')
    g.addColorStop(0.5, 'rgba(255,255,255,0.25)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    glowMap = tex
  }
  return glowMap
}
