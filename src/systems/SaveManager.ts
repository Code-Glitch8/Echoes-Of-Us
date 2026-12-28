import { DEFAULT_SETTINGS } from '../data/types'
import type { ChapterId, GameSettings, SaveData } from '../data/types'

const SAVE_KEY = 'echoes-of-us-save-v1'
const SETTINGS_KEY = 'echoes-of-us-settings-v1'

export function createInitialSave(): SaveData {
  return {
    version: 1,
    currentChapter: 1,
    unlockedChapters: [1],
    completedChapters: [],
    collectedClues: [],
    checkpoint: null,
    endingReached: false,
  }
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    if (!raw) return createInitialSave()
    const parsed = JSON.parse(raw) as Partial<SaveData>
    const unlocked = Array.isArray(parsed.unlockedChapters) && parsed.unlockedChapters.length
      ? (parsed.unlockedChapters.filter((c) => c >= 1 && c <= 6) as ChapterId[])
      : [1]
    if (!unlocked.includes(1)) unlocked.unshift(1)
    return {
      version: 1,
      currentChapter: (parsed.currentChapter && parsed.currentChapter >= 1 && parsed.currentChapter <= 6
        ? parsed.currentChapter
        : 1) as ChapterId,
      unlockedChapters: Array.from(new Set(unlocked)).sort() as ChapterId[],
      completedChapters: Array.isArray(parsed.completedChapters)
        ? (parsed.completedChapters.filter((c) => c >= 1 && c <= 6) as ChapterId[])
        : [],
      collectedClues: Array.isArray(parsed.collectedClues) ? parsed.collectedClues : [],
      checkpoint: parsed.checkpoint ?? null,
      endingReached: Boolean(parsed.endingReached),
    }
  } catch {
    return createInitialSave()
  }
}

export function persistSave(save: SaveData) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save))
  } catch {
    // Storage quota or privacy mode — ignore gracefully
  }
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    const legacy = localStorage.getItem('echo-controls')
    const parsed = raw ? (JSON.parse(raw) as Partial<GameSettings>) : {}
    const legacyBindings = legacy ? JSON.parse(legacy) : {}
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      bindings: {
        ...DEFAULT_SETTINGS.bindings,
        ...legacyBindings,
        ...(parsed.bindings ?? {}),
      },
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function persistSettings(settings: GameSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
    localStorage.setItem('echo-controls', JSON.stringify(settings.bindings))
  } catch {
    // Ignore storage errors
  }
}
