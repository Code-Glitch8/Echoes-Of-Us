import type { MouseEvent } from 'react'
import type { Bindings, EchoTrackId, EchoTrackSnapshot, EchoTrackStatus } from '../data/types'

const formatKey = (code: string) =>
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
  )[code] ?? code.replace('Key', '').replace('Digit', '')

const STATUS_LABEL: Record<EchoTrackStatus, string> = {
  empty: 'EMPTY',
  saved: 'SAVED',
  armed: 'ARMED',
  playing: 'PLAYING',
  stable: 'STABLE',
  phased: 'PHASED',
  finished: 'DONE',
}

export type EchoTrackHUDProps = {
  tracks: EchoTrackSnapshot[]
  requiredTracks?: number
  onSelect?: (id: EchoTrackId) => void
  onToggleArm?: (id: EchoTrackId) => void
  onClear?: (id: EchoTrackId) => void
  bindings?: Partial<
    Pick<
      Bindings,
      'selectEchoA' | 'selectEchoB' | 'selectEchoC' | 'saveEcho' | 'replay' | 'syncEchoes'
    >
  >
}

export function EchoTrackHUD({
  tracks,
  requiredTracks,
  onSelect,
  onToggleArm,
  onClear,
  bindings,
}: EchoTrackHUDProps) {
  const keyA = formatKey(bindings?.selectEchoA ?? 'Digit1')
  const keyB = formatKey(bindings?.selectEchoB ?? 'Digit2')
  const keyC = formatKey(bindings?.selectEchoC ?? 'Digit3')
  const keySave = formatKey(bindings?.saveEcho ?? 'KeyT')
  const keyPlay = formatKey(bindings?.replay ?? 'KeyR')
  const keySync = formatKey(bindings?.syncEchoes ?? 'KeyG')

  const populatedCount = tracks.filter((t) => t.status !== 'empty').length

  const handleClear = (e: MouseEvent<HTMLButtonElement>, id: EchoTrackId) => {
    e.stopPropagation()
    onClear?.(id)
  }

  const handleArm = (e: MouseEvent<HTMLButtonElement>, track: EchoTrackSnapshot) => {
    e.stopPropagation()
    if (track.status === 'empty') return
    onToggleArm?.(track.id)
  }

  return (
    <aside className="echo-track-hud" aria-label="Echo Tracks">
      <div className="echo-track-header">
        <span>ECHO TRACKS</span>
        {requiredTracks != null && (
          <span className="echo-track-req">
            {populatedCount}/{requiredTracks}
          </span>
        )}
      </div>

      <div className="echo-track-list">
        {tracks.map((track) => {
          const isEmpty = track.status === 'empty'
          const isActive =
            track.status === 'playing' ||
            track.status === 'stable' ||
            track.status === 'phased'
          const progress =
            isActive && track.duration > 0.01
              ? Math.max(0, Math.min(1, track.playbackTime / track.duration))
              : 0

          return (
            <div
              key={track.id}
              role="button"
              tabIndex={0}
              className={[
                'echo-track-row',
                `track-${track.id.toLowerCase()}`,
                `status-${track.status}`,
                track.selected ? 'is-selected' : '',
                track.armed ? 'is-armed' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              aria-pressed={track.selected}
              aria-label={`Echo track ${track.id}, ${STATUS_LABEL[track.status]}${
                !isEmpty ? `, ${track.duration.toFixed(1)} seconds` : ''
              }`}
              onClick={() => onSelect?.(track.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelect?.(track.id)
                }
              }}
            >
              <span className="echo-track-letter">{track.id}</span>

              <button
                type="button"
                className={`echo-track-pill pill-${track.status}`}
                disabled={isEmpty}
                title={isEmpty ? 'No recording saved' : track.armed ? 'Disarm track' : 'Arm track'}
                onClick={(e) => handleArm(e, track)}
              >
                <i className="echo-track-dot" />
                {STATUS_LABEL[track.status]}
              </button>

              <span className="echo-track-dur">
                {!isEmpty ? `${track.duration.toFixed(1)}s` : '—'}
              </span>

              <button
                type="button"
                className="echo-track-clear"
                disabled={isEmpty}
                aria-label={`Clear track ${track.id}`}
                title={`Clear track ${track.id}`}
                onClick={(e) => handleClear(e, track.id)}
              >
                ×
              </button>

              {progress > 0 && (
                <span
                  className="echo-track-progress"
                  style={{ width: `${(progress * 100).toFixed(1)}%` }}
                />
              )}
            </div>
          )
        })}
      </div>

      <div className="echo-track-legend">
        {keyA}/{keyB}/{keyC} SELECT · {keySave} SAVE · {keyPlay} PLAY · {keySync} SYNC
      </div>
    </aside>
  )
}
