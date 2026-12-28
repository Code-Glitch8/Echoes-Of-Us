import { Suspense, useEffect, useMemo, useRef } from 'react'
import { useAnimations, useGLTF } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { createEchoMaterial } from '../echo/EchoShader'
import { assetUrl } from '../wardData'
import type { CutsceneActorDef, CutsceneDef } from '../data/cutscenes'

const smooth = (t: number) => t * t * (3 - 2 * t)

function CutsceneActor({ def, progressRef }: { def: CutsceneActorDef; progressRef: React.MutableRefObject<number> }) {
  const ref = useRef<THREE.Group>(null)
  const sharedTime = useMemo(() => ({ value: 0 }), [])
  const file = def.kind === 'player'
    ? 'models/characters/player-character.glb'
    : 'models/characters/echo-character.glb'
  const { scene, animations } = useGLTF(assetUrl(file))

  const model = useMemo(() => {
    const c = cloneSkinned(scene)
    c.traverse((n) => {
      if (!(n as THREE.Mesh).isMesh) return
      const m = n as THREE.Mesh
      m.castShadow = true
      m.receiveShadow = true
      if (def.kind === 'echo') {
        m.material = Array.isArray(m.material)
          ? m.material.map((orig) =>
              createEchoMaterial(orig, sharedTime, 0.94, def.warm ? '#d6d4c8' : '#b2bec4', 0.12),
            )
          : createEchoMaterial(m.material, sharedTime, 0.94, def.warm ? '#d6d4c8' : '#b2bec4', 0.12)
      }
    })
    return c
  }, [scene, def.kind, def.warm, sharedTime])

  const { actions } = useAnimations(animations, ref)
  useEffect(() => {
    const act = actions[def.clip] || actions.Idle || Object.values(actions)[0]
    if (act) act.reset().play()
  }, [actions, def.clip])

  useFrame(({ clock }) => {
    sharedTime.value = clock.getElapsedTime()
    if (!ref.current) return
    const p = progressRef.current
    ref.current.position.set(
      THREE.MathUtils.lerp(def.startPos[0], def.endPos[0], p),
      THREE.MathUtils.lerp(def.startPos[1], def.endPos[1], p),
      THREE.MathUtils.lerp(def.startPos[2], def.endPos[2], p),
    )
  })

  return (
    <group ref={ref} position={def.startPos} rotation={[0, def.yaw, 0]}>
      <primitive object={model} />
    </group>
  )
}

export function CutsceneDirector({
  def,
  onProgress,
  onComplete,
  onSubtitle,
  onTitleCard,
  onGlitchCue,
  onEnvFlip,
}: {
  def: CutsceneDef
  onProgress?: (p: number) => void
  onComplete: () => void
  onSubtitle: (text: string | null, speaker?: 'voice' | 'caption') => void
  onTitleCard: (visible: boolean) => void
  onGlitchCue: (type: 'visual' | 'spatial' | 'temporal' | 'audio' | 'echo' | 'env', strength: number, dur: number) => void
  onEnvFlip: (flipped: boolean) => void
}) {
  const { camera } = useThree()
  const elapsed = useRef(0)
  const finished = useRef(false)
  const firedGlitches = useRef<Set<number>>(new Set())
  const lastLineKey = useRef('')
  const lastTitle = useRef(false)
  const lastFlip = useRef(false)
  const progRef = useRef(0)

  const posCurve = useMemo(() => {
    const pts = def.keyframes.map((k) => new THREE.Vector3(...k.pos))
    return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.45)
  }, [def])

  const tgtCurve = useMemo(() => {
    const pts = def.keyframes.map((k) => new THREE.Vector3(...k.target))
    return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.45)
  }, [def])

  useEffect(() => {
    elapsed.current = 0
    finished.current = false
    firedGlitches.current.clear()
    lastLineKey.current = ''
    lastTitle.current = false
    lastFlip.current = false
    onSubtitle(null)
    onTitleCard(false)
    onEnvFlip(false)
  }, [def.id])

  useFrame((_, delta) => {
    if (finished.current) return
    elapsed.current += Math.min(delta, 0.05)
    const t = elapsed.current
    const u = Math.max(0, Math.min(1, t / def.duration))
    const e = smooth(u)
    progRef.current = e
    onProgress?.(e)

    const p = posCurve.getPoint(e)
    const look = tgtCurve.getPoint(e)
    camera.position.copy(p)
    camera.lookAt(look)
    if (camera instanceof THREE.PerspectiveCamera) {
      const f0 = def.keyframes[0].fov ?? 68
      const f1 = def.keyframes[def.keyframes.length - 1].fov ?? 72
      camera.fov = THREE.MathUtils.lerp(f0, f1, e)
      camera.updateProjectionMatrix()
    }

    // Glitch cues
    if (def.glitches) {
      def.glitches.forEach((g, idx) => {
        if (!firedGlitches.current.has(idx) && t >= g.at) {
          firedGlitches.current.add(idx)
          onGlitchCue(g.type, g.strength, g.duration)
        }
      })
    }

    // Forced environment flip beat
    if (def.forceEnvFlipAt) {
      const flip = t >= def.forceEnvFlipAt[0] && t <= def.forceEnvFlipAt[1]
      if (flip !== lastFlip.current) {
        lastFlip.current = flip
        onEnvFlip(flip)
      }
    }

    // Active subtitle line
    const activeLine = def.lines.find((l) => t >= l.at && t <= l.at + l.duration)
    const lKey = activeLine ? activeLine.text : ''
    if (lKey !== lastLineKey.current) {
      lastLineKey.current = lKey
      onSubtitle(activeLine ? activeLine.text : null, activeLine?.speaker)
    }

    // Title card reveal
    const showCard = def.showTitleCardAt
      ? t >= def.showTitleCardAt[0] && t <= def.showTitleCardAt[1]
      : false
    if (showCard !== lastTitle.current) {
      lastTitle.current = showCard
      onTitleCard(showCard)
    }

    if (t >= def.duration) {
      finished.current = true
      onSubtitle(null)
      onTitleCard(false)
      onEnvFlip(false)
      onComplete()
    }
  })

  return (
    <Suspense fallback={null}>
      {(def.actors ?? []).map((actor, i) => (
        <CutsceneActor key={`${def.id}-act-${i}`} def={actor} progressRef={progRef} />
      ))}
    </Suspense>
  )
}

export function CutsceneHUD({
  def,
  subtitle,
  speaker,
  showTitleCard,
  onSkip,
}: {
  def: CutsceneDef
  subtitle: string | null
  speaker?: 'voice' | 'caption'
  showTitleCard: boolean
  onSkip: () => void
}) {
  return (
    <div className="cutscene-shell">
      <div className="cinema-bar top" />
      <div className="cinema-bar bottom" />

      {showTitleCard && (
        <div className="cutscene-title-card">
          <span>{def.kicker}</span>
          <h2>{def.title}</h2>
        </div>
      )}

      {subtitle && (
        <div className={speaker === 'voice' ? 'cutscene-subtitle voice' : 'cutscene-subtitle'}>
          {speaker === 'voice' ? `“${subtitle}”` : subtitle}
        </div>
      )}

      <button className="cutscene-skip" onClick={onSkip}>
        SKIP &nbsp; ›
      </button>
    </div>
  )
}
