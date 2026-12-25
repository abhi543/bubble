import {
  ALL_BOSSES,
  ALL_ENEMIES,
  BossConfig,
  EnemyConfig,
  EnemyType,
  generateBossRushLevel,
  generateDailyLevel,
  generateLevels,
  LevelConfig,
  MoveKind,
} from '@/lib/levels'

/* ───────────────────────────────────────────────────────────────────────
   SETUP 1 · COLORS 🎨
   ─────────────────────────────────────────────────────────────────────── */
export const COLORS = {
  skyTop: '#a5e8ff',
  skyBottom: '#fff3c9',
  sun: '#ffd93d',
  hillLight: '#8ee06e',
  hillDark: '#5ec44f',
  playerBody: '#ff8a5c',
  playerTrim: '#e26a3d',
  playerWindow: '#dff3ff',
  flame: '#ffd93d',
  confetti: ['#ff8fb1', '#ffd93d', '#7fd8be', '#b18aff', '#ff9f43', '#4ecdc4', '#ff6b6b'],
  face: '#5b4a3f',
}

/* ───────────────────────────────────────────────────────────────────────
   SETUP 2 · GAME MODES 🧒🧑‍🚀
   ─────────────────────────────────────────────────────────────────────── */
export type Mode = 'kids' | 'adults' | 'endless' | 'boss_rush' | 'daily' | 'zen'

export interface ModeConfig {
  label: string
  emoji: string
  blurb: string
  hearts: number
  monsterRadius: [number, number]
  shootCooldown: number
  fastMusic: boolean
  levels: LevelConfig[]
}

export const MODES: Record<Mode, ModeConfig> = {
  kids: {
    label: 'KIDS MODE',
    emoji: '🧒',
    blurb: 'slow & giggly · 5 hearts · 12 worlds of silly friends',
    hearts: 5,
    monsterRadius: [22, 30],
    shootCooldown: 0.32,
    fastMusic: false,
    levels: generateLevels('kids'),
  },
  adults: {
    label: 'GROWN-UPS MODE',
    emoji: '🧑‍🚀',
    blurb: 'tactical shooter · 3 hearts · 120 grand campaign levels',
    hearts: 3,
    monsterRadius: [16, 24],
    shootCooldown: 0.42,
    fastMusic: true,
    levels: generateLevels('adults'),
  },
  endless: {
    label: 'ENDLESS OVERDRIVE',
    emoji: '⚡',
    blurb: 'infinite survival · perk card drafting · stackable builds',
    hearts: 4,
    monsterRadius: [18, 26],
    shootCooldown: 0.35,
    fastMusic: true,
    levels: generateLevels('adults'),
  },
  boss_rush: {
    label: 'BOSS RUSH',
    emoji: '👹',
    blurb: '12-boss gauntlet · speedrun timer · ultimate showdown',
    hearts: 3,
    monsterRadius: [18, 26],
    shootCooldown: 0.36,
    fastMusic: true,
    levels: Array.from({ length: 12 }, (_, i) => generateBossRushLevel(i)),
  },
  daily: {
    label: 'DAILY POP',
    emoji: '📅',
    blurb: 'same daily challenge for everyone · build your streak!',
    hearts: 4,
    monsterRadius: [18, 26],
    shootCooldown: 0.35,
    fastMusic: true,
    levels: [generateDailyLevel(new Date().toISOString().slice(0, 10))],
  },
  zen: {
    label: 'ZEN POP',
    emoji: '🧘',
    blurb: 'cozy zero-penalty popping · no heart loss · pure chill',
    hearts: 99,
    monsterRadius: [22, 30],
    shootCooldown: 0.3,
    fastMusic: false,
    levels: generateLevels('kids'),
  },
}

export const ENEMIES: Record<EnemyType, EnemyConfig> = ALL_ENEMIES
export const BOSSES: BossConfig[] = ALL_BOSSES

export const getModeConfig = (m?: Mode): ModeConfig => (m && MODES[m] ? MODES[m] : MODES.kids)
export const levelsOf = (m: Mode): LevelConfig[] => getModeConfig(m).levels
export const FONT = '"Comic Sans MS", "Chalkboard SE", "Comic Neue", system-ui, sans-serif'

/* ───────────────────────────────────────────────────────────────────────
   SETUP 2½ · CHARACTERS 🚀🐬🐰🤖🐼🐱
   ─────────────────────────────────────────────────────────────────────── */
export type CharacterId = 'rocky' | 'dolly' | 'bunny' | 'zippy' | 'panda' | 'kitty'
export type FaceExpr = 'smile' | 'surprised' | 'cheer'

export interface CharacterConfig {
  name: string
  emoji: string
  tagline: string
  ultName: string
  ultDesc: string
  body: string
  trim: string
  belly: string
  bubble: Shot['kind']
  bobAmp: number
  bobSpeed: number
}

export const CHARACTERS: Record<CharacterId, CharacterConfig> = {
  rocky: {
    name: 'Rocky the Rocket',
    emoji: '🚀',
    tagline: 'shoots star bubbles',
    ultName: 'Meteor Barrage',
    ultDesc: 'Rains orbital piercing stars across the entire sky!',
    body: '#ff8a5c',
    trim: '#e26a3d',
    belly: '#ffd9c4',
    bubble: 'star',
    bobAmp: 4,
    bobSpeed: 2.2,
  },
  dolly: {
    name: 'Dolly the Dolphin',
    emoji: '🐬',
    tagline: 'shoots water bubbles',
    ultName: 'Tsunami Vortex',
    ultDesc: 'Cleanses all hazard projectiles and lifts enemies in a giant water vortex!',
    body: '#59c6ee',
    trim: '#2f9ec7',
    belly: '#cdefff',
    bubble: 'water',
    bobAmp: 6,
    bobSpeed: 1.7,
  },
  bunny: {
    name: 'Bunny Bubbles',
    emoji: '🐰',
    tagline: 'shoots heart bubbles',
    ultName: 'Heart Blossom',
    ultDesc: 'Freezes time, restores a heart, and blossoms hazards into bonus gifts!',
    body: '#ffb3d4',
    trim: '#f278ab',
    belly: '#ffe1ee',
    bubble: 'heart',
    bobAmp: 8,
    bobSpeed: 3.1,
  },
  zippy: {
    name: 'Zippy the Robot',
    emoji: '🤖',
    tagline: 'shoots rainbow bubbles',
    ultName: 'Laser Overload',
    ultDesc: 'Twin hypersonic ricochet beams bounce infinitely for 4.5 seconds!',
    body: '#ffd93d',
    trim: '#e8a800',
    belly: '#fff3bf',
    bubble: 'rainbow',
    bobAmp: 3,
    bobSpeed: 2.8,
  },
  panda: {
    name: 'Panda Bamboo',
    emoji: '🐼',
    tagline: 'shoots clover star bubbles',
    ultName: 'Bamboo Hurricane',
    ultDesc: 'Whirling razor crescent blades slice through every enemy in sight!',
    body: '#ffffff',
    trim: '#1e293b',
    belly: '#f1f5f9',
    bubble: 'star',
    bobAmp: 5,
    bobSpeed: 1.9,
  },
  kitty: {
    name: 'Kitty Sparkle',
    emoji: '🐱',
    tagline: 'shoots sparkly heart bubbles',
    ultName: 'Supernova Sparkle',
    ultDesc: 'Radiant 360° celestial glitter explosion obliterates all hazards!',
    body: '#fed7aa',
    trim: '#ea580c',
    belly: '#ffedd5',
    bubble: 'heart',
    bobAmp: 7,
    bobSpeed: 2.6,
  },
}

export const CHARACTER_LIST: CharacterId[] = ['rocky', 'dolly', 'bunny', 'zippy', 'panda', 'kitty']

/* ───────────────────────────────────────────────────────────────────────────
   SETUP 2⅚ · POWER-UPS 🎁
   ─────────────────────────────────────────────────────────────────────────── */
export type PowerUpType = 'rainbow' | 'shield' | 'slow' | 'heart' | 'magnet' | 'giant'

export interface PowerUpConfig {
  name: string
  emoji: string
  tip: string
  duration: number
  weight: number
  color: string
}

export const POWERUPS: Record<PowerUpType, PowerUpConfig> = {
  rainbow: {
    name: 'Rainbow Bubbles',
    emoji: '🌈',
    tip: 'Shoot lots at once!',
    duration: 8,
    weight: 2,
    color: '#b18aff',
  },
  shield: {
    name: 'Bubble Shield',
    emoji: '🫧',
    tip: 'Blocks one boop — pop!',
    duration: 0,
    weight: 2,
    color: '#4fc3f7',
  },
  slow: {
    name: 'Slow Motion',
    emoji: '🐌',
    tip: 'Everyone floats in slow-mo!',
    duration: 6,
    weight: 1.5,
    color: '#c9a6ff',
  },
  heart: {
    name: 'Heart Refill',
    emoji: '💗',
    tip: 'Get a heart back!',
    duration: 0,
    weight: 1,
    color: '#ff8fb1',
  },
  magnet: {
    name: 'Star Magnet',
    emoji: '⭐',
    tip: 'Gifts & stars fly to you!',
    duration: 8,
    weight: 1.5,
    color: '#ffd93d',
  },
  giant: {
    name: 'Giant Pop',
    emoji: '💥',
    tip: 'Pops EVERYONE at once!',
    duration: 0,
    weight: 1,
    color: '#7fd8be',
  },
}

export const PU = {
  every: [15, 25] as [number, number],
  everyLevel1: [10, 16] as [number, number],
  fallSpeed: 55,
  starChance: 0.12,
  starValue: 2,
  bossDamage: 3,
}

export const PLAYER = {
  speed: 340,
  shotSpeed: 460,
}

/* ───────────────────────────── tiny helpers ─────────────────────────── */
export const rand = (a: number, b: number) => a + Math.random() * (b - a)
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)]

/* ════════ 🎨 BUBBLE VFX DEFINITIONS ════════ */
export interface VFXDef {
  id: string
  name: string
  emoji: string
  cost: number
  reqLevel: number
  desc: string
  glowColor: string
}

export const BUBBLE_VFX: VFXDef[] = [
  { id: 'classic', name: 'Classic Pop', emoji: '🫧', cost: 0, reqLevel: 0, desc: 'Original happy bubbly projectiles.', glowColor: '#38bdf8' },
  { id: 'stardust', name: 'Golden Stardust', emoji: '✨', cost: 35, reqLevel: 5, desc: 'Gleaming golden star trails trailing behind every shot!', glowColor: '#ffd93d' },
  { id: 'neon', name: 'Cyber Neon', emoji: '⚡', cost: 45, reqLevel: 10, desc: 'Electrified cyan laser stream and cyber particles!', glowColor: '#00f2fe' },
  { id: 'rainbow', name: 'Prismatic Ribbon', emoji: '🌈', cost: 55, reqLevel: 15, desc: 'Shimmering polychrome light trails that cycle in the sky!', glowColor: '#ff007f' },
  { id: 'music', name: 'Melody Notes', emoji: '🎵', cost: 30, reqLevel: 25, desc: 'Bubbles chime musical tones as they fly!', glowColor: '#ec4899' },
  { id: 'galaxy', name: 'Galaxy Stars', emoji: '🌌', cost: 40, reqLevel: 30, desc: 'Cosmic starlight particles and dark purple glow.', glowColor: '#8b5cf6' },
  { id: 'candy', name: 'Donut Confetti', emoji: '🍩', cost: 50, reqLevel: 35, desc: 'Sprinkles burst from popped enemies!', glowColor: '#f59e0b' },
]

/* ════════ 🎰 MONSTER STICKERS ════════ */
export interface StickerDef {
  id: string
  name: string
  emoji: string
  rarity: 'Common' | 'Rare' | 'Legendary'
  fact: string
}

export const STICKERS: StickerDef[] = [
  { id: 's_blobby', name: 'Blobby Green', emoji: '🟢', rarity: 'Common', fact: 'Blobby is made of pure sweet lime jelly and loves tickles.' },
  { id: 's_zoe', name: 'Zigzag Zoe', emoji: '⚡', rarity: 'Common', fact: 'Zoe wiggles because she hears invisible dance beats in the clouds.' },
  { id: 's_bob', name: 'Bouncy Bob', emoji: '🟣', rarity: 'Common', fact: 'Bob has bounced off the edges over 1,000,000 times without dizziness.' },
  { id: 's_spike', name: 'Spinny Spike', emoji: '⭐', rarity: 'Rare', fact: 'Spike is a retired shooting star who decided floating was cozier.' },
  { id: 's_cloud', name: 'Sleepy Cloud', emoji: '☁️', rarity: 'Rare', fact: 'When you boop Sleepy Cloud, it drops peppermint rain.' },
  { id: 's_ghost', name: 'Sneaky Ghosty', emoji: '👻', rarity: 'Rare', fact: "Ghosty isn't scary at all—it hides because it gets shy!" },
  { id: 's_king', name: 'King Blobby', emoji: '👑', rarity: 'Legendary', fact: 'His paper crown was folded by the sun itself!' },
  { id: 's_bunny', name: 'Big Bunny Boss', emoji: '🐰', rarity: 'Legendary', fact: 'Can jump so high it boops the clouds with its ears.' },
]

/* ════════ 🏆 ACHIEVEMENTS TROPHY CASE ════════ */
export interface AchievementDef {
  id: string
  name: string
  emoji: string
  desc: string
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_boss', name: 'Boss Booper', emoji: '👑', desc: 'Defeat your first World Boss!' },
  { id: 'no_damage_boss', name: 'Untouchable Hero', emoji: '🛡️', desc: 'Defeat a boss without losing a single heart.' },
  { id: 'frenzy_10', name: 'Frenzy Master', emoji: '🔥', desc: 'Reach a 10+ pop streak or Frenzy overdrive!' },
  { id: 'daily_3', name: 'Daily Devotee', emoji: '📅', desc: 'Complete Daily Pop 3 days in a row.' },
  { id: 'boss_rush_clear', name: 'Gauntlet Champion', emoji: '👹', desc: 'Clear all 12 bosses in Boss Rush mode!' },
  { id: 'candy_popper', name: 'Sweet Tooth', emoji: '🍩', desc: 'Pop enemies using the Donut Confetti VFX.' },
  { id: 'bank_shot_ace', name: 'Bank-Shot Ace', emoji: '🎱', desc: 'Land an angled ricochet bank-shot pop!' },
  { id: 'zen_master', name: 'Cozy Zen Popper', emoji: '🧘', desc: 'Pop 50+ bubbles in Zen Pop mode.' },
]

/* ════════ 🐾 SECRET HERO PALS ════════ */
export interface SecretPalDef {
  id: CharacterId
  name: string
  emoji: string
  cost: number
  reqLevel: number
  desc: string
}

export const SECRET_PALS: SecretPalDef[] = [
  { id: 'panda', name: 'Panda Bamboo', emoji: '🐼', cost: 75, reqLevel: 70, desc: 'Loves green tea & shoots clover star bubbles!' },
  { id: 'kitty', name: 'Kitty Sparkle', emoji: '🐱', cost: 85, reqLevel: 70, desc: 'Purrs when booping bosses & fires heart sparkles!' },
]

/* ════════ ⭐ STAR BAZAAR DEFINITIONS ════════ */
export interface BoosterDef {
  id: string
  name: string
  emoji: string
  cost: number
  reqLevel: number
  desc: string
}

export interface CosmeticDef {
  id: string
  name: string
  emoji: string
  cost: number
  reqLevel: number
  desc: string
  hatKind: 'party' | 'shades' | 'crown' | 'pirate' | 'flower'
}

export const BOOSTERS: BoosterDef[] = [
  { id: 'shield', name: 'Bubble Shield', emoji: '🫧', cost: 5, reqLevel: 10, desc: 'Start the level with a bubble shield already ready!' },
  { id: 'heart', name: 'Extra Heart', emoji: '💗', cost: 8, reqLevel: 10, desc: 'Start with +1 bonus heart above your maximum!' },
  { id: 'magnet', name: 'Star Charm', emoji: '🧲', cost: 10, reqLevel: 10, desc: 'Tumble stars drift straight to you for the first 30 seconds!' },
]

export const COSMETICS: CosmeticDef[] = [
  { id: 'hat_party', name: 'Party Cone Hat', emoji: '🥳', cost: 15, reqLevel: 20, desc: 'A festive party cone hat for all your pals!', hatKind: 'party' },
  { id: 'hat_shades', name: 'Cool Shades', emoji: '😎', cost: 20, reqLevel: 20, desc: 'Ultra-cool superstar sunglasses!', hatKind: 'shades' },
  { id: 'hat_flower', name: 'Flower Crown', emoji: '🌸', cost: 25, reqLevel: 20, desc: 'A pretty garland of blooming meadow daisies.', hatKind: 'flower' },
  { id: 'hat_pirate', name: 'Pirate Tricorne', emoji: '🏴‍☠️', cost: 35, reqLevel: 20, desc: 'Ahoy! A brave swashbuckler pirate hat.', hatKind: 'pirate' },
  { id: 'hat_crown', name: 'Golden Tiara', emoji: '👑', cost: 50, reqLevel: 20, desc: 'A royal gleaming golden crown with ruby jewels.', hatKind: 'crown' },
]

/* ════════ ⚡ ENDLESS OVERDRIVE ROGUE-LITE PERKS ════════ */
export interface PerkCard {
  id: string
  name: string
  emoji: string
  rarity: 'Common' | 'Rare' | 'Legendary'
  desc: string
  badge: string
}

export const ALL_PERKS: PerkCard[] = [
  {
    id: 'volley',
    name: 'Twin Cannons',
    emoji: '⚔️',
    rarity: 'Rare',
    desc: 'Fires an extra side-by-side bubble on every shot!',
    badge: 'TWIN SHOTS',
  },
  {
    id: 'matrix',
    name: 'Chronos Warp',
    emoji: '⌛',
    rarity: 'Rare',
    desc: 'Near-miss slow-mo bullet-time lasts twice as long (+0.75s)!',
    badge: 'SLOW-MO+',
  },
  {
    id: 'grazing',
    name: 'EMP Graze',
    emoji: '⚡',
    rarity: 'Legendary',
    desc: 'Near-miss close calls trigger an EMP blast clearing nearby hazards!',
    badge: 'EMP BURST',
  },
  {
    id: 'recoil',
    name: 'Hyper Thruster',
    emoji: '🚀',
    rarity: 'Common',
    desc: '+28% faster bubble fire rate & +20% faster rocket movement speed!',
    badge: 'RAPID FIRE',
  },
  {
    id: 'siphon',
    name: 'Heart Siphon',
    emoji: '💖',
    rarity: 'Legendary',
    desc: 'Restores 1 heart every 25 monsters popped!',
    badge: 'HEART REGEN',
  },
  {
    id: 'shield',
    name: 'Kinetic Ward',
    emoji: '🫧',
    rarity: 'Rare',
    desc: 'Automatically recharges your Bubble Shield every 15 monsters popped!',
    badge: 'AUTO SHIELD',
  },
  {
    id: 'chain',
    name: 'Plasma Splinter',
    emoji: '✨',
    rarity: 'Legendary',
    desc: 'Popping a monster unleashes homing plasma bolts at nearby enemies!',
    badge: 'CHAIN LIGHTNING',
  },
  {
    id: 'magnet',
    name: 'Supernova Magnet',
    emoji: '🧲',
    rarity: 'Common',
    desc: 'Bonus stars and gift bubbles fly directly to you across the whole screen!',
    badge: 'VACUUM',
  },
  {
    id: 'adrenaline',
    name: 'Adrenaline Rush',
    emoji: '🔥',
    rarity: 'Rare',
    desc: 'Combo decay timer lasts 50% longer & combo multiplier caps at 5.0x!',
    badge: '5x MULTIPLIER',
  },
  {
    id: 'pierce',
    name: 'Void Piercer',
    emoji: '🎯',
    rarity: 'Common',
    desc: 'All bubble shots pierce through +1 additional silly enemy!',
    badge: 'PIERCE +1',
  },
]

/* ───────────────────────────── game types ───────────────────────────── */
export type UIState =
  | 'menu'
  | 'modeSelect'
  | 'charSelect'
  | 'levelSelect'
  | 'playing'
  | 'paused'
  | 'levelClear'
  | 'over'
  | 'won'
  | 'bye'
  | 'bazaar'
  | 'perkDraft'

export interface Monster {
  id: number
  x: number
  y: number
  baseX: number
  r: number
  color: string
  type: EnemyType
  move: MoveKind
  boss: number
  hp: number
  maxHp: number
  wob: number
  wobSpeed: number
  drift: number
  speedMul: number
  blink: number
  vx: number
  alpha: number
  hitFlash: number
  spin: number
  settled: boolean
  targetY: number
  shootT?: number
  nearMissed?: boolean
  bossPhase?: number
  koTimer?: number
}

export interface Shot {
  x: number
  y: number
  vy: number
  vx?: number
  r: number
  kind: 'star' | 'water' | 'heart' | 'rainbow'
  wob: number
  giant?: boolean
  pierce?: number
  bounces?: number
  hitIds?: number[]
  trail?: Array<{ x: number; y: number; alpha: number }>
}

export interface RivalGhost {
  active: boolean
  name: string
  score: number
  wave: number
  pal: CharacterId
  x: number
  y: number
  targetX: number
  wob: number
  shootTimer: number
  defeated: boolean
  trail: Array<{ x: number; y: number; alpha: number }>
}

export interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  color: string
  size: number
  rot: number
  vr: number
  kind: 'confetti' | 'sparkle' | 'ring' | 'text' | 'ghost'
  text?: string
}

export interface Cloud {
  x: number
  y: number
  s: number
  v: number
}

export interface PowerUpDrop {
  x: number
  baseX: number
  y: number
  vy: number
  r: number
  type: PowerUpType
  phase: number
  alpha: number
}

export interface EnemyStar {
  x: number
  y: number
  vx: number
  vy: number
  rot: number
  vr: number
  color: string
  nearMissed?: boolean
}

export interface StarDrop {
  x: number
  y: number
  vx: number
  vy: number
  rot: number
  vr: number
  alpha: number
}

export interface ActivePower {
  type: PowerUpType
  t: number
  max: number
  startedAt: number
}

export interface IntroInfo {
  name: string
  emoji: string
  hint: string
  boss?: boolean
  power?: boolean
}

export interface GameData {
  state: UIState
  w: number
  h: number
  turbo: boolean
  time: number
  character: CharacterId
  cosmetic?: string
  vfx?: string
  player: {
    x: number
    tilt: number
    aimAngle?: number
    cool: number
    surprised: number
    cheer: number
    blink: number
  }
  targetX: number | null
  targetY?: number | null
  dragging: boolean
  monsters: Monster[]
  shots: Shot[]
  parts: Particle[]
  clouds: Cloud[]
  mode: Mode
  level: number
  popped: number
  score: number
  hearts: number
  spawnT: number
  bossSpawned: boolean
  seen: Partial<Record<EnemyType, boolean>>
  introQueue: IntroInfo[]
  introBusy: boolean
  powerups: PowerUpDrop[]
  starDrops: StarDrop[]
  enemyStars: EnemyStar[]
  active: ActivePower | null
  shield: boolean
  puSpawnT: number
  seenPower: Partial<Record<PowerUpType, boolean>>
  et: number
  nextMonsterId: number
  frenzyMeter: number
  frenzyActive: boolean
  frenzyTimer: number
  streak: number
  shake: number
  hitStop: number
  bulletTime: number
  dashCooldown: number
  dashInvuln: number
  decayMultiplier: number
  decayTimer: number
  endlessWave: number
  perks: string[]
  draftChoices: PerkCard[]
  shieldPopsCount: number
  endlessPopsInWave: number
  ultCharge: number
  laserTimer: number
  tsunamiActive: number
  ghostRival?: RivalGhost
}
