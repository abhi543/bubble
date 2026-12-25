import {
  ActivePower,
  CharacterId,
  Cloud,
  EnemyStar,
  FaceExpr,
  GameData,
  IntroInfo,
  Mode,
  Monster,
  Particle,
  PerkCard,
  PowerUpDrop,
  PowerUpType,
  rand,
  RivalGhost,
  Shot,
  StarDrop,
  UIState,
} from '@/lib/bubble/constants'

export type {
  ActivePower,
  CharacterId,
  Cloud,
  EnemyStar,
  FaceExpr,
  GameData,
  IntroInfo,
  Mode,
  Monster,
  Particle,
  PerkCard,
  PowerUpDrop,
  PowerUpType,
  RivalGhost,
  Shot,
  StarDrop,
  UIState,
}

export interface InputState {
  left: boolean
  right: boolean
  shoot: boolean
}

export type StepEvent =
  | {
      type: 'sound'
      name:
        | 'shoot'
        | 'frenzyShoot'
        | 'pop'
        | 'popFor'
        | 'oops'
        | 'giggle'
        | 'newFriend'
        | 'powerUp'
        | 'shieldPop'
        | 'giantPop'
        | 'bossHit'
        | 'bossDown'
        | 'frenzyStart'
        | 'levelUp'
        | 'win'
        | 'gameOver'
      char?: CharacterId
      streak?: number
    }
  | {
      type: 'haptic'
      style: 'light' | 'medium' | 'heavy'
      kind: 'pop' | 'dash' | 'nearMiss' | 'bossHit' | 'bossPhase' | 'ultimate' | 'hurt' | 'celebrate'
    }
  | { type: 'persistStars'; score: number }
  | { type: 'achievement'; id: string }
  | { type: 'hurtKey' }
  | { type: 'intro'; info: IntroInfo }
  | { type: 'levelComplete'; hasBoss: boolean }
  | { type: 'perkDraft' }
  | { type: 'gameOver' }
  | { type: 'climax'; active: boolean; bossActive: boolean }
  | { type: 'onboarding'; action: 'move' | 'shoot' | 'dash' }

export interface CreateGameOptions {
  mode?: Mode
  level?: number
  character?: CharacterId
  w?: number
  h?: number
  hearts?: number
  score?: number
  state?: UIState
  turbo?: boolean
  cosmetic?: string
  vfx?: string
}

/**
 * Create a clean headless GameData instance for both browser and Node simulations.
 */
export function createHeadlessGameState(opts: CreateGameOptions = {}): GameData {
  const w = opts.w ?? 800
  const h = opts.h ?? 600
  return {
    state: opts.state ?? 'playing',
    w,
    h,
    turbo: opts.turbo ?? false,
    mode: opts.mode ?? 'kids',
    character: opts.character ?? 'rocky',
    cosmetic: opts.cosmetic ?? 'none',
    vfx: opts.vfx ?? 'classic',
    time: 0,
    player: { x: w / 2, tilt: 0, aimAngle: 0, cool: 0, surprised: 0, cheer: 0, blink: 2 },
    targetX: null,
    targetY: null,
    dragging: false,
    monsters: [],
    shots: [],
    parts: [],
    clouds: Array.from({ length: 4 }, (_, i) => ({
      x: rand(0, w + 100),
      y: 40 + i * 55 + rand(0, 30),
      s: rand(0.7, 1.3),
      v: rand(8, 20),
    })),
    level: opts.level ?? 0,
    popped: 0,
    score: opts.score ?? 0,
    hearts: opts.hearts ?? 5,
    spawnT: 0.8,
    bossSpawned: false,
    seen: {},
    introQueue: [],
    introBusy: false,
    powerups: [],
    starDrops: [],
    enemyStars: [],
    active: null,
    shield: false,
    puSpawnT: 7,
    seenPower: {},
    et: 0,
    nextMonsterId: 1,
    frenzyMeter: 0,
    frenzyActive: false,
    frenzyTimer: 0,
    streak: 0,
    shake: 0,
    hitStop: 0,
    bulletTime: 0,
    dashCooldown: 0,
    dashInvuln: 0,
    decayMultiplier: 1.0,
    decayTimer: 0,
    endlessWave: 1,
    perks: [],
    draftChoices: [],
    shieldPopsCount: 0,
    endlessPopsInWave: 0,
    ultCharge: 0,
    laserTimer: 0,
    tsunamiActive: 0,
  }
}
