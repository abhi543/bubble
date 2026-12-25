import { beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  createDefaultSave,
  flushPendingLocalSave,
  generateAnimalCode,
  loadLocalSave,
  persistStars,
  recordBossRushClear,
  recordDailyChallenge,
  recordEndlessRun,
  recordLevelCompletion,
  saveLocalProgress,
  unlockAchievement,
} from '../src/lib/storage.ts'

function installBrowserStubs() {
  const store = new Map<string, string>()
  const localStorageStub = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v)
    },
    removeItem: (k: string) => {
      store.delete(k)
    },
    clear: () => {
      store.clear()
    },
  }
  const windowStub = {
    addEventListener: () => {},
    removeEventListener: () => {},
  }
  ;(globalThis as Record<string, unknown>).window = windowStub
  ;(globalThis as Record<string, unknown>).localStorage = localStorageStub
  Object.defineProperty(globalThis, 'navigator', {
    value: { onLine: false },
    configurable: true,
  })
  return store
}

describe('storage.ts', () => {
  beforeEach(() => {
    installBrowserStubs()
    const fresh = createDefaultSave()
    saveLocalProgress(fresh)
    flushPendingLocalSave()
  })

  it('generateAnimalCode produces ADJECTIVE-CREATURE-SYMBOL-NN format', () => {
    for (let i = 0; i < 20; i++) {
      const code = generateAnimalCode()
      assert.match(code, /^[A-Z]+-[A-Z]+-[A-Z]+-\d{2}$/)
    }
  })

  it('recordLevelCompletion tracks level-star delta separately from totalScore and preserves Bazaar spends', () => {
    // Simulate spending stars in Bazaar (totalStars = 10, prior score = 50)
    const save = loadLocalSave()
    save.totalStars = 10
    save.totalScore = 50
    saveLocalProgress(save)
    flushPendingLocalSave()

    // Clear level 0 with 2 stars and raw score 40
    const afterFirst = recordLevelCompletion('kids', 0, 2, 40, false)
    assert.equal(afterFirst.kidsStarsTotal, 2)
    assert.equal(afterFirst.totalStars, 12) // 10 + 2 delta
    assert.equal(afterFirst.totalScore, 50) // max(50, 40)
    assert.equal(afterFirst.kidsLevelsRecord[1]?.status, 'unlocked')

    // Re-clear level 0 with 3 stars (+1 delta) and higher score 80
    const afterReplay = recordLevelCompletion('kids', 0, 3, 80, true)
    assert.equal(afterReplay.kidsStarsTotal, 3)
    assert.equal(afterReplay.totalStars, 13) // 12 + 1 delta
    assert.equal(afterReplay.totalScore, 80)
    assert.equal(afterReplay.kidsLevelsRecord[0]?.bossDefeated, true)
  })

  it('persistStars updates totalStars and totalScore without polluting kidsStarsTotal', () => {
    const save = loadLocalSave()
    save.kidsStarsTotal = 3
    saveLocalProgress(save)
    flushPendingLocalSave()

    persistStars(75)
    const updated = loadLocalSave()
    assert.equal(updated.totalStars, 75)
    assert.equal(updated.totalScore, 75)
    assert.equal(updated.kidsStarsTotal, 3)
  })

  it('recordEndlessRun does not double-count score into totalStars', () => {
    persistStars(100)
    const updated = recordEndlessRun(120, 7)
    assert.equal(updated.endlessHighScore, 120)
    assert.equal(updated.bestEndlessScore, 120)
    assert.equal(updated.endlessMaxWave, 7)
    assert.equal(updated.totalScore, 120)
    assert.equal(updated.totalStars, 120)
  })

  it('unlockAchievement unlocks once and is idempotent', () => {
    assert.equal(unlockAchievement('first_boss'), true)
    assert.equal(unlockAchievement('first_boss'), false)
    assert.equal(unlockAchievement('bank_shot_ace'), true)
    assert.deepEqual(loadLocalSave().achievements, ['first_boss', 'bank_shot_ace'])
  })

  it('recordBossRushClear keeps the fastest clear time', () => {
    recordBossRushClear(95000)
    assert.equal(loadLocalSave().bossRushBestMs, 95000)
    recordBossRushClear(120000)
    assert.equal(loadLocalSave().bossRushBestMs, 95000)
    recordBossRushClear(78000)
    assert.equal(loadLocalSave().bossRushBestMs, 78000)
  })

  it('recordDailyChallenge tracks consecutive day streaks and resets on gaps', () => {
    let save = recordDailyChallenge('2026-12-23', 40)
    assert.equal(save.dailyBestDate, '2026-12-23')
    assert.equal(save.dailyStreak, 1)

    // Same day replay preserves streak
    save = recordDailyChallenge('2026-12-23', 60)
    assert.equal(save.dailyStreak, 1)
    assert.equal(save.totalScore, 60)

    // Next day increments streak
    save = recordDailyChallenge('2026-12-24', 50)
    assert.equal(save.dailyStreak, 2)
    assert.equal(save.totalScore, 60)

    // Skipping a day resets streak to 1
    save = recordDailyChallenge('2026-12-26', 80)
    assert.equal(save.dailyStreak, 1)
    assert.equal(save.totalScore, 80)
  })
})
