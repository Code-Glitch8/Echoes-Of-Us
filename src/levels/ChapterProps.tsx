import { Component, Suspense, useContext, useEffect, useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import { useAnimations, useGLTF, useTexture } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ChapterIdContext, registerChapterAsset } from '../systems/assetCache'
import { assetUrl } from '../wardData'

export type Vec3 = [number, number, number]

export class PropErrorBoundary extends Component<{ label: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(err: Error) { console.error(`[Echoes of Us] Asset failed (${this.props.label}):`, err) }
  render() { return this.state.failed ? null : this.props.children }
}

function GLBInner({
  file, position = [0, 0, 0], rotation = [0, 0, 0], scale = 1,
  ground = false, castShadow = true, receiveShadow = true, polygonOffset = false, playClip,
}: {
  file: string; position?: Vec3; rotation?: Vec3; scale?: number | Vec3;
  ground?: boolean; castShadow?: boolean; receiveShadow?: boolean; polygonOffset?: boolean; playClip?: string
}) {
  const ref = useRef<THREE.Group>(null)
  const chapter = useContext(ChapterIdContext)
  const url = assetUrl(`models/${file}`)
  const { scene, animations } = useGLTF(url)
  useEffect(() => { registerChapterAsset(chapter, url, scene) }, [chapter, url, scene])
  const { root, floorOffset } = useMemo(() => {
    const clone = scene.clone(true)
    clone.traverse((node) => {
      if (!(node as THREE.Mesh).isMesh) return
      const mesh = node as THREE.Mesh
      mesh.castShadow = castShadow
      mesh.receiveShadow = receiveShadow
      if (polygonOffset) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        const cloned = mats.map((m) => {
          const mc = m.clone()
          mc.polygonOffset = true
          mc.polygonOffsetFactor = -2
          mc.polygonOffsetUnits = -2
          mc.depthWrite = false
          return mc
        })
        mesh.material = cloned.length === 1 ? cloned[0] : cloned
      }
    })
    const offset = ground ? -new THREE.Box3().setFromObject(clone).min.y : 0
    return { root: clone, floorOffset: offset }
  }, [scene, castShadow, receiveShadow, polygonOffset, ground])

  const { actions } = useAnimations(animations, ref)
  useEffect(() => {
    if (!playClip) return
    const act = actions[playClip] || Object.values(actions)[0]
    if (act) act.reset().play()
  }, [actions, playClip])

  return (
    <group ref={ref} position={position} rotation={rotation} scale={scale}>
      <primitive object={root} position={[0, floorOffset, 0]} />
    </group>
  )
}

export function GLBAsset(props: {
  label: string; file: string; position?: Vec3; rotation?: Vec3; scale?: number | Vec3;
  ground?: boolean; castShadow?: boolean; receiveShadow?: boolean; polygonOffset?: boolean; playClip?: string
}) {
  const { label, ...rest } = props
  return (
    <PropErrorBoundary label={label}>
      <Suspense fallback={null}>
        <GLBInner {...rest} />
      </Suspense>
    </PropErrorBoundary>
  )
}

function TexturedSlabInner({
  texDir, size, position, rotation = [0, 0, 0], repeat = [2, 2], receiveShadow = true, colorTint = '#ffffff',
}: {
  texDir: string; size: Vec3; position: Vec3; rotation?: Vec3; repeat?: [number, number]; receiveShadow?: boolean; colorTint?: string
}) {
  const [map, normalMap, ormMap] = useTexture([
    assetUrl(`textures/${texDir}/albedo.png`),
    assetUrl(`textures/${texDir}/normal.png`),
    assetUrl(`textures/${texDir}/orm.png`),
  ])
  const mats = useMemo(() => {
    const setup = (t: THREE.Texture, isColor: boolean) => {
      const c = t.clone()
      c.wrapS = c.wrapT = THREE.RepeatWrapping
      c.repeat.set(repeat[0], repeat[1])
      c.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace
      c.needsUpdate = true
      return c
    }
    return {
      map: setup(map, true),
      normalMap: setup(normalMap, false),
      ormMap: setup(ormMap, false),
    }
  }, [map, normalMap, ormMap, repeat[0], repeat[1]])

  return (
    <mesh position={position} rotation={rotation} receiveShadow={receiveShadow}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        map={mats.map}
        normalMap={mats.normalMap}
        roughnessMap={mats.ormMap}
        metalnessMap={mats.ormMap}
        aoMap={mats.ormMap}
        color={colorTint}
        roughness={1}
        metalness={1}
      />
    </mesh>
  )
}

export function TexturedSlab(props: {
  texDir: string; size: Vec3; position: Vec3; rotation?: Vec3; repeat?: [number, number]; receiveShadow?: boolean; colorTint?: string
}) {
  return (
    <PropErrorBoundary label={`slab ${props.texDir}`}>
      <Suspense fallback={null}>
        <TexturedSlabInner {...props} />
      </Suspense>
    </PropErrorBoundary>
  )
}

function SwapPlaneInner({
  texA, texB, flipped, size, position, rotation = [0, 0, 0], emissive = 0.0,
}: {
  texA: string; texB: string; flipped: boolean; size: [number, number]; position: Vec3; rotation?: Vec3; emissive?: number
}) {
  const [a, b] = useTexture([assetUrl(`textures/${texA}`), assetUrl(`textures/${texB}`)])
  useEffect(() => {
    a.colorSpace = THREE.SRGBColorSpace
    b.colorSpace = THREE.SRGBColorSpace
  }, [a, b])
  const t = flipped ? b : a
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={size} />
      <meshStandardMaterial
        map={t}
        emissiveMap={emissive > 0 ? t : undefined}
        emissive={emissive > 0 ? '#ffffff' : '#000000'}
        emissiveIntensity={emissive}
        roughness={0.45}
      />
    </mesh>
  )
}

export function SwapPlane(props: {
  texA: string; texB: string; flipped: boolean; size: [number, number]; position: Vec3; rotation?: Vec3; emissive?: number
}) {
  return (
    <PropErrorBoundary label="swap plane">
      <Suspense fallback={null}>
        <SwapPlaneInner {...props} />
      </Suspense>
    </PropErrorBoundary>
  )
}

export function FlickerPointLight({
  position, baseIntensity, distance = 16, color = '#dcecf0', seed = 0,
}: {
  position: Vec3; baseIntensity: number; distance?: number; color?: string; seed?: number
}) {
  const ref = useRef<THREE.PointLight>(null)
  useFrame(({ clock }) => {
    if (!ref.current) return
    const t = clock.getElapsedTime() + seed
    const dip = Math.sin(t * 0.9) > 0.92 && Math.sin(t * 47.0) > 0.25 ? 0.52 : 1.0
    const hum = 0.96 + 0.04 * Math.sin(t * 5.2)
    ref.current.intensity = baseIntensity * dip * hum
  })
  return <pointLight ref={ref} position={position} intensity={baseIntensity} distance={distance} decay={2} color={color} />
}

/** Crisp floating diegetic CanvasTexture number/label badge (used on Archive relays 01/02/03). */
export function DiegeticLabel({
  text,
  position,
  active = false,
}: {
  text: string
  position: Vec3
  active?: boolean
}) {
  const tex = useMemo(() => {
    const cv = document.createElement('canvas')
    cv.width = 128
    cv.height = 128
    const ctx = cv.getContext('2d')
    if (ctx) {
      ctx.fillStyle = active ? 'rgba(26,72,72,0.92)' : 'rgba(24,28,32,0.88)'
      ctx.fillRect(8, 8, 112, 112)
      ctx.strokeStyle = active ? '#7ef0e4' : '#e09a4e'
      ctx.lineWidth = 6
      ctx.strokeRect(8, 8, 112, 112)
      ctx.fillStyle = active ? '#b6fff6' : '#f2be78'
      ctx.font = 'bold 64px monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(text, 64, 66)
    }
    const t = new THREE.CanvasTexture(cv)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [text, active])

  useEffect(() => () => tex.dispose(), [tex])

  return (
    <sprite position={position} scale={[0.34, 0.34, 1]}>
      <spriteMaterial map={tex} transparent depthWrite={false} />
    </sprite>
  )
}
