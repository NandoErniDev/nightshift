/**
 * NIGHTSHIFT — core tuning data.
 * Every vehicle, camera, weather and graphics value lives here so handling can be
 * tuned in one place without touching the simulation code.
 */

export type DriveType = 'rwd' | 'awd'
export type BodyStyle = 'coupe' | 'sedan' | 'muscle' | 'hyper'

export interface VehicleDef {
  id: string
  name: string
  maker: string
  klass: string
  blurb: string
  paint: string
  accent: string
  bodyStyle: BodyStyle
  /* dimensions (metres) */
  length: number
  width: number
  height: number
  wheelBase: number
  wheelTrack: number
  wheelRadius: number
  /* mass + drivetrain */
  mass: number
  drive: DriveType
  engineForce: number
  reverseForce: number
  brakeForce: number
  topSpeed: number // m/s
  /* steering */
  maxSteer: number // radians
  steerRate: number
  steerFalloff: number
  /* grip */
  gripFront: number
  gripRear: number
  handbrakeGrip: number
  downforce: number
  drag: number
  rolling: number
  /* suspension */
  suspensionStiffness: number
  suspensionDamping: number
  suspensionRest: number
  /* drivetrain feel */
  gearTopSpeed: number[] // km/h at redline per gear
  stats: { speed: number; accel: number; handling: number; weight: number }
  price: number
  power: number
  zeroToHundred: number
}

const stiffness = (mass: number) => (mass * 9.81) / 4 / 0.135 // ~13.5cm static sag

export const VEHICLES: VehicleDef[] = [
  {
    id: 'vanta',
    name: 'VANTA GT',
    maker: 'KAIROS MOTORS',
    klass: 'SPORTS COUPÉ',
    blurb:
      'Twin-turbo V6, rear drive, perfectly balanced. The city car that flatters every corner — quick to rotate, quick to recover.',
    paint: '#18c8ff',
    accent: '#8ff6ff',
    bodyStyle: 'coupe',
    length: 4.45,
    width: 1.92,
    height: 1.22,
    wheelBase: 2.68,
    wheelTrack: 1.62,
    wheelRadius: 0.34,
    mass: 1420,
    drive: 'rwd',
    engineForce: 5600,
    reverseForce: 3000,
    brakeForce: 17500,
    topSpeed: 83,
    maxSteer: 0.62,
    steerRate: 6.2,
    steerFalloff: 0.62,
    gripFront: 1.4,
    gripRear: 1.32,
    handbrakeGrip: 0.34,
    downforce: 0.7,
    drag: 0.36,
    rolling: 9,
    suspensionStiffness: stiffness(1420) * 1.05,
    suspensionDamping: 3900,
    suspensionRest: 0.2,
    gearTopSpeed: [62, 108, 152, 196, 240, 299],
    stats: { speed: 8, accel: 8, handling: 8, weight: 5 },
    price: 0,
    power: 421,
    zeroToHundred: 3.9,
  },
  {
    id: 'kosei',
    name: 'KŌSEI RS',
    maker: 'KŌSEI WORKS',
    klass: 'DRIFT COUPÉ',
    blurb:
      'Featherweight rotary, razor steering and a rear axle that lets go exactly when you ask it to. Built for the long slide.',
    paint: '#ff2f6e',
    accent: '#ffb3c9',
    bodyStyle: 'coupe',
    length: 4.28,
    width: 1.8,
    height: 1.18,
    wheelBase: 2.56,
    wheelTrack: 1.52,
    wheelRadius: 0.33,
    mass: 1120,
    drive: 'rwd',
    engineForce: 4900,
    reverseForce: 2600,
    brakeForce: 14500,
    topSpeed: 75,
    maxSteer: 0.74,
    steerRate: 8.4,
    steerFalloff: 0.55,
    gripFront: 1.5,
    gripRear: 1.16,
    handbrakeGrip: 0.2,
    downforce: 0.45,
    drag: 0.34,
    rolling: 7,
    suspensionStiffness: stiffness(1120) * 1.2,
    suspensionDamping: 3100,
    suspensionRest: 0.17,
    gearTopSpeed: [58, 102, 146, 188, 230, 270],
    stats: { speed: 7, accel: 7, handling: 10, weight: 3 },
    price: 0,
    power: 312,
    zeroToHundred: 4.4,
  },
  {
    id: 'bastion',
    name: 'BASTION 440',
    maker: 'REDLINE MOTOR CO.',
    klass: 'MUSCLE',
    blurb:
      'Seven litres of naturally aspirated torque. Heavy, brutal in a straight line, and it will bite if you are clumsy with the throttle.',
    paint: '#ff9d2e',
    accent: '#ffd9a3',
    bodyStyle: 'muscle',
    length: 4.85,
    width: 2.02,
    height: 1.34,
    wheelBase: 2.9,
    wheelTrack: 1.7,
    wheelRadius: 0.37,
    mass: 1810,
    drive: 'rwd',
    engineForce: 7200,
    reverseForce: 3400,
    brakeForce: 19000,
    topSpeed: 79,
    maxSteer: 0.58,
    steerRate: 5.4,
    steerFalloff: 0.66,
    gripFront: 1.24,
    gripRear: 1.18,
    handbrakeGrip: 0.3,
    downforce: 0.35,
    drag: 0.44,
    rolling: 11,
    suspensionStiffness: stiffness(1810) * 0.92,
    suspensionDamping: 4600,
    suspensionRest: 0.22,
    gearTopSpeed: [70, 118, 164, 208, 252, 284],
    stats: { speed: 8, accel: 10, handling: 5, weight: 8 },
    price: 0,
    power: 512,
    zeroToHundred: 4.1,
  },
  {
    id: 'meridian',
    name: 'MERIDIAN S',
    maker: 'AURELIS',
    klass: 'HYPERCAR',
    blurb:
      'Hybrid V8, all-wheel drive and active aero. The fastest thing in the city — grip for days, and it still rewards commitment.',
    paint: '#c9f542',
    accent: '#f2ffcc',
    bodyStyle: 'hyper',
    length: 4.62,
    width: 2.06,
    height: 1.12,
    wheelBase: 2.78,
    wheelTrack: 1.72,
    wheelRadius: 0.35,
    mass: 1580,
    drive: 'awd',
    engineForce: 4600,
    reverseForce: 3200,
    brakeForce: 20500,
    topSpeed: 94,
    maxSteer: 0.6,
    steerRate: 6.8,
    steerFalloff: 0.58,
    gripFront: 1.62,
    gripRear: 1.58,
    handbrakeGrip: 0.36,
    downforce: 1.35,
    drag: 0.3,
    rolling: 8,
    suspensionStiffness: stiffness(1580) * 1.25,
    suspensionDamping: 4400,
    suspensionRest: 0.17,
    gearTopSpeed: [74, 128, 178, 226, 274, 339],
    stats: { speed: 10, accel: 10, handling: 9, weight: 6 },
    price: 0,
    power: 792,
    zeroToHundred: 2.6,
  },
]

export const getVehicle = (id: string): VehicleDef =>
  VEHICLES.find((v) => v.id === id) ?? VEHICLES[0]

/** Local Y of the suspension ray origin — just inside the bottom of the chassis. */
export const wheelAnchorY = (def: VehicleDef) => -def.height * 0.3 + 0.08

export const WHEEL_STYLES = [
  { id: 'sport', name: 'SPORT 5-SPOKE', spokes: 5, rim: '#c8d2dc' },
  { id: 'deep', name: 'DEEP DISH', spokes: 8, rim: '#2b3340' },
  { id: 'aero', name: 'AERO TURBINE', spokes: 12, rim: '#9aa7b5' },
] as const

export type WheelStyleId = (typeof WHEEL_STYLES)[number]['id']

export const PAINTS = [
  '#18c8ff', '#ff2f6e', '#ff9d2e', '#c9f542', '#ff6b1a', '#b46bff',
  '#e8eef7', '#2b3444', '#0c121c', '#28f5b0', '#f7d84b', '#8a1424',
]

export const MODES = [
  {
    id: 'free',
    name: 'FREE DRIVE',
    tag: 'OPEN CITY',
    blurb: 'No timer. No rules. Just the city, the rain and the throttle.',
    detail: 'Explore every district · tunnels · bridges · parking garages',
  },
  {
    id: 'time',
    name: 'TIME TRIAL',
    tag: 'CIRCUIT',
    blurb: 'Three laps of the downtown circuit. Chase the clock, graze the apex.',
    detail: '3 laps · 8 gates · best lap saved',
  },
  {
    id: 'checkpoint',
    name: 'CHECKPOINT RUN',
    tag: 'POINT TO POINT',
    blurb: 'A routed sprint across the whole city. Miss a gate and you lose the run.',
    detail: '12 gates · 210 second limit',
  },
  {
    id: 'drift',
    name: 'DRIFT CHALLENGE',
    tag: 'STYLE',
    blurb: 'Hold the slide, chain the multipliers, bank the score. Grip is for tourists.',
    detail: '100 seconds · 5,000 point target',
  },
  {
    id: 'speed',
    name: 'SPEED CHALLENGE',
    tag: 'VELOCITY',
    blurb: 'Three measured straights. Arrive at the trap above target speed.',
    detail: '3 speed traps · escalating targets',
  },
] as const

export type ModeId = (typeof MODES)[number]['id']

export type QualityLevel = 'low' | 'medium' | 'high'

export interface QualityPreset {
  label: string
  pixelRatio: number
  shadows: boolean
  shadowMapSize: number
  bloom: boolean
  bloomResolution: number
  trafficCars: number
  pedestrians: number
  rainDrops: number
  chunkRadius: number
  reflectPool: boolean
  anisotropy: number
}

export const QUALITY: Record<QualityLevel, QualityPreset> = {
  low: {
    label: 'LOW',
    pixelRatio: 0.8,
    shadows: false,
    shadowMapSize: 512,
    bloom: false,
    bloomResolution: 256,
    trafficCars: 18,
    pedestrians: 60,
    rainDrops: 1600,
    chunkRadius: 2,
    reflectPool: false,
    anisotropy: 2,
  },
  medium: {
    label: 'MEDIUM',
    pixelRatio: 1,
    shadows: true,
    shadowMapSize: 1024,
    bloom: true,
    bloomResolution: 384,
    trafficCars: 34,
    pedestrians: 140,
    rainDrops: 3500,
    chunkRadius: 3,
    reflectPool: true,
    anisotropy: 4,
  },
  high: {
    label: 'HIGH',
    pixelRatio: 1.5,
    shadows: true,
    shadowMapSize: 2048,
    bloom: true,
    bloomResolution: 512,
    trafficCars: 48,
    pedestrians: 240,
    rainDrops: 6000,
    chunkRadius: 4,
    reflectPool: true,
    anisotropy: 8,
  },
}

/* ------------------------------------------------------------------ city ---- */

export const CITY = {
  /** full grid extent (metres, from origin) */
  extent: 560,
  chunkSize: 140,
  avenueLines: [-480, -240, 0, 240, 480],
  avenueWidth: 30,
  streetLines: [-360, -120, 120, 360],
  streetWidth: 16,
  sidewalk: 5.5,
  blockInset: 1.2,
  /** waterfront runs along +Z */
  waterStart: 566,
  waterEnd: 700,
  fogNear: 40,
  fogFar: 460,
  north: -1, // -Z is north
} as const

export const PALETTE = {
  asphalt: '#0a0d13',
  asphaltWet: '#0c1119',
  sidewalk: '#191d26',
  concrete: '#2a2f3a',
  roof: '#14181f',
  neonCyan: '#00e5ff',
  neonMagenta: '#ff2bd6',
  neonAmber: '#ffb347',
  neonLime: '#b6ff3c',
  windowWarm: '#ffcf8f',
  windowCool: '#a8d6ff',
  skyTop: '#03050d',
  skyHorizon: '#182238',
  glow: '#2b3550',
  tail: '#ff2a22',
  head: '#eaf6ff',
  water: '#050a12',
} as const

export const START = {
  position: [0, 1.25, 92] as [number, number, number],
  heading: 0, // facing -Z (north up the central avenue)
}
