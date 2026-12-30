import { useEffect, useState } from 'react'
import type { MouseEvent, PointerEvent, ReactNode } from 'react'

/* -------------------------------------------------------------------------- */
/* Shared dark-glass modal shell with safe propagation + E/Escape closing     */
/* -------------------------------------------------------------------------- */

function ConsoleModalShell({
  kicker,
  title,
  subtitle,
  className,
  onClose,
  children,
  footer,
}: {
  kicker: string
  title: string
  subtitle?: string
  className?: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
}) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyE') {
        e.preventDefault()
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [onClose])

  const stop = (e: MouseEvent | PointerEvent) => {
    e.stopPropagation()
  }

  return (
    <div
      className="console-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        e.stopPropagation()
        onClose()
      }}
      onMouseDown={stop}
      onPointerDown={stop}
    >
      <div
        className={`console-panel${className ? ` ${className}` : ''}`}
        onClick={stop}
        onMouseDown={stop}
        onPointerDown={stop}
      >
        <div className="console-header">
          <div>
            <div className="panel-kicker">{kicker}</div>
            <h3>{title}</h3>
            {subtitle && <p className="console-subtitle">{subtitle}</p>}
          </div>
          <button
            type="button"
            className="keypad-close"
            aria-label={`Close ${title}`}
            onClick={(e) => {
              e.stopPropagation()
              onClose()
            }}
          >
            ×
          </button>
        </div>

        <div className="console-body">{children}</div>

        <div className="console-footer">
          <div className="console-footer-left">{footer}</div>
          <button
            type="button"
            className="console-btn"
            onClick={(e) => {
              e.stopPropagation()
              onClose()
            }}
          >
            CLOSE (E / ESC)
          </button>
        </div>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* 1. Level 2 — FuseRoutingModal                                              */
/* -------------------------------------------------------------------------- */

export type FuseModuleDef = {
  id: string
  rating: string
  label?: string
  color?: string
}

export type FuseSlotDef = {
  id: string
  label: string
  requirement?: string
}

export type FuseRoutingModalProps = {
  title?: string
  subtitle?: string
  schematicHint?: string
  fuses?: FuseModuleDef[]
  slots: (string | null)[]
  slotDefs?: FuseSlotDef[]
  selectedFuseId?: string | null
  solved?: boolean
  error?: boolean
  onSelectFuse?: (fuseId: string | null) => void
  onSlotClick?: (slotIndex: number) => void
  onSlotsChange?: (nextSlots: (string | null)[]) => void
  onReset?: () => void
  onVerify?: () => void
  onClose: () => void
}

const DEFAULT_FUSES: FuseModuleDef[] = [
  { id: '10A', rating: '10A', label: 'AUX', color: '#78d2e8' },
  { id: '15A', rating: '15A', label: 'LOCK', color: '#e5b064' },
  { id: '20A', rating: '20A', label: 'MAIN', color: '#d98f7a' },
]

const DEFAULT_SLOTS: FuseSlotDef[] = [
  { id: 'door-a', label: 'DOOR-A', requirement: 'BUS 01' },
  { id: 'door-b', label: 'DOOR-B', requirement: 'BUS 02' },
  { id: 'light', label: 'LIGHT', requirement: 'BUS 03' },
]

export function FuseRoutingModal({
  title = 'SERVICE FUSE PANEL',
  subtitle = 'Pick up a cartridge fuse and seat it into a circuit socket.',
  schematicHint = 'SCHEMATIC: Match amperage load to corridor relay rating before closing breaker.',
  fuses = DEFAULT_FUSES,
  slots,
  slotDefs = DEFAULT_SLOTS,
  selectedFuseId,
  solved = false,
  error = false,
  onSelectFuse,
  onSlotClick,
  onSlotsChange,
  onReset,
  onVerify,
  onClose,
}: FuseRoutingModalProps) {
  const [internalPicked, setInternalPicked] = useState<string | null>(null)
  const picked = selectedFuseId !== undefined ? selectedFuseId : internalPicked

  const setPicked = (id: string | null) => {
    if (selectedFuseId === undefined) setInternalPicked(id)
    onSelectFuse?.(id)
  }

  const placedSet = new Set(slots.filter((s): s is string => s !== null))
  const fuseMap = new Map(fuses.map((f) => [f.id, f]))

  const handleFuseClick = (id: string) => {
    if (placedSet.has(id)) return
    setPicked(picked === id ? null : id)
  }

  const handleSlotClick = (idx: number) => {
    if (onSlotClick) {
      onSlotClick(idx)
      return
    }
    if (!onSlotsChange) return
    const next = [...slots]
    const current = next[idx] ?? null
    if (picked) {
      next[idx] = picked
      setPicked(null)
      onSlotsChange(next)
    } else if (current) {
      next[idx] = null
      setPicked(current)
      onSlotsChange(next)
    }
  }

  return (
    <ConsoleModalShell
      kicker={`SUBPANEL 02 · ${solved ? 'CIRCUIT BALANCED' : error ? 'OVERLOAD FAULT' : 'ROUTING'}`}
      title={title}
      subtitle={subtitle}
      className={`fuse-panel${solved ? ' is-solved' : ''}${error ? ' keypad-error' : ''}`}
      onClose={onClose}
      footer={
        <div className="console-btn-row">
          {onReset && (
            <button type="button" className="console-btn-ghost" onClick={onReset}>
              RESET
            </button>
          )}
          {onVerify && (
            <button type="button" className="console-btn-accent" onClick={onVerify}>
              TEST CIRCUIT
            </button>
          )}
        </div>
      }
    >
      <div className="fuse-schematic">
        <svg viewBox="0 0 420 56" className="fuse-schematic-svg" aria-hidden="true">
          <path d="M 70 50 L 70 28 L 210 28 L 210 8" />
          <path d="M 210 50 L 210 28" />
          <path d="M 350 50 L 350 28 L 210 28" />
          <circle cx="210" cy="8" r="4" className="schem-node" />
          <circle cx="70" cy="50" r="3" className="schem-node" />
          <circle cx="210" cy="50" r="3" className="schem-node" />
          <circle cx="350" cy="50" r="3" className="schem-node" />
        </svg>
        <div className="fuse-schematic-note">{schematicHint}</div>
      </div>

      <div className="fuse-slots-grid">
        {slots.map((fuseId, idx) => {
          const def = slotDefs[idx] ?? { id: `slot-${idx}`, label: `SLOT ${idx + 1}` }
          const installed = fuseId ? fuseMap.get(fuseId) : null
          return (
            <button
              key={def.id}
              type="button"
              className={`fuse-socket${installed ? ' occupied' : ''}${picked && !installed ? ' ready' : ''}`}
              onClick={() => handleSlotClick(idx)}
              aria-label={`${def.label}${installed ? `, holding ${installed.rating}` : ', empty socket'}`}
            >
              <span className="fuse-socket-label">{def.label}</span>
              <span className="fuse-socket-bay">
                <i className="bay-cap" />
                {installed ? (
                  <span
                    className="fuse-cartridge"
                    style={{ borderColor: installed.color ?? '#9edaff' }}
                  >
                    <strong style={{ color: installed.color ?? '#eaf4f8' }}>
                      {installed.rating}
                    </strong>
                    {installed.label && <small>{installed.label}</small>}
                  </span>
                ) : (
                  <span className="fuse-socket-empty">{picked ? 'INSERT' : 'EMPTY'}</span>
                )}
                <i className="bay-cap" />
              </span>
              {def.requirement && <span className="fuse-socket-req">{def.requirement}</span>}
            </button>
          )
        })}
      </div>

      <div className="fuse-tray-label">SPARE CARTRIDGES</div>
      <div className="fuse-tray">
        {fuses.map((fuse) => {
          const used = placedSet.has(fuse.id)
          const active = picked === fuse.id
          return (
            <button
              key={fuse.id}
              type="button"
              disabled={used}
              className={`fuse-tray-item${used ? ' used' : ''}${active ? ' selected' : ''}`}
              onClick={() => handleFuseClick(fuse.id)}
              aria-pressed={active}
            >
              <span
                className="fuse-chip-bar"
                style={{ background: fuse.color ?? '#9edaff' }}
              />
              <strong>{fuse.rating}</strong>
              {fuse.label && <small>{fuse.label}</small>}
              <span className="fuse-tray-state">
                {used ? 'IN USE' : active ? 'HELD' : 'PICK'}
              </span>
            </button>
          )
        })}
      </div>
    </ConsoleModalShell>
  )
}

/* -------------------------------------------------------------------------- */
/* 2. Level 4 — AudioPatchModal                                               */
/* -------------------------------------------------------------------------- */

export type AudioPatchInput = { id: string; label: string; color?: string }
export type AudioPatchOutput = { id: string; label: string; color?: string }

export type AudioPatchModalProps = {
  title?: string
  subtitle?: string
  hint?: string
  inputs?: AudioPatchInput[]
  outputs?: AudioPatchOutput[]
  connections: Record<string, string | null>
  offsets: [number, number, number]
  targetOffsets?: [number, number, number]
  tolerance?: number
  waveformLabels?: [string, string, string]
  solved?: boolean
  onConnect: (inputId: string, outputId: string | null) => void
  onOffsetChange: (index: 0 | 1 | 2, value: number) => void
  onReset?: () => void
  onClose: () => void
}

const DEFAULT_PATCH_INPUTS: AudioPatchInput[] = [
  { id: 'A', label: 'TRACK A', color: '#78d2e8' },
  { id: 'B', label: 'TRACK B', color: '#e5b064' },
  { id: 'C', label: 'TRACK C', color: '#a5b8ec' },
]

const DEFAULT_PATCH_OUTPUTS: AudioPatchOutput[] = [
  { id: '1', label: 'CH 01' },
  { id: '2', label: 'CH 02' },
  { id: '3', label: 'CH 03' },
]

function buildFootstepWavePath(shiftPx: number, phaseSeed: number): string {
  const pts: string[] = []
  const w = 360
  const mid = 22
  const peaks = [74, 180, 286]
  for (let x = 0; x <= w; x += 3) {
    let amp = 0
    for (let p = 0; p < peaks.length; p++) {
      const center = peaks[p] + shiftPx
      const d = x - center
      const env = Math.exp(-(d * d) / 140)
      amp += env * Math.sin((d + phaseSeed * 8) * 0.42) * (p === 1 ? 16 : 11)
    }
    const noise = Math.sin(x * 0.28 + phaseSeed * 1.9) * 1.1
    const y = mid - amp - noise
    pts.push(`${x === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
  }
  return pts.join(' ')
}

export function AudioPatchModal({
  title = 'ARCHIVE PATCH & WAVEFORM DECK',
  subtitle = 'Route each input jack to an output channel, then align all footstep peaks onto the reference line.',
  hint = 'Click an input jack, then click an output channel to plug a patch cable.',
  inputs = DEFAULT_PATCH_INPUTS,
  outputs = DEFAULT_PATCH_OUTPUTS,
  connections,
  offsets,
  targetOffsets = [0, 0, 0],
  tolerance = 0.15,
  waveformLabels = ['STEP TRACE A', 'STEP TRACE B', 'STEP TRACE C'],
  solved = false,
  onConnect,
  onOffsetChange,
  onReset,
  onClose,
}: AudioPatchModalProps) {
  const [activeInput, setActiveInput] = useState<string | null>(null)

  const outIndex = new Map(outputs.map((o, i) => [o.id, i]))
  const cableColors = ['#78d2e8', '#e5b064', '#a5b8ec']

  const handleInputClick = (inId: string) => {
    if (activeInput === inId) {
      onConnect(inId, null)
      setActiveInput(null)
    } else {
      setActiveInput(inId)
    }
  }

  const handleOutputClick = (outId: string) => {
    if (!activeInput) {
      // Clicking a connected output unplugs the cable attached to it
      const attached = Object.entries(connections).find(([, o]) => o === outId)
      if (attached) onConnect(attached[0], null)
      return
    }
    onConnect(activeInput, outId)
    setActiveInput(null)
  }

  const alignedFlags = [0, 1, 2].map(
    (i) => Math.abs((offsets[i] ?? 0) - (targetOffsets[i] ?? 0)) <= tolerance,
  )
  const allAligned = alignedFlags.every(Boolean)

  return (
    <ConsoleModalShell
      kicker={`TAPE DECK 04 · ${solved ? 'LOCKED & CLEAR' : allAligned ? 'WAVEFORMS ALIGNED' : 'SIGNAL DRIFT'}`}
      title={title}
      subtitle={subtitle}
      className={`patch-panel${solved ? ' is-solved' : ''}`}
      onClose={onClose}
      footer={
        onReset ? (
          <button type="button" className="console-btn-ghost" onClick={onReset}>
            RESET PATCH
          </button>
        ) : undefined
      }
    >
      <div className="patch-hint-line">{hint}</div>

      <div className="patch-bay">
        <div className="patch-col">
          <div className="patch-col-label">INPUTS</div>
          {inputs.map((inp, idx) => {
            const color = inp.color ?? cableColors[idx % cableColors.length]
            const plugged = connections[inp.id] != null
            const isSelected = activeInput === inp.id
            return (
              <button
                key={inp.id}
                type="button"
                className={`patch-jack${isSelected ? ' selected' : ''}${plugged ? ' plugged' : ''}`}
                onClick={() => handleInputClick(inp.id)}
              >
                <span className="patch-jack-label">{inp.label}</span>
                <span
                  className="patch-jack-port"
                  style={{ borderColor: color, boxShadow: plugged || isSelected ? `0 0 10px ${color}66` : undefined }}
                >
                  <i style={{ background: plugged || isSelected ? color : undefined }} />
                </span>
              </button>
            )
          })}
        </div>

        <svg className="patch-cables-svg" viewBox="0 0 160 156" preserveAspectRatio="none" aria-hidden="true">
          {inputs.map((inp, iIdx) => {
            const outId = connections[inp.id]
            if (!outId) return null
            const oIdx = outIndex.get(outId)
            if (oIdx === undefined) return null
            const y1 = 38 + iIdx * 48
            const y2 = 38 + oIdx * 48
            const sag = 22 + Math.abs(iIdx - oIdx) * 14
            const color = inp.color ?? cableColors[iIdx % cableColors.length]
            return (
              <g key={`${inp.id}-${outId}`}>
                <path
                  d={`M 0 ${y1} C 52 ${y1 + sag}, 108 ${y2 + sag}, 160 ${y2}`}
                  fill="none"
                  stroke={color}
                  strokeOpacity="0.22"
                  strokeWidth="7"
                  strokeLinecap="round"
                />
                <path
                  d={`M 0 ${y1} C 52 ${y1 + sag}, 108 ${y2 + sag}, 160 ${y2}`}
                  fill="none"
                  stroke={color}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </g>
            )
          })}
        </svg>

        <div className="patch-col patch-col-out">
          <div className="patch-col-label">OUTPUTS</div>
          {outputs.map((out) => {
            const matchedInput = inputs.find((inp) => connections[inp.id] === out.id)
            const color = matchedInput?.color ?? out.color ?? '#9edaff'
            return (
              <button
                key={out.id}
                type="button"
                className={`patch-jack out${activeInput ? ' awaiting' : ''}${matchedInput ? ' plugged' : ''}`}
                onClick={() => handleOutputClick(out.id)}
              >
                <span
                  className="patch-jack-port"
                  style={{ borderColor: matchedInput ? color : undefined }}
                >
                  <i style={{ background: matchedInput ? color : undefined }} />
                </span>
                <span className="patch-jack-label">{out.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="waveform-section">
        <div className="fuse-tray-label">FOOTSTEP WAVEFORM ALIGNMENT (−2.0s TO +2.0s)</div>
        {([0, 1, 2] as const).map((idx) => {
          const val = offsets[idx] ?? 0
          const delta = val - (targetOffsets[idx] ?? 0)
          const shiftPx = delta * 36
          const aligned = alignedFlags[idx]
          const stroke = cableColors[idx]
          return (
            <div key={idx} className={`waveform-row${aligned ? ' aligned' : ''}`}>
              <div className="waveform-meta">
                <span style={{ color: stroke }}>{waveformLabels[idx]}</span>
                <span className={aligned ? 'waveform-badge ok' : 'waveform-badge'}>
                  {aligned ? 'ALIGNED' : `${val >= 0 ? '+' : ''}${val.toFixed(2)}s`}
                </span>
              </div>
              <svg viewBox="0 0 360 44" className="waveform-svg" aria-hidden="true">
                <line x1="0" y1="22" x2="360" y2="22" className="wave-axis" />
                <line x1="180" y1="2" x2="180" y2="42" className={aligned ? 'wave-ref ok' : 'wave-ref'} />
                <path
                  d={buildFootstepWavePath(shiftPx, idx + 1)}
                  fill="none"
                  stroke={aligned ? '#e9c46f' : stroke}
                  strokeWidth="1.9"
                />
              </svg>
              <input
                type="range"
                min={-2}
                max={2}
                step={0.05}
                value={val}
                aria-label={`${waveformLabels[idx]} timing offset`}
                onChange={(e) => onOffsetChange(idx, Number(e.target.value))}
              />
            </div>
          )
        })}
      </div>
    </ConsoleModalShell>
  )
}

/* -------------------------------------------------------------------------- */
/* 3. Level 5 — SurveillanceModal                                             */
/* -------------------------------------------------------------------------- */

export type SurveillanceFrame = {
  id: string
  timestamp: string
  symbol: 'clock' | 'door' | 'chair' | 'shadow' | 'light' | 'eye' | string
  caption: string
}

export type SurveillanceModalProps = {
  title?: string
  subtitle?: string
  hint?: string
  frames: SurveillanceFrame[]
  order: string[]
  phaseOffsets: [number, number, number]
  bankLabels?: [string, string, string]
  orderAligned?: boolean
  phaseAligned?: boolean
  onSwapSlots: (indexA: number, indexB: number) => void
  onPhaseChange: (bankIndex: 0 | 1 | 2, value: number) => void
  onReset?: () => void
  onClose: () => void
}

function SurveillanceIcon({ symbol }: { symbol: string }) {
  switch (symbol) {
    case 'clock':
      return (
        <svg viewBox="0 0 48 48" className="surv-icon" aria-hidden="true">
          <circle cx="24" cy="24" r="16" />
          <path d="M24 13v11l8 5" />
        </svg>
      )
    case 'door':
      return (
        <svg viewBox="0 0 48 48" className="surv-icon" aria-hidden="true">
          <rect x="13" y="8" width="22" height="32" rx="1" />
          <path d="M29 24h2" />
          <path d="M18 40L28 12" strokeDasharray="2 3" opacity="0.55" />
        </svg>
      )
    case 'chair':
      return (
        <svg viewBox="0 0 48 48" className="surv-icon" aria-hidden="true">
          <path d="M16 12v16h16V12" />
          <path d="M16 28v10M32 28v10M15 22h18" />
        </svg>
      )
    case 'light':
      return (
        <svg viewBox="0 0 48 48" className="surv-icon" aria-hidden="true">
          <path d="M14 14h20l5 16H9l5-16z" />
          <path d="M24 8v6M18 35l-2 6M24 35v7M30 35l2 6" />
        </svg>
      )
    case 'eye':
      return (
        <svg viewBox="0 0 48 48" className="surv-icon" aria-hidden="true">
          <path d="M7 24s7-11 17-11 17 11 17 11-7 11-17 11S7 24 7 24z" />
          <circle cx="24" cy="24" r="5" />
        </svg>
      )
    default:
      return (
        <svg viewBox="0 0 48 48" className="surv-icon" aria-hidden="true">
          <circle cx="24" cy="14" r="5" />
          <path d="M16 38c1-10 3-16 8-16s7 6 8 16" />
          <path d="M9 40h30" opacity="0.45" />
        </svg>
      )
  }
}

export function SurveillanceModal({
  title = 'WAITING ROOM SURVEILLANCE',
  subtitle = 'Order the three captured frames by timestamp, then shift the lighting banks to stabilize the Echo cycle.',
  hint = 'Click two frames to swap their slots.',
  frames,
  order,
  phaseOffsets,
  bankLabels = ['BANK A · WEST', 'BANK B · CENTER', 'BANK C · EAST'],
  orderAligned = false,
  phaseAligned = false,
  onSwapSlots,
  onPhaseChange,
  onReset,
  onClose,
}: SurveillanceModalProps) {
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null)
  const frameMap = new Map(frames.map((f) => [f.id, f]))

  const handleSlotClick = (idx: number) => {
    if (selectedSlot === null) {
      setSelectedSlot(idx)
    } else if (selectedSlot === idx) {
      setSelectedSlot(null)
    } else {
      onSwapSlots(selectedSlot, idx)
      setSelectedSlot(null)
    }
  }

  return (
    <ConsoleModalShell
      kicker={`MONITOR 05 · ${orderAligned && phaseAligned ? 'STABILIZED' : 'DESYNCHRONIZED'}`}
      title={title}
      subtitle={subtitle}
      className={`surv-panel${orderAligned && phaseAligned ? ' is-solved' : ''}`}
      onClose={onClose}
      footer={
        onReset ? (
          <button type="button" className="console-btn-ghost" onClick={onReset}>
            RESET
          </button>
        ) : undefined
      }
    >
      <div className="patch-hint-line">{hint}</div>

      <div className="surv-grid">
        {order.slice(0, 3).map((frameId, idx) => {
          const frame = frameMap.get(frameId)
          const selected = selectedSlot === idx
          return (
            <div
              key={`${idx}-${frameId}`}
              className={`surv-card${selected ? ' selected' : ''}${orderAligned ? ' aligned' : ''}`}
            >
              <button
                type="button"
                className="surv-card-btn"
                onClick={() => handleSlotClick(idx)}
                aria-pressed={selected}
              >
                <div className="surv-card-top">
                  <span>SLOT 0{idx + 1}</span>
                  <span>{frame?.timestamp ?? '--:--'}</span>
                </div>
                <div className="surv-viewport">
                  <SurveillanceIcon symbol={frame?.symbol ?? 'shadow'} />
                  <span className="surv-scanlines" aria-hidden="true" />
                </div>
                <div className="surv-caption">{frame?.caption ?? 'NO SIGNAL'}</div>
              </button>
              <div className="surv-swap-row">
                <button
                  type="button"
                  className="surv-mini-btn"
                  disabled={idx === 0}
                  aria-label={`Move slot ${idx + 1} left`}
                  onClick={() => onSwapSlots(idx, idx - 1)}
                >
                  ←
                </button>
                <button
                  type="button"
                  className="surv-mini-btn"
                  disabled={idx >= 2}
                  aria-label={`Move slot ${idx + 1} right`}
                  onClick={() => onSwapSlots(idx, idx + 1)}
                >
                  →
                </button>
              </div>
            </div>
          )
        })}
      </div>

      <div className="waveform-section">
        <div className="fuse-tray-label">LIGHTING-BANK PHASE OFFSET (−1.0s TO +1.0s)</div>
        {([0, 1, 2] as const).map((idx) => {
          const val = phaseOffsets[idx] ?? 0
          // Map offset into % shift across a 2.35s cycle window
          const windowPct = (((val + 2.35) % 2.35) / 2.35) * 100
          return (
            <div key={idx} className={`phase-bank-row${phaseAligned ? ' aligned' : ''}`}>
              <div className="waveform-meta">
                <span>{bankLabels[idx]}</span>
                <span className="waveform-badge">
                  {val >= 0 ? '+' : ''}
                  {val.toFixed(2)}s
                </span>
              </div>
              <div className="phase-strip" aria-hidden="true">
                <span
                  className="phase-window-stable"
                  style={{ left: `${windowPct}%` }}
                />
                <span
                  className="phase-window-stable wrap"
                  style={{ left: `${windowPct - 100}%` }}
                />
                <i className="phase-center-mark" />
              </div>
              <input
                type="range"
                min={-1}
                max={1}
                step={0.05}
                value={val}
                aria-label={`${bankLabels[idx]} phase offset`}
                onChange={(e) => onPhaseChange(idx, Number(e.target.value))}
              />
            </div>
          )
        })}
      </div>
    </ConsoleModalShell>
  )
}

/* -------------------------------------------------------------------------- */
/* 4. Level 6 — PhotoBoardModal                                               */
/* -------------------------------------------------------------------------- */

export type PhotoSlide = 'left' | 'center' | 'right'
export type PhotoRotation = 0 | 90 | 180 | 270

export type PhotoFragmentState = {
  id: string
  label?: string
  slide: PhotoSlide
  rotate: PhotoRotation
}

export type PhotoBoardModalProps = {
  title?: string
  subtitle?: string
  hint?: string
  fragments: [PhotoFragmentState, PhotoFragmentState, PhotoFragmentState]
  aligned?: boolean
  targetSlides?: [PhotoSlide, PhotoSlide, PhotoSlide]
  onSlide: (index: 0 | 1 | 2, slide: PhotoSlide) => void
  onRotate: (index: 0 | 1 | 2, rotate: PhotoRotation) => void
  onReset?: () => void
  onClose: () => void
}

const SLIDE_X_PX: Record<PhotoSlide, number> = {
  left: -102,
  center: 0,
  right: 102,
}

const DEFAULT_TARGET_SLIDES: [PhotoSlide, PhotoSlide, PhotoSlide] = ['left', 'center', 'right']

function PhotoPieceArt({ pieceIndex }: { pieceIndex: 0 | 1 | 2 }) {
  // Full 300x132 artwork of two brothers by a bright window, sliced into 3x 100px strips
  const viewX = pieceIndex * 100
  return (
    <svg viewBox={`${viewX} 0 100 132`} className="photo-piece-svg" aria-hidden="true">
      {/* Warm sunlit wall + window */}
      <rect x="0" y="0" width="300" height="132" fill="#2a241d" />
      <rect x="38" y="14" width="224" height="72" fill="#4f4638" />
      <rect x="46" y="22" width="100" height="56" fill="#c9b489" opacity="0.58" />
      <rect x="154" y="22" width="100" height="56" fill="#c9b489" opacity="0.58" />
      {/* Table horizon */}
      <rect x="0" y="102" width="300" height="30" fill="#3a2f22" />
      {/* Older brother (left-center) */}
      <circle cx="122" cy="52" r="14" fill="#d9c6a3" opacity="0.88" />
      <path d="M96 106c2-24 10-38 26-38s24 14 26 38z" fill="#6f808c" opacity="0.92" />
      {/* Arm reaching gently across younger brother's shoulder */}
      <path d="M138 78c14-1 26 3 34 8" stroke="#6f808c" strokeWidth="9" strokeLinecap="round" fill="none" />
      {/* Younger brother (right-center) */}
      <circle cx="176" cy="64" r="12" fill="#e2d1b1" opacity="0.92" />
      <path d="M155 108c2-20 8-30 21-30s19 10 21 30z" fill="#a88b62" opacity="0.94" />
      {/* Edge registration notches */}
      <path d="M99 10v112M199 10v112" stroke="#f0d7a2" strokeDasharray="3 5" strokeOpacity="0.45" />
    </svg>
  )
}

export function PhotoBoardModal({
  title = 'DINING TABLE — PHOTOGRAPH BOARD',
  subtitle = 'Slide and rotate all three torn fragments until the brothers align inside the frame.',
  hint = 'Click a fragment to rotate 90°, or use L / C / R to move it along the table.',
  fragments,
  aligned,
  targetSlides = DEFAULT_TARGET_SLIDES,
  onSlide,
  onRotate,
  onReset,
  onClose,
}: PhotoBoardModalProps) {
  const computedAligned =
    aligned ??
    fragments.every((f, i) => f.slide === targetSlides[i] && f.rotate === 0)

  const nextRotation = (r: PhotoRotation): PhotoRotation =>
    (((r + 90) % 360) as PhotoRotation)

  return (
    <ConsoleModalShell
      kicker={`MEMORY BOARD 06 · ${computedAligned ? 'ALIGNED' : 'FRAGMENTED'}`}
      title={title}
      subtitle={subtitle}
      className={`photo-panel${computedAligned ? ' is-solved' : ''}`}
      onClose={onClose}
      footer={
        onReset ? (
          <button type="button" className="console-btn-ghost" onClick={onReset}>
            SCATTER
          </button>
        ) : undefined
      }
    >
      <div className="patch-hint-line">{hint}</div>

      <div className={`photo-mat${computedAligned ? ' aligned' : ''}`}>
        {/* Subtle silhouette target guide */}
        <div className="photo-silhouette-guide" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>

        {/* 3 interactive torn fragments */}
        {([0, 1, 2] as const).map((idx) => {
          const frag = fragments[idx]
          const tx = SLIDE_X_PX[frag.slide]
          return (
            <button
              key={frag.id}
              type="button"
              className={`photo-fragment${computedAligned ? ' aligned' : ''}`}
              style={{
                transform: `translate(calc(-50% + ${tx}px), -50%) rotate(${frag.rotate}deg)`,
                zIndex: computedAligned ? 2 : 3 - idx,
              }}
              aria-label={`${frag.label ?? `Fragment ${idx + 1}`}, position ${frag.slide}, ${frag.rotate} degrees. Click to rotate.`}
              onClick={() => onRotate(idx, nextRotation(frag.rotate))}
            >
              <PhotoPieceArt pieceIndex={idx} />
              <span className="photo-frag-tag">0{idx + 1}</span>
            </button>
          )
        })}

        {computedAligned && <div className="photo-aligned-banner">MEMORY ALIGNED</div>}
      </div>

      <div className="photo-controls-grid">
        {([0, 1, 2] as const).map((idx) => {
          const frag = fragments[idx]
          return (
            <div key={frag.id} className="photo-ctrl-card">
              <div className="photo-ctrl-head">
                <span>{frag.label ?? `PIECE 0${idx + 1}`}</span>
                <small>{frag.rotate}°</small>
              </div>
              <div className="photo-slide-group">
                {(['left', 'center', 'right'] as const).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    className={frag.slide === pos ? 'photo-btn active' : 'photo-btn'}
                    onClick={() => onSlide(idx, pos)}
                  >
                    {pos[0].toUpperCase()}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="photo-btn photo-rot-btn"
                onClick={() => onRotate(idx, nextRotation(frag.rotate))}
              >
                ↻ ROTATE 90°
              </button>
            </div>
          )
        })}
      </div>
    </ConsoleModalShell>
  )
}

/* -------------------------------------------------------------------------- */
/* 5. Level 7 — ObservationMapModal                                           */
/* -------------------------------------------------------------------------- */

export type ObservationConfigId = 1 | 2 | 3

export type ObservationMapModalProps = {
  title?: string
  subtitle?: string
  activeConfig?: ObservationConfigId
  targetPath?: string[]
  solved?: boolean
  onSelectConfig?: (cfg: ObservationConfigId) => void
  onClose: () => void
}

const CONFIG_DIAGRAMS: Array<{
  id: ObservationConfigId
  label: string
  status: string
  blockedLinks: string[]
  openPath: string
}> = [
  {
    id: 1,
    label: 'CONFIG I',
    status: 'WEST LINK',
    blockedLinks: ['east-north', 'west-east'],
    openPath: 'M 90 124 L 40 80',
  },
  {
    id: 2,
    label: 'CONFIG II',
    status: 'BRIDGE LINK',
    blockedLinks: ['east-north'],
    openPath: 'M 90 124 L 40 80 L 140 80',
  },
  {
    id: 3,
    label: 'CONFIG III',
    status: 'FULL ROUTE',
    blockedLinks: [],
    openPath: 'M 90 124 L 40 80 L 140 80 L 90 34',
  },
]

export function ObservationMapModal({
  title = 'OBSERVATION WING — PARTITION SCHEMATICS',
  subtitle = 'Target route: Gallery → West → East → North Control.',
  activeConfig = 1,
  targetPath = ['GALLERY', 'WEST', 'EAST', 'NORTH CTRL'],
  solved = false,
  onSelectConfig,
  onClose,
}: ObservationMapModalProps) {
  return (
    <ConsoleModalShell
      kicker={`BLUEPRINT 07 · ${solved ? 'ROUTE OPEN' : `ACTIVE: CONFIG ${activeConfig}`}`}
      title={title}
      subtitle={subtitle}
      className={`obs-panel${solved ? ' is-solved' : ''}`}
      onClose={onClose}
      footer={
        <span className="obs-target-crumb">
          {targetPath.join(' → ')}
        </span>
      }
    >
      <div className="obs-grid">
        {CONFIG_DIAGRAMS.map((cfg) => {
          const isActive = activeConfig === cfg.id
          const blockWE = cfg.blockedLinks.includes('west-east')
          const blockEN = cfg.blockedLinks.includes('east-north')
          return (
            <button
              key={cfg.id}
              type="button"
              className={`obs-card${isActive ? ' active' : ''}${cfg.id === 3 ? ' complete' : ''}`}
              onClick={() => onSelectConfig?.(cfg.id)}
              aria-pressed={isActive}
            >
              <div className="obs-card-head">
                <strong>{cfg.label}</strong>
                <span>{isActive ? 'ACTIVE' : cfg.status}</span>
              </div>
              <svg viewBox="0 0 180 156" className="obs-svg" aria-hidden="true">
                <defs>
                  <marker
                    id={`obs-arr-${cfg.id}`}
                    markerWidth="6"
                    markerHeight="6"
                    refX="4"
                    refY="3"
                    orient="auto"
                  >
                    <path d="M0,0 L6,3 L0,6 Z" fill={cfg.id === 3 ? '#e9c46f' : '#78d2e8'} />
                  </marker>
                </defs>
                {/* Outer wing perimeter */}
                <rect x="10" y="10" width="160" height="136" className="obs-wall-outer" />

                {/* Partitions */}
                {blockWE && <line x1="90" y1="54" x2="90" y2="104" className="obs-wall-block" />}
                {blockEN && <line x1="112" y1="52" x2="162" y2="52" className="obs-wall-block" />}

                {/* Active path arrows */}
                <path
                  d={cfg.openPath}
                  fill="none"
                  className={cfg.id === 3 ? 'obs-route complete' : 'obs-route'}
                  markerEnd={`url(#obs-arr-${cfg.id})`}
                />

                {/* Room nodes */}
                <g className="obs-node">
                  <rect x="52" y="112" width="76" height="24" rx="2" />
                  <text x="90" y="128">GALLERY</text>
                </g>
                <g className="obs-node">
                  <rect x="18" y="68" width="44" height="24" rx="2" />
                  <text x="40" y="84">WEST</text>
                </g>
                <g className="obs-node">
                  <rect x="118" y="68" width="44" height="24" rx="2" />
                  <text x="140" y="84">EAST</text>
                </g>
                <g className="obs-node">
                  <rect x="46" y="18" width="88" height="24" rx="2" />
                  <text x="90" y="34">NORTH CTRL</text>
                </g>
              </svg>
            </button>
          )
        })}
      </div>
    </ConsoleModalShell>
  )
}
