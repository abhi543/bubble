/**
 * Bubble Pop Adventure - Zero-Friction Invisible Storage Engine
 * Handles instant offline persistence, anonymous animal passcodes,
 * and silent background synchronization.
 */

export interface PlayerProfile {
  id: string
  recoveryCode: string // e.g., "HAPPY-DOLPHIN-STAR-77"
  displayName: string  // e.g., "Sunny Bunny"
  activeCharacter: string
  createdAt: number
  lastSyncAt: number
}

export interface LevelRecord {
  status: 'locked' | 'unlocked' | 'completed'
  stars: number
  highScore: number
  bossDefeated: boolean
  clearedAt: number | null
}

export interface SavedGameData {
  profile: PlayerProfile
  mode: 'kids' | 'adults' | 'endless' | 'boss_rush' | 'daily' | 'zen'
  kidsHighestLevel: number
  adultsHighestLevel: number
  kidsStarsTotal: number
  adultsStarsTotal: number
  kidsLevelsRecord: Record<number, LevelRecord>
  adultsLevelsRecord: Record<number, LevelRecord>
  unlockedCharacters: string[]
  unlockedCosmetics: string[]
  activeCosmetic?: string
  activeBooster?: string | null
  activeVFX?: string
  unlockedVFX?: string[]
  unlockedStickers?: string[]
  islandItems?: string[]
  zenUnlocked?: boolean
  totalStars: number
  totalScore?: number
  endlessHighScore?: number
  bestEndlessScore?: number
  endlessMaxWave?: number
  achievements?: string[]
  bossRushBestMs?: number
  dailyBestDate?: string
  dailyStreak?: number
}

const ADJECTIVES = [
  'HAPPY', 'SUNNY', 'BRAVE', 'COZY', 'LUCKY', 'SMART', 'SWEET', 'SHINY',
  'JOLLY', 'SPARKY', 'SUPER', 'MAGIC', 'SWIFT', 'CHEERY', 'CALM', 'BREEZY',
]

const CREATURES = [
  'DOLPHIN', 'BUNNY', 'PANDA', 'TIGER', 'OTTER', 'PUPPY', 'KITTEN', 'ROBOT',
  'KOALA', 'DUCKLING', 'WHALE', 'BEAR', 'FOX', 'PENGUIN', 'LION', 'FROG',
]

const SYMBOLS = [
  'STAR', 'MOON', 'CLOUD', 'RAINBOW', 'FLOWER', 'PLANET', 'COMET', 'BUBBLE',
  'CRYSTAL', 'HEART', 'CLOVER', 'SUN', 'SPARKLE', 'CROWN', 'SHELL', 'ROCKET',
]

function secureRandomInt(max: number): number {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint32Array(1)
    const limit = Math.floor(0x100000000 / max) * max
    let val = 0
    do {
      crypto.getRandomValues(arr)
      val = arr[0]
    } while (val >= limit)
    return val % max
  }
  return Math.floor(Math.random() * max)
}

/**
 * Generate a kid-friendly Animal Passcode (e.g. HAPPY-DOLPHIN-STAR-77)
 */
export function generateAnimalCode(): string {
  const adj = ADJECTIVES[secureRandomInt(ADJECTIVES.length)]
  const animal = CREATURES[secureRandomInt(CREATURES.length)]
  const symbol = SYMBOLS[secureRandomInt(SYMBOLS.length)]
  const num = 10 + secureRandomInt(90)
  return `${adj}-${animal}-${symbol}-${num}`
}

/**
 * Generate a delightful default pseudonym (e.g. "Sunny Bunny")
 */
export function generateChildPseudonym(): string {
  const adj = ['Sunny', 'Happy', 'Bouncy', 'Lucky', 'Super', 'Cozy', 'Starry', 'Sparky'][Math.floor(Math.random() * 8)]
  const noun = ['Bunny', 'Dolphin', 'Rocket', 'Star', 'Panda', 'Puppy', 'Robot', 'Otter'][Math.floor(Math.random() * 8)]
  return `${adj} ${noun}`
}

const STORAGE_KEY = 'bubble_pop_save_v2'
const WRITE_TOKEN_KEY = 'bubble_pop_write_token_v1'

let cachedSave: SavedGameData | null = null

function getOrCreateWriteToken(): string {
  if (typeof window === 'undefined') return ''
  try {
    const existing = localStorage.getItem(WRITE_TOKEN_KEY)
    if (existing && existing.length >= 16) return existing
  } catch {}

  let token = ''
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    token = crypto.randomUUID()
  } else if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(16)
    crypto.getRandomValues(bytes)
    token = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  } else {
    token = `wt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`
  }

  try {
    localStorage.setItem(WRITE_TOKEN_KEY, token)
  } catch {}
  return token
}

/**
 * Get initial default save structure
 */
export function createDefaultSave(): SavedGameData {
  const code = generateAnimalCode()
  const name = generateChildPseudonym()
  const id = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'p_' + Math.random().toString(36).slice(2, 11)

  return {
    profile: {
      id,
      recoveryCode: code,
      displayName: name,
      activeCharacter: 'rocky',
      createdAt: Date.now(),
      lastSyncAt: Date.now(),
    },
    mode: 'kids',
    kidsHighestLevel: 0,
    adultsHighestLevel: 0,
    kidsStarsTotal: 0,
    adultsStarsTotal: 0,
    kidsLevelsRecord: {
      0: { status: 'unlocked', stars: 0, highScore: 0, bossDefeated: false, clearedAt: null },
    },
    adultsLevelsRecord: {
      0: { status: 'unlocked', stars: 0, highScore: 0, bossDefeated: false, clearedAt: null },
    },
    unlockedCharacters: ['rocky'],
    unlockedCosmetics: [],
    activeCosmetic: 'none',
    activeBooster: null,
    activeVFX: 'classic',
    unlockedVFX: ['classic'],
    unlockedStickers: [],
    islandItems: ['trampoline'],
    zenUnlocked: false,
    totalStars: 0,
    totalScore: 0,
  }
}

/**
 * Load saved progress with zero latency from LocalStorage
 */
export function loadLocalSave(): SavedGameData {
  if (cachedSave) return cachedSave
  if (typeof window === 'undefined') return createDefaultSave()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      const fresh = createDefaultSave()
      cachedSave = fresh
      saveLocalProgress(fresh)
      return fresh
    }
    const parsed = JSON.parse(raw) as Partial<SavedGameData> & {
      profile?: Partial<PlayerProfile>
      mode?: string
    }
    if (!parsed || !parsed.profile || !parsed.profile.recoveryCode) {
      const fresh = createDefaultSave()
      cachedSave = fresh
      saveLocalProgress(fresh)
      return fresh
    }
    // Sanitize mode in case an older or corrupted save had 'advanced' or invalid mode
    const validModes = new Set(['kids', 'adults', 'endless', 'boss_rush', 'daily', 'zen'])
    if (!parsed.mode || !validModes.has(parsed.mode)) {
      parsed.mode = 'kids'
    }
    if (!parsed.kidsLevelsRecord) {
      parsed.kidsLevelsRecord = { 0: { status: 'unlocked', stars: 0, highScore: 0, bossDefeated: false, clearedAt: null } }
    }
    if (!parsed.adultsLevelsRecord) {
      parsed.adultsLevelsRecord = { 0: { status: 'unlocked', stars: 0, highScore: 0, bossDefeated: false, clearedAt: null } }
    }
    cachedSave = parsed as SavedGameData
    return cachedSave
  } catch {
    const fallback = createDefaultSave()
    cachedSave = fallback
    return fallback
  }
}

/**
 * Synchronous write to local storage (sub-millisecond latency) with unload flush
 */
let persistTimer: ReturnType<typeof setTimeout> | null = null
let pendingSave: SavedGameData | null = null
let flushListenersRegistered = false

export function flushPendingLocalSave(): void {
  if (typeof window === 'undefined' || !pendingSave) return
  if (persistTimer) {
    clearTimeout(persistTimer)
    persistTimer = null
  }
  const toFlush = pendingSave
  pendingSave = null
  try {
    toFlush.profile.lastSyncAt = Date.now()
    localStorage.setItem(STORAGE_KEY, JSON.stringify(toFlush))
    dispatchSilentCloudSync(toFlush)
  } catch {}
}

function ensureFlushListeners(): void {
  if (typeof window === 'undefined' || flushListenersRegistered) return
  flushListenersRegistered = true
  window.addEventListener('beforeunload', flushPendingLocalSave)
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        flushPendingLocalSave()
      }
    })
  }
}

export function saveLocalProgress(data: SavedGameData): void {
  cachedSave = data
  if (typeof window === 'undefined') return
  ensureFlushListeners()
  pendingSave = data
  // Debounce writes to disk to prevent I/O blocking during high-action popping
  if (persistTimer) clearTimeout(persistTimer)
  persistTimer = setTimeout(flushPendingLocalSave, 120)
}

/**
 * Record a level completion into the local save
 */
export function recordLevelCompletion(
  mode: 'kids' | 'adults',
  levelIndex: number,
  stars: number,
  score: number,
  isBoss: boolean
): SavedGameData {
  const save = loadLocalSave()
  const isKids = mode === 'kids'
  const recordMap = isKids ? save.kidsLevelsRecord : save.adultsLevelsRecord

  const existing = recordMap[levelIndex]
  const prevStars = existing?.stars || 0
  const prevScore = existing?.highScore || 0

  recordMap[levelIndex] = {
    status: 'completed',
    stars: Math.max(prevStars, stars),
    highScore: Math.max(prevScore, score),
    bossDefeated: isBoss || (existing ? existing.bossDefeated : false),
    clearedAt: existing?.clearedAt || Date.now(),
  }

  // Unlock next level if available (up to level 119)
  if (levelIndex < 119) {
    const nextIdx = levelIndex + 1
    if (!recordMap[nextIdx]) {
      recordMap[nextIdx] = {
        status: 'unlocked',
        stars: 0,
        highScore: 0,
        bossDefeated: false,
        clearedAt: null,
      }
    }
    if (isKids) {
      save.kidsHighestLevel = Math.max(save.kidsHighestLevel, nextIdx)
    } else {
      save.adultsHighestLevel = Math.max(save.adultsHighestLevel, nextIdx)
    }
  }

  // Recalculate mode level-star totals separately from spendable star currency & raw score
  let starsSum = 0
  for (const k in recordMap) {
    starsSum += recordMap[k].stars
  }
  if (isKids) save.kidsStarsTotal = starsSum
  else save.adultsStarsTotal = starsSum

  const starsDelta = Math.max(0, stars - prevStars)
  save.totalStars = (save.totalStars || 0) + starsDelta
  save.totalScore = Math.max(save.totalScore || 0, score)

  // Automatic character unlocks based on star milestones
  if (save.totalStars >= 30 && !save.unlockedCharacters.includes('dolly')) {
    save.unlockedCharacters.push('dolly')
  }
  if (save.totalStars >= 90 && !save.unlockedCharacters.includes('bunny')) {
    save.unlockedCharacters.push('bunny')
  }
  if (save.totalStars >= 180 && !save.unlockedCharacters.includes('zippy')) {
    save.unlockedCharacters.push('zippy')
  }

  saveLocalProgress(save)
  return save
}

/**
 * Persist collected gameplay stars immediately so refreshing never loses score stars
 */
export function persistStars(currentScore: number): void {
  const save = loadLocalSave()
  let changed = false
  if (currentScore > (save.totalStars || 0)) {
    save.totalStars = currentScore
    changed = true
  }
  if (currentScore > (save.totalScore || 0)) {
    save.totalScore = currentScore
    changed = true
  }
  if (changed) {
    saveLocalProgress(save)
  }
}

const REMOTE_SYNC_ORIGIN = 'https://bubble-amber-zeta.vercel.app'

function getSyncEndpoint(): string {
  if (typeof window === 'undefined') return '/api/sync'
  const cap = (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
  if (cap?.isNativePlatform?.()) {
    return `${REMOTE_SYNC_ORIGIN}/api/sync`
  }
  const loc = window.location
  if (
    loc?.protocol === 'capacitor:' ||
    loc?.protocol === 'file:' ||
    loc?.origin === 'http://localhost'
  ) {
    return `${REMOTE_SYNC_ORIGIN}/api/sync`
  }
  return '/api/sync'
}

let syncTimeout: ReturnType<typeof setTimeout> | null = null

/**
 * Silent non-blocking cloud synchronization
 */
export function dispatchSilentCloudSync(data: SavedGameData): void {
  if (typeof window === 'undefined' || !navigator.onLine) return
  if (syncTimeout) clearTimeout(syncTimeout)

  syncTimeout = setTimeout(() => {
    try {
      const body = JSON.stringify(data)
      const byteLength = typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(body).length : body.length
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      const writeToken = getOrCreateWriteToken()
      if (writeToken) headers['x-write-token'] = writeToken

      fetch(getSyncEndpoint(), {
        method: 'POST',
        headers,
        body,
        keepalive: byteLength <= 60 * 1024,
      }).catch(() => {
        // Silently swallowed - offline resiliency guarantees zero player popups
      })
    } catch {
      // Safe fallback
    }
  }, 1200)
}

/**
 * Recover cloud save progress by recoveryCode (e.g. HAPPY-DOLPHIN-STAR-77) or player ID
 */
export async function recoverCloudProgress(
  codeOrId: string
): Promise<{ ok: boolean; data?: SavedGameData; error?: string }> {
  if (typeof window === 'undefined') {
    return { ok: false, error: 'Recovery is only available in the browser' }
  }
  const trimmed = codeOrId.trim()
  if (!trimmed) {
    return { ok: false, error: 'Please enter a recovery code or player ID' }
  }

  const isAnimalCode = /^[A-Z]+-[A-Z]+-[A-Z]+-\d+$/i.test(trimmed)
  const query = isAnimalCode
    ? `code=${encodeURIComponent(trimmed.toUpperCase())}`
    : `id=${encodeURIComponent(trimmed)}`

  try {
    const res = await fetch(`${getSyncEndpoint()}?${query}`, { method: 'GET' })
    const json = (await res.json().catch(() => null)) as {
      success?: boolean
      data?: Partial<SavedGameData> & { profile?: Partial<PlayerProfile> }
      error?: string
    } | null

    if (!res.ok || !json?.success || !json.data?.profile?.recoveryCode || !json.data?.profile?.id) {
      return { ok: false, error: json?.error || 'Save profile not found' }
    }

    const recovered = json.data as SavedGameData
    const validModes = new Set(['kids', 'adults', 'endless', 'boss_rush', 'daily', 'zen'])
    if (!recovered.mode || !validModes.has(recovered.mode)) {
      recovered.mode = 'kids'
    }
    if (!recovered.kidsLevelsRecord) {
      recovered.kidsLevelsRecord = { 0: { status: 'unlocked', stars: 0, highScore: 0, bossDefeated: false, clearedAt: null } }
    }
    if (!recovered.adultsLevelsRecord) {
      recovered.adultsLevelsRecord = { 0: { status: 'unlocked', stars: 0, highScore: 0, bossDefeated: false, clearedAt: null } }
    }
    if (!Array.isArray(recovered.unlockedCharacters) || recovered.unlockedCharacters.length === 0) {
      recovered.unlockedCharacters = ['rocky']
    }

    cachedSave = recovered
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(recovered))
    } catch {}

    return { ok: true, data: recovered }
  } catch {
    return { ok: false, error: 'Unable to reach sync server' }
  }
}

/**
 * Record an Endless Mode run performance
 */
export function recordEndlessRun(score: number, wave: number): SavedGameData {
  const save = loadLocalSave()
  save.endlessHighScore = Math.max(save.endlessHighScore || 0, score)
  save.bestEndlessScore = Math.max(save.bestEndlessScore || 0, score)
  save.endlessMaxWave = Math.max(save.endlessMaxWave || 0, wave)
  save.totalScore = Math.max(save.totalScore || 0, score)
  save.totalStars = Math.max(save.totalStars || 0, score)
  saveLocalProgress(save)
  return save
}

/**
 * Unlock an achievement id once; returns true if newly unlocked.
 */
export function unlockAchievement(id: string): boolean {
  if (!id) return false
  const save = loadLocalSave()
  const list = save.achievements ? [...save.achievements] : []
  if (list.includes(id)) return false
  list.push(id)
  save.achievements = list
  saveLocalProgress(save)
  return true
}

/**
 * Record a Boss Rush full 12-boss clear time (in milliseconds).
 */
export function recordBossRushClear(elapsedMs: number): SavedGameData {
  const save = loadLocalSave()
  if (elapsedMs > 0) {
    save.bossRushBestMs = save.bossRushBestMs
      ? Math.min(save.bossRushBestMs, elapsedMs)
      : elapsedMs
  }
  saveLocalProgress(save)
  return save
}

function isPreviousCalendarDay(prevDateStr: string, currDateStr: string): boolean {
  const prevMs = Date.parse(`${prevDateStr}T00:00:00Z`)
  const currMs = Date.parse(`${currDateStr}T00:00:00Z`)
  if (Number.isNaN(prevMs) || Number.isNaN(currMs)) return false
  return Math.round((currMs - prevMs) / 86400000) === 1
}

/**
 * Record a Daily Challenge completion, updating dailyStreak and totalScore.
 */
export function recordDailyChallenge(dateStr: string, score: number): SavedGameData {
  const save = loadLocalSave()
  const prevDate = save.dailyBestDate
  if (prevDate === dateStr) {
    save.dailyStreak = Math.max(1, save.dailyStreak || 1)
  } else if (prevDate && isPreviousCalendarDay(prevDate, dateStr)) {
    save.dailyStreak = (save.dailyStreak || 0) + 1
  } else {
    save.dailyStreak = 1
  }
  save.dailyBestDate = dateStr
  save.totalScore = Math.max(save.totalScore || 0, score)
  saveLocalProgress(save)
  return save
}

