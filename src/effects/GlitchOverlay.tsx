import type { GlitchSnapshot } from '../data/types'

export function GlitchOverlay({
  glitch,
  brightness,
  transitionText,
  transitionVisible,
}: {
  glitch: GlitchSnapshot
  brightness: number
  transitionText: string | null
  transitionVisible: boolean
}) {
  return (
    <>
      {/* Subtle filmic vignette + adjustable brightness filter */}
      <div
        className="vfx-vignette"
        style={{
          background:
            brightness < 1
              ? `radial-gradient(circle at 50% 50%, rgba(0,0,0,${Math.max(0, (1 - brightness) * 0.55)}), rgba(4,7,10,${Math.min(0.88, 0.36 + (1 - brightness) * 0.5)}))`
              : `radial-gradient(circle at 50% 50%, rgba(255,255,255,${Math.min(0.14, (brightness - 1) * 0.14)}), rgba(4,7,10,0.34))`,
        }}
      />

      {/* Restrained chromatic fringe + horizontal tear strip during glitches */}
      {glitch.intensity > 0.02 && (
        <div
          className="vfx-glitch-layer"
          style={{
            boxShadow: glitch.chromatic > 0.2
              ? `inset ${glitch.chromatic}px 0 12px rgba(96,214,235,${glitch.intensity * 0.24}), inset -${glitch.chromatic}px 0 12px rgba(235,162,92,${glitch.intensity * 0.18})`
              : 'none',
            opacity: Math.min(1, glitch.intensity * 1.1),
          }}
        >
          {glitch.tearOpacity > 0.02 && (
            <div
              className="vfx-tear-band"
              style={{
                top: `${glitch.tearY}%`,
                opacity: glitch.tearOpacity,
              }}
            />
          )}
          <div
            className="vfx-scanlines"
            style={{ opacity: glitch.staticAlpha }}
          />
        </div>
      )}

      {/* Smooth inter-chapter transition curtain */}
      <div className={transitionVisible ? 'chapter-curtain visible' : 'chapter-curtain'}>
        {transitionText && <p>{transitionText}</p>}
      </div>
    </>
  )
}
