import { DEFAULT_SETTINGS } from '../data/types'
import type { Bindings, ChapterId, GameSettings, SaveCheckpoint, SaveData } from '../data/types'

const SAVE_KEY = 'echoes-of-us-save-v2'
const LEGACY_SAVE_KEY = 'echoes-of-us-save-v1'
const SETTINGS_KEY = 'echoes-of-us-settings-v1'

const V1_TO_V2_CHAPTER_MAP: Record<number, ChapterId> = {
  1: 1,
  2: 2,
  3: 4,
  4: 5,
  5: 6,
  6: 8,
}

const V1_TO_V2_CLUE_MAP: Record<string, string> = {
  'ch1-chart': 'ch1-chart',
  'ch1-belongings': 'ch1-belongings',
  'ch2-note': 'ch2-note',
  'ch3-sequence': 'ch4-sequence',
  'ch3-photo': 'ch4-photo',
  'ch4-slip': 'ch5-slip',
  'ch5-note': 'ch6-note',
  'ch6-chair-note': 'ch8-chair-note',
}

function isValidChapter(value: unknown): value is ChapterId {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 8
}

function sanitizeChapterList(values: unknown): ChapterId[] {
  if (!Array.isArray(values)) return []
  const filtered = values.filter(isValidChapter)
  return Array.from(new Set(filtered)).sort((a, b) => a - b)
}

function sanitizeClueList(values: unknown): string[] {
  if (!Array.isArray(values)) return []
  return Array.from(new Set(values.filter((v): v is string => typeof v === 'string' && v.length > 0)))
}

function sanitizeCheckpoint(value: unknown): SaveCheckpoint | null {
  if (!value || typeof value !== 'object') return null
  const candidate = value as Record<string, unknown>
  if (!isValidChapter(candidate.chapter)) return null
  if (typeof candidate.x !== 'number' || !Number.isFinite(candidate.x)) return null
  if (typeof candidate.z !== 'number' || !Number.isFinite(candidate.z)) return null
  if (typeof candidate.yaw !== 'number' || !Number.isFinite(candidate.yaw)) return null
  const stageId = typeof candidate.stageId === 'string' && candidate.stageId.length > 0
    ? candidate.stageId
    : undefined
  return {
    chapter: candidate.chapter,
    ...(stageId !== undefined ? { stageId } : {}),
    x: candidate.x,
    z: candidate.z,
    yaw: candidate.yaw,
  }
}

function migrateV1Save(rawParsed: unknown): SaveData {
  if (!rawParsed || typeof rawParsed !== 'object') return createInitialSave()
  const parsed = rawParsed as Record<string, unknown>

  const mapV1Chapter = (value: unknown): ChapterId | null => {
    if (typeof value !== 'number' || !Number.isInteger(value)) return null
    return V1_TO_V2_CHAPTER_MAP[value] ?? null
  }

  const rawUnlocked = Array.isArray(parsed.unlockedChapters)
    ? parsed.unlockedChapters.map(mapV1Chapter).filter((c): c is ChapterId => c !== null)
    : []
  if (!rawUnlocked.includes(1)) rawUnlocked.unshift(1)
  const unlockedChapters = Array.from(new Set(rawUnlocked)).sort((a, b) => a - b)

  const oldEndingReached = Boolean(parsed.endingReached)
  const rawCompleted = Array.isArray(parsed.completedChapters)
    ? parsed.completedChapters
        .map(mapV1Chapter)
        .filter((c): c is ChapterId => c !== null && (c !== 8 || oldEndingReached))
    : []
  const completedChapters = Array.from(new Set(rawCompleted)).sort((a, b) => a - b)

  const mappedCurrent = mapV1Chapter(parsed.currentChapter)
  const currentChapter: ChapterId = mappedCurrent ?? 1

  const collectedClues = sanitizeClueList(parsed.collectedClues).map(
    (id) => V1_TO_V2_CLUE_MAP[id] ?? id,
  )

  return {
    version: 2,
    currentChapter,
    unlockedChapters,
    completedChapters,
    collectedClues: Array.from(new Set(collectedClues)),
    checkpoint: null,
    // Keep endingReached false on migration so players experience the new Levels 3, 7 & 8.
    endingReached: false,
  }
}

function sanitizeV2Save(rawParsed: unknown): SaveData {
  if (!rawParsed || typeof rawParsed !== 'object') return createInitialSave()
  const parsed = rawParsed as Record<string, unknown>
  if (parsed.version === 1) return migrateV1Save(parsed)

  const unlockedChapters = sanitizeChapterList(parsed.unlockedChapters)
  if (!unlockedChapters.includes(1)) unlockedChapters.unshift(1)

  const completedChapters = sanitizeChapterList(parsed.completedChapters)
  const currentChapter: ChapterId = isValidChapter(parsed.currentChapter) ? parsed.currentChapter : 1

  return {
    version: 2,
    currentChapter,
    unlockedChapters: unlockedChapters.sort((a, b) => a - b),
    completedChapters,
    collectedClues: sanitizeClueList(parsed.collectedClues),
    checkpoint: sanitizeCheckpoint(parsed.checkpoint),
    endingReached: Boolean(parsed.endingReached),
  }
}

function sanitizeBindings(raw: unknown): Partial<Bindings> {
  if (!raw || typeof raw !== 'object') return {}
  const src = raw as Record<string, unknown>
  const out: Partial<Bindings> = {}
  for (const key of Object.keys(DEFAULT_SETTINGS.bindings) as Array<keyof Bindings>) {
    const val = src[key]
    if (typeof val === 'string' && val.trim().length > 0) {
      out[key] = val
    }
  }
  return out
}

export function createInitialSave(): SaveData {
  return {
    version: 2,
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
    const rawV2 = localStorage.getItem(SAVE_KEY)
    if (rawV2) {
      return sanitizeV2Save(JSON.parse(rawV2))
    }

    const rawV1 = localStorage.getItem(LEGACY_SAVE_KEY)
    if (rawV1) {
      return migrateV1Save(JSON.parse(rawV1))
    }

    return createInitialSave()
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
    const parsed = raw ? (JSON.parse(raw) as unknown) : {}
    const parsedObj = parsed && typeof parsed === 'object' ? (parsed as Partial<GameSettings>) : {}
    const legacyObj = legacy ? (JSON.parse(legacy) as unknown) : {}
    return {
      ...DEFAULT_SETTINGS,
      ...parsedObj,
      bindings: {
        ...DEFAULT_SETTINGS.bindings,
        ...sanitizeBindings(legacyObj),
        ...sanitizeBindings(parsedObj.bindings),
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
