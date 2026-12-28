import type { MouseEvent, PointerEvent } from 'react'

export type KeypadModalProps = {
  title: string
  hint: string
  codeLength: number
  value: string
  error: boolean
  onDigit: (d: string) => void
  onBackspace: () => void
  onClear: () => void
  onSubmit: () => void
  onClose: () => void
}

const KEY_ROWS: ReadonlyArray<ReadonlyArray<{ label: string; kind: 'digit' | 'clear' | 'backspace'; aria: string }>> = [
  [
    { label: '1', kind: 'digit', aria: 'Digit 1' },
    { label: '2', kind: 'digit', aria: 'Digit 2' },
    { label: '3', kind: 'digit', aria: 'Digit 3' },
  ],
  [
    { label: '4', kind: 'digit', aria: 'Digit 4' },
    { label: '5', kind: 'digit', aria: 'Digit 5' },
    { label: '6', kind: 'digit', aria: 'Digit 6' },
  ],
  [
    { label: '7', kind: 'digit', aria: 'Digit 7' },
    { label: '8', kind: 'digit', aria: 'Digit 8' },
    { label: '9', kind: 'digit', aria: 'Digit 9' },
  ],
  [
    { label: 'CLR', kind: 'clear', aria: 'Clear input' },
    { label: '0', kind: 'digit', aria: 'Digit 0' },
    { label: '⌫', kind: 'backspace', aria: 'Backspace' },
  ],
]

export function KeypadModal({
  title,
  hint,
  codeLength,
  value,
  error,
  onDigit,
  onBackspace,
  onClear,
  onSubmit,
  onClose,
}: KeypadModalProps) {
  const stopPointer = (e: PointerEvent | MouseEvent) => {
    e.stopPropagation()
  }

  const handleBackdropClick = (e: MouseEvent<HTMLDivElement>) => {
    e.stopPropagation()
    onClose()
  }

  const handleKeyPress = (
    e: MouseEvent<HTMLButtonElement>,
    item: { label: string; kind: 'digit' | 'clear' | 'backspace' },
  ) => {
    e.stopPropagation()
    if (item.kind === 'digit') {
      if (value.length < codeLength) onDigit(item.label)
      return
    }
    if (item.kind === 'clear') {
      onClear()
      return
    }
    onBackspace()
  }

  const slots = Array.from({ length: codeLength }, (_, i) => value[i] ?? null)

  return (
    <div
      className="keypad-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={handleBackdropClick}
      onMouseDown={stopPointer}
      onPointerDown={stopPointer}
    >
      <div
        className={`keypad-panel${error ? ' keypad-error' : ''}`}
        onClick={stopPointer}
        onMouseDown={stopPointer}
        onPointerDown={stopPointer}
      >
        <div className="keypad-header">
          <div>
            <div className="panel-kicker">ACCESS TERMINAL</div>
            <h3>{title}</h3>
          </div>
          <button
            type="button"
            className="keypad-close"
            aria-label="Close keypad"
            onClick={(e) => {
              e.stopPropagation()
              onClose()
            }}
          >
            ×
          </button>
        </div>

        <p className="keypad-hint">{hint}</p>

        <div
          className={`keypad-display${error ? ' is-error' : ''}`}
          aria-live="polite"
          aria-label={`Entered ${value.length} of ${codeLength} digits`}
        >
          {slots.map((ch, idx) => (
            <span
              key={idx}
              className={`keypad-slot${ch !== null ? ' filled' : ''}`}
            >
              {ch ?? '•'}
            </span>
          ))}
        </div>

        <div className={`keypad-status${error ? ' is-error' : ''}`} role="status">
          {error ? 'ACCESS DENIED — CHECK CODE' : `${value.length} / ${codeLength} DIGITS`}
        </div>

        <div className="keypad-grid">
          {KEY_ROWS.flat().map((item) => (
            <button
              key={item.label}
              type="button"
              className={`keypad-btn${item.kind !== 'digit' ? ' keypad-btn-util' : ''}`}
              aria-label={item.aria}
              onClick={(e) => handleKeyPress(e, item)}
              onMouseDown={stopPointer}
              onPointerDown={stopPointer}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="keypad-btn keypad-btn-submit"
          onClick={(e) => {
            e.stopPropagation()
            onSubmit()
          }}
          onMouseDown={stopPointer}
          onPointerDown={stopPointer}
        >
          UNLOCK
        </button>

        <div className="keypad-keys-hint">0–9 · ENTER · ESC / E</div>
      </div>
    </div>
  )
}
