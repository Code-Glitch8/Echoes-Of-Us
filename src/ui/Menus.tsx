import { CHAPTER_TITLES, ENDING_DIALOGUE } from '../data/narrative'
import { ACTION_LABELS, DEFAULT_SETTINGS } from '../data/types'
import type { Action, ChapterId, GameSettings, GraphicsQuality, SaveData } from '../data/types'

const ACTIONS = Object.keys(ACTION_LABELS) as Action[]
const ALL_CHAPTERS: readonly ChapterId[] = [1, 2, 3, 4, 5, 6, 7, 8]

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

export function MainMenu({
  save,
  preferredChapter,
  onPlayNew,
  onContinue,
  onOpenChapters,
  onOpenSettings,
}: {
  save: SaveData
  preferredChapter?: ChapterId
  onPlayNew: () => void
  onContinue: () => void
  onOpenChapters: () => void
  onOpenSettings: () => void
}) {
  const targetChapter = preferredChapter ?? save.currentChapter
  const canContinue = targetChapter > 1 || save.completedChapters.length > 0
  return (
    <section className="title-screen menu-screen">
      <div className="title-kicker">A FIRST-PERSON PUZZLE MYSTERY · 8 CHAPTERS</div>
      <h1>ECHOES <span>OF</span> US</h1>
      <div className="tagline">TOGETHER AGAIN</div>
      <p className="intro-copy">Some moments refuse to disappear.</p>
      <div className="menu-actions">
        <button className="primary-button" onClick={canContinue ? onContinue : onPlayNew}>
          {canContinue ? `CONTINUE · CH 0${targetChapter}` : 'PLAY'} <span>↗</span>
        </button>
        {canContinue && (
          <button className="secondary-button" onClick={onPlayNew}>NEW GAME</button>
        )}
        <button className="secondary-button" onClick={onOpenChapters}>CHAPTERS</button>
        <button className="secondary-button" onClick={onOpenSettings}>SETTINGS</button>
      </div>
      <div className="title-foot">A story told in the spaces between memories</div>
    </section>
  )
}

export function ChaptersMenu({
  save,
  onSelectChapter,
  onUnlockAll,
  onBack,
}: {
  save: SaveData
  onSelectChapter: (ch: ChapterId) => void
  onUnlockAll: () => void
  onBack: () => void
}) {
  const allUnlocked = ALL_CHAPTERS.every(
    (ch) => ch === 1 || save.unlockedChapters.includes(ch) || save.completedChapters.includes(ch),
  )
  return (
    <section className="overlay-screen">
      <div className="modal-panel chapters-panel">
        <div className="panel-kicker">CAMPAIGN · {save.completedChapters.length}/8 CLEARED</div>
        <h2>CHAPTERS</h2>
        <p className="panel-subtitle">Unlocked chapters are saved locally in your browser.</p>
        <div className="chapter-grid chapter-grid-8">
          {ALL_CHAPTERS.map((ch) => {
            const meta = CHAPTER_TITLES[ch]
            const unlocked =
              ch === 1 || save.unlockedChapters.includes(ch) || save.completedChapters.includes(ch)
            const done = save.completedChapters.includes(ch)
            return (
              <button
                key={ch}
                type="button"
                className={unlocked ? (done ? 'chapter-card cleared' : 'chapter-card') : 'chapter-card locked'}
                disabled={!unlocked}
                onClick={() => onSelectChapter(ch)}
              >
                <span className="chapter-code">
                  {meta?.code ?? `CHAPTER 0${ch}`}{done ? ' · CLEARED' : ''}
                </span>
                <strong>{meta?.name ?? `CHAPTER 0${ch}`}</strong>
                <small>{unlocked ? (meta?.area ?? '') : 'LOCKED'}</small>
              </button>
            )
          })}
        </div>
        <div className="panel-actions">
          {!allUnlocked && (
            <button type="button" className="subtle-button" onClick={onUnlockAll}>
              UNLOCK ALL CHAPTERS
            </button>
          )}
          <button type="button" className="primary-button" onClick={onBack}>BACK</button>
        </div>
      </div>
    </section>
  )
}

export function PauseMenu({
  chapter,
  hasCheckpoint = false,
  onResume,
  onJournal,
  onSettings,
  onReplay,
  onRestartCheckpoint,
  onRestartChapter,
  onMainMenu,
}: {
  chapter: ChapterId
  hasCheckpoint?: boolean
  onResume: () => void
  onJournal: () => void
  onSettings: () => void
  onReplay: () => void
  onRestartCheckpoint?: () => void
  onRestartChapter: () => void
  onMainMenu: () => void
}) {
  const meta = CHAPTER_TITLES[chapter]
  return (
    <section className="overlay-screen">
      <div className="modal-panel">
        <div className="panel-kicker">
          {meta?.code ?? `CHAPTER 0${chapter}`} · {meta?.name ?? ''}
        </div>
        <h2>PAUSED</h2>
        <p className="panel-subtitle">Your current Echo recordings are preserved.</p>
        <div className="stack-actions">
          <button type="button" className="primary-button" onClick={onResume}>RESUME</button>
          <button type="button" className="secondary-button" onClick={onJournal}>MEMORY JOURNAL (J)</button>
          <button type="button" className="secondary-button" onClick={onSettings}>SETTINGS</button>
          <button type="button" className="secondary-button" onClick={() => { onReplay(); onResume() }}>
            REPLAY ARMED ECHOES
          </button>
          {hasCheckpoint && onRestartCheckpoint && (
            <button type="button" className="secondary-button" onClick={onRestartCheckpoint}>
              RESTART FROM CHECKPOINT
            </button>
          )}
          <button type="button" className="text-button" onClick={onRestartChapter}>RESTART CHAPTER</button>
          <button type="button" className="text-button" onClick={onMainMenu}>MAIN MENU</button>
        </div>
      </div>
    </section>
  )
}

export function SettingsMenu({
  settings,
  waitingFor,
  onWaitFor,
  onUpdateSettings,
  onReset,
  onBack,
}: {
  settings: GameSettings
  waitingFor: Action | null
  onWaitFor: (a: Action | null) => void
  onUpdateSettings: (patch: Partial<GameSettings>) => void
  onReset: () => void
  onBack: () => void
}) {
  return (
    <section className="overlay-screen">
      <div className="modal-panel settings-panel">
        <div className="panel-kicker">GAME OPTIONS</div>
        <h2>SETTINGS</h2>
        <p className="panel-subtitle">All preferences save automatically in your browser.</p>

        <div className="setting-sliders">
          <label>
            <span>Mouse sensitivity ({settings.mouseSensitivity.toFixed(1)}×)</span>
            <input
              type="range"
              min={0.3}
              max={2.4}
              step={0.1}
              value={settings.mouseSensitivity}
              onChange={(e) => onUpdateSettings({ mouseSensitivity: Number(e.target.value) })}
            />
          </label>
          <label>
            <span>Master volume ({Math.round(settings.masterVolume * 100)}%)</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.masterVolume}
              onChange={(e) => onUpdateSettings({ masterVolume: Number(e.target.value) })}
            />
          </label>
          <label>
            <span>Music volume ({Math.round(settings.musicVolume * 100)}%)</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) => onUpdateSettings({ musicVolume: Number(e.target.value) })}
            />
          </label>
          <label>
            <span>Visual effects intensity ({Math.round(settings.vfxIntensity * 100)}%)</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.vfxIntensity}
              onChange={(e) => onUpdateSettings({ vfxIntensity: Number(e.target.value) })}
            />
          </label>
          <label>
            <span>Brightness ({Math.round(settings.brightness * 100)}%)</span>
            <input
              type="range"
              min={0.6}
              max={1.4}
              step={0.05}
              value={settings.brightness}
              onChange={(e) => onUpdateSettings({ brightness: Number(e.target.value) })}
            />
          </label>
          <div className="setting-row-inline">
            <span>Reduced glitch effects</span>
            <button
              type="button"
              className={settings.reducedEffects ? 'binding-key listening' : 'binding-key'}
              onClick={() => onUpdateSettings({ reducedEffects: !settings.reducedEffects })}
            >
              {settings.reducedEffects ? 'ON' : 'OFF'}
            </button>
          </div>
          <div className="setting-row-inline">
            <span>Auto-play cutscenes</span>
            <button
              type="button"
              className={settings.autoPlayCutscenes ? 'binding-key listening' : 'binding-key'}
              onClick={() => onUpdateSettings({ autoPlayCutscenes: !settings.autoPlayCutscenes })}
            >
              {settings.autoPlayCutscenes ? 'ON' : 'OFF'}
            </button>
          </div>
          <div className="setting-row-inline">
            <span>Graphics quality</span>
            <select
              value={settings.graphicsQuality}
              onChange={(e) => onUpdateSettings({ graphicsQuality: e.target.value as GraphicsQuality })}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
        </div>

        <div className="binding-section-label">KEY BINDINGS</div>
        <div className="binding-list binding-grid">
          {ACTIONS.map((a) => (
            <div className="binding-row" key={a}>
              <span>{ACTION_LABELS[a]}</span>
              <button
                type="button"
                className={waitingFor === a ? 'binding-key listening' : 'binding-key'}
                onClick={() => onWaitFor(a)}
              >
                {waitingFor === a ? 'PRESS KEY' : keyName(settings.bindings[a] ?? '')}
              </button>
            </div>
          ))}
        </div>

        <div className="panel-actions">
          <button type="button" className="subtle-button" onClick={onReset}>RESET DEFAULTS</button>
          <button type="button" className="primary-button" onClick={onBack}>BACK</button>
        </div>
      </div>
    </section>
  )
}

export function EndingScreen({
  clueCount,
  totalClues,
  onPlayAgain,
  onWatchEnding,
  onMainMenu,
}: {
  clueCount: number
  totalClues: number
  onPlayAgain: () => void
  onWatchEnding: () => void
  onMainMenu: () => void
}) {
  return (
    <section className="overlay-screen ending-screen">
      <div className="ending-inner">
        <div className="title-kicker">EPILOGUE · CHAPTER 08</div>
        <h1>ECHOES <span>OF</span> US</h1>
        <div className="tagline">TOGETHER AGAIN</div>
        <div className="ending-lines">
          {ENDING_DIALOGUE.map((ln, i) => (
            <p key={i}>“{ln}”</p>
          ))}
        </div>
        <div className="ending-meta">Memory fragments recovered: {clueCount} / {totalClues}</div>
        <div className="menu-actions">
          <button type="button" className="primary-button" onClick={onPlayAgain}>PLAY AGAIN</button>
          <button type="button" className="secondary-button" onClick={onWatchEnding}>REPLAY ENDING</button>
          <button type="button" className="secondary-button" onClick={onMainMenu}>MAIN MENU</button>
        </div>
      </div>
    </section>
  )
}

export { DEFAULT_SETTINGS }
export type _UnusedUpdateBinding = typeof keyName
