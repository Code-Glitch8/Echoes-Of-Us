import type { MouseEvent, PointerEvent } from 'react'

export type HintPanelProps = {
  chapterTitle?: string
  hints: readonly string[]
  tier: 1 | 2 | 3
  onNextTier: () => void
  onClose: () => void
  hintKeyLabel?: string
}

export function HintPanel({
  chapterTitle,
  hints,
  tier,
  onNextTier,
  onClose,
  hintKeyLabel = 'H',
}: HintPanelProps) {
  const maxTier = Math.max(1, Math.min(3, hints.length)) as 1 | 2 | 3
  const clampedTier = Math.max(1, Math.min(maxTier, tier)) as 1 | 2 | 3
  const visibleHints = hints.slice(0, clampedTier)

  const stop = (e: MouseEvent | PointerEvent) => {
    e.stopPropagation()
  }

  return (
    <aside
      className="hint-panel"
      role="dialog"
      aria-label="Progressive Hint"
      aria-live="polite"
      onClick={stop}
      onMouseDown={stop}
      onPointerDown={stop}
    >
      <div className="hint-panel-head">
        <span className="panel-kicker">
          HINT {clampedTier}/{maxTier}
          {chapterTitle ? ` · ${chapterTitle}` : ''}
        </span>
        <div className="hint-tier-pips" aria-hidden="true">
          {Array.from({ length: maxTier }, (_, idx) => (
            <i key={idx} className={idx < clampedTier ? 'filled' : ''} />
          ))}
        </div>
      </div>

      <div className="hint-panel-body">
        {visibleHints.map((text, idx) => {
          const isCurrent = idx === visibleHints.length - 1
          return (
            <p
              key={idx}
              className={isCurrent ? 'hint-line current' : 'hint-line prior'}
            >
              <span className="hint-step-tag">0{idx + 1}</span>
              <span>{text}</span>
            </p>
          )
        })}
      </div>

      <div className="hint-panel-actions">
        {clampedTier < maxTier && (
          <button
            type="button"
            className="hint-btn hint-btn-next"
            onClick={(e) => {
              e.stopPropagation()
              onNextTier()
            }}
          >
            NEXT HINT
          </button>
        )}
        <button
          type="button"
          className="hint-btn"
          onClick={(e) => {
            e.stopPropagation()
            onClose()
          }}
        >
          CLOSE ({hintKeyLabel} / ESC)
        </button>
      </div>
    </aside>
  )
}
