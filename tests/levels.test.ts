import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  ALL_BOSSES,
  ALL_ENEMIES,
  WORLDS,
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
})
