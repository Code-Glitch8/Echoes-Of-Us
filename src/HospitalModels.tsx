import { Component, Suspense, useEffect, useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import { useAnimations, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'

export type EchoPose = { t:number; x:number; y:number; z:number; yaw:number; pitch:number }

const modelUrl = (name:string) => `${import.meta.env.BASE_URL}models/${name}`

type Position = [number,number,number]
type Rotation = [number,number,number]

function StaticGLB({
  file, position, rotation = [0,0,0], scale = 1,
}:{
  file:string; position:Position; rotation?:Rotation; scale?:number
}) {
  const { scene } = useGLTF(modelUrl(file))
  const instance = useMemo(() => {
    const root = scene.clone(true)
    root.traverse((node) => {
      if ((node as THREE.Mesh).isMesh) {
        const mesh = node as THREE.Mesh
        mesh.castShadow = true
        mesh.receiveShadow = true
      }
    })
    const bounds = new THREE.Box3().setFromObject(root)
    return { root, floorOffset: -bounds.min.y }
  }, [scene])

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <primitive object={instance.root} position={[0,instance.floorOffset,0]} />
    </group>
  )
}

class AssetErrorBoundary extends Component<
  { label:string; children:ReactNode },
  { failed:boolean }
> {
  state = { failed:false }

  static getDerivedStateFromError() {
    return { failed:true }
  }

  componentDidCatch(error:Error) {
    console.error(`[Echoes of Us] Could not load ${this.props.label}:`, error)
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

function Asset({ label, file, ...props }:{
  label:string; file:string; position:Position; rotation?:Rotation; scale?:number
}) {
  return (
    <AssetErrorBoundary label={label}>
      <Suspense fallback={null}>
        <StaticGLB file={file} {...props} />
      </Suspense>
    </AssetErrorBoundary>
  )
}

export function HospitalModels() {
  return (
    <>
      <Asset label="adjustable hospital bed" file="adjustable-hospital-bed.glb" position={[0,0,5.45]} rotation={[0,Math.PI/2,0]} scale={1.1} />
      <Asset label="patient monitor" file="hospital-patient-monitor.glb" position={[2.05,0,5.65]} rotation={[0,Math.PI/2,0]} scale={0.58} />
      <Asset label="folding privacy screen" file="hospital-privacy-screen.glb" position={[3.55,0,2.65]} rotation={[0,Math.PI/2,0]} />
      <Asset label="bedside cabinet" file="hospital-bedside-cabinet.glb" position={[-5.25,0,-3.6]} scale={0.72} />
      <Asset label="waiting-room seating" file="hospital-waiting-room-chairs.glb" position={[4.7,0,0.3]} rotation={[0,-Math.PI/2,0]} scale={1.1} />

      <Asset label="folding wheelchair" file="hospital-wheelchair.glb" position={[4.85,0,-4.65]} rotation={[0,-Math.PI/2,0]} scale={0.94} />
      <Asset label="medical crash cart" file="medical-crash-cart.glb" position={[-4.75,0,4.65]} rotation={[0,Math.PI/2,0]} scale={0.68} />
      <Asset label="portable oxygen cylinder" file="medical-oxygen-cylinder.glb" position={[-4.75,0,1.85]} rotation={[0,Math.PI/2,0]} scale={0.86} />
      <Asset label="abandoned IV stand" file="abandoned-iv-stand.glb" position={[4.85,0,-1.65]} scale={0.8} />
    </>
  )
}

function AnimatedEcho({ pose }:{ pose:EchoPose|null }) {
  const root = useRef<THREE.Group>(null)
  const previousPose = useRef<EchoPose|null>(null)
  const activeClip = useRef<string>('')

  const { scene, animations } = useGLTF(modelUrl('doctor.glb'))
  const character = useMemo(() => {
    const model = cloneSkinned(scene)
    model.traverse((node) => {
      if (!(node as THREE.Mesh).isMesh) return
      const mesh = node as THREE.Mesh
      mesh.castShadow = true
      mesh.receiveShadow = true
      const makeGhostMaterial = (original:THREE.Material) => {
        const material = original.clone() as THREE.Material & {
          transparent:boolean; opacity:number; depthWrite:boolean;
          emissive?:THREE.Color; emissiveIntensity?:number; color?:THREE.Color
        }
        material.transparent = true
        material.opacity = 0.38
        material.depthWrite = false
        if (material.color) material.color.lerp(new THREE.Color('#a7e1ff'),0.28)
        if (material.emissive) {
          material.emissive.set('#329bd3')
          material.emissiveIntensity = 0.75
        }
        return material
      }
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map(makeGhostMaterial)
        : makeGhostMaterial(mesh.material)
    })
    return model
  },[scene])

  const { actions } = useAnimations(animations,root)

  useEffect(() => {
    if (!pose) {
      previousPose.current = null
      return
    }
    const previous = previousPose.current
    const dt = previous ? Math.max(0.001,pose.t-previous.t) : 0
    const distance = previous
      ? Math.hypot(pose.x-previous.x,pose.z-previous.z)
      : 0
    const speed = dt > 0 ? distance/dt : 0
    const nextClip = speed > 2.35 ? 'Run' : speed > 0.16 ? 'Walk' : 'Idle'

    if (nextClip !== activeClip.current && actions[nextClip]) {
      if (activeClip.current) actions[activeClip.current]?.fadeOut(0.16)
      actions[nextClip]?.reset().fadeIn(0.16).play()
      activeClip.current = nextClip
    }
    previousPose.current = pose
  },[pose?.t,pose?.x,pose?.z,actions])

  if (!pose) return null

  return (
    <group
      ref={root}
      position={[pose.x,pose.y-1.65,pose.z]}
      rotation={[0,pose.yaw+Math.PI,0]}
      scale={0.98}
    >
      <primitive object={character} />
    </group>
  )
}

export function EchoCharacter({ pose }:{ pose:EchoPose|null }) {
  return (
    <AssetErrorBoundary label="animated Echo character">
      <Suspense fallback={null}>
        <AnimatedEcho pose={pose} />
      </Suspense>
    </AssetErrorBoundary>
  )
}

const preloadModels = [
  'adjustable-hospital-bed.glb',
  'hospital-patient-monitor.glb',
  'hospital-privacy-screen.glb',
  'hospital-bedside-cabinet.glb',
  'hospital-waiting-room-chairs.glb',
  'hospital-wheelchair.glb',
  'medical-crash-cart.glb',
  'medical-oxygen-cylinder.glb',
  'abandoned-iv-stand.glb',
  'doctor.glb',
]
preloadModels.forEach((file) => useGLTF.preload(modelUrl(file)))
