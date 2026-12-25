import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  ALL_BOSSES,
  ALL_ENEMIES,
  WORLDS,
  generateBossRushLevel,
  generateDailyLevel,
  generateLevels,
  getWorldForLevel,
} from '../src/lib/levels.ts'

describe('levels.ts', () => {
  it('defines 12 worlds, 12 enemies, and 12 bosses', () => {
    assert.equal(Object.keys(WORLDS).length, 12)
    assert.equal(Object.keys(ALL_ENEMIES).length, 12)
    assert.equal(ALL_BOSSES.length, 12)
  })

  it('generates 120 levels for kids and adults modes with valid progression', () => {
    const kids = generateLevels('kids')
    const adults = generateLevels('adults')

    assert.equal(kids.length, 120)
    assert.equal(adults.length, 120)

    for (let i = 0; i < 120; i++) {
      const k = kids[i]
      const a = adults[i]

      assert.equal(k.levelIndex, i)
      assert.equal(k.levelNumber, i + 1)
      assert.equal(k.worldId, Math.floor(i / 10) + 1)

      const expectBoss = (i + 1) % 10 === 0
      assert.equal(k.isBossLevel, expectBoss)
      assert.equal(k.bossIndex, expectBoss ? Math.floor(i / 10) : -1)

      assert.ok(k.goal > 0)
      assert.ok(a.goal >= k.goal, `adults goal should be >= kids goal at level ${i + 1}`)
      assert.ok(k.fallSpeedMax >= k.fallSpeed)
      assert.ok(k.spawnEvery >= k.spawnEveryMin)
      assert.ok(k.maxOnScreen >= 1)
    }
  })

  it('clamps getWorldForLevel to valid world bounds [1, 12]', () => {
    assert.equal(getWorldForLevel(-5).id, 1)
    assert.equal(getWorldForLevel(0).id, 1)
    assert.equal(getWorldForLevel(19).id, 2)
    assert.equal(getWorldForLevel(119).id, 12)
    assert.equal(getWorldForLevel(999).id, 12)
  })

  it('generateDailyLevel is deterministic for a given dateStr and mode', () => {
    const a1 = generateDailyLevel('2026-12-25', 'adults')
    const a2 = generateDailyLevel('2026-12-25', 'adults')
    const b = generateDailyLevel('2026-12-26', 'adults')
    const k = generateDailyLevel('2026-12-25', 'kids')

    assert.deepEqual(a1, a2)
    assert.ok(a1.worldId >= 1 && a1.worldId <= 12)
    assert.ok(a1.goal > 0)
    assert.ok(a1.name.includes('2026-12-25'))
    assert.notDeepEqual(a1, b)
    assert.notEqual(a1.name, k.name)
  })

  it('generateBossRushLevel produces 12 valid boss gauntlet levels', () => {
    for (let i = 0; i < 12; i++) {
      const lvl = generateBossRushLevel(i)
      assert.equal(lvl.levelIndex, i)
      assert.equal(lvl.levelNumber, i + 1)
      assert.equal(lvl.worldId, i + 1)
      assert.equal(lvl.isBossLevel, true)
      assert.equal(lvl.bossIndex, i)
      assert.ok(lvl.goal > 0)
    }
    assert.equal(generateBossRushLevel(-3).bossIndex, 0)
    assert.equal(generateBossRushLevel(99).bossIndex, 11)
  })
})
