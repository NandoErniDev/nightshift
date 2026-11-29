import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import type { QualityPreset } from '../config'
import { player } from '../player'
import { weather, updateWeather, nightAmount } from './weather'
import { environmentCubemap } from '../city/textures'

export function MoonLight({ quality }: { quality: QualityPreset }) {
  const light = useRef<THREE.DirectionalLight>(null)
  const target = useMemo(() => new THREE.Object3D(), [])
  useFrame(() => {
    const l = light.current
    if (!l) return
    const p = player.position
    l.position.set(p.x - 60, 90, p.z - 40)
    target.position.set(p.x, 0, p.z)
    target.updateMatrixWorld()
    l.target.position.copy(target.position)
    l.target.updateMatrixWorld()
  })
  return (
    <group>
      <primitive object={target} />
      <directionalLight
        ref={light}
        color="#9db6e6"
        intensity={0.55}
        castShadow={quality.shadows}
        shadow-mapSize-width={quality.shadowMapSize}
        shadow-mapSize-height={quality.shadowMapSize}
        shadow-camera-left={-55}
        shadow-camera-right={55}
        shadow-camera-top={55}
        shadow-camera-bottom={-55}
        shadow-camera-near={1}
        shadow-camera-far={220}
        shadow-bias={-0.0008}
        target={target}
      />
    </group>
  )
}

export function Atmosphere({ quality }: { quality: QualityPreset }) {
  const { scene, gl } = useThree()
  const fog = useMemo(() => new THREE.Fog('#0a111c', 55, 520), [])

  // Procedural night environment map: gives car paint, glass and wet asphalt
  // real reflections without downloading an HDR. Generated after the first frame
  // so the PMREM pass cannot disturb the initial canvas render target.
  useEffect(() => {
    let env: THREE.Texture | null = null
    let pmrem: THREE.PMREMGenerator | null = null
    const id = setTimeout(() => {
      try {
        pmrem = new THREE.PMREMGenerator(gl)
        env = pmrem.fromCubemap(environmentCubemap() as THREE.CubeTexture).texture
        scene.environment = env
        scene.environmentIntensity = 0.9
      } catch {
        scene.environment = null
        env = null
      }
      gl.setRenderTarget(null)
    }, 400)
    return () => {
      clearTimeout(id)
      scene.environment = null
      env?.dispose()
      pmrem?.dispose()
      gl.setRenderTarget(null)
    }
  }, [gl, scene])
  const ambient = useRef<THREE.AmbientLight>(null)
  const flash = useRef<THREE.PointLight>(null)

  useEffect(() => {
    scene.fog = fog
    return () => {
      scene.fog = null
    }
  }, [scene, fog])

  useFrame((_, dt) => {
    updateWeather(dt)
    const n = nightAmount()
    fog.color.setRGB(0.028 + (1 - n) * 0.06, 0.04 + (1 - n) * 0.035, 0.07 + (1 - n) * 0.02)
    fog.near = 45 * weather.fogDensity
    fog.far = (quality.label === 'LOW' ? 420 : quality.label === 'MEDIUM' ? 500 : 580) * weather.fogDensity
    scene.fog = fog
    if (ambient.current) ambient.current.intensity = 0.5 - weather.rain * 0.12
    scene.environmentIntensity = 0.9 - (1 - nightAmount()) * 0.15
    if (flash.current) {
      flash.current.intensity = weather.lightning * 900
      flash.current.position.set(player.position.x + 40, 90, player.position.z + 30)
    }
  })

  return (
    <group>
      <ambientLight ref={ambient} intensity={0.45} color="#4a5b7a" />
      <hemisphereLight args={['#3b4d70', '#080a0e', 0.55]} />
      <pointLight ref={flash} color="#cfe0ff" intensity={0} distance={400} decay={2} />
      <MoonLight quality={quality} />
    </group>
  )
}

export function Post({ quality, enabled }: { quality: QualityPreset; enabled: boolean }) {
  if (!quality.bloom || !enabled) return null
  return (
    <EffectComposer multisampling={0}>
      <Bloom
        intensity={quality.label === 'HIGH' ? 1.15 : 0.85}
        luminanceThreshold={0.42}
        luminanceSmoothing={0.22}
        mipmapBlur
      />
      <Vignette offset={0.24} darkness={0.66} />
    </EffectComposer>
  )
}

/* ------------------------------------------------------------------ rain ---- */

const RAIN_VERT = /* glsl */ `
  uniform float uTime;
  attribute float aSpeed;
  varying float vDepth;
  void main() {
    vec3 p = position;
    p.y = mod(p.y - uTime * aSpeed * 22.0, 70.0);
    p.x += sin(uTime * 0.5 + p.z * 0.02) * 2.0;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(120.0 / max(1.0, -mv.z), 1.0, 14.0);
    vDepth = -mv.z;
  }
`

const RAIN_FRAG = /* glsl */ `
  uniform float uOpacity;
  uniform vec3 uColor;
  varying float vDepth;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float streak = smoothstep(0.16, 0.0, abs(uv.x)) * smoothstep(0.5, 0.28, abs(uv.y));
    float fade = smoothstep(70.0, 8.0, vDepth);
    float a = streak * uOpacity * fade;
    if (a < 0.01) discard;
    gl_FragColor = vec4(uColor, a);
  }
`

export function Rain({ quality }: { quality: QualityPreset }) {
  const group = useRef<THREE.Group>(null)
  const count = quality.rainDrops
  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uOpacity: { value: 0.7 }, uColor: { value: new THREE.Color('#bfe0ff') } }),
    [],
  )
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const positions = new Float32Array(count * 3)
    const speeds = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 110
      positions[i * 3 + 1] = Math.random() * 70
      positions[i * 3 + 2] = (Math.random() - 0.5) * 110
      speeds[i] = 0.6 + Math.random() * 0.9
    }
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    g.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1))
    return g
  }, [count])

  useEffect(() => () => geo.dispose(), [geo])

  useFrame((state) => {
    uniforms.uTime.value = state.clock.elapsedTime
    uniforms.uOpacity.value = weather.rain * 0.95
    if (group.current) {
      group.current.position.set(state.camera.position.x, 0, state.camera.position.z)
    }
  })

  return (
    <group ref={group}>
      <points geometry={geo} frustumCulled={false}>
        <shaderMaterial
          uniforms={uniforms}
          vertexShader={RAIN_VERT}
          fragmentShader={RAIN_FRAG}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  )
}
