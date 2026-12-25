import {
  BOSSES,
  clamp,
  ENEMIES,
  GameData,
  getModeConfig,
  levelsOf,
  Mode,
  POWERUPS,
  PowerUpType,
  PU,
  rand,
} from '@/lib/bubble/constants'
import {
  BossConfig,
  EnemyType,
  generateBossRushLevel,
  generateDailyLevel,
  getWorldForLevel,
  LevelConfig,
} from '@/lib/levels'
import { addText } from './physics'
import { StepEvent } from './types'

export const getTodayDateStr = () => new Date().toISOString().slice(0, 10)

export const isValidMode = (m: unknown): m is Mode =>
  m === 'kids' || m === 'adults' || m === 'endless' || m === 'boss_rush' || m === 'daily' || m === 'zen'

export const getWorldForGame = (g: GameData) =>
  getWorldForLevel(g.mode === 'boss_rush' ? Math.min(119, g.level * 10) : g.level)

export const goalOf = (g: GameData) => {
  if (g.turbo) return 2
  if (g.mode === 'boss_rush') return 0
  if (g.mode === 'daily') return generateDailyLevel(getTodayDateStr()).goal
  if (g.mode === 'zen') return 999
  if (g.mode === 'endless') return 10 + (g.endlessWave || 1) * 3
  return levelsOf(g.mode)[g.level]?.goal || 15
}

export const bossHpOf = (g: GameData, b: BossConfig) => {
  if (g.turbo) return 2
  if (g.mode === 'endless') {
    const scale = 1 + (g.endlessWave || 1) * 0.15
    return Math.round(b.hpAdults * scale)
  }
  return g.mode === 'adults' || g.mode === 'boss_rush' || g.mode === 'daily' ? b.hpAdults : b.hpKids
}

export function getActiveLevelConfig(g: GameData): LevelConfig {
  if (g.mode === 'endless') {
    const endlessWaveNum = g.endlessWave || 1
    return {
      levelIndex: endlessWaveNum - 1,
      levelNumber: endlessWaveNum,
      worldId: 1,
      goal: 10 + endlessWaveNum * 3,
      spawnEvery: Math.max(0.32, 1.25 - endlessWaveNum * 0.04),
      spawnEveryMin: Math.max(0.18, 0.65 - endlessWaveNum * 0.025),
      fallSpeed: Math.min(260, 95 + endlessWaveNum * 8),
      fallSpeedMax: Math.min(340, 150 + endlessWaveNum * 10),
      maxOnScreen: Math.min(18, 6 + Math.floor(endlessWaveNum * 0.8)),
      drift: 20 + Math.min(60, endlessWaveNum * 4),
      name: `Wave ${endlessWaveNum}`,
      isBossLevel: endlessWaveNum % 5 === 0,
      bossIndex: endlessWaveNum % 5 === 0 ? (Math.floor(endlessWaveNum / 5) - 1) % BOSSES.length : -1,
    }
  }
  if (g.mode === 'boss_rush') return generateBossRushLevel(g.level)
  if (g.mode === 'daily') return generateDailyLevel(getTodayDateStr())
  if (g.mode === 'zen') return levelsOf('kids')[0]
  return levelsOf(g.mode)[g.level] || levelsOf('kids')[0]
}

const heartWeight = (g: GameData) =>
  g.hearts <= 2 ? 3 : g.hearts >= getModeConfig(g.mode).hearts ? 0.25 : 1

export function pickPowerType(g: GameData): PowerUpType {
  const keys = Object.keys(POWERUPS) as PowerUpType[]
  const wOf = (k: PowerUpType) => POWERUPS[k].weight * (k === 'heart' ? heartWeight(g) : 1)
  let total = 0
  for (const k of keys) total += wOf(k)
  let roll = Math.random() * total
  for (const k of keys) {
    roll -= wOf(k)
    if (roll <= 0) return k
  }
  return 'shield'
}

export function spawnPowerUp(g: GameData) {
  const type = pickPowerType(g)
  const x = rand(70, Math.max(80, g.w - 70))
  g.powerups.push({
    x,
    baseX: x,
    y: -34,
    vy: PU.fallSpeed * rand(0.9, 1.1),
    r: 24,
    type,
    phase: rand(0, Math.PI * 2),
    alpha: 1,
  })
}

export function spawnMonster(g: GameData, L: LevelConfig, events: StepEvent[]) {
  const [rMin, rMax] = getModeConfig(g.mode).monsterRadius
  const types = (Object.keys(ENEMIES) as EnemyType[]).filter((k) => {
    const from = ENEMIES[k].fromLevel
    if (g.mode === 'endless') {
      return (g.endlessWave || 1) * 3 >= from
    }
    return g.level >= from
  })
  const pool = types.length > 0 ? types : (['blobby'] as EnemyType[])
  let total = 0
  for (const k of pool) total += ENEMIES[k].weight
  let roll = Math.random() * total
  let type: EnemyType = pool[0]
  for (const k of pool) {
    roll -= ENEMIES[k].weight
    if (roll <= 0) {
      type = k
      break
    }
  }
  const cfg = ENEMIES[type]
  const r = rand(rMin, rMax) * cfg.sizeMul
  let baseX = g.w / 2
  for (let tries = 0; tries < 8; tries++) {
    baseX = rand(r + 12, Math.max(r + 20, g.w - r - 12))
    if (Math.abs(baseX - g.player.x) > 130) break
  }
  g.monsters.push({
    id: g.nextMonsterId++,
    x: cfg.move === 'drift' ? (Math.random() < 0.5 ? -r : g.w + r) : baseX,
    baseX,
    y: -r - 12,
    r,
    color: cfg.color,
    type,
    move: cfg.move,
    boss: -1,
    hp: cfg.hp,
    maxHp: cfg.hp,
    wob: rand(0, Math.PI * 2),
    wobSpeed: rand(1.6, 3.0),
    drift: L.drift * rand(0.7, 1.3),
    speedMul: cfg.speedMul * rand(0.88, 1.12),
    blink: rand(1, 3.5),
    vx: cfg.move === 'bounce' ? (Math.random() < 0.5 ? -1 : 1) * 95 : cfg.move === 'drift' ? (Math.random() < 0.5 ? 1 : -1) * 58 : 0,
    alpha: 1,
    hitFlash: 0,
    spin: 0,
    settled: false,
    targetY: 0,
  })
  if (!g.seen[type]) {
    g.seen[type] = true
    const info = { name: cfg.name, emoji: cfg.emoji, hint: cfg.hint }
    g.introQueue.push(info)
    events.push({ type: 'intro', info })
  }
}

export function spawnBoss(g: GameData, events: StepEvent[]) {
  const bIdx =
    g.mode === 'endless'
      ? Math.max(0, (Math.floor((g.endlessWave || 5) / 5) - 1) % BOSSES.length)
      : g.mode === 'boss_rush'
      ? g.level % BOSSES.length
      : Math.floor(g.level / 10) % BOSSES.length
  const b = BOSSES[bIdx]
  const r = clamp(g.w * 0.075, 38, 56) * (g.mode === 'adults' ? 0.85 : 1)
  const hp = bossHpOf(g, b)
  g.monsters.push({
    id: g.nextMonsterId++,
    x: g.w / 2,
    baseX: g.w / 2,
    y: -r - 20,
    r,
    color: b.color,
    type: 'blobby',
    move: 'straight',
    boss: bIdx,
    hp,
    maxHp: hp,
    wob: 0,
    wobSpeed: 1,
    drift: 0,
    speedMul: 0,
    blink: rand(1, 3),
    vx: 0,
    alpha: 1,
    hitFlash: 0,
    spin: 0,
    settled: false,
    targetY: clamp(g.h * 0.24, 105, 175),
    bossPhase: 1,
  })
  g.bossSpawned = true
  const info = { name: b.name, emoji: b.emoji, hint: 'boop it until every star is gone!', boss: true }
  g.introQueue.push(info)
  events.push({ type: 'intro', info })
  addText(g, g.w / 2, g.h * 0.38, g.mode === 'endless' ? '⚡ ELITE BOSS WAVE!' : 'BOSS TIME!', '#f278ab', 30)
}
