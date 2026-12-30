import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { SurfaceType } from '../data/types'

// Cached procedural PBR & decal textures (module-scoped; never prematurely disposed)
const _texCache = new Map<string, THREE.CanvasTexture>()

function getCachedTexture(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  srgb = true,
): THREE.CanvasTexture {
  const hit = _texCache.get(key)
  if (hit) return hit
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  draw(ctx, width, height)
  const tex = new THREE.CanvasTexture(canvas)
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  _texCache.set(key, tex)
  return tex
}

function getBrushedMetalTex(baseHex = '#8c949c'): THREE.CanvasTexture {
  return getCachedTexture(`brushed|${baseHex}`, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = baseHex
    ctx.fillRect(0, 0, w, h)
    for (let y = 0; y < h; y++) {
      const a = 0.02 + ((y * 17) % 11) * 0.006
      ctx.fillStyle = y % 2 === 0 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a * 1.1})`
      ctx.fillRect(0, y, w, 1)
    }
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.015 + (i % 4) * 0.008})`
      ctx.fillRect((i * 53) % w, (i * 29) % h, 24 + (i % 40), 1)
    }
  })
}

function getDiamondPlateTex(baseHex = '#3a4148'): THREE.CanvasTexture {
  return getCachedTexture(`diamond|${baseHex}`, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = baseHex
    ctx.fillRect(0, 0, w, h)
    const step = 32
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const odd = ((x + y) / step) % 2 === 0
        ctx.save()
        ctx.translate(x + step * 0.5, y + step * 0.5)
        ctx.rotate(odd ? Math.PI / 4 : -Math.PI / 4)
        ctx.fillStyle = 'rgba(255,255,255,0.12)'
        ctx.fillRect(-7, -2.5, 14, 5)
        ctx.fillStyle = 'rgba(0,0,0,0.22)'
        ctx.fillRect(-7, 1.5, 14, 2)
        ctx.restore()
      }
    }
  })
}

function getHazardStripeTex(): THREE.CanvasTexture {
  return getCachedTexture('hazard_stripe', 256, 64, (ctx, w, h) => {
    ctx.fillStyle = '#c9932e'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#1b1f22'
    for (let x = -64; x < w + 64; x += 48) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x + 24, 0)
      ctx.lineTo(x - 12, h)
      ctx.lineTo(x - 36, h)
      ctx.closePath()
      ctx.fill()
    }
    ctx.fillStyle = 'rgba(0,0,0,0.18)'
    ctx.fillRect(0, 0, w, 6)
    ctx.fillRect(0, h - 6, w, 6)
  })
}

function getSurfacePatchTex(surface: SurfaceType): THREE.CanvasTexture {
  return getCachedTexture(`patch|${surface}`, 256, 256, (ctx, w, h) => {
    if (surface === 'metal') {
      ctx.fillStyle = '#3f4952'
      ctx.fillRect(0, 0, w, h)
      for (let y = 0; y < h; y += 32) {
        for (let x = 0; x < w; x += 32) {
          ctx.save()
          ctx.translate(x + 16, y + 16)
          ctx.rotate(((x + y) / 32) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4)
          ctx.fillStyle = 'rgba(210,226,238,0.16)'
          ctx.fillRect(-7, -2, 14, 4)
          ctx.restore()
        }
      }
      ctx.strokeStyle = 'rgba(130,220,235,0.22)'
      ctx.lineWidth = 6
      ctx.strokeRect(8, 8, w - 16, h - 16)
    } else if (surface === 'wood') {
      ctx.fillStyle = '#6c4f34'
      ctx.fillRect(0, 0, w, h)
      for (let y = 0; y < h; y += 42) {
        ctx.fillStyle = y % 84 === 0 ? '#74563a' : '#63462c'
        ctx.fillRect(0, y, w, 40)
        ctx.fillStyle = 'rgba(0,0,0,0.24)'
        ctx.fillRect(0, y + 40, w, 2)
        for (let i = 0; i < 16; i++) {
          ctx.fillStyle = 'rgba(40,22,8,0.14)'
          ctx.fillRect(0, y + ((i * 7) % 38), w, 1)
        }
      }
    } else if (surface === 'tile') {
      ctx.fillStyle = '#6e7b7e'
      ctx.fillRect(0, 0, w, h)
      for (let y = 0; y < h; y += 64) {
        for (let x = 0; x < w; x += 64) {
          ctx.fillStyle = ((x + y) / 64) % 2 === 0 ? '#839194' : '#79878a'
          ctx.fillRect(x + 2, y + 2, 60, 60)
        }
      }
    } else if (surface === 'carpet') {
      ctx.fillStyle = '#4e555e'
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 1200; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)'
        ctx.fillRect((i * 37) % w, (i * 83) % h, 2, 2)
      }
    } else {
      ctx.fillStyle = '#53585c'
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)'
        ctx.fillRect((i * 59) % w, (i * 113) % h, 3, 2)
      }
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'
    ctx.lineWidth = 4
    ctx.strokeRect(4, 4, w - 8, h - 8)
  })
}

function getBadgeTexture(label: string, color: string, active: boolean): THREE.CanvasTexture {
  const key = `badge_v2|${label}|${color}|${active ? 1 : 0}`
  return getCachedTexture(key, 640, 120, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    const padX = 18
    const padY = 16
    ctx.fillStyle = active ? 'rgba(10, 26, 30, 0.88)' : 'rgba(14, 18, 22, 0.82)'
    ctx.beginPath()
    ctx.roundRect(padX, padY, w - padX * 2, h - padY * 2, 26)
    ctx.fill()
    ctx.strokeStyle = active ? '#5ef0dd' : color
    ctx.lineWidth = active ? 4 : 3
    ctx.stroke()

    // Status dot
    const dotX = padX + 34
    ctx.fillStyle = active ? '#6cf7e4' : color
    ctx.beginPath()
    ctx.arc(dotX, h * 0.5, 10, 0, Math.PI * 2)
    ctx.fill()

    // Auto-fit font size + maxWidth so NO label ever clips at pill edges
    const text = label.toUpperCase().trim()
    const textLeft = dotX + 26
    const textRight = w - padX - 24
    const maxTextWidth = Math.max(120, textRight - textLeft)
    let fontSize = 30
    ctx.font = `bold ${fontSize}px monospace`
    while (ctx.measureText(text).width > maxTextWidth && fontSize > 16) {
      fontSize -= 2
      ctx.font = `bold ${fontSize}px monospace`
    }

    ctx.fillStyle = active ? '#e4fffb' : '#dfe7ea'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, textLeft + maxTextWidth * 0.5, h * 0.5 + 1, maxTextWidth)
  })
}

function getDockTexture(label: string, active: boolean): THREE.CanvasTexture {
  const key = `dock|${label}|${active ? 1 : 0}`
  return getCachedTexture(key, 256, 320, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    const accent = active ? '#58f0dc' : '#e0a24a'
    ctx.fillStyle = active ? 'rgba(66, 220, 200, 0.14)' : 'rgba(224, 162, 74, 0.08)'
    ctx.fillRect(14, 14, w - 28, h - 28)

    ctx.strokeStyle = accent
    ctx.lineWidth = 8
    ctx.setLineDash([24, 14])
    ctx.strokeRect(18, 18, w - 36, h - 36)
    ctx.setLineDash([])

    // Bold yaw alignment arrow pointing toward -Z (up on canvas)
    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.moveTo(w * 0.5, 56)
    ctx.lineTo(w * 0.5 + 48, 132)
    ctx.lineTo(w * 0.5 + 18, 132)
    ctx.lineTo(w * 0.5 + 18, 228)
    ctx.lineTo(w * 0.5 - 18, 228)
    ctx.lineTo(w * 0.5 - 18, 132)
    ctx.lineTo(w * 0.5 - 48, 132)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = active ? '#dffff9' : '#f5d9a8'
    ctx.font = 'bold 22px monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText((label || 'DOCK').toUpperCase().trim(), w * 0.5, 272, w - 48)
  })
}

function getProjectionScreenTex(
  beamAligned: boolean,
  progress: number,
  shutterAligned: boolean,
  revealedText?: string,
): THREE.CanvasTexture {
  const step = Math.max(0, Math.min(3, Math.round(progress)))
  const key = `proj_screen|${beamAligned ? 1 : 0}|${step}|${shutterAligned ? 1 : 0}|${revealedText ?? ''}`
  return getCachedTexture(key, 512, 320, (ctx, w, h) => {
    ctx.fillStyle = '#0c1218'
    ctx.fillRect(0, 0, w, h)

    // Faint phosphor scanlines & projection vignette
    for (let y = 0; y < h; y += 4) {
      ctx.fillStyle = 'rgba(255,255,255,0.025)'
      ctx.fillRect(0, y, w, 1)
    }
    const rad = ctx.createRadialGradient(w * 0.5, h * 0.5, 16, w * 0.5, h * 0.5, 250)
    if (beamAligned) {
      rad.addColorStop(0, shutterAligned ? 'rgba(130, 232, 222, 0.36)' : 'rgba(220, 185, 120, 0.25)')
      rad.addColorStop(1, 'rgba(6, 12, 18, 0.0)')
    } else {
      rad.addColorStop(0, 'rgba(72, 96, 114, 0.14)')
      rad.addColorStop(1, 'rgba(4, 8, 12, 0.0)')
    }
    ctx.fillStyle = rad
    ctx.fillRect(0, 0, w, h)

    // Subtle registration reticle
    ctx.strokeStyle = beamAligned ? 'rgba(120, 238, 228, 0.42)' : 'rgba(140, 160, 176, 0.24)'
    ctx.lineWidth = 2
    ctx.strokeRect(26, 24, w - 52, h - 48)
    ctx.beginPath()
    ctx.arc(w * 0.5, h * 0.48, 76, 0, Math.PI * 2)
    ctx.stroke()

    // 3 optical spot indicators corresponding to shadow-gate progress (0..3)
    const spots = [166, 256, 346]
    spots.forEach((sx, idx) => {
      const lit = idx < step
      ctx.beginPath()
      ctx.arc(sx, 268, 12, 0, Math.PI * 2)
      ctx.fillStyle = lit ? '#66f2de' : 'rgba(120,140,152,0.22)'
      ctx.fill()
      ctx.strokeStyle = lit ? '#b8fff6' : 'rgba(160,180,192,0.45)'
      ctx.lineWidth = 2
      ctx.stroke()
    })

    // Reveal twin brother silhouettes + Ward 04 window outline progressively
    if (step >= 1 || beamAligned) {
      const alpha = shutterAligned && beamAligned ? 0.92 : 0.25 + step * 0.16
      ctx.save()
      ctx.globalAlpha = alpha
      ctx.strokeStyle = shutterAligned && beamAligned ? '#d8fff8' : '#b7d6de'
      ctx.fillStyle = shutterAligned && beamAligned ? 'rgba(195, 255, 246, 0.72)' : 'rgba(146, 198, 214, 0.35)'

      // Doorway/window arch behind silhouettes
      ctx.lineWidth = 3
      ctx.strokeRect(w * 0.5 - 52, 66, 104, 150)

      // Older brother silhouette
      ctx.beginPath()
      ctx.arc(w * 0.5 - 20, 114, 14, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.roundRect(w * 0.5 - 38, 130, 36, 78, 10)
      ctx.fill()

      // Younger brother silhouette (appears clearly from progress >= 2 or aligned)
      if (step >= 2 || (beamAligned && shutterAligned)) {
        ctx.beginPath()
        ctx.arc(w * 0.5 + 22, 130, 12, 0, Math.PI * 2)
        ctx.fill()
        ctx.beginPath()
        ctx.roundRect(w * 0.5 + 7, 144, 30, 64, 9)
        ctx.fill()
      }
      ctx.restore()
    }

    // Slotted shutter shadow bars if shutter isn't aligned yet
    if (beamAligned && !shutterAligned) {
      ctx.fillStyle = 'rgba(6, 10, 14, 0.72)'
      ctx.fillRect(0, 0, 185, h)
      ctx.fillRect(327, 0, w - 327, h)
      ctx.strokeStyle = 'rgba(232, 168, 86, 0.6)'
      ctx.setLineDash([8, 6])
      ctx.strokeRect(185, 16, 142, h - 32)
      ctx.setLineDash([])
    }

    // Revealed text caption
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    if (beamAligned && shutterAligned && step >= 3) {
      ctx.fillStyle = '#e0fff9'
      ctx.font = 'bold 26px monospace'
      ctx.fillText((revealedText || 'WARD 04 — REMEMBER').toUpperCase().slice(0, 28), w * 0.5, 44)
    } else if (!beamAligned) {
      ctx.fillStyle = 'rgba(182, 198, 210, 0.55)'
      ctx.font = '20px monospace'
      ctx.fillText('AWAITING OPTICAL BEAM', w * 0.5, 44)
    } else if (!shutterAligned) {
      ctx.fillStyle = 'rgba(242, 186, 104, 0.85)'
      ctx.font = '20px monospace'
      ctx.fillText('ALIGN PROJECTION SHUTTER', w * 0.5, 44)
    } else {
      ctx.fillStyle = 'rgba(148, 232, 224, 0.82)'
      ctx.font = '20px monospace'
      ctx.fillText(`SHADOW GATES: ${step} / 3`, w * 0.5, 44)
    }
  })
}

function getFusePanelTex(solved: boolean): THREE.CanvasTexture {
  return getCachedTexture(`fuse_panel|${solved ? 1 : 0}`, 256, 320, (ctx, w, h) => {
    ctx.fillStyle = '#1d242a'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = solved ? '#52e8d2' : '#d68a3c'
    ctx.lineWidth = 6
    ctx.strokeRect(10, 10, w - 20, h - 20)
    ctx.fillStyle = '#d8e2e6'
    ctx.font = 'bold 20px monospace'
    ctx.textAlign = 'center'
    ctx.fillText('FUSE ROUTING', w * 0.5, 38, w - 36)
    const labels = ['15A', '20A', '10A']
    const colors = ['#4da6ff', '#f0a642', '#e06252']
    labels.forEach((lbl, i) => {
      const y = 84 + i * 74
      ctx.fillStyle = '#2d3740'
      ctx.fillRect(28, y, w - 56, 52)
      ctx.fillStyle = colors[i]
      ctx.fillRect(36, y + 8, 16, 36)
      ctx.fillStyle = solved ? '#86ffed' : '#f0d8b0'
      ctx.font = 'bold 22px monospace'
      ctx.textAlign = 'left'
      ctx.fillText(lbl, 70, y + 33)
      ctx.fillStyle = solved ? '#4ee5cf' : '#734f2c'
      ctx.beginPath()
      ctx.arc(w - 54, y + 26, 9, 0, Math.PI * 2)
      ctx.fill()
    })
  })
}

function getDialGaugeTex(label: string, accent: string): THREE.CanvasTexture {
  return getCachedTexture(`dial|${label}|${accent}`, 256, 256, (ctx, w, h) => {
    const cx = w * 0.5
    const cy = h * 0.5
    ctx.fillStyle = '#e7e2d5'
    ctx.beginPath()
    ctx.arc(cx, cy, 120, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#2c343a'
    ctx.lineWidth = 10
    ctx.stroke()
    for (let i = 0; i <= 12; i++) {
      const ang = -Math.PI * 1.25 + (i / 12) * Math.PI * 1.5
      const r0 = i % 3 === 0 ? 84 : 94
      const r1 = 108
      ctx.strokeStyle = i >= 10 ? '#b84232' : '#262d33'
      ctx.lineWidth = i % 3 === 0 ? 5 : 3
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0)
      ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1)
      ctx.stroke()
    }
    ctx.fillStyle = '#262d33'
    ctx.font = 'bold 26px monospace'
    ctx.textAlign = 'center'
    ctx.fillText(label, cx, cy + 56)
    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.arc(cx, cy, 10, 0, Math.PI * 2)
    ctx.fill()
  })
}

function getTimerDialTex(): THREE.CanvasTexture {
  return getCachedTexture('kitchen_timer_dial', 256, 256, (ctx, w, h) => {
    const cx = w * 0.5
    const cy = h * 0.5
    ctx.fillStyle = '#f2ead9'
    ctx.beginPath()
    ctx.arc(cx, cy, 118, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#3a2f26'
    ctx.lineWidth = 8
    ctx.stroke()
    for (let i = 0; i < 60; i++) {
      const ang = -Math.PI / 2 + (i / 60) * Math.PI * 2
      const major = i % 5 === 0
      const r0 = major ? 82 : 95
      ctx.strokeStyle = major ? '#2a221c' : '#786c60'
      ctx.lineWidth = major ? 4 : 2
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0)
      ctx.lineTo(cx + Math.cos(ang) * 108, cy + Math.sin(ang) * 108)
      ctx.stroke()
      if (i % 15 === 0) {
        ctx.fillStyle = '#2c221b'
        ctx.font = 'bold 22px serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(String(i === 0 ? 60 : i), cx + Math.cos(ang) * 64, cy + Math.sin(ang) * 64)
      }
    }
  })
}

function getWaveformScreenTex(solved: boolean): THREE.CanvasTexture {
  return getCachedTexture(`waveform|${solved ? 1 : 0}`, 512, 192, (ctx, w, h) => {
    ctx.fillStyle = '#091816'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = 'rgba(72, 196, 172, 0.2)'
    ctx.lineWidth = 1
    for (let x = 0; x <= w; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke()
    }
    for (let y = 0; y <= h; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke()
    }
    const traces = solved
      ? [{ color: '#58f2dc', amp: 44, freq: 0.032, phase: 0 }]
      : [
          { color: '#f09f4a', amp: 42, freq: 0.036, phase: 0.0 },
          { color: '#68b4d8', amp: 32, freq: 0.048, phase: 1.4 },
          { color: '#d87058', amp: 24, freq: 0.025, phase: 2.3 },
        ]
    traces.forEach((tr) => {
      ctx.strokeStyle = tr.color
      ctx.lineWidth = solved ? 4 : 2.5
      ctx.beginPath()
      for (let x = 0; x < w; x += 2) {
        const y = h * 0.5 + Math.sin(x * tr.freq + tr.phase) * tr.amp
        if (x === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
    })
    ctx.fillStyle = solved ? '#8dfff0' : '#f2c484'
    ctx.font = 'bold 18px monospace'
    ctx.fillText(solved ? 'WAVEFORM LOCKED — 00:01:00' : 'SIGNAL DESYNC — PATCH A/B/C', 16, 26)
  })
}

function getMonitorTex(idx: number, aligned: boolean): THREE.CanvasTexture {
  return getCachedTexture(`surv_mon|${idx}|${aligned ? 1 : 0}`, 256, 192, (ctx, w, h) => {
    ctx.fillStyle = aligned ? '#0d1f1e' : '#1b1612'
    ctx.fillRect(0, 0, w, h)
    for (let y = 0; y < h; y += 3) {
      ctx.fillStyle = 'rgba(255,255,255,0.035)'
      ctx.fillRect(0, y, w, 1)
    }
    const accent = aligned ? '#68f2de' : '#e09a4a'
    ctx.strokeStyle = accent
    ctx.lineWidth = 3
    ctx.strokeRect(10, 10, w - 20, h - 20)

    // Minimalist camera schematic per monitor bay
    ctx.strokeStyle = aligned ? 'rgba(130,248,232,0.85)' : 'rgba(224,162,92,0.72)'
    ctx.lineWidth = 2.5
    if (idx === 0) {
      ctx.strokeRect(46, 56, 164, 92)
      ctx.beginPath(); ctx.moveTo(46, 148); ctx.lineTo(128, 94); ctx.lineTo(210, 148); ctx.stroke()
    } else if (idx === 1) {
      ctx.beginPath(); ctx.arc(128, 96, 40, 0, Math.PI * 2); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(128, 96); ctx.lineTo(128, 66); ctx.moveTo(128, 96); ctx.lineTo(154, 104); ctx.stroke()
    } else {
      for (let b = 0; b < 4; b++) {
        const bx = 54 + b * 40
        const bh = aligned ? 70 : 28 + ((b * 23) % 52)
        ctx.fillStyle = accent
        ctx.fillRect(bx, 138 - bh, 24, bh)
      }
    }
    ctx.fillStyle = accent
    ctx.font = 'bold 16px monospace'
    ctx.fillText(`CAM 0${idx + 1} ${aligned ? 'SYNC' : 'DRIFT'}`, 20, 32)
  })
}

function getObservationBlueprintTex(): THREE.CanvasTexture {
  return getCachedTexture('obs_blueprint', 512, 320, (ctx, w, h) => {
    ctx.fillStyle = '#0e1d26'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = 'rgba(92, 182, 206, 0.2)'
    ctx.lineWidth = 1
    for (let x = 0; x <= w; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke()
    }
    for (let y = 0; y <= h; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke()
    }
    ctx.strokeStyle = '#7adce8'
    ctx.lineWidth = 4
    ctx.strokeRect(48, 36, w - 96, h - 72)
    // Partition guides A / B / C
    ctx.strokeStyle = '#f0b25a'
    ctx.lineWidth = 8
    ctx.beginPath(); ctx.moveTo(174, 118); ctx.lineTo(174, 212); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(338, 118); ctx.lineTo(338, 212); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(212, 92); ctx.lineTo(300, 92); ctx.stroke()
    ctx.fillStyle = '#c8f4ff'
    ctx.font = 'bold 20px monospace'
    ctx.textAlign = 'center'
    ctx.fillText('OBSERVATION WING — PARTITIONS A / B / C', w * 0.5, 24)
    ctx.fillStyle = '#ffd594'
    ctx.font = 'bold 22px monospace'
    ctx.fillText('A', 152, 170)
    ctx.fillText('B', 360, 170)
    ctx.fillText('C', 256, 72)
    ctx.fillStyle = '#7cf5e0'
    ctx.beginPath(); ctx.arc(w * 0.5, 165, 10, 0, Math.PI * 2); ctx.fill()
  })
}

function getPhotoFragmentTex(idx: number): THREE.CanvasTexture {
  return getCachedTexture(`photo_frag|${idx}`, 160, 224, (ctx, w, h) => {
    ctx.fillStyle = '#e7dbc4'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#9c7c58'
    ctx.fillRect(10, 10, w - 20, h - 38)
    // Warm sunlit sepia gradient across all 3 fragments
    const grad = ctx.createLinearGradient(0, 10, 0, h - 28)
    grad.addColorStop(0, '#d8b482')
    grad.addColorStop(0.6, '#9c734c')
    grad.addColorStop(1, '#5c4129')
    ctx.fillStyle = grad
    ctx.fillRect(10, 10, w - 20, h - 38)
    ctx.fillStyle = 'rgba(42, 28, 18, 0.72)'
    if (idx === 0) {
      // Left fragment: window & older brother shoulder
      ctx.fillStyle = 'rgba(255, 238, 198, 0.55)'
      ctx.fillRect(24, 24, 58, 92)
      ctx.fillStyle = 'rgba(42, 28, 18, 0.72)'
      ctx.beginPath(); ctx.arc(124, 108, 18, 0, Math.PI * 2); ctx.fill()
      ctx.fillRect(100, 128, 50, 58)
    } else if (idx === 1) {
      // Middle fragment: joined hands & dining table glow
      ctx.fillStyle = 'rgba(255, 226, 170, 0.45)'
      ctx.fillRect(10, 132, w - 20, 54)
      ctx.fillStyle = 'rgba(42, 28, 18, 0.72)'
      ctx.fillRect(10, 118, 44, 68)
      ctx.fillRect(106, 126, 44, 60)
      ctx.strokeStyle = 'rgba(255, 238, 196, 0.78)'
      ctx.lineWidth = 4
      ctx.beginPath(); ctx.moveTo(50, 148); ctx.lineTo(110, 148); ctx.stroke()
    } else {
      // Right fragment: younger brother & bedside lamp glow
      ctx.fillStyle = 'rgba(255, 230, 168, 0.6)'
      ctx.beginPath(); ctx.arc(118, 62, 22, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = 'rgba(42, 28, 18, 0.72)'
      ctx.beginPath(); ctx.arc(46, 122, 16, 0, Math.PI * 2); ctx.fill()
      ctx.fillRect(22, 140, 48, 46)
    }
    ctx.fillStyle = '#4a3a2a'
    ctx.font = 'bold 14px monospace'
    ctx.textAlign = 'center'
    ctx.fillText(`0${idx + 1}/03`, w * 0.5, h - 14)
  })
}

function getLockNotchLabelTex(index: number, isCenter: boolean): THREE.CanvasTexture {
  return getCachedTexture(`cw_notch|${index}|${isCenter ? 1 : 0}`, 128, 64, (ctx, w, h) => {
    ctx.fillStyle = isCenter ? '#11302c' : '#262b30'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = isCenter ? '#5ef0dc' : '#b88e52'
    ctx.lineWidth = 4
    ctx.strokeRect(3, 3, w - 6, h - 6)
    ctx.fillStyle = isCenter ? '#b8fff6' : '#e6cfa8'
    ctx.font = 'bold 28px monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(isCenter ? 'BAL' : `0${index + 1}`, w * 0.5, h * 0.5 + 1)
  })
}

// ============================================================================
// SHARED HELPER
// ============================================================================

export function InteractableBeacon({
  position,
  label,
  active = false,
  color = '#d99e4e',
}: {
  position: [number, number, number]
  label: string
  active?: boolean
  color?: string
}) {
  const ringRef = useRef<THREE.Mesh>(null)
  const badgeTex = useMemo(() => getBadgeTexture(label, color, active), [label, color, active])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (ringRef.current) {
      const s = 1 + 0.08 * Math.sin(t * 2.8)
      ringRef.current.scale.set(s, s, 1)
    }
  })

  const hex = active ? '#58f0dc' : color

  return (
    <group position={position}>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.09, 0.12, 28]} />
        <meshBasicMaterial color={hex} transparent opacity={active ? 0.8 : 0.48} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh>
        <octahedronGeometry args={[0.036, 0]} />
        <meshStandardMaterial
          color={hex}
          emissive={hex}
          emissiveIntensity={active ? 1.65 : 0.9}
          roughness={0.25}
          metalness={0.3}
        />
      </mesh>
      <sprite position={[0, 0.18, 0]} scale={[0.66, 0.124, 1]}>
        <spriteMaterial map={badgeTex} transparent depthTest={true} depthWrite={false} opacity={0.86} />
      </sprite>
    </group>
  )
}

// ============================================================================
// LEVEL 1: OPTICAL & SHADOW
// ============================================================================

export function ExaminationProjector({
  position,
  powered,
  beamTarget,
  beamColor = '#8ef4e6',
}: {
  position: [number, number, number]
  powered: boolean
  beamTarget?: [number, number, number]
  beamColor?: string
}) {
  const ledRef = useRef<THREE.MeshStandardMaterial>(null)
  const beamMatRef = useRef<THREE.MeshBasicMaterial>(null)
  const brushed = useMemo(() => getBrushedMetalTex('#707c86'), [])

  // Compute beam geometry relative to projector origin -> world beamTarget
  const beamSpec = useMemo(() => {
    if (!powered || !beamTarget) return null
    const lensLocal = new THREE.Vector3(0, 0.08, -0.28)
    const targetLocal = new THREE.Vector3(
      beamTarget[0] - position[0],
      beamTarget[1] - position[1],
      beamTarget[2] - position[2],
    )
    const dir = targetLocal.clone().sub(lensLocal)
    const len = dir.length()
    if (len < 0.05) return null
    const mid = lensLocal.clone().addScaledVector(dir, 0.5)
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
    return { mid, len, quat, lensLocal }
  }, [powered, beamTarget, position])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (ledRef.current) {
      ledRef.current.emissiveIntensity = powered ? 1.85 + 0.25 * Math.sin(t * 3.0) : 0.35
    }
    if (beamMatRef.current) {
      beamMatRef.current.opacity = 0.2 + 0.04 * Math.sin(t * 4.2)
    }
  })

  const showStand = position[1] > 0.35 && position[1] <= 2.4

  return (
    <group position={position}>
      {/* Grounded clinical tripod/column down to floor when elevated */}
      {showStand && (
        <group>
          <mesh position={[0, -position[1] * 0.5 - 0.05, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.042, 0.058, Math.max(0.1, position[1] - 0.1), 16]} />
            <meshStandardMaterial color="#2c353d" metalness={0.78} roughness={0.36} />
          </mesh>
          <mesh position={[0, -position[1] + 0.03, 0]} receiveShadow>
            <cylinderGeometry args={[0.28, 0.32, 0.06, 20]} />
            <meshStandardMaterial color="#1f252b" metalness={0.72} roughness={0.44} />
          </mesh>
          {[0, 1, 2, 3].map((i) => {
            const ang = i * (Math.PI / 2) + Math.PI / 4
            return (
              <mesh
                key={i}
                position={[Math.cos(ang) * 0.26, -position[1] + 0.03, Math.sin(ang) * 0.26]}
                castShadow
              >
                <sphereGeometry args={[0.032, 10, 8]} />
                <meshStandardMaterial color="#15191c" roughness={0.85} metalness={0.15} />
              </mesh>
            )
          })}
        </group>
      )}

      {/* Swivel yoke mount */}
      <mesh position={[0, -0.02, 0]} castShadow>
        <boxGeometry args={[0.36, 0.06, 0.16]} />
        <meshStandardMaterial color="#2c353d" metalness={0.74} roughness={0.42} />
      </mesh>
      {/* Main projector chassis */}
      <mesh position={[0, 0.09, 0.04]} castShadow receiveShadow>
        <boxGeometry args={[0.32, 0.21, 0.44]} />
        <meshStandardMaterial map={brushed} color="#c8d2d8" metalness={0.62} roughness={0.38} />
      </mesh>
      {/* Cooling louver ribs */}
      {[-0.08, -0.02, 0.04, 0.1, 0.16].map((lz, i) => (
        <mesh key={i} position={[0, 0.205, lz]} castShadow>
          <boxGeometry args={[0.28, 0.022, 0.022]} />
          <meshStandardMaterial color="#242c33" metalness={0.7} roughness={0.45} />
        </mesh>
      ))}
      {/* Lens barrel & brass focus ring */}
      <mesh position={[0, 0.08, -0.22]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.082, 0.094, 0.14, 24]} />
        <meshStandardMaterial color="#232a30" metalness={0.82} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.08, -0.25]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.086, 0.012, 10, 24]} />
        <meshStandardMaterial color="#b98e46" metalness={0.88} roughness={0.24} />
      </mesh>
      {/* Glowing optical lens */}
      <mesh position={[0, 0.08, -0.285]}>
        <sphereGeometry args={[0.068, 20, 14]} />
        <meshStandardMaterial
          color={powered ? beamColor : '#3a4952'}
          emissive={powered ? beamColor : '#10181e'}
          emissiveIntensity={powered ? 2.4 : 0.2}
          roughness={0.08}
          metalness={0.2}
        />
      </mesh>
      {/* Power LED */}
      <mesh position={[0.115, 0.15, -0.185]}>
        <sphereGeometry args={[0.016, 12, 10]} />
        <meshStandardMaterial
          ref={ledRef}
          color={powered ? '#5ef5df' : '#d6893c'}
          emissive={powered ? '#40e0ca' : '#8a4c14'}
          emissiveIntensity={powered ? 1.8 : 0.35}
          roughness={0.2}
        />
      </mesh>

      {powered && (
        <pointLight position={[0, 0.08, -0.42]} color={beamColor} distance={5.0} decay={2} intensity={2.4} />
      )}

      {/* Volumetric light beam toward beamTarget */}
      {beamSpec && (
        <group position={beamSpec.mid} quaternion={beamSpec.quat}>
          <mesh>
            <cylinderGeometry args={[0.055, 0.11, beamSpec.len, 16, 1, true]} />
            <meshBasicMaterial
              ref={beamMatRef}
              color={beamColor}
              transparent
              opacity={0.22}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh>
            <cylinderGeometry args={[0.018, 0.024, beamSpec.len, 12]} />
            <meshBasicMaterial
              color="#e6fffb"
              transparent
              opacity={0.55}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        </group>
      )}
    </group>
  )
}

export function PivotMirror({
  position,
  step,
  aligned,
  label,
}: {
  position: [number, number, number]
  step: number
  aligned: boolean
  label?: string
}) {
  const rotorRef = useRef<THREE.Group>(null)
  const ledRef = useRef<THREE.MeshStandardMaterial>(null)
  const normStep = ((Math.round(step) % 4) + 4) % 4
  const targetYaw = useRef(-normStep * (Math.PI / 2))
  const curYaw = useRef(-normStep * (Math.PI / 2))
  const prevStep = useRef(normStep)

  useEffect(() => {
    if (prevStep.current !== normStep) {
      const diff = (((normStep - prevStep.current) % 4) + 4) % 4
      targetYaw.current -= diff * (Math.PI / 2)
      prevStep.current = normStep
    }
  }, [normStep])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    curYaw.current = THREE.MathUtils.lerp(curYaw.current, targetYaw.current, 1 - Math.exp(-10 * dt))
    if (rotorRef.current) {
      rotorRef.current.rotation.y = curYaw.current
    }
    if (ledRef.current) {
      const pulse = aligned ? 0.92 + 0.08 * Math.sin(clock.getElapsedTime() * 2.5) : 0.65
      ledRef.current.emissiveIntensity = (aligned ? 2.0 : 0.75) * pulse
    }
  })

  const accent = aligned ? '#58f0dc' : '#d68d40'

  return (
    <group position={position}>
      {/* Grounded cast-steel base flange */}
      <mesh position={[0, 0.03, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[0.32, 0.36, 0.06, 24]} />
        <meshStandardMaterial color="#232a30" metalness={0.78} roughness={0.42} />
      </mesh>
      {/* Status ring around base */}
      <mesh position={[0, 0.064, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.29, 0.33, 32]} />
        <meshStandardMaterial
          ref={ledRef}
          color={accent}
          emissive={accent}
          emissiveIntensity={aligned ? 1.9 : 0.75}
          roughness={0.25}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* 4 cardinal detent ticks */}
      {[0, 1, 2, 3].map((d) => {
        const ang = -d * (Math.PI / 2)
        const isOn = normStep === d
        return (
          <mesh key={d} position={[Math.sin(ang) * 0.24, 0.072, -Math.cos(ang) * 0.24]}>
            <boxGeometry args={[0.045, 0.02, 0.045]} />
            <meshStandardMaterial
              color={isOn ? accent : '#566470'}
              emissive={isOn ? accent : '#000000'}
              emissiveIntensity={isOn ? 1.4 : 0}
              roughness={0.35}
            />
          </mesh>
        )
      })}
      {/* Fixed pedestal column */}
      <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.068, 0.092, 1.04, 18]} />
        <meshStandardMaterial color="#303a42" metalness={0.72} roughness={0.4} />
      </mesh>
      {/* Rotating yoke & mirror frame */}
      <group ref={rotorRef} position={[0, 1.12, 0]}>
        <mesh position={[0, -0.02, 0]} castShadow>
          <cylinderGeometry args={[0.11, 0.12, 0.09, 20]} />
          <meshStandardMaterial color="#b98e46" metalness={0.86} roughness={0.24} />
        </mesh>
        {/* U-yoke */}
        <mesh position={[0, 0.04, 0]} castShadow>
          <boxGeometry args={[0.78, 0.06, 0.1]} />
          <meshStandardMaterial color="#2a333b" metalness={0.78} roughness={0.36} />
        </mesh>
        {[-0.36, 0.36].map((ox, i) => (
          <mesh key={i} position={[ox, 0.44, 0]} castShadow>
            <boxGeometry args={[0.055, 0.84, 0.09]} />
            <meshStandardMaterial color="#2a333b" metalness={0.78} roughness={0.36} />
          </mesh>
        ))}
        {/* Mirror backing plate & angled reflective glass pane */}
        <group position={[0, 0.44, 0]}>
          <mesh position={[0, 0, 0.024]} castShadow receiveShadow>
            <boxGeometry args={[0.66, 0.82, 0.036]} />
            <meshStandardMaterial color="#1f252b" metalness={0.62} roughness={0.48} />
          </mesh>
          <mesh position={[0, 0, -0.002]}>
            <planeGeometry args={[0.6, 0.76]} />
            <meshStandardMaterial
              color={aligned ? '#e2fffb' : '#cad6de'}
              emissive={aligned ? '#4ce8d4' : '#000000'}
              emissiveIntensity={aligned ? 0.32 : 0}
              metalness={0.96}
              roughness={0.06}
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* Brass frame bezel top/bottom */}
          {[-0.41, 0.41].map((by, bi) => (
            <mesh key={bi} position={[0, by, 0]} castShadow>
              <boxGeometry args={[0.68, 0.032, 0.06]} />
              <meshStandardMaterial color="#a98140" metalness={0.85} roughness={0.28} />
            </mesh>
          ))}
          {/* High-contrast directional arrow pointing mirror normal (-Z) */}
          <mesh position={[0, 0.48, -0.06]} rotation={[-Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.072, 0.16, 4]} />
            <meshStandardMaterial
              color={accent}
              emissive={accent}
              emissiveIntensity={aligned ? 1.7 : 0.8}
              roughness={0.28}
              metalness={0.45}
            />
          </mesh>
        </group>
      </group>
      {aligned && (
        <pointLight position={[0, 1.5, 0]} color="#6cf7e4" distance={3.2} decay={2} intensity={1.8} />
      )}
      {label && <InteractableBeacon position={[0, 2.22, 0]} label={label} active={aligned} color="#d68d40" />}
    </group>
  )
}

export function EchoShadowGate({
  position,
  active,
  label,
  order,
}: {
  position: [number, number, number]
  active: boolean
  label?: string
  order?: number
}) {
  const beamRef = useRef<THREE.MeshBasicMaterial>(null)
  const emitterRef = useRef<THREE.MeshStandardMaterial>(null)

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (beamRef.current) {
      beamRef.current.opacity = active ? 0.34 + 0.08 * Math.sin(t * 3.5) : 0.14 + 0.04 * Math.sin(t * 2.0)
    }
    if (emitterRef.current) {
      emitterRef.current.emissiveIntensity = active ? 2.2 : 0.85
    }
  })

  const accent = active ? '#58f2dc' : '#c98e46'
  const roman = order === 0 ? 'I' : order === 1 ? 'II' : order === 2 ? 'III' : undefined

  return (
    <group position={position}>
      {/* Flush floor optical threshold bar (NOT a pressure plate) */}
      <mesh position={[0, 0.016, 0]} receiveShadow>
        <boxGeometry args={[1.48, 0.032, 0.14]} />
        <meshStandardMaterial color="#242c33" metalness={0.78} roughness={0.38} />
      </mesh>
      <mesh position={[0, 0.035, 0]}>
        <boxGeometry args={[1.28, 0.008, 0.042]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={active ? 1.8 : 0.55} roughness={0.25} />
      </mesh>
      {/* Twin slender vertical optical sensor bollards */}
      {[-0.68, 0.68].map((px, i) => (
        <group key={i} position={[px, 0, 0]}>
          <mesh position={[0, 0.92, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.095, 1.84, 0.11]} />
            <meshStandardMaterial color="#2b343d" metalness={0.78} roughness={0.36} />
          </mesh>
          <mesh position={[0, 1.86, 0]} castShadow>
            <boxGeometry args={[0.125, 0.045, 0.13]} />
            <meshStandardMaterial color="#1f252c" metalness={0.82} roughness={0.3} />
          </mesh>
          {/* Vertical inward-facing sensor lens strip */}
          <mesh position={[i === 0 ? 0.052 : -0.052, 0.94, 0]}>
            <boxGeometry args={[0.012, 1.56, 0.032]} />
            <meshStandardMaterial
              ref={i === 0 ? emitterRef : undefined}
              color={accent}
              emissive={accent}
              emissiveIntensity={active ? 2.1 : 0.85}
              roughness={0.18}
            />
          </mesh>
        </group>
      ))}
      {/* Subtle vertical glowing optical beam curtain */}
      <mesh position={[0, 0.94, 0]}>
        <planeGeometry args={[1.28, 1.62]} />
        <meshBasicMaterial
          ref={beamRef}
          color={accent}
          transparent
          opacity={active ? 0.34 : 0.14}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      {active && (
        <pointLight position={[0, 1.1, 0]} color="#6cf7e4" distance={3.4} decay={2} intensity={1.9} />
      )}
      {(label || roman) && (
        <InteractableBeacon
          position={[0, 2.16, 0]}
          label={roman ? `${roman} · ${label ?? 'GATE'}` : (label ?? 'GATE')}
          active={active}
          color="#c98e46"
        />
      )}
    </group>
  )
}

export function MemoryProjectionReceiver({
  position,
  beamAligned,
  progress,
  shutterAligned,
  revealedText,
}: {
  position: [number, number, number]
  beamAligned: boolean
  progress: number
  shutterAligned: boolean
  revealedText?: string
}) {
  const screenTex = useMemo(
    () => getProjectionScreenTex(beamAligned, progress, shutterAligned, revealedText),
    [beamAligned, progress, shutterAligned, revealedText],
  )
  const solved = beamAligned && shutterAligned && progress >= 3

  return (
    <group position={position}>
      {/* Outer anodized frame housing */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[3.02, 1.98, 0.12]} />
        <meshStandardMaterial color="#1f262c" metalness={0.72} roughness={0.44} />
      </mesh>
      {/* Top optical hood visor */}
      <mesh position={[0, 1.0, 0.16]} rotation={[0.18, 0, 0]} castShadow>
        <boxGeometry args={[3.08, 0.04, 0.34]} />
        <meshStandardMaterial color="#2a333b" metalness={0.74} roughness={0.4} />
      </mesh>
      {/* Projection canvas display */}
      <mesh position={[0, 0, 0.068]}>
        <planeGeometry args={[2.8, 1.75]} />
        <meshStandardMaterial
          map={screenTex}
          emissiveMap={screenTex}
          emissive="#ffffff"
          emissiveIntensity={solved ? 1.05 : beamAligned ? 0.78 : 0.42}
          roughness={0.62}
          metalness={0.05}
        />
      </mesh>
      {/* Bottom 3-pip progress rail */}
      {[0, 1, 2].map((i) => {
        const lit = i < Math.round(progress)
        return (
          <mesh key={i} position={[(i - 1) * 0.48, -0.94, 0.072]}>
            <boxGeometry args={[0.26, 0.036, 0.025]} />
            <meshStandardMaterial
              color={lit ? '#72f7e4' : '#3a4650'}
              emissive={lit ? '#3ed4c0' : '#000000'}
              emissiveIntensity={lit ? 1.8 : 0}
              roughness={0.3}
            />
          </mesh>
        )
      })}
      {(beamAligned || solved) && (
        <pointLight
          position={[0, 0, 0.65]}
          color={solved ? '#88fff0' : '#9ad0d8'}
          distance={5.5}
          decay={2}
          intensity={solved ? 2.6 : 1.15}
        />
      )}
    </group>
  )
}

export function ProjectionShutter({
  position,
  step,
  aligned,
  label,
}: {
  position: [number, number, number]
  step: number
  aligned: boolean
  label?: string
}) {
  const wheelRef = useRef<THREE.Group>(null)
  const normStep = ((Math.round(step) % 4) + 4) % 4
  const targetRot = useRef(-normStep * (Math.PI / 2))
  const curRot = useRef(-normStep * (Math.PI / 2))
  const prevStep = useRef(normStep)

  useEffect(() => {
    if (prevStep.current !== normStep) {
      const diff = (((normStep - prevStep.current) % 4) + 4) % 4
      targetRot.current -= diff * (Math.PI / 2)
      prevStep.current = normStep
    }
  }, [normStep])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    curRot.current = THREE.MathUtils.lerp(curRot.current, targetRot.current, 1 - Math.exp(-11 * dt))
    if (wheelRef.current) wheelRef.current.rotation.z = curRot.current
  })

  const accent = aligned ? '#58f0dc' : '#e09a4a'

  return (
    <group position={position}>
      {/* Grounded steel column pedestal */}
      <mesh position={[0, 0.025, 0]} receiveShadow>
        <cylinderGeometry args={[0.26, 0.3, 0.05, 20]} />
        <meshStandardMaterial color="#1f252b" metalness={0.78} roughness={0.42} />
      </mesh>
      <mesh position={[0, 0.62, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.064, 0.082, 1.18, 16]} />
        <meshStandardMaterial color="#2f3942" metalness={0.72} roughness={0.4} />
      </mesh>
      {/* Outer cast shutter frame ring */}
      <group position={[0, 1.38, 0]}>
        <mesh castShadow>
          <torusGeometry args={[0.38, 0.036, 12, 32]} />
          <meshStandardMaterial color="#232a30" metalness={0.8} roughness={0.35} />
        </mesh>
        {/* 4 cardinal detent LEDs */}
        {[0, 1, 2, 3].map((d) => {
          const ang = Math.PI / 2 - d * (Math.PI / 2)
          const isOn = normStep === d
          return (
            <mesh key={d} position={[Math.cos(ang) * 0.44, Math.sin(ang) * 0.44, 0.02]}>
              <sphereGeometry args={[0.024, 12, 10]} />
              <meshStandardMaterial
                color={isOn ? accent : '#445058'}
                emissive={isOn ? accent : '#000000'}
                emissiveIntensity={isOn ? 2.0 : 0}
                roughness={0.2}
              />
            </mesh>
          )
        })}
        {/* Rotating slotted shutter wheel (4 brass baffles leaving a clear vertical aperture slit at step 0) */}
        <group ref={wheelRef}>
          {[-0.2, 0.2].map((ox, i) => (
            <mesh key={i} position={[ox, 0, 0]} castShadow>
              <boxGeometry args={[0.26, 0.68, 0.026]} />
              <meshStandardMaterial color="#3c464e" metalness={0.76} roughness={0.38} />
            </mesh>
          ))}
          {[-0.31, 0.31].map((oy, i) => (
            <mesh key={`tb-${i}`} position={[0, oy, 0]} castShadow>
              <boxGeometry args={[0.22, 0.08, 0.032]} />
              <meshStandardMaterial color="#b48a44" metalness={0.84} roughness={0.28} />
            </mesh>
          ))}
          {/* Illuminated slit edge guides */}
          {[-0.072, 0.072].map((sx, i) => (
            <mesh key={`sl-${i}`} position={[sx, 0, 0.018]}>
              <boxGeometry args={[0.016, 0.56, 0.014]} />
              <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={aligned ? 1.8 : 0.65} />
            </mesh>
          ))}
        </group>
      </group>
      {aligned && (
        <pointLight position={[0, 1.38, 0.25]} color="#6cf7e4" distance={3.0} decay={2} intensity={1.7} />
      )}
      {label && <InteractableBeacon position={[0, 2.05, 0]} label={label} active={aligned} color="#e09a4a" />}
    </group>
  )
}

// ============================================================================
// LEVEL 2: CORRIDOR & INTERACTIONS
// ============================================================================

export function FuseRoutingPanel({
  position,
  rotation = [0, 0, 0],
  solved,
  label,
}: {
  position: [number, number, number]
  rotation?: [number, number, number]
  solved: boolean
  label?: string
}) {
  const tex = useMemo(() => getFusePanelTex(solved), [solved])
  const needleRef = useRef<THREE.Group>(null)

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    if (needleRef.current) {
      const target = solved ? -0.58 : 0.65
      needleRef.current.rotation.z = THREE.MathUtils.lerp(needleRef.current.rotation.z, target, 1 - Math.exp(-8 * dt))
    }
  })

  return (
    <group position={position} rotation={rotation}>
      {/* Steel enclosure box */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.92, 1.24, 0.16]} />
        <meshStandardMaterial color="#343d45" metalness={0.72} roughness={0.44} />
      </mesh>
      {/* Top & bottom conduit pipes */}
      {[-0.24, 0.24].map((cx, i) => (
        <group key={i}>
          <mesh position={[cx, 0.86, -0.02]}>
            <cylinderGeometry args={[0.028, 0.028, 0.56, 12]} />
            <meshStandardMaterial color="#48535c" metalness={0.82} roughness={0.34} />
          </mesh>
          <mesh position={[cx, -0.86, -0.02]}>
            <cylinderGeometry args={[0.028, 0.028, 0.56, 12]} />
            <meshStandardMaterial color="#48535c" metalness={0.82} roughness={0.34} />
          </mesh>
        </group>
      ))}
      {/* Inner recessed fuse schematic display */}
      <mesh position={[0, -0.06, 0.085]}>
        <planeGeometry args={[0.76, 0.94]} />
        <meshStandardMaterial
          map={tex}
          emissiveMap={tex}
          emissive="#ffffff"
          emissiveIntensity={solved ? 0.6 : 0.35}
          roughness={0.42}
        />
      </mesh>
      {/* 3 physical cartridge fuses */}
      {[0.18, -0.06, -0.3].map((fy, i) => (
        <group key={i} position={[0, fy, 0.1]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.026, 0.026, 0.34, 14]} />
            <meshStandardMaterial
              color={solved ? '#8af7e8' : i === 1 ? '#5e4632' : '#cad6de'}
              emissive={solved ? '#3bd4bf' : '#000000'}
              emissiveIntensity={solved ? 0.9 : 0}
              roughness={0.2}
              metalness={0.25}
            />
          </mesh>
          {[-0.17, 0.17].map((capX, ci) => (
            <mesh key={ci} position={[capX, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.03, 0.03, 0.055, 12]} />
              <meshStandardMaterial color="#b98e46" metalness={0.86} roughness={0.25} />
            </mesh>
          ))}
        </group>
      ))}
      {/* Analog top meter needle */}
      <mesh position={[0, 0.49, 0.086]}>
        <planeGeometry args={[0.38, 0.16]} />
        <meshStandardMaterial color="#e8e2d2" roughness={0.5} />
      </mesh>
      <group ref={needleRef} position={[0, 0.425, 0.092]}>
        <mesh position={[0, 0.055, 0]}>
          <boxGeometry args={[0.01, 0.11, 0.008]} />
          <meshStandardMaterial color="#b63a2c" roughness={0.4} />
        </mesh>
      </group>
      <pointLight
        position={[0, 0.1, 0.38]}
        color={solved ? '#66f2dc' : '#e89e48'}
        distance={2.8}
        decay={2}
        intensity={solved ? 1.8 : 0.9}
      />
      {label && <InteractableBeacon position={[0, 0.88, 0.16]} label={label} active={solved} color="#e0a24a" />}
    </group>
  )
}

export function SpringLoadedDoor({
  position,
  openAmount,
  label,
}: {
  position: [number, number, number]
  openAmount: number
  label?: string
}) {
  const leftRef = useRef<THREE.Group>(null)
  const rightRef = useRef<THREE.Group>(null)
  const curOpen = useRef(0)

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const clamped = Math.max(0, Math.min(1, openAmount))
    curOpen.current = THREE.MathUtils.lerp(curOpen.current, clamped, 1 - Math.exp(-9 * dt))
    const ang = curOpen.current * 1.48
    if (leftRef.current) leftRef.current.rotation.y = ang
    if (rightRef.current) rightRef.current.rotation.y = -ang
  })

  const open = openAmount > 0.65
  const ledColor = open ? '#58f0dc' : '#e08b3c'

  return (
    <group position={position}>
      {/* Heavy overhead door header & transom */}
      <mesh position={[0, 3.24, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.86, 0.24, 0.34]} />
        <meshStandardMaterial color="#2a333b" metalness={0.74} roughness={0.42} />
      </mesh>
      {/* Side jamb posts */}
      {[-1.34, 1.34].map((jx, i) => (
        <mesh key={i} position={[jx, 1.6, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.16, 3.2, 0.32]} />
          <meshStandardMaterial color="#2a333b" metalness={0.74} roughness={0.42} />
        </mesh>
      ))}
      {/* Status LED bar above center seam */}
      <mesh position={[0, 3.24, 0.18]}>
        <boxGeometry args={[0.62, 0.075, 0.03]} />
        <meshStandardMaterial color={ledColor} emissive={ledColor} emissiveIntensity={open ? 2.1 : 1.25} roughness={0.22} />
      </mesh>
      <mesh position={[0, 3.24, -0.18]}>
        <boxGeometry args={[0.62, 0.075, 0.03]} />
        <meshStandardMaterial color={ledColor} emissive={ledColor} emissiveIntensity={open ? 2.1 : 1.25} roughness={0.22} />
      </mesh>
      {/* Double spring-loaded door leaves hinged at ±1.26 */}
      {[
        { ref: leftRef, hx: -1.26, lx: 0.62 },
        { ref: rightRef, hx: 1.26, lx: -0.62 },
      ].map((leaf, i) => (
        <group key={i} ref={leaf.ref} position={[leaf.hx, 0, 0]}>
          {/* Steel door leaf */}
          <mesh position={[leaf.lx, 1.56, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.24, 3.12, 0.1]} />
            <meshStandardMaterial color="#4a5862" metalness={0.48} roughness={0.5} />
          </mesh>
          {/* Kick plate */}
          <mesh position={[leaf.lx, 0.24, 0]}>
            <boxGeometry args={[1.18, 0.44, 0.116]} />
            <meshStandardMaterial color="#6e7982" metalness={0.82} roughness={0.32} />
          </mesh>
          {/* Wired observation glass window */}
          <mesh position={[leaf.lx, 1.78, 0]}>
            <boxGeometry args={[0.42, 0.88, 0.118]} />
            <meshStandardMaterial color="#7da2b0" metalness={0.25} roughness={0.14} transparent opacity={0.48} />
          </mesh>
          {/* Stainless push bar */}
          <mesh position={[leaf.lx, 1.02, 0.095]} castShadow>
            <boxGeometry args={[0.88, 0.055, 0.06]} />
            <meshStandardMaterial color="#b4bec4" metalness={0.86} roughness={0.24} />
          </mesh>
          {/* Overhead hydraulic spring closer arm */}
          <mesh position={[leaf.lx * 0.42, 2.98, 0.1]} rotation={[0, 0, i === 0 ? -0.18 : 0.18]} castShadow>
            <boxGeometry args={[0.56, 0.042, 0.042]} />
            <meshStandardMaterial color="#23292f" metalness={0.84} roughness={0.32} />
          </mesh>
        </group>
      ))}
      <pointLight position={[0, 2.8, 0.45]} color={ledColor} distance={3.5} decay={2} intensity={open ? 1.5 : 0.9} />
      {label && <InteractableBeacon position={[0, 3.68, 0.1]} label={label} active={open} color="#e08b3c" />}
    </group>
  )
}

export function EchoDoorRelease({
  position,
  rotation = [0, 0, 0],
  held,
  powered,
  label,
}: {
  position: [number, number, number]
  rotation?: [number, number, number]
  held: boolean
  powered: boolean
  label?: string
}) {
  const barRef = useRef<THREE.Mesh>(null)
  const glowRef = useRef<THREE.MeshStandardMaterial>(null)

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    if (barRef.current) {
      barRef.current.position.z = THREE.MathUtils.lerp(barRef.current.position.z, held ? 0.055 : 0.11, 1 - Math.exp(-16 * dt))
    }
    if (glowRef.current) {
      const pulse = held ? 2.2 + 0.3 * Math.sin(clock.getElapsedTime() * 8) : powered ? 1.05 : 0.25
      glowRef.current.emissiveIntensity = pulse
    }
  })

  const accent = !powered ? '#5a6670' : held ? '#5ef5df' : '#e09e4a'

  return (
    <group position={position} rotation={rotation}>
      {/* Housing backplate */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.38, 0.46, 0.09]} />
        <meshStandardMaterial color="#2a333b" metalness={0.76} roughness={0.38} />
      </mesh>
      {/* Glowing hold ring */}
      <mesh position={[0, 0.02, 0.049]}>
        <torusGeometry args={[0.14, 0.015, 10, 28]} />
        <meshStandardMaterial ref={glowRef} color={accent} emissive={accent} emissiveIntensity={1.0} roughness={0.22} />
      </mesh>
      {/* Spring-actuated push bar */}
      <mesh ref={barRef} position={[0, 0.02, 0.11]} castShadow>
        <boxGeometry args={[0.24, 0.085, 0.05]} />
        <meshStandardMaterial
          color={held ? '#8afff0' : powered ? '#c8d2d8' : '#5e666c'}
          emissive={held ? '#3bd6c2' : '#000000'}
          emissiveIntensity={held ? 0.9 : 0}
          metalness={0.7}
          roughness={0.3}
        />
      </mesh>
      {/* Status LED */}
      <mesh position={[0, 0.175, 0.052]}>
        <sphereGeometry args={[0.022, 12, 10]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={powered ? 1.8 : 0.2} roughness={0.2} />
      </mesh>
      {powered && (
        <pointLight position={[0, 0.02, 0.35]} color={accent} distance={2.6} decay={2} intensity={held ? 2.1 : 0.85} />
      )}
      {label && <InteractableBeacon position={[0, 0.52, 0.08]} label={label} active={held} color={powered ? '#e09e4a' : '#7b8790'} />}
    </group>
  )
}

export function RollingSupplyTrolley({
  position,
  yaw,
  docked,
  carried = false,
  label,
}: {
  position: [number, number, number]
  yaw: number
  docked: boolean
  carried?: boolean
  label?: string
}) {
  const wheelRefs = useRef<(THREE.Mesh | null)[]>([])
  const bodyRef = useRef<THREE.Group>(null)
  const prevPos = useRef<[number, number]>([position[0], position[2]])
  const wheelAngle = useRef(0)
  const steel = useMemo(() => getBrushedMetalTex('#b8c2c8'), [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const dx = position[0] - prevPos.current[0]
    const dz = position[2] - prevPos.current[1]
    prevPos.current = [position[0], position[2]]
    const dist = Math.hypot(dx, dz)
    if (dist > 0.0005 && dist < 1.0) {
      wheelAngle.current += dist / 0.075
      for (const w of wheelRefs.current) {
        if (w) w.rotation.x = wheelAngle.current
      }
    }
    if (bodyRef.current) {
      bodyRef.current.position.y = THREE.MathUtils.lerp(bodyRef.current.position.y, carried ? 0.06 : 0, 1 - Math.exp(-12 * dt))
    }
  })

  const accent = docked ? '#58f0dc' : carried ? '#92daf0' : '#d89c4a'

  return (
    <group position={position} rotation={[0, yaw, 0]}>
      <group ref={bodyRef}>
        {/* 4 Swivel caster forks & rotating rubber wheels */}
        {[
          [-0.31, -0.44],
          [0.31, -0.44],
          [-0.31, 0.44],
          [0.31, 0.44],
        ].map(([wx, wz], i) => (
          <group key={i} position={[wx, 0.075, wz]}>
            <mesh
              ref={(el) => { wheelRefs.current[i] = el }}
              rotation={[0, 0, Math.PI / 2]}
              castShadow
            >
              <cylinderGeometry args={[0.075, 0.075, 0.036, 16]} />
              <meshStandardMaterial color="#181c20" roughness={0.86} metalness={0.18} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.036, 0.036, 0.044, 12]} />
              <meshStandardMaterial color="#9aa4ac" metalness={0.86} roughness={0.28} />
            </mesh>
            <mesh position={[0, 0.075, 0]}>
              <boxGeometry args={[0.038, 0.095, 0.038]} />
              <meshStandardMaterial color="#707a82" metalness={0.82} roughness={0.32} />
            </mesh>
          </group>
        ))}

        {/* 4 Tubular stainless legs */}
        {[
          [-0.34, -0.48],
          [0.34, -0.48],
          [-0.34, 0.48],
          [0.34, 0.48],
        ].map(([lx, lz], i) => (
          <mesh key={i} position={[lx, 0.56, lz]} castShadow>
            <cylinderGeometry args={[0.018, 0.018, 0.84, 12]} />
            <meshStandardMaterial color="#aeb8be" metalness={0.88} roughness={0.24} />
          </mesh>
        ))}

        {/* Lower & upper stainless steel shelves */}
        {[0.24, 0.86].map((sy, si) => (
          <group key={si} position={[0, sy, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[0.74, 0.038, 1.04]} />
              <meshStandardMaterial map={steel} color="#cfd8de" metalness={0.8} roughness={0.26} />
            </mesh>
            {/* Raised lip rim */}
            <mesh position={[0, 0.04, -0.51]}><boxGeometry args={[0.76, 0.05, 0.022]} /><meshStandardMaterial color="#8d98a0" metalness={0.85} roughness={0.28} /></mesh>
            <mesh position={[0, 0.04, 0.51]}><boxGeometry args={[0.76, 0.05, 0.022]} /><meshStandardMaterial color="#8d98a0" metalness={0.85} roughness={0.28} /></mesh>
            <mesh position={[-0.365, 0.04, 0]}><boxGeometry args={[0.022, 0.05, 1.04]} /><meshStandardMaterial color="#8d98a0" metalness={0.85} roughness={0.28} /></mesh>
            <mesh position={[0.365, 0.04, 0]}><boxGeometry args={[0.022, 0.05, 1.04]} /><meshStandardMaterial color="#8d98a0" metalness={0.85} roughness={0.28} /></mesh>
          </group>
        ))}

        {/* Push handle bar on rear (+Z) */}
        <mesh position={[0, 0.99, 0.55]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.018, 0.018, 0.72, 14]} />
          <meshStandardMaterial color="#252c32" roughness={0.62} metalness={0.35} />
        </mesh>
        {[-0.34, 0.34].map((hx, i) => (
          <mesh key={i} position={[hx, 0.93, 0.515]} rotation={[0.5, 0, 0]}>
            <cylinderGeometry args={[0.016, 0.016, 0.14, 10]} />
            <meshStandardMaterial color="#aeb8be" metalness={0.86} roughness={0.26} />
          </mesh>
        ))}

        {/* Medical cargo props: stainless tray, amber jars, sealed kit box, folded linen */}
        <mesh position={[-0.12, 0.905, -0.18]} castShadow>
          <boxGeometry args={[0.36, 0.055, 0.44]} />
          <meshStandardMaterial color="#c4ced4" metalness={0.88} roughness={0.2} />
        </mesh>
        <mesh position={[0.18, 0.985, 0.22]} castShadow>
          <boxGeometry args={[0.26, 0.21, 0.32]} />
          <meshStandardMaterial color="#d2d8d2" roughness={0.6} metalness={0.1} />
        </mesh>
        <mesh position={[0.18, 1.095, 0.22]}>
          <boxGeometry args={[0.08, 0.012, 0.18]} />
          <meshStandardMaterial color="#b43e32" roughness={0.5} />
        </mesh>
        {[-0.22, -0.08].map((jz, ji) => (
          <mesh key={ji} position={[0.16, 0.945, jz]} castShadow>
            <cylinderGeometry args={[0.044, 0.044, 0.14, 14]} />
            <meshStandardMaterial color="#9c6228" roughness={0.18} metalness={0.1} transparent opacity={0.82} />
          </mesh>
        ))}
        {/* Lower shelf linen & heavy medical case */}
        <mesh position={[0, 0.36, 0.16]} castShadow>
          <boxGeometry args={[0.52, 0.2, 0.48]} />
          <meshStandardMaterial color="#465864" roughness={0.68} metalness={0.22} />
        </mesh>
        <mesh position={[0, 0.31, -0.26]} castShadow>
          <boxGeometry args={[0.48, 0.12, 0.28]} />
          <meshStandardMaterial color="#c8c6bc" roughness={0.92} metalness={0.02} />
        </mesh>

        {/* Status lock strip along front bumper */}
        <mesh position={[0, 0.24, -0.535]}>
          <boxGeometry args={[0.52, 0.032, 0.022]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={docked ? 2.0 : 0.75} roughness={0.25} />
        </mesh>
      </group>
      {docked && <pointLight position={[0, 0.7, 0]} color="#6cf7e4" distance={3.2} decay={2} intensity={1.8} />}
      {label && <InteractableBeacon position={[0, 1.38, 0]} label={label} active={docked} color="#d89c4a" />}
    </group>
  )
}

export function TransferDock({
  position,
  active,
  label,
}: {
  position: [number, number, number]
  active: boolean
  label?: string
}) {
  const tex = useMemo(() => getDockTexture(label ?? 'DOCK', active), [label, active])
  const borderColor = active ? '#58f0dc' : '#d89c4a'

  return (
    <group position={position}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} receiveShadow>
        <planeGeometry args={[1.38, 1.72]} />
        <meshStandardMaterial map={tex} transparent opacity={active ? 0.96 : 0.8} depthWrite={false} roughness={0.8} />
      </mesh>
      {[
        [0, -0.84, 1.36, 0.045],
        [0, 0.84, 1.36, 0.045],
        [-0.68, 0, 0.045, 1.72],
        [0.68, 0, 0.045, 1.72],
      ].map(([x, z, w, d], i) => (
        <mesh key={i} position={[x, 0.018, z]}>
          <boxGeometry args={[w, 0.02, d]} />
          <meshStandardMaterial color={borderColor} emissive={borderColor} emissiveIntensity={active ? 1.7 : 0.5} />
        </mesh>
      ))}
      {active && <pointLight position={[0, 0.45, 0]} color="#64f2de" distance={3.0} decay={2} intensity={1.8} />}
    </group>
  )
}

// ============================================================================
// LEVEL 3: SERVICE SPINE & LIFT
// ============================================================================

export function LiftPlatform({
  position,
  heightOffset,
  balanced,
  chainsTight,
}: {
  position: [number, number, number]
  heightOffset: number
  balanced: boolean
  chainsTight: boolean
}) {
  const groupRef = useRef<THREE.Group>(null)
  const chainLRef = useRef<THREE.Mesh>(null)
  const chainRRef = useRef<THREE.Mesh>(null)
  const curY = useRef(position[1] + heightOffset)
  const deckTex = useMemo(() => getDiamondPlateTex('#3d464f'), [])
  const stripeTex = useMemo(() => getHazardStripeTex(), [])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    curY.current = THREE.MathUtils.lerp(curY.current, position[1] + heightOffset, 1 - Math.exp(-5.5 * dt))
    if (groupRef.current) {
      groupRef.current.position.y = curY.current
    }
    const vib = chainsTight ? Math.sin(clock.getElapsedTime() * 22) * 0.004 : Math.sin(clock.getElapsedTime() * 1.4) * 0.05
    if (chainLRef.current) chainLRef.current.position.x = -1.86 + vib
    if (chainRRef.current) chainRRef.current.position.x = 1.86 - vib
  })

  const accent = balanced ? '#58f0dc' : chainsTight ? '#e0a24a' : '#8a6242'

  return (
    <group position={[position[0], 0, position[2]]}>
      {/* Moving steel deck platform */}
      <group ref={groupRef} position={[0, position[1] + heightOffset, 0]}>
        <mesh position={[0, -0.09, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.02, 0.18, 4.02]} />
          <meshStandardMaterial map={deckTex} metalness={0.68} roughness={0.44} />
        </mesh>
        {/* Hazard striped perimeter skirt */}
        {[
          [0, -0.1, 2.02, 4.06, 0.16, 0.04],
          [0, -0.1, -2.02, 4.06, 0.16, 0.04],
          [-2.02, -0.1, 0, 0.04, 0.16, 4.06],
          [2.02, -0.1, 0, 0.04, 0.16, 4.06],
        ].map(([x, y, z, w, h, d], i) => (
          <mesh key={i} position={[x, y, z]}>
            <boxGeometry args={[w, h, d]} />
            <meshStandardMaterial map={stripeTex} roughness={0.65} metalness={0.18} />
          </mesh>
        ))}
        {/* 4 corner guardrail posts + side steel safety rails */}
        {[
          [-1.88, -1.88],
          [1.88, -1.88],
          [-1.88, 1.88],
          [1.88, 1.88],
        ].map(([px, pz], i) => (
          <mesh key={i} position={[px, 0.56, pz]} castShadow>
            <boxGeometry args={[0.08, 1.12, 0.08]} />
            <meshStandardMaterial color="#b48c3a" metalness={0.42} roughness={0.5} />
          </mesh>
        ))}
        {[-1.88, 1.88].map((rx, i) => (
          <group key={i}>
            <mesh position={[rx, 1.06, 0]} castShadow><boxGeometry args={[0.06, 0.06, 3.8]} /><meshStandardMaterial color="#c49a3e" metalness={0.4} roughness={0.48} /></mesh>
            <mesh position={[rx, 0.56, 0]} castShadow><boxGeometry args={[0.045, 0.045, 3.8]} /><meshStandardMaterial color="#8f7032" metalness={0.45} roughness={0.52} /></mesh>
            {/* Vertical hoist anchor lug */}
            <mesh position={[rx, 0.25, 0]} castShadow>
              <boxGeometry args={[0.18, 0.36, 0.24]} />
              <meshStandardMaterial color="#252c32" metalness={0.82} roughness={0.34} />
            </mesh>
            {/* Status beacon LED */}
            <mesh position={[rx, 1.14, 0]}>
              <sphereGeometry args={[0.055, 12, 10]} />
              <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={balanced ? 2.1 : 1.0} roughness={0.2} />
            </mesh>
          </group>
        ))}
        {/* Two vertical tension chains rising toward ceiling hoist sheaves */}
        <mesh ref={chainLRef} position={[-1.86, 3.8, 0]} castShadow>
          <cylinderGeometry args={[0.042, 0.042, 7.4, 8]} />
          <meshStandardMaterial color={chainsTight ? '#86949e' : '#585c60'} metalness={0.88} roughness={0.36} />
        </mesh>
        <mesh ref={chainRRef} position={[1.86, 3.8, 0]} castShadow>
          <cylinderGeometry args={[0.042, 0.042, 7.4, 8]} />
          <meshStandardMaterial color={chainsTight ? '#86949e' : '#585c60'} metalness={0.88} roughness={0.36} />
        </mesh>
        <pointLight position={[0, 0.75, 0]} color={accent} distance={4.5} decay={2} intensity={balanced ? 2.0 : 0.9} />
      </group>
    </group>
  )
}

export function WinchController({
  position,
  side,
  brakeReleased,
  active,
  label,
}: {
  position: [number, number, number]
  side: 'west' | 'east'
  brakeReleased: boolean
  active: boolean
  label?: string
}) {
  const wheelRef = useRef<THREE.Group>(null)
  const leverRef = useRef<THREE.Group>(null)
  const needleRef = useRef<THREE.Group>(null)
  const dialTex = useMemo(() => getDialGaugeTex('TON', active ? '#58f0dc' : '#d89c4a'), [active])
  const dir = side === 'west' ? 1 : -1

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    if (wheelRef.current && active) {
      wheelRef.current.rotation.x += dt * 2.2 * dir
    }
    if (leverRef.current) {
      leverRef.current.rotation.z = THREE.MathUtils.lerp(
        leverRef.current.rotation.z,
        brakeReleased ? -0.58 * dir : 0.42 * dir,
        1 - Math.exp(-10 * dt),
      )
    }
    if (needleRef.current) {
      needleRef.current.rotation.z = THREE.MathUtils.lerp(
        needleRef.current.rotation.z,
        active ? -0.9 : brakeReleased ? -0.2 : 0.7,
        1 - Math.exp(-7 * dt),
      )
    }
  })

  const accent = active ? '#58f0dc' : brakeReleased ? '#e5b054' : '#c96846'

  return (
    <group position={position}>
      {/* Grounded cast-iron plinth */}
      <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.72, 0.96, 0.92]} />
        <meshStandardMaterial color="#2b333a" metalness={0.72} roughness={0.48} />
      </mesh>
      {/* Heavy flanged floor base */}
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <boxGeometry args={[0.92, 0.08, 1.12]} />
        <meshStandardMaterial color="#1f252a" metalness={0.78} roughness={0.46} />
      </mesh>
      {/* Chain drum housing */}
      <mesh position={[-0.14 * dir, 0.88, -0.05]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.24, 0.24, 0.56, 20]} />
        <meshStandardMaterial color="#3c464e" metalness={0.82} roughness={0.34} />
      </mesh>
      {/* Spoked handwheel facing inward toward lift */}
      <group ref={wheelRef} position={[0.42 * dir, 0.88, 0]} rotation={[0, 0, Math.PI / 2]}>
        <mesh castShadow>
          <torusGeometry args={[0.28, 0.028, 12, 28]} />
          <meshStandardMaterial color="#8f3f2b" metalness={0.5} roughness={0.42} />
        </mesh>
        {[0, 1, 2, 3].map((s) => (
          <mesh key={s} rotation={[0, 0, s * (Math.PI / 2)]}>
            <boxGeometry args={[0.032, 0.54, 0.024]} />
            <meshStandardMaterial color="#6e3223" metalness={0.56} roughness={0.44} />
          </mesh>
        ))}
      </group>
      {/* Brake release lever */}
      <group ref={leverRef} position={[0.06 * dir, 0.94, 0.34]}>
        <mesh position={[0, 0.28, 0]} castShadow>
          <cylinderGeometry args={[0.022, 0.026, 0.56, 12]} />
          <meshStandardMaterial color="#b4bcc2" metalness={0.84} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0.58, 0]}>
          <sphereGeometry args={[0.052, 12, 10]} />
          <meshStandardMaterial color={brakeReleased ? '#58f0dc' : '#c9503a'} roughness={0.32} metalness={0.2} />
        </mesh>
      </group>
      {/* Pressure dial gauge facing room center */}
      <group position={[0.37 * dir, 1.24, -0.22]} rotation={[0, dir === 1 ? Math.PI / 2 : -Math.PI / 2, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.16, 0.17, 0.06, 24]} />
          <meshStandardMaterial color="#242b30" metalness={0.8} roughness={0.36} />
        </mesh>
        <mesh position={[0, 0, 0.034]}>
          <circleGeometry args={[0.14, 24]} />
          <meshStandardMaterial map={dialTex} roughness={0.4} />
        </mesh>
        <group ref={needleRef} position={[0, 0, 0.042]}>
          <mesh position={[0, 0.048, 0]}>
            <boxGeometry args={[0.012, 0.095, 0.008]} />
            <meshStandardMaterial color="#a83226" />
          </mesh>
        </group>
      </group>
      {/* Brake status dome */}
      <mesh position={[0, 1.02, -0.34]}>
        <sphereGeometry args={[0.055, 14, 12]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={active ? 2.2 : 1.1} roughness={0.18} />
      </mesh>
      <pointLight position={[0.3 * dir, 1.2, 0]} color={accent} distance={3.2} decay={2} intensity={active ? 2.0 : 0.9} />
      {label && <InteractableBeacon position={[0, 1.72, 0]} label={label} active={active} color="#e09a4a" />}
    </group>
  )
}

export function CounterweightRail({
  z,
  startX,
  endX,
  lockPositions,
}: {
  z: number
  startX: number
  endX: number
  lockPositions: number[]
}) {
  const span = Math.abs(endX - startX)
  const midX = (startX + endX) * 0.5
  const centerIdx = Math.floor(lockPositions.length / 2)

  return (
    <group position={[0, 0, z]}>
      {/* Concrete floor curb bed */}
      <mesh position={[midX, 0.06, 0]} receiveShadow>
        <boxGeometry args={[span + 0.5, 0.12, 0.62]} />
        <meshStandardMaterial color="#3c4246" roughness={0.9} metalness={0.08} />
      </mesh>
      {/* Heavy steel I-beam rail */}
      <mesh position={[midX, 0.28, 0]} castShadow receiveShadow>
        <boxGeometry args={[span, 0.34, 0.12]} />
        <meshStandardMaterial color="#2a3138" metalness={0.78} roughness={0.4} />
      </mesh>
      <mesh position={[midX, 0.48, 0]} castShadow receiveShadow>
        <boxGeometry args={[span, 0.08, 0.28]} />
        <meshStandardMaterial color="#58646e" metalness={0.86} roughness={0.28} />
      </mesh>
      {/* End bumper stops */}
      {[startX, endX].map((ex, i) => (
        <mesh key={i} position={[ex, 0.38, 0]} castShadow>
          <boxGeometry args={[0.24, 0.64, 0.48]} />
          <meshStandardMaterial color="#8f3f2b" metalness={0.48} roughness={0.5} />
        </mesh>
      ))}
      {/* Locking notch markers */}
      {lockPositions.map((lx, idx) => {
        const isCenter = idx === centerIdx
        const lblTex = getLockNotchLabelTex(idx, isCenter)
        return (
          <group key={idx} position={[lx, 0, 0]}>
            <mesh position={[0, 0.525, 0]}>
              <boxGeometry args={[0.38, 0.025, 0.34]} />
              <meshStandardMaterial
                color={isCenter ? '#58f0dc' : '#b88e52'}
                emissive={isCenter ? '#2eb8a4' : '#634822'}
                emissiveIntensity={isCenter ? 1.2 : 0.45}
                roughness={0.35}
                metalness={0.4}
              />
            </mesh>
            <mesh position={[0, 0.26, -0.32]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[0.42, 0.21]} />
              <meshStandardMaterial map={lblTex} roughness={0.45} />
            </mesh>
            <mesh position={[0, 0.26, 0.32]}>
              <planeGeometry args={[0.42, 0.21]} />
              <meshStandardMaterial map={lblTex} roughness={0.45} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

export function CounterweightSled({
  x,
  z,
  balanced,
  label,
}: {
  x: number
  z: number
  balanced: boolean
  label?: string
}) {
  const sledRef = useRef<THREE.Group>(null)
  const curX = useRef(x)

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    curX.current = THREE.MathUtils.lerp(curX.current, x, 1 - Math.exp(-8 * dt))
    if (sledRef.current) sledRef.current.position.x = curX.current
  })

  const accent = balanced ? '#58f0dc' : '#e09a4a'

  return (
    <group ref={sledRef} position={[x, 0, z]}>
      {/* Rail carriage roller base */}
      <mesh position={[0, 0.58, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.96, 0.14, 0.52]} />
        <meshStandardMaterial color="#252c32" metalness={0.82} roughness={0.36} />
      </mesh>
      {[-0.32, 0.32].map((rx, i) => (
        <mesh key={i} position={[rx, 0.53, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.065, 0.065, 0.34, 16]} />
          <meshStandardMaterial color="#808c96" metalness={0.88} roughness={0.26} />
        </mesh>
      ))}
      {/* Stacked cast-iron counterweight plates */}
      {[0.74, 0.9, 1.06, 1.22].map((py, i) => (
        <mesh key={i} position={[0, py, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.82 - i * 0.04, 0.13, 0.44]} />
          <meshStandardMaterial color={i % 2 === 0 ? '#3a4248' : '#2f363c'} metalness={0.68} roughness={0.56} />
        </mesh>
      ))}
      {/* Overhead push handle frame */}
      <mesh position={[0, 1.44, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.022, 0.022, 0.72, 12]} />
        <meshStandardMaterial color="#b48a40" metalness={0.78} roughness={0.3} />
      </mesh>
      {[-0.32, 0.32].map((hx, i) => (
        <mesh key={i} position={[hx, 1.36, 0]}>
          <boxGeometry args={[0.036, 0.18, 0.036]} />
          <meshStandardMaterial color="#2c353d" metalness={0.8} roughness={0.34} />
        </mesh>
      ))}
      {/* Balance indicator bar */}
      <mesh position={[0, 1.29, 0.23]}>
        <boxGeometry args={[0.56, 0.045, 0.02]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={balanced ? 2.2 : 0.9} />
      </mesh>
      <mesh position={[0, 1.29, -0.23]}>
        <boxGeometry args={[0.56, 0.045, 0.02]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={balanced ? 2.2 : 0.9} />
      </mesh>
      {balanced && <pointLight position={[0, 1.45, 0]} color="#6cf7e4" distance={3.5} decay={2} intensity={2.0} />}
      {label && <InteractableBeacon position={[0, 1.78, 0]} label={label} active={balanced} color="#e09a4a" />}
    </group>
  )
}

// ============================================================================
// LEVEL 4: ARCHIVE & AUDIO
// ============================================================================

export function ArchiveMic({
  position,
  rotation = [0, 0, 0],
  active,
  label,
  surface = 'tile',
}: {
  position: [number, number, number]
  rotation?: [number, number, number]
  active: boolean
  label?: string
  surface?: SurfaceType
}) {
  const ringRef = useRef<THREE.MeshStandardMaterial>(null)
  const patchTex = useMemo(() => getSurfacePatchTex(surface), [surface])

  useFrame(({ clock }) => {
    if (ringRef.current) {
      const pulse = active ? 1.8 + 0.55 * Math.sin(clock.getElapsedTime() * 5.0) : 0.6
      ringRef.current.emissiveIntensity = pulse
    }
  })

  const accent = active ? '#58f0dc' : '#e09648'

  return (
    <group position={position} rotation={rotation}>
      {/* Floor surface acoustic patch */}
      <mesh position={[0, 0.012, 0]} receiveShadow>
        <boxGeometry args={[2.0, 0.024, 2.0]} />
        <meshStandardMaterial map={patchTex} roughness={surface === 'metal' ? 0.36 : 0.72} metalness={surface === 'metal' ? 0.7 : 0.1} />
      </mesh>
      {/* Glowing recording floor ring */}
      <mesh position={[0, 0.028, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.78, 0.86, 40]} />
        <meshStandardMaterial
          ref={ringRef}
          color={accent}
          emissive={accent}
          emissiveIntensity={active ? 1.9 : 0.6}
          roughness={0.25}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Microphone tripod stand */}
      <group position={[0, 0, -0.56]}>
        <mesh position={[0, 0.02, 0]} receiveShadow>
          <cylinderGeometry args={[0.18, 0.21, 0.04, 16]} />
          <meshStandardMaterial color="#1d2226" metalness={0.78} roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.72, 0]} castShadow>
          <cylinderGeometry args={[0.014, 0.018, 1.4, 10]} />
          <meshStandardMaterial color="#2c333a" metalness={0.85} roughness={0.3} />
        </mesh>
        <mesh position={[0, 1.4, 0.14]} rotation={[Math.PI / 2.2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.01, 0.01, 0.36, 10]} />
          <meshStandardMaterial color="#2c333a" metalness={0.85} roughness={0.3} />
        </mesh>
        <mesh position={[0, 1.42, 0.32]} castShadow>
          <sphereGeometry args={[0.045, 14, 12]} />
          <meshStandardMaterial color="#16191c" roughness={0.9} metalness={0.1} />
        </mesh>
      </group>
      {/* Compact floor monitor speaker */}
      <group position={[0.64, 0.18, -0.44]} rotation={[-0.38, -0.5, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.38, 0.28, 0.24]} />
          <meshStandardMaterial color="#22262a" roughness={0.78} metalness={0.2} />
        </mesh>
        <mesh position={[0, 0, 0.125]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.1, 0.1, 0.012, 18]} />
          <meshStandardMaterial color="#141618" roughness={0.9} />
        </mesh>
      </group>
      {active && <pointLight position={[0, 0.85, -0.2]} color="#6cf7e4" distance={3.4} decay={2} intensity={1.9} />}
      {label && <InteractableBeacon position={[0, 1.78, -0.25]} label={label} active={active} color="#e09648" />}
    </group>
  )
}

export function AudioPatchBay({
  position,
  rotation = [0, 0, 0],
  solved,
  label,
}: {
  position: [number, number, number]
  rotation?: [number, number, number]
  solved: boolean
  label?: string
}) {
  const waveTex = useMemo(() => getWaveformScreenTex(solved), [solved])
  const vu1Ref = useRef<THREE.Group>(null)
  const vu2Ref = useRef<THREE.Group>(null)

  const cables = useMemo(() => {
    const colors = ['#d66b46', '#4ba4c8', '#c8a64c']
    const outs = solved ? [0, 1, 2] : [2, 0, 1]
    return [0, 1, 2].map((inp, idx) => {
      const yIn = 0.08
      const xIn = (inp - 1) * 0.24
      const xOut = (outs[idx] - 1) * 0.24
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(xIn, yIn, 0.18),
        new THREE.Vector3(xIn, yIn - 0.16, 0.3),
        new THREE.Vector3((xIn + xOut) * 0.5, -0.18, 0.34),
        new THREE.Vector3(xOut, -0.22, 0.3),
        new THREE.Vector3(xOut, -0.24, 0.18),
      ])
      return { geo: new THREE.TubeGeometry(curve, 20, 0.012, 8, false), color: colors[idx] }
    })
  }, [solved])

  useEffect(() => {
    return () => {
      cables.forEach((c) => c.geo.dispose())
    }
  }, [cables])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (vu1Ref.current) vu1Ref.current.rotation.z = solved ? -0.15 + Math.sin(t * 6) * 0.12 : 0.45 + Math.sin(t * 11) * 0.28
    if (vu2Ref.current) vu2Ref.current.rotation.z = solved ? -0.15 + Math.cos(t * 5.2) * 0.12 : 0.35 + Math.cos(t * 9.5) * 0.32
  })

  return (
    <group position={position} rotation={rotation}>
      {/* Rack enclosure */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[1.08, 1.56, 0.34]} />
        <meshStandardMaterial color="#1f252a" metalness={0.68} roughness={0.48} />
      </mesh>
      {/* Oscilloscope waveform display */}
      <mesh position={[0, 0.44, 0.175]}>
        <planeGeometry args={[0.88, 0.34]} />
        <meshStandardMaterial map={waveTex} emissiveMap={waveTex} emissive="#ffffff" emissiveIntensity={0.85} roughness={0.25} />
      </mesh>
      {/* Dual analog VU meters */}
      {[-0.24, 0.24].map((vx, i) => (
        <group key={i} position={[vx, 0.22, 0.176]}>
          <mesh>
            <planeGeometry args={[0.26, 0.11]} />
            <meshStandardMaterial color="#ede2c4" emissive="#c49f52" emissiveIntensity={0.28} roughness={0.4} />
          </mesh>
          <group ref={i === 0 ? vu1Ref : vu2Ref} position={[0, -0.04, 0.008]}>
            <mesh position={[0, 0.042, 0]}>
              <boxGeometry args={[0.008, 0.08, 0.006]} />
              <meshStandardMaterial color="#2a221c" />
            </mesh>
          </group>
        </group>
      ))}
      {/* 3 Input & 3 Output jack rows */}
      {[0, 1, 2].map((i) => (
        <group key={i}>
          <mesh position={[(i - 1) * 0.24, 0.08, 0.178]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.028, 0.028, 0.024, 14]} />
            <meshStandardMaterial color="#b48a44" metalness={0.86} roughness={0.26} />
          </mesh>
          <mesh position={[(i - 1) * 0.24, -0.24, 0.178]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.028, 0.028, 0.024, 14]} />
            <meshStandardMaterial color="#b48a44" metalness={0.86} roughness={0.26} />
          </mesh>
        </group>
      ))}
      {/* Braided curved patch cables */}
      {cables.map((c, i) => (
        <mesh key={i} geometry={c.geo} castShadow>
          <meshStandardMaterial color={c.color} roughness={0.62} metalness={0.18} />
        </mesh>
      ))}
      <pointLight
        position={[0, 0.36, 0.55]}
        color={solved ? '#6cf7e4' : '#e89d4c'}
        distance={3.2}
        decay={2}
        intensity={solved ? 1.85 : 1.05}
      />
      {label && <InteractableBeacon position={[0, 1.04, 0.15]} label={label} active={solved} color="#e09a4a" />}
    </group>
  )
}

export function TapeDeckStation({
  position,
  playing,
  complete,
  label,
}: {
  position: [number, number, number]
  playing: boolean
  complete: boolean
  label?: string
}) {
  const reelLRef = useRef<THREE.Group>(null)
  const reelRRef = useRef<THREE.Group>(null)
  const faceTex = useMemo(() => getBrushedMetalTex('#b4b8b2'), [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    if (playing) {
      if (reelLRef.current) reelLRef.current.rotation.y -= dt * 2.6
      if (reelRRef.current) reelRRef.current.rotation.y -= dt * 2.9
    }
  })

  const accent = complete ? '#58f0dc' : playing ? '#f0a642' : '#58646e'

  return (
    <group position={position}>
      {/* Wood & brushed steel tape deck console seated flush on y=0 local */}
      <mesh position={[0, 0.11, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.74, 0.22, 0.5]} />
        <meshStandardMaterial color="#4a3829" roughness={0.68} metalness={0.12} />
      </mesh>
      <mesh position={[0, 0.225, 0]} receiveShadow>
        <boxGeometry args={[0.68, 0.018, 0.44]} />
        <meshStandardMaterial map={faceTex} metalness={0.72} roughness={0.32} />
      </mesh>
      {/* Spinning dual tape reels */}
      {[-0.17, 0.17].map((rx, i) => (
        <group key={i} ref={i === 0 ? reelLRef : reelRRef} position={[rx, 0.265, -0.05]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.125, 0.125, 0.022, 24]} />
            <meshStandardMaterial color="#cad0d4" metalness={0.86} roughness={0.26} />
          </mesh>
          <mesh position={[0, 0.008, 0]}>
            <cylinderGeometry args={[i === 0 ? 0.09 : 0.072, i === 0 ? 0.09 : 0.072, 0.02, 24]} />
            <meshStandardMaterial color="#2a1f18" roughness={0.75} metalness={0.15} />
          </mesh>
          {[0, 1, 2].map((sp) => (
            <mesh key={sp} rotation={[0, sp * ((Math.PI * 2) / 3), 0]} position={[0, 0.015, 0]}>
              <boxGeometry args={[0.23, 0.012, 0.02]} />
              <meshStandardMaterial color="#969ea4" metalness={0.86} roughness={0.24} />
            </mesh>
          ))}
        </group>
      ))}
      {/* Magnetic read-head bridge */}
      <mesh position={[0, 0.255, 0.11]} castShadow>
        <boxGeometry args={[0.24, 0.048, 0.08]} />
        <meshStandardMaterial color="#262c32" metalness={0.78} roughness={0.36} />
      </mesh>
      {/* Status LED */}
      <mesh position={[0.24, 0.248, 0.15]}>
        <sphereGeometry args={[0.018, 12, 10]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={playing || complete ? 2.1 : 0.5} />
      </mesh>
      {(playing || complete) && (
        <pointLight position={[0, 0.48, 0]} color={accent} distance={2.8} decay={2} intensity={1.45} />
      )}
      {label && <InteractableBeacon position={[0, 0.62, 0]} label={label} active={complete} color="#f0a642" />}
    </group>
  )
}

// ============================================================================
// LEVEL 5: WAITING ROOM & PHASE
// ============================================================================

export function PhaseReceiver({
  position,
  requiredPhase,
  active,
  label,
}: {
  position: [number, number, number]
  requiredPhase: 'stable' | 'phased'
  active: boolean
  label?: string
}) {
  const dashGroupRef = useRef<THREE.Group>(null)
  const coreMatRef = useRef<THREE.MeshStandardMaterial>(null)
  const isPhased = requiredPhase === 'phased'
  const color = active ? (isPhased ? '#ffd280' : '#6cf7e4') : (isPhased ? '#d98e3a' : '#409ca6')

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.getElapsedTime()
    if (dashGroupRef.current && isPhased) {
      dashGroupRef.current.rotation.y += dt * (active ? 1.4 : 0.55)
    }
    if (coreMatRef.current) {
      coreMatRef.current.emissiveIntensity = active
        ? 2.1 + 0.3 * Math.sin(t * (isPhased ? 6.0 : 2.2))
        : isPhased
          ? 0.75 + 0.35 * Math.sin(t * 4.5)
          : 0.75
    }
  })

  return (
    <group position={position}>
      {/* Low bevelled steel housing collar */}
      <mesh position={[0, 0.025, 0]} receiveShadow>
        <cylinderGeometry args={[0.76, 0.84, 0.05, 32]} />
        <meshStandardMaterial color="#232a30" metalness={0.7} roughness={0.46} />
      </mesh>
      {isPhased ? (
        /* Clearly distinct dashed / shimmering amber rotating ring for PHASED */
        <group ref={dashGroupRef} position={[0, 0.06, 0]}>
          {Array.from({ length: 12 }).map((_, i) => {
            const ang = (i / 12) * Math.PI * 2
            return (
              <mesh key={i} position={[Math.cos(ang) * 0.62, 0, Math.sin(ang) * 0.62]} rotation={[0, -ang, 0]}>
                <boxGeometry args={[0.075, 0.036, 0.19]} />
                <meshStandardMaterial
                  ref={i === 0 ? coreMatRef : undefined}
                  color={color}
                  emissive={color}
                  emissiveIntensity={active ? 2.1 : 0.9}
                  transparent
                  opacity={active ? 0.95 : 0.72}
                  roughness={0.22}
                />
              </mesh>
            )
          })}
          {/* Shimmering mid-air halo */}
          <mesh position={[0, 0.56, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.42, 0.014, 8, 24]} />
            <meshBasicMaterial color={color} transparent opacity={active ? 0.65 : 0.3} />
          </mesh>
        </group>
      ) : (
        /* Solid continuous teal ring for STABLE */
        <group position={[0, 0.062, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.62, 0.044, 12, 48]} />
            <meshStandardMaterial
              ref={coreMatRef}
              color={color}
              emissive={color}
              emissiveIntensity={active ? 2.1 : 0.85}
              roughness={0.22}
              metalness={0.35}
            />
          </mesh>
          <mesh position={[0, 0.24, 0]}>
            <cylinderGeometry args={[0.09, 0.12, 0.48, 8]} />
            <meshStandardMaterial color="#2c4a52" emissive={color} emissiveIntensity={active ? 1.2 : 0.35} roughness={0.2} metalness={0.4} transparent opacity={0.78} />
          </mesh>
        </group>
      )}
      <pointLight position={[0, 0.5, 0]} color={color} distance={3.4} decay={2} intensity={active ? 2.2 : 0.75} />
      {label && <InteractableBeacon position={[0, 1.38, 0]} label={label} active={active} color={isPhased ? '#d98e3a' : '#409ca6'} />}
    </group>
  )
}

export function LightingBankConsole({
  position,
  rotation = [0, 0, 0],
  offsets,
  label,
}: {
  position: [number, number, number]
  rotation?: [number, number, number]
  offsets: [number, number, number]
  label?: string
}) {
  const sliderRefs = useRef<(THREE.Mesh | null)[]>([])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    offsets.forEach((off, i) => {
      const m = sliderRefs.current[i]
      if (!m) return
      const norm = Math.max(-1, Math.min(1, off))
      m.position.y = THREE.MathUtils.lerp(m.position.y, norm * 0.18, 1 - Math.exp(-12 * dt))
    })
  })

  const chColors = ['#5ce0d4', '#e8aa52', '#82c8f0']

  return (
    <group position={position} rotation={rotation}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[1.18, 0.62, 0.28]} />
        <meshStandardMaterial color="#273038" metalness={0.68} roughness={0.44} />
      </mesh>
      {/* 3 recessed slider rails */}
      {[-0.32, 0, 0.32].map((sx, i) => (
        <group key={i} position={[sx, 0, 0.146]}>
          <mesh>
            <boxGeometry args={[0.036, 0.44, 0.016]} />
            <meshStandardMaterial color="#12171b" roughness={0.8} />
          </mesh>
          <mesh
            ref={(el) => { sliderRefs.current[i] = el }}
            position={[0, 0, 0.025]}
            castShadow
          >
            <boxGeometry args={[0.12, 0.055, 0.048]} />
            <meshStandardMaterial color={chColors[i]} emissive={chColors[i]} emissiveIntensity={0.65} roughness={0.3} metalness={0.5} />
          </mesh>
        </group>
      ))}
      <pointLight position={[0, 0.25, 0.42]} color="#90dcd8" distance={2.8} decay={2} intensity={0.85} />
      {label && <InteractableBeacon position={[0, 0.56, 0.12]} label={label} color="#82c8f0" />}
    </group>
  )
}

export function SurveillanceMonitorPanel({
  position,
  rotation = [0, 0, 0],
  aligned,
  label,
}: {
  position: [number, number, number]
  rotation?: [number, number, number]
  aligned: boolean
  label?: string
}) {
  const m0 = useMemo(() => getMonitorTex(0, aligned), [aligned])
  const m1 = useMemo(() => getMonitorTex(1, aligned), [aligned])
  const m2 = useMemo(() => getMonitorTex(2, aligned), [aligned])
  const screens = [m0, m1, m2]

  return (
    <group position={position} rotation={rotation}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[2.56, 0.92, 0.36]} />
        <meshStandardMaterial color="#232a30" metalness={0.62} roughness={0.52} />
      </mesh>
      {screens.map((tex, i) => (
        <group key={i} position={[(i - 1) * 0.8, 0.06, 0.186]}>
          <mesh>
            <boxGeometry args={[0.72, 0.56, 0.03]} />
            <meshStandardMaterial color="#14181c" roughness={0.5} metalness={0.4} />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <planeGeometry args={[0.64, 0.48]} />
            <meshStandardMaterial map={tex} emissiveMap={tex} emissive="#ffffff" emissiveIntensity={aligned ? 0.9 : 0.65} roughness={0.22} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, -0.32, 0.19]}>
        <boxGeometry args={[2.2, 0.035, 0.025]} />
        <meshStandardMaterial color={aligned ? '#58f0dc' : '#e09648'} emissive={aligned ? '#40d8c4' : '#a86420'} emissiveIntensity={aligned ? 1.9 : 0.9} />
      </mesh>
      <pointLight position={[0, 0, 0.65]} color={aligned ? '#74f5e4' : '#e8a454'} distance={4.2} decay={2} intensity={aligned ? 1.9 : 1.0} />
      {label && <InteractableBeacon position={[0, 0.72, 0.16]} label={label} active={aligned} color="#e09648" />}
    </group>
  )
}

// ============================================================================
// LEVEL 6: FAMILIAR PLACE & MEMORIES
// ============================================================================

export function MemoryCurtainCord({
  position,
  rotation = [0, 0, 0],
  open,
  label,
}: {
  position: [number, number, number]
  rotation?: [number, number, number]
  open: boolean
  label?: string
}) {
  const leftRef = useRef<THREE.Mesh>(null)
  const rightRef = useRef<THREE.Mesh>(null)
  const cordRef = useRef<THREE.Group>(null)
  const shaftMatRef = useRef<THREE.MeshBasicMaterial>(null)
  const curOpen = useRef(open ? 1 : 0)

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    curOpen.current = THREE.MathUtils.lerp(curOpen.current, open ? 1 : 0, 1 - Math.exp(-5 * dt))
    const spread = 0.56 + curOpen.current * 0.44
    const widthScale = 1.0 - curOpen.current * 0.52
    if (leftRef.current) {
      leftRef.current.position.x = -spread
      leftRef.current.scale.x = widthScale
    }
    if (rightRef.current) {
      rightRef.current.position.x = spread
      rightRef.current.scale.x = widthScale
    }
    if (cordRef.current) {
      cordRef.current.rotation.z = open ? Math.sin(clock.getElapsedTime() * 1.4) * 0.04 : 0
    }
    if (shaftMatRef.current) {
      shaftMatRef.current.opacity = curOpen.current * (0.16 + 0.025 * Math.sin(clock.getElapsedTime() * 1.8))
    }
  })

  return (
    <group position={position} rotation={rotation}>
      {/* Brass wall curtain rail */}
      <mesh position={[0, 2.58, 0.08]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.028, 0.028, 2.48, 14]} />
        <meshStandardMaterial color="#b48a44" metalness={0.85} roughness={0.28} />
      </mesh>
      {/* Window pane glow behind drapes */}
      <mesh position={[0, 1.56, 0.015]}>
        <planeGeometry args={[1.92, 1.86]} />
        <meshStandardMaterial
          color={open ? '#fff0cf' : '#58626b'}
          emissive={open ? '#ffd690' : '#181e24'}
          emissiveIntensity={open ? 1.15 : 0.15}
          roughness={0.2}
        />
      </mesh>
      {/* Sliding fabric curtain drapes */}
      <mesh ref={leftRef} position={[-0.56, 1.42, 0.12]} castShadow receiveShadow>
        <boxGeometry args={[1.08, 2.34, 0.06]} />
        <meshStandardMaterial color="#7d7265" roughness={0.95} metalness={0.0} />
      </mesh>
      <mesh ref={rightRef} position={[0.56, 1.42, 0.12]} castShadow receiveShadow>
        <boxGeometry args={[1.08, 2.34, 0.06]} />
        <meshStandardMaterial color="#7d7265" roughness={0.95} metalness={0.0} />
      </mesh>
      {/* Pull cord & wooden tassel */}
      <group ref={cordRef} position={[1.14, 2.54, 0.16]}>
        <mesh position={[0, -0.58, 0]}>
          <cylinderGeometry args={[0.008, 0.008, 1.16, 8]} />
          <meshStandardMaterial color="#dfd2b8" roughness={0.9} />
        </mesh>
        <mesh position={[0, -1.18, 0]} castShadow>
          <coneGeometry args={[0.036, 0.09, 10]} />
          <meshStandardMaterial color="#8a5e32" roughness={0.7} />
        </mesh>
      </group>
      {/* Angled volumetric golden sunlight shaft */}
      <mesh position={[0, 1.12, 1.05]} rotation={[0.58, 0, 0]}>
        <boxGeometry args={[1.72, 2.4, 0.42]} />
        <meshBasicMaterial
          ref={shaftMatRef}
          color="#ffe3a8"
          transparent
          opacity={open ? 0.16 : 0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      {open && <pointLight position={[0, 1.6, 0.9]} color="#ffe0a6" distance={6.5} decay={2} intensity={2.8} />}
      {label && <InteractableBeacon position={[1.14, 1.66, 0.25]} label={label} active={open} color="#e8b86a" />}
    </group>
  )
}

export function MemoryLampSwitch({
  position,
  lit,
  label,
}: {
  position: [number, number, number]
  lit: boolean
  label?: string
}) {
  return (
    <group position={position}>
      {/* Weighted dark bronze floor base */}
      <mesh position={[0, 0.03, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.2, 0.24, 0.06, 20]} />
        <meshStandardMaterial color="#3c3024" metalness={0.78} roughness={0.38} />
      </mesh>
      {/* Slender brass stem */}
      <mesh position={[0, 0.78, 0]} castShadow>
        <cylinderGeometry args={[0.018, 0.024, 1.48, 12]} />
        <meshStandardMaterial color="#b48c46" metalness={0.85} roughness={0.28} />
      </mesh>
      {/* Pleated cream linen lampshade */}
      <mesh position={[0, 1.56, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.28, 0.34, 24, 1, true]} />
        <meshStandardMaterial
          color={lit ? '#fff2d6' : '#c8c0b2'}
          emissive={lit ? '#ffca78' : '#000000'}
          emissiveIntensity={lit ? 1.4 : 0}
          roughness={0.92}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Warm inner bulb */}
      <mesh position={[0, 1.52, 0]}>
        <sphereGeometry args={[0.055, 14, 12]} />
        <meshStandardMaterial color={lit ? '#fff6dc' : '#8a857c'} emissive={lit ? '#ffd282' : '#000000'} emissiveIntensity={lit ? 2.4 : 0} />
      </mesh>
      {/* Beaded pull-chain switch */}
      <mesh position={[0.09, 1.28, 0]}>
        <cylinderGeometry args={[0.004, 0.004, 0.26, 6]} />
        <meshStandardMaterial color="#d4af5a" metalness={0.9} roughness={0.25} />
      </mesh>
      <mesh position={[0.09, 1.14, 0]}>
        <sphereGeometry args={[0.02, 10, 8]} />
        <meshStandardMaterial color="#d4af5a" metalness={0.9} roughness={0.25} />
      </mesh>
      {lit && (
        <>
          <mesh position={[0, 0.78, 0]}>
            <coneGeometry args={[1.05, 1.56, 20, 1, true]} />
            <meshBasicMaterial color="#ffd996" transparent opacity={0.1} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
          <pointLight position={[0, 1.48, 0]} color="#ffd28a" distance={6.0} decay={2} intensity={3.2} />
        </>
      )}
      {label && <InteractableBeacon position={[0, 1.98, 0]} label={label} active={lit} color="#e8b86a" />}
    </group>
  )
}

export function MemoryKitchenTimer({
  position,
  running,
  rung,
  progress,
  label,
}: {
  position: [number, number, number]
  running: boolean
  rung: boolean
  progress: number
  label?: string
}) {
  const timerRef = useRef<THREE.Group>(null)
  const handRef = useRef<THREE.Group>(null)
  const drawerRef = useRef<THREE.Group>(null)
  const dialTex = useMemo(() => getTimerDialTex(), [])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    if (handRef.current) {
      handRef.current.rotation.z = -Math.max(0, Math.min(1, progress)) * Math.PI * 2
    }
    if (timerRef.current) {
      timerRef.current.position.x = rung ? Math.sin(clock.getElapsedTime() * 42) * 0.014 : 0
    }
    if (drawerRef.current) {
      drawerRef.current.position.z = THREE.MathUtils.lerp(drawerRef.current.position.z, rung ? 0.14 : -0.18, 1 - Math.exp(-7 * dt))
    }
  })

  return (
    <group position={position}>
      {/* Compact wooden countertop drawer unit seated flush against counter face (no protrusion when closed) */}
      <mesh position={[0, -0.13, -0.16]} castShadow receiveShadow>
        <boxGeometry args={[0.52, 0.22, 0.34]} />
        <meshStandardMaterial color="#6e5034" roughness={0.76} metalness={0.05} />
      </mesh>
      <group ref={drawerRef} position={[0, 0, -0.18]}>
        <mesh position={[0, -0.13, 0]} castShadow>
          <boxGeometry args={[0.44, 0.14, 0.28]} />
          <meshStandardMaterial color="#876646" roughness={0.74} metalness={0.05} />
        </mesh>
        {/* Front drawer face panel sits flush at cabinet front (z=+0.01) when closed */}
        <mesh position={[0, -0.13, 0.15]} castShadow>
          <boxGeometry args={[0.48, 0.18, 0.024]} />
          <meshStandardMaterial color="#7d5c3e" roughness={0.72} metalness={0.05} />
        </mesh>
        <mesh position={[0, -0.13, 0.18]}>
          <sphereGeometry args={[0.02, 10, 8]} />
          <meshStandardMaterial color="#c49a4a" metalness={0.86} roughness={0.25} />
        </mesh>
        {/* Hidden photo fragment revealed inside open drawer */}
        {rung && (
          <mesh position={[0, -0.055, 0.02]} rotation={[-Math.PI / 2, 0, 0.12]}>
            <planeGeometry args={[0.16, 0.22]} />
            <meshStandardMaterial map={getPhotoFragmentTex(2)} emissive="#ffda96" emissiveIntensity={0.45} roughness={0.5} />
          </mesh>
        )}
      </group>
      {/* Enamel analog dial timer sitting atop counter */}
      <group ref={timerRef} position={[0, 0.13, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.145, 0.09, 24]} />
          <meshStandardMaterial color={rung ? '#e8b664' : '#4a6b62'} metalness={0.38} roughness={0.42} />
        </mesh>
        <mesh position={[0, 0, 0.048]}>
          <circleGeometry args={[0.12, 24]} />
          <meshStandardMaterial map={dialTex} roughness={0.38} />
        </mesh>
        <group ref={handRef} position={[0, 0, 0.056]}>
          <mesh position={[0, 0.046, 0]}>
            <boxGeometry args={[0.012, 0.09, 0.008]} />
            <meshStandardMaterial color="#b43a2c" />
          </mesh>
        </group>
        {/* Top brass bell dome */}
        <mesh position={[0, 0.155, 0]}>
          <sphereGeometry args={[0.055, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
          <meshStandardMaterial color="#cfa24a" metalness={0.88} roughness={0.22} />
        </mesh>
      </group>
      {(running || rung) && (
        <pointLight position={[0, 0.28, 0.26]} color={rung ? '#ffd88e' : '#e89d4e'} distance={2.8} decay={2} intensity={rung ? 2.1 : 1.0} />
      )}
      {label && <InteractableBeacon position={[0, 0.54, 0]} label={label} active={rung} color="#e8b86a" />}
    </group>
  )
}

export function PhotoAlignmentBoard({
  position,
  aligned,
  foundCount,
  label,
}: {
  position: [number, number, number]
  aligned: boolean
  foundCount: number
  label?: string
}) {
  const count = Math.max(0, Math.min(3, Math.round(foundCount)))
  const frag0 = useMemo(() => getPhotoFragmentTex(0), [])
  const frag1 = useMemo(() => getPhotoFragmentTex(1), [])
  const frag2 = useMemo(() => getPhotoFragmentTex(2), [])
  const frags = [frag0, frag1, frag2]

  return (
    <group position={position} rotation={[-0.22, 0, 0]}>
      {/* Wooden framing board resting on dining table */}
      <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.18, 0.58, 0.055]} />
        <meshStandardMaterial color="#5c422c" roughness={0.78} metalness={0.08} />
      </mesh>
      {/* Cork/felt mat */}
      <mesh position={[0, 0.28, 0.032]}>
        <planeGeometry args={[1.08, 0.48]} />
        <meshStandardMaterial color={aligned ? '#3d4c46' : '#857054'} roughness={0.94} />
      </mesh>
      {/* 3 photo fragment slots */}
      {[0, 1, 2].map((idx) => {
        const present = idx < count
        const xOff = aligned ? (idx - 1) * 0.245 : (idx - 1) * 0.34
        const zRot = aligned ? 0 : idx === 0 ? -0.14 : idx === 1 ? 0.08 : 0.16
        return (
          <mesh key={idx} position={[xOff, 0.28, 0.038]} rotation={[0, 0, zRot]}>
            <planeGeometry args={[0.24, 0.34]} />
            {present ? (
              <meshStandardMaterial
                map={frags[idx]}
                emissive={aligned ? '#ffe2aa' : '#000000'}
                emissiveIntensity={aligned ? 0.36 : 0}
                roughness={0.5}
              />
            ) : (
              <meshStandardMaterial color="#42362c" roughness={0.9} transparent opacity={0.55} />
            )}
          </mesh>
        )
      })}
      {aligned && (
        <pointLight position={[0, 0.45, 0.48]} color="#ffda94" distance={3.8} decay={2} intensity={2.2} />
      )}
      {label && <InteractableBeacon position={[0, 0.78, 0.08]} label={label} active={aligned} color="#e8b86a" />}
    </group>
  )
}

export function HallwayMirror({
  position,
  rotation = [0, 0, 0],
  symbolVisible,
}: {
  position: [number, number, number]
  rotation?: [number, number, number]
  symbolVisible: boolean
}) {
  const symMatRef = useRef<THREE.MeshBasicMaterial>(null)

  useFrame(({ clock }) => {
    if (symMatRef.current) {
      symMatRef.current.opacity = symbolVisible ? 0.72 + 0.18 * Math.sin(clock.getElapsedTime() * 2.1) : 0
    }
  })

  return (
    <group position={position} rotation={rotation}>
      {/* Vintage walnut & brass outer frame */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.92, 1.38, 0.06]} />
        <meshStandardMaterial color="#593f28" roughness={0.62} metalness={0.14} />
      </mesh>
      <mesh position={[0, 0, 0.032]}>
        <boxGeometry args={[0.8, 1.26, 0.016]} />
        <meshStandardMaterial color="#a68142" metalness={0.82} roughness={0.28} />
      </mesh>
      {/* Smoky mirror glass */}
      <mesh position={[0, 0, 0.044]}>
        <planeGeometry args={[0.74, 1.2]} />
        <meshStandardMaterial color="#9eb0b8" metalness={0.95} roughness={0.07} />
      </mesh>
      {/* Glowing reflected twin-ring symbol visible when Echo B turns on lamp */}
      <group position={[0, 0.04, 0.05]}>
        <mesh position={[-0.08, 0, 0]}>
          <ringGeometry args={[0.09, 0.115, 32]} />
          <meshBasicMaterial ref={symMatRef} color="#ffdf9e" transparent opacity={symbolVisible ? 0.8 : 0} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        <mesh position={[0.08, 0, 0]}>
          <ringGeometry args={[0.09, 0.115, 32]} />
          <meshBasicMaterial color="#ffdf9e" transparent opacity={symbolVisible ? 0.78 : 0} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
      </group>
      {symbolVisible && <pointLight position={[0, 0.08, 0.45]} color="#ffd892" distance={3.2} decay={2} intensity={1.8} />}
    </group>
  )
}

// ============================================================================
// LEVEL 7: OBSERVATION WING & ARCHITECTURE
// ============================================================================

export function SlidingMemoryWall({
  position,
  orientation,
  locked,
  label,
  length = 4.4,
  height = 3.4,
  thickness = 0.36,
  closedAxis = 'horizontal',
}: {
  position: [number, number, number]
  orientation: 0 | 1
  locked: boolean
  label?: string
  length?: number
  height?: number
  thickness?: number
  closedAxis?: 'horizontal' | 'vertical'
}) {
  const pivotRef = useRef<THREE.Group>(null)
  const isHorizontal =
    (closedAxis === 'horizontal' && orientation === 0) ||
    (closedAxis === 'vertical' && orientation === 1)
  const targetYaw = isHorizontal ? 0 : Math.PI / 2
  const curYaw = useRef(targetYaw)

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    curYaw.current = THREE.MathUtils.lerp(curYaw.current, targetYaw, 1 - Math.exp(-5.5 * dt))
    if (pivotRef.current) {
      pivotRef.current.rotation.y = curYaw.current
    }
  })

  const accent = locked ? '#e09a4a' : '#58f0dc'

  return (
    <group position={position}>
      {/* Floor & ceiling crossed steel guide tracks */}
      {[0.015, height - 0.02].map((ty, ti) => (
        <group key={ti} position={[0, ty, 0]}>
          <mesh>
            <boxGeometry args={[length + 0.3, 0.036, 0.14]} />
            <meshStandardMaterial color="#252c32" metalness={0.82} roughness={0.38} />
          </mesh>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <boxGeometry args={[length + 0.3, 0.036, 0.14]} />
            <meshStandardMaterial color="#252c32" metalness={0.82} roughness={0.38} />
          </mesh>
        </group>
      ))}
      {/* Rotating architectural heavy wall slab */}
      <group ref={pivotRef}>
        <mesh position={[0, height * 0.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[length, height - 0.08, thickness]} />
          <meshStandardMaterial color="#48535c" roughness={0.72} metalness={0.28} />
        </mesh>
        {/* Edge steel mullions */}
        {[-length * 0.5 + 0.08, 0, length * 0.5 - 0.08].map((mx, i) => (
          <mesh key={i} position={[mx, height * 0.5, 0]} castShadow>
            <boxGeometry args={[0.16, height - 0.04, thickness + 0.04]} />
            <meshStandardMaterial color="#232a30" metalness={0.8} roughness={0.38} />
          </mesh>
        ))}
        {/* Narrow recessed smoked-glass vision slit */}
        <mesh position={[0, 1.72, 0]}>
          <boxGeometry args={[length * 0.62, 0.32, thickness + 0.02]} />
          <meshStandardMaterial color="#7da2b0" metalness={0.28} roughness={0.14} transparent opacity={0.42} />
        </mesh>
        {/* Lock status LED strip on both sides */}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[0, 2.38, side * (thickness * 0.5 + 0.022)]}>
            <boxGeometry args={[1.1, 0.065, 0.02]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={locked ? 0.95 : 1.9} />
          </mesh>
        ))}
      </group>
      {label && <InteractableBeacon position={[0, height + 0.35, 0]} label={label} active={!locked} color="#e09a4a" />}
    </group>
  )
}

export function ObservationConsole({
  position,
  label,
}: {
  position: [number, number, number]
  label?: string
}) {
  const bpTex = useMemo(() => getObservationBlueprintTex(), [])

  return (
    <group position={position}>
      {/* Grounded octagonal central base */}
      <mesh position={[0, 0.52, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.68, 0.82, 1.04, 8]} />
        <meshStandardMaterial color="#2a333b" metalness={0.68} roughness={0.46} />
      </mesh>
      <mesh position={[0, 1.05, 0]} castShadow>
        <cylinderGeometry args={[0.78, 0.72, 0.08, 8]} />
        <meshStandardMaterial color="#1f252b" metalness={0.78} roughness={0.36} />
      </mesh>
      {/* Slanted illuminated blueprint display */}
      <mesh position={[0, 1.18, 0]} rotation={[-Math.PI / 3.4, 0, 0]}>
        <planeGeometry args={[0.88, 0.55]} />
        <meshStandardMaterial map={bpTex} emissiveMap={bpTex} emissive="#ffffff" emissiveIntensity={0.85} roughness={0.28} />
      </mesh>
      {/* 3 illuminated rocker buttons */}
      {[-0.24, 0, 0.24].map((bx, i) => (
        <mesh key={i} position={[bx, 1.1, 0.36]} castShadow>
          <boxGeometry args={[0.11, 0.045, 0.08]} />
          <meshStandardMaterial color="#6cf7e4" emissive="#3bd4c0" emissiveIntensity={1.2} roughness={0.28} />
        </mesh>
      ))}
      <pointLight position={[0, 1.45, 0]} color="#82e6f0" distance={4.2} decay={2} intensity={1.6} />
      {label && <InteractableBeacon position={[0, 1.72, 0]} label={label} color="#82c8f0" />}
    </group>
  )
}

export function WallReleaseLever({
  position,
  rotation = [0, 0, 0],
  active,
  label,
}: {
  position: [number, number, number]
  rotation?: [number, number, number]
  active: boolean
  label?: string
}) {
  const leverRef = useRef<THREE.Group>(null)

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    if (leverRef.current) {
      leverRef.current.rotation.x = THREE.MathUtils.lerp(leverRef.current.rotation.x, active ? 0.65 : -0.45, 1 - Math.exp(-10 * dt))
    }
  })

  const accent = active ? '#58f0dc' : '#d67446'

  return (
    <group position={position} rotation={rotation}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.38, 0.56, 0.16]} />
        <meshStandardMaterial color="#2a333b" metalness={0.76} roughness={0.4} />
      </mesh>
      <group ref={leverRef} position={[0, 0.02, 0.1]}>
        <mesh position={[0, 0.16, 0.08]} rotation={[0.35, 0, 0]} castShadow>
          <cylinderGeometry args={[0.022, 0.022, 0.34, 12]} />
          <meshStandardMaterial color="#aeb8c0" metalness={0.85} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0.3, 0.14]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.036, 0.036, 0.18, 12]} />
          <meshStandardMaterial color={accent} roughness={0.34} metalness={0.24} />
        </mesh>
      </group>
      <mesh position={[0, 0.21, 0.092]}>
        <sphereGeometry args={[0.028, 12, 10]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={active ? 2.1 : 1.0} roughness={0.18} />
      </mesh>
      <pointLight position={[0, 0.12, 0.38]} color={accent} distance={2.8} decay={2} intensity={active ? 1.8 : 0.85} />
      {label && <InteractableBeacon position={[0, 0.58, 0.12]} label={label} active={active} color="#e09a4a" />}
    </group>
  )
}

// ============================================================================
// LEVEL 8: WARD 04 FINALE
// ============================================================================

export function BedsideFinalControl({
  position,
  ready,
  activated,
  label,
}: {
  position: [number, number, number]
  ready: boolean
  activated: boolean
  label?: string
}) {
  const domeRef = useRef<THREE.MeshStandardMaterial>(null)

  useFrame(({ clock }) => {
    if (domeRef.current) {
      domeRef.current.emissiveIntensity = activated
        ? 2.8
        : ready
          ? 1.55 + 0.55 * Math.sin(clock.getElapsedTime() * 2.8)
          : 0.35
    }
  })

  const accent = activated ? '#fff2d0' : ready ? '#ffcb74' : '#586872'

  return (
    <group position={position}>
      {/* Grounded slender pedestal */}
      <mesh position={[0, 0.025, 0]} receiveShadow>
        <cylinderGeometry args={[0.2, 0.24, 0.05, 20]} />
        <meshStandardMaterial color="#3c342a" metalness={0.68} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.44, 0]} castShadow>
        <cylinderGeometry args={[0.044, 0.06, 0.82, 16]} />
        <meshStandardMaterial color="#a68142" metalness={0.82} roughness={0.3} />
      </mesh>
      {/* Walnut tabletop collar */}
      <mesh position={[0, 0.86, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.22, 0.2, 0.06, 20]} />
        <meshStandardMaterial color="#5c422c" roughness={0.68} metalness={0.12} />
      </mesh>
      {/* Illuminated glass memory dome switch */}
      <mesh position={[0, 0.94, 0]}>
        <sphereGeometry args={[0.095, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        <meshStandardMaterial
          ref={domeRef}
          color={accent}
          emissive={accent}
          emissiveIntensity={activated ? 2.6 : ready ? 1.5 : 0.35}
          roughness={0.15}
          metalness={0.1}
        />
      </mesh>
      {/* Subtle twin etched memory halo ring */}
      {(ready || activated) && (
        <mesh position={[0, 0.91, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.14, 0.17, 32]} />
          <meshBasicMaterial color={accent} transparent opacity={activated ? 0.85 : 0.55} side={THREE.DoubleSide} />
        </mesh>
      )}
      {(ready || activated) && (
        <pointLight position={[0, 1.15, 0]} color={accent} distance={4.8} decay={2} intensity={activated ? 3.2 : 1.9} />
      )}
      {label && <InteractableBeacon position={[0, 1.38, 0]} label={label} active={activated} color="#ffcb74" />}
    </group>
  )
}

export function EchoMemoryMarker({
  position,
  active,
  label,
}: {
  position: [number, number, number]
  active: boolean
  label?: string
}) {
  const pipRef = useRef<THREE.Mesh>(null)
  const ringRef = useRef<THREE.Mesh>(null)

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (pipRef.current) {
      pipRef.current.position.y = 0.88 + Math.sin(t * 2.1) * 0.05
      pipRef.current.rotation.y = t * 0.8
    }
    if (ringRef.current) {
      const s = 1 + 0.06 * Math.sin(t * 2.4)
      ringRef.current.scale.set(s, s, 1)
    }
  })

  const accent = active ? '#ffe2a6' : '#64b8c4'

  return (
    <group position={position}>
      <mesh ref={ringRef} position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.42, 0.48, 36]} />
        <meshBasicMaterial color={accent} transparent opacity={active ? 0.78 : 0.42} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      {/* Subtle rising light thread */}
      <mesh position={[0, 0.44, 0]}>
        <cylinderGeometry args={[0.008, 0.014, 0.84, 8]} />
        <meshBasicMaterial color={accent} transparent opacity={active ? 0.55 : 0.25} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      {/* Minimalist diamond pip */}
      <mesh ref={pipRef} position={[0, 0.88, 0]}>
        <octahedronGeometry args={[0.075, 0]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={active ? 2.2 : 1.0} roughness={0.2} />
      </mesh>
      {active && <pointLight position={[0, 0.9, 0]} color="#ffd992" distance={3.2} decay={2} intensity={1.7} />}
      {label && <InteractableBeacon position={[0, 1.32, 0]} label={label} active={active} color={active ? '#ffe2a6' : '#64b8c4'} />}
    </group>
  )
}
