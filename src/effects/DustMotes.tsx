import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

/**
 * Lightweight GPU-friendly floating dust/pollen motes drifting gently
 * through ward fluorescent pools or warm morning shafts. Uses a soft radial
 * CanvasTexture so motes never appear as hard square pixels.
 */
export function DustMotes({
  count = 140,
  area = [11, 5.2, 12],
  color = '#d5e4e8',
  opacity = 0.28,
}: {
  count?: number
  area?: [number, number, number]
  color?: string
  opacity?: number
}) {
  const ref = useRef<THREE.Points>(null)

  const dotTex = useMemo(() => {
    const cv = document.createElement('canvas')
    cv.width = 32
    cv.height = 32
    const ctx = cv.getContext('2d')
    if (ctx) {
      const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 15)
      grad.addColorStop(0.0, 'rgba(255,255,255,1)')
      grad.addColorStop(0.35, 'rgba(255,255,255,0.65)')
      grad.addColorStop(1.0, 'rgba(255,255,255,0)')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, 32, 32)
    }
    const t = new THREE.CanvasTexture(cv)
    return t
  }, [])

  useEffect(() => () => dotTex.dispose(), [dotTex])

  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      arr[i * 3 + 0] = (Math.random() - 0.5) * area[0]
      arr[i * 3 + 1] = 0.35 + Math.random() * area[1]
      arr[i * 3 + 2] = (Math.random() - 0.5) * area[2]
    }
    return arr
  }, [count, area[0], area[1], area[2]])

  useFrame(({ clock }) => {
    if (!ref.current) return
    const t = clock.getElapsedTime()
    ref.current.rotation.y = Math.sin(t * 0.04) * 0.08
    ref.current.position.y = Math.sin(t * 0.14) * 0.08
  })

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        map={dotTex}
        color={color}
        size={0.075}
        transparent
        opacity={opacity}
        alphaTest={0.01}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  )
}
