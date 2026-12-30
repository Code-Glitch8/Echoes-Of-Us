import { CHAPTER_CONFIGS } from '../data/chapters'
import { CHAPTER_TITLES } from '../data/narrative'
import { ACTION_LABELS } from '../data/types'
import type {
  Action,
  Bindings,
  ChapterId,
  ClueDef,
  EchoStatus,
  EchoTrackId,
  EchoTrackSnapshot,
} from '../data/types'
import { EchoTrackHUD } from './EchoTrackHUD'

const keyName = (c: string) =>
  (
    {
      Space: 'SPACE',
      ShiftLeft: 'SHIFT',
      ShiftRight: 'SHIFT',
      ControlLeft: 'CTRL',
      Escape: 'ESC',
      ArrowUp: '↑',
      ArrowDown: '↓',
      ArrowLeft: '←',
      ArrowRight: '→',
    } as Record<string, string>
  )[c] ?? c.replace('Key', '').replace('Digit', '')

export type HUDProps = {
  chapter: ChapterId
  objective: string
  echoStatus: EchoStatus
  position: { x: number; z: number }
  nearbyPrompt: string | null
  subtitle: string | null
  activeClue: ClueDef | null
  onCloseClue: () => void
  bindings: Bindings
  onReplay: () => void
  onPause: () => void
  sequenceProgress?: string | null
  stageProgress?: string | null
  timerSeconds?: number | null
  carryingLabel?: string | null
  checkpointNotice?: string | null
  echoTracks?: EchoTrackSnapshot[]
  requiredTracks?: number
  onSelectTrack?: (id: EchoTrackId) => void
  onToggleArmTrack?: (id: EchoTrackId) => void
  onClearTrack?: (id: EchoTrackId) => void
  hintAvailable?: boolean
  hintOpen?: boolean
  onOpenHint?: () => void
}

export function HUD({
  chapter,
  objective,
  echoStatus,
  position,
  nearbyPrompt,
  subtitle,
  activeClue,
  onCloseClue,
  bindings,
  onReplay,
  onPause,
  sequenceProgress,
  stageProgress,
  timerSeconds,
  carryingLabel,
  checkpointNotice,
  echoTracks,
  requiredTracks,
  onSelectTrack,
  onToggleArmTrack,
  onClearTrack,
  hintAvailable = false,
  hintOpen = false,
  onOpenHint,
}: HUDProps) {
  const meta = CHAPTER_TITLES[chapter]
  const cfg = CHAPTER_CONFIGS[chapter]
  const minX = cfg.bounds.minX - 0.3
  const maxX = cfg.bounds.maxX + 0.3
  const minZ = cfg.bounds.minZ - 0.4
  const maxZ = cfg.bounds.maxZ + 0.4
  const wSpan = maxX - minX
  const dSpan = maxZ - minZ

  const echoLabel: Record<EchoStatus, string> = {
    recording: 'RECORDING',
    ready: 'RECORDING READY',
    active: 'ECHO ACTIVE',
    finished: 'ECHO FINISHED',
  }

  const saveKey = keyName(bindings.saveEcho ?? 'KeyT')
  const replayKey = keyName(bindings.replay ?? 'KeyR')
  const syncKey = keyName(bindings.syncEchoes ?? 'KeyG')
  const hintKey = keyName(bindings.hint ?? 'KeyH')

  return (
    <>
      {nearbyPrompt && !activeClue ? (
        <div className="crosshair-hand" aria-label="Interact">
          <svg
            viewBox="0 0 24 24"
            width="28"
            height="28"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11" />
            <path d="M12 10.5V4.5a1.5 1.5 0 0 1 3 0V11" />
            <path d="M15 10.5V6.5a1.5 1.5 0 0 1 3 0V13a6 6 0 0 1-6 6h-1.2a6 6 0 0 1-4.8-2.4l-2.3-3.1a1.5 1.5 0 0 1 2.2-2l1.1 1.1V8.5a1.5 1.5 0 0 1 3 0" />
          </svg>
        </div>
      ) : (
        <div className="crosshair"><i /></div>
      )}

      {/* Chapter-aware Minimap */}
      <div className="mini-map">
        <div className="map-label">{meta.name}</div>
        <div className="map-room">
          {cfg.platforms.map((p, i) => (
            <span
              key={`plat-${i}`}
              className="map-ledge"
              style={{
                left: `${((p.x - p.w * 0.5 - minX) / wSpan) * 100}%`,
                top: `${((p.z - p.d * 0.5 - minZ) / dSpan) * 100}%`,
                width: `${(p.w / wSpan) * 100}%`,
                height: `${(p.d / dSpan) * 100}%`,
              }}
            >
              {p.w >= 2.0 ? 'LEDGE' : ''}
            </span>
          ))}
          {cfg.mechanisms.map((m) => (
            <span
              key={m.id}
              className="map-obstacle"
              style={{
                left: `${((m.x - minX) / wSpan) * 100}%`,
                top: `${((m.z - minZ) / dSpan) * 100}%`,
                width: m.kind === 'switch' ? '7%' : '11%',
                height: m.kind === 'switch' ? '7%' : '9%',
                background:
                  m.kind === 'anchor'
                    ? 'rgba(245,204,132,0.42)'
                    : m.kind === 'switch'
                      ? 'rgba(232,158,76,0.52)'
                      : 'rgba(104,218,212,0.38)',
                borderColor:
                  m.kind === 'anchor'
                    ? 'rgba(255,220,152,0.85)'
                    : 'rgba(116,238,230,0.85)',
              }}
            />
          ))}
          {cfg.colliders.map((o) => (
            <i
              key={o.id}
              className="map-obstacle"
              style={{
                left: `${((o.x - minX) / wSpan) * 100}%`,
                top: `${((o.z - minZ) / dSpan) * 100}%`,
                width: `${(o.w / wSpan) * 100}%`,
                height: `${(o.d / dSpan) * 100}%`,
              }}
            />
          ))}
          <span
            className="map-player"
            style={{
              left: `${Math.max(4, Math.min(96, ((position.x - minX) / wSpan) * 100))}%`,
              top: `${Math.max(4, Math.min(96, ((position.z - minZ) / dSpan) * 100))}%`,
            }}
          />
        </div>
      </div>

      <div className="hud-top">
        <span className="hud-top-left">
          {meta.code}
          {stageProgress && <b className="stage-badge">{stageProgress}</b>}
        </span>
        <span>{meta.area}</span>
      </div>

      <div className="echo-status">
        <span
          className={
            echoStatus === 'active'
              ? 'status-light active'
              : echoStatus === 'ready'
                ? 'status-light ready'
                : 'status-light'
          }
        />
        {echoLabel[echoStatus]}
      </div>

      {/* Stacked top-right timer + 3-track Echo HUD so widgets never collide */}
      {((timerSeconds != null && timerSeconds > 0) || (echoTracks && echoTracks.length > 0)) && (
        <div className="hud-right-widgets">
          {timerSeconds != null && timerSeconds > 0 && (
            <div className="puzzle-timer">
              <span className="status-light ready" />
              INTERLOCK {timerSeconds.toFixed(1)}s
            </div>
          )}
          {echoTracks && echoTracks.length > 0 && (
            <EchoTrackHUD
              tracks={echoTracks}
              requiredTracks={requiredTracks}
              onSelect={onSelectTrack}
              onToggleArm={onToggleArmTrack}
              onClear={onClearTrack}
              bindings={bindings}
            />
          )}
        </div>
      )}

      {/* Top-center status pills (carry + checkpoint notice) */}
      {(carryingLabel || checkpointNotice) && (
        <div className="hud-center-pills">
          {carryingLabel && (
            <div className="carry-pill" role="status" aria-live="polite">
              <span className="carry-pill-dot" />
              <span>CARRYING</span>
              <span className="carry-pill-sep">·</span>
              <strong>{carryingLabel}</strong>
              <span className="carry-pill-sep">·</span>
              <span className="carry-pill-key">[{keyName(bindings.interact)}] DROP</span>
            </div>
          )}
          {checkpointNotice && (
            <div className="checkpoint-pill" role="status" aria-live="polite">
              <span className="checkpoint-pill-dot" />
              <span>{checkpointNotice}</span>
            </div>
          )}
        </div>
      )}

      {nearbyPrompt && !activeClue && (
        <div className="interact-prompt">{nearbyPrompt}</div>
      )}

      {subtitle && (
        <div className="voice-subtitle">“{subtitle}”</div>
      )}

      {activeClue && (
        <div className="clue-card" onClick={onCloseClue}>
          <div className="panel-kicker">MEMORY FRAGMENT</div>
          <h3>{activeClue.title}</h3>
          <p>{activeClue.excerpt}</p>
          <span>Press E or click to close</span>
        </div>
      )}

      <div className="hud-bottom">
        <div className="objective">
          <span className="objective-dot" />
          {objective}
          {sequenceProgress && <b className="seq-tag"> [{sequenceProgress}]</b>}
        </div>
        <div className="controls-strip">
          {keyName(bindings.forward)}{keyName(bindings.left)}{keyName(bindings.back)}{keyName(bindings.right)} MOVE ·{' '}
          {keyName(bindings.crouch)} CROUCH · {keyName(bindings.jump)} JUMP · {keyName(bindings.interact)} {ACTION_LABELS.interact.toUpperCase()} ·{' '}
          {saveKey} SAVE · {replayKey} PLAY · {syncKey} SYNC · {hintKey} HINT · J JOURNAL · M MUTE · {keyName(bindings.pause)} PAUSE
        </div>
      </div>

      <div className="game-actions">
        {hintAvailable && onOpenHint && (
          <button
            type="button"
            className={`hint-hud-button${hintOpen ? ' active' : ''}`}
            aria-label={`Toggle hint (${hintKey})`}
            title={`Hint (${hintKey})`}
            onClick={onOpenHint}
          >
            ?
          </button>
        )}
        <button type="button" className="replay-button" onClick={onReplay}>
          ↻ &nbsp; REPLAY
        </button>
        <button type="button" className="pause-button" onClick={onPause} aria-label="Pause">
          Ⅱ
        </button>
      </div>
    </>
  )
}

export type _UnusedActionCheck = Action
