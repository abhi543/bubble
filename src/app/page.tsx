'use client'

/* ═══════════════════════════════════════════════════════════════════════
   🫧  BUBBLE POP ADVENTURE — a happy, no-violence arcade game for kids 5–10
   ═══════════════════════════════════════════════════════════════════════

   ✨ WHAT'S INSIDE (everything lives in THIS ONE FILE!)
      • A cute rocket you steer at the bottom of the screen
      • 6 silly enemy friends & a big goofy BOSS at the end of every level!
      • 6 gift power-ups float down: 🌈 rainbow shots · 🫧 shield · 🐌 slow-mo
        · 💗 heart refill · ⭐ star magnet · 💥 GIANT POP (SETUP 2⅚ · POWER-UPS)
      • Pop them with bubbles & stars → confetti + sparkles + happy sounds!
      • 5 hearts, 3 easy levels, reward screens, cheerful music, mute button
      • Press START GAME → pick Kids or Grown-Ups → choose your pal → pop!
      • 4 cute pals: Rocky 🚀 · Dolly 🐬 · Bunny 🐰 · Zippy 🤖 — each shoots
        their own bubble & has their own pop sound (SETUP 2½ · CHARACTERS)
      • QUIT GAME appears only after a game ends (out of hearts — or champion!)

   🕹  CONTROLS
      • Keyboard:  ← →  (or A / D) to move  •  SPACE (hold it!) to shoot
      • Touch/Mouse: drag your finger to move  •  tap the screen to shoot

   🔧  EASY TWEAKING GUIDE FOR PARENTS & KIDS
      1. CHANGE SPEEDS ....... look for "SETUP 3 · LEVELS" below
      2. CHANGE COLORS ....... look for "SETUP 1 · COLORS" below
      3. CHANGE CHARACTERS ... look for "SETUP 2½ · CHARACTERS" + "drawCharacter()"
      4. CHANGE SOUNDS ....... look for the "GameAudio" class
      5. ADD NEW ENEMIES ..... look for "SETUP 2¾ · ENEMY FRIENDS" below
      6. ADD POWER-UPS ...... look for "SETUP 2⅚ · POWER-UPS" below
      Every important number has a friendly comment next to it. Have fun! 💛

   🧪 TESTING CHEAT: add "?turbo" to the URL to make friends & bosses appear
      super fast (handy for grown-ups who want to check the reward screens).
   ═══════════════════════════════════════════════════════════════════════ */

import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Check,
  DoorOpen,
  Heart,
  PartyPopper,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  HelpCircle,
} from 'lucide-react'
import {
  loadLocalSave,
  persistStars,
  recordBossRushClear,
  recordDailyChallenge,
  recordEndlessRun,
  recordLevelCompletion,
  recoverCloudProgress,
  saveLocalProgress,
  SavedGameData,
  unlockAchievement,
} from '@/lib/storage'
import {
  BossConfig,
  EnemyType,
  generateBossRushLevel,
  generateDailyLevel,
  getWorldForLevel,
  LevelConfig,
  WORLDS,
} from '@/lib/levels'
import {
  ACHIEVEMENTS,
  ALL_PERKS,
  BOOSTERS,
  BOSSES,
  CHARACTER_LIST,
  CHARACTERS,
  CharacterId,
  clamp,
  COLORS,
  ENEMIES,
  FaceExpr,
  FONT,
  GameData,
  getModeConfig,
  IntroInfo,
  lerp,
  levelsOf,
  Mode,
  MODES,
  Monster,
  PerkCard,
  pick,
  PLAYER,
  POWERUPS,
  PowerUpDrop,
  PowerUpType,
  PU,
  rand,
  RivalGhost,
  SECRET_PALS,
  Shot,
  StarDrop,
  STICKERS,
  UIState,
  EnemyStar,
} from '@/lib/bubble/constants'
import { GameAudio, GameHaptics } from '@/lib/bubble/audio'
import {
  nativeHaptic,
  releaseWakeLock,
  requestWakeLock,
  setImmersiveMode,
  setupAndroidBackButton,
} from '@/lib/bubble/native'
import { BazaarModal } from '@/components/bubble/BazaarModal'
import { RecoverModal } from '@/components/bubble/RecoverModal'
import { HelpModal } from '@/components/bubble/HelpModal'

const getTodayDateStr = () => new Date().toISOString().slice(0, 10)
const isValidMode = (m: unknown): m is Mode =>
  m === 'kids' || m === 'adults' || m === 'endless' || m === 'boss_rush' || m === 'daily' || m === 'zen'
const getWorldForGame = (g: GameData) =>
  getWorldForLevel(g.mode === 'boss_rush' ? Math.min(119, g.level * 10) : g.level)

function freshGame(): GameData {
  const save = loadLocalSave()
  // greet you with the pal you played last time (if we can remember them)
  let savedPal: CharacterId = 'rocky'
  try {
    const s = typeof window !== 'undefined' ? localStorage.getItem('bubblePopCharacter') : null
    if (
      s === 'rocky' ||
      s === 'dolly' ||
      s === 'bunny' ||
      s === 'zippy' ||
      ((s === 'panda' || s === 'kitty') && save.unlockedCharacters?.includes(s))
    ) {
      savedPal = s
    }
  } catch {
    /* private browsing — no problem */
  }
  let initialMode: Mode = isValidMode(save.mode) ? save.mode : 'kids'
  try {
    const localMode = typeof window !== 'undefined' ? localStorage.getItem('bubblePopMode') : null
    if (isValidMode(localMode)) {
      initialMode = localMode
    } else if (localMode) {
      localStorage.setItem('bubblePopMode', initialMode)
    }
  } catch {}
  const savedLevel = initialMode === 'kids' ? save.kidsHighestLevel : save.adultsHighestLevel
  const savedScore = save.totalStars || 0

  // 👻 Check for 1-Click Challenge Links or Seed
  let initialRival: RivalGhost | undefined = undefined
  if (typeof window !== 'undefined') {
    try {
      const q = new URLSearchParams(window.location.search)
      if (q.has('challenge') || q.has('rival')) {
        const rivalScore = parseInt(q.get('rival') || '450', 10)
        const rivalWave = parseInt(q.get('wave') || '4', 10)
        const rivalName = q.get('name') || 'Shadow Pop'
        const rivalPal = (q.get('char') as CharacterId) || 'zippy'
        initialRival = {
          active: true,
          name: rivalName,
          score: Math.max(100, rivalScore),
          wave: Math.max(1, rivalWave),
          pal: rivalPal,
          x: 400,
          y: 504,
          targetX: 400,
          wob: 0,
          shootTimer: 0.8,
          defeated: false,
          trail: [],
        }
      }
    } catch {}
  }

  return {
    state: 'menu',
    w: 800,
    h: 600,
    turbo: typeof window !== 'undefined' && window.location.search.includes('turbo'),
    ghostRival: initialRival,
    mode: initialMode,
    character: savedPal,
    cosmetic: save.activeCosmetic || "none",
    vfx: save.activeVFX || "classic",
    time: 0,
    player: { x: 400, tilt: 0, aimAngle: 0, cool: 0, surprised: 0, cheer: 0, blink: 2 },
    targetX: null,
    targetY: null,
    dragging: false,
    monsters: [],
    shots: [],
    parts: [],
    clouds: Array.from({ length: 4 }, (_, i) => ({
      x: rand(0, 900),
      y: 40 + i * 55 + rand(0, 30),
      s: rand(0.7, 1.3),
      v: rand(8, 20), // cloud drift speed
    })),
    level: clamp(savedLevel, 0, 119),
    popped: 0,
    score: savedScore,
    hearts: MODES.kids.hearts,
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

/* Effective goal for the current level (turbo mode shrinks it for testing) */
const goalOf = (g: GameData) => {
  if (g.turbo) return 2
  if (g.mode === 'boss_rush') return 0
  if (g.mode === 'daily') return generateDailyLevel(getTodayDateStr()).goal
  if (g.mode === 'zen') return 999
  if (g.mode === 'endless') return 10 + (g.endlessWave || 1) * 3
  return levelsOf(g.mode)[g.level]?.goal || 15
}

/* How many boops the current level's boss needs (turbo makes it quick too) */
const bossHpOf = (g: GameData, b: BossConfig) => {
  if (g.turbo) return 2
  if (g.mode === 'endless') {
    const scale = 1 + (g.endlessWave || 1) * 0.15
    return Math.round(b.hpAdults * scale)
  }
  return g.mode === 'adults' ? b.hpAdults : b.hpKids
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

/* turn '#ff8fb1' into 'rgba(255,143,177,0.35)' — for soft glows! */
function withAlpha(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/* A five-pointed (or any-pointed!) star path */
function starPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outer: number,
  inner: number,
  points: number,
  rot: number
) {
  ctx.beginPath()
  for (let i = 0; i < points * 2; i++) {
    const rr = i % 2 === 0 ? outer : inner
    const a = rot + (i * Math.PI) / points
    const px = x + Math.cos(a) * rr
    const py = y + Math.sin(a) * rr
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
}

/* 🥰 THE PAL'S FACE — three moods, used by all four characters:
     smile     = happy default (with cute blinks)
     surprised = "uh-oh!" round eyes + little O mouth (after losing a heart)
     cheer     = squeezed-shut happy eyes + big open grin (level complete!)
   dx / dy move the face inside the character (like Rocky's window). */
function palFace(ctx: CanvasRenderingContext2D, r: number, expr: FaceExpr, blink: boolean, dx = 0, dy = 0) {
  ctx.save()
  ctx.translate(dx, dy)
  const ex = r * 0.36 // eye spacing
  const ey = -r * 0.12 // eye height
  const er = r * 0.22 // eye radius
  if (expr === 'cheer') {
    // ^ ^  two happy squeezed-shut eyes
    ctx.strokeStyle = COLORS.face
    ctx.lineWidth = 2.5
    ctx.lineCap = 'round'
    for (const side of [-1, 1]) {
      ctx.beginPath()
      ctx.arc(side * ex, ey, er, Math.PI * 1.1, Math.PI * 1.9)
      ctx.stroke()
    }
  } else {
    // big white eyes — extra wide when surprised!
    const big = expr === 'surprised' ? 1.3 : 1
    ctx.fillStyle = '#ffffff'
    circle(ctx, -ex, ey, er * big)
    circle(ctx, ex, ey, er * big)
    // pupils — tiny and high when surprised, low and calm when smiling
    ctx.fillStyle = COLORS.face
    const pr = expr === 'surprised' ? er * 0.3 : er * 0.45
    const py = expr === 'surprised' ? ey - er * 0.15 : ey + er * 0.25
    circle(ctx, -ex, py, pr)
    circle(ctx, ex, py, pr)
  }
  // the mouth
  if (expr === 'surprised') {
    // 😮 a little round "O" mouth
    ctx.fillStyle = COLORS.face
    circle(ctx, 0, r * 0.24, r * 0.16)
  } else if (expr === 'cheer') {
    // 🥳 a big open grin
    ctx.fillStyle = COLORS.face
    ctx.beginPath()
    ctx.arc(0, r * 0.06, r * 0.3, Math.PI * 0.12, Math.PI * 0.88)
    ctx.closePath()
    ctx.fill()
  } else {
    // 🙂 the classic smile
    ctx.strokeStyle = COLORS.face
    ctx.lineWidth = 2.5
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(0, r * 0.12, r * 0.3, Math.PI * 0.2, Math.PI * 0.8)
    ctx.stroke()
  }
  // rosy cheeks — extra rosy when cheering!
  ctx.fillStyle = expr === 'cheer' ? 'rgba(255,110,150,0.5)' : 'rgba(255,110,150,0.35)'
  circle(ctx, -r * 0.6, r * 0.1, r * 0.14)
  circle(ctx, r * 0.6, r * 0.1, r * 0.14)
  ctx.restore()
}

/* ☁️ one puffy cloud */
function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.fillStyle = 'rgba(255,255,255,0.92)'
  circle(ctx, 0, 0, 22 * s)
  circle(ctx, 20 * s, 5 * s, 16 * s)
  circle(ctx, -20 * s, 6 * s, 15 * s)
  circle(ctx, 4 * s, -10 * s, 15 * s)
  ctx.restore()
}

/* 🌄 the whole cheerful background: sky, smiling sun, clouds, hills, flowers */

/* 🌈 LEVEL-BASED PALETTE & DYNAMIC SKY/BOSS VARIATIONS
   Ensures EVERY level (1 through 120) has a distinct background atmosphere
   and distinct boss color hue! */

const LEVEL_SKY_PALETTES = [
  { top: '#a5e8ff', bottom: '#fff3c9', hillDark: '#5ec44f', hillLight: '#8ee06e', name: 'Sunny Morning' },
  { top: '#ffd1dc', bottom: '#fff0f5', hillDark: '#6b8e23', hillLight: '#98fb98', name: 'Pink Cotton Sky' },
  { top: '#d4bbfb', bottom: '#ffe4e6', hillDark: '#556b2f', hillLight: '#8fbc8f', name: 'Lilac Bloom' },
  { top: '#fed7aa', bottom: '#fef08a', hillDark: '#4d7c0f', hillLight: '#84cc16', name: 'Golden Apricot' },
  { top: '#bae6fd', bottom: '#e0f2fe', hillDark: '#047857', hillLight: '#10b981', name: 'Sky Turquoise' },
  { top: '#fbcfe8', bottom: '#fef9c3', hillDark: '#15803d', hillLight: '#22c55e', name: 'Peachy Dawn' },
  { top: '#c7d2fe', bottom: '#fbcfe8', hillDark: '#4338ca', hillLight: '#6366f1', name: 'Twilight Lavender' },
  { top: '#fecdd3', bottom: '#fed7aa', hillDark: '#b45309', hillLight: '#f59e0b', name: 'Coral Sunset' },
  { top: '#99f6e4', bottom: '#ccfbf1', hillDark: '#0f766e', hillLight: '#14b8a6', name: 'Sea Mint Lagoon' },
  { top: '#e9d5ff', bottom: '#fae8ff', hillDark: '#6d28d9', hillLight: '#a855f7', name: 'Mystic Amethyst' },
]

const BOSS_HUE_ROTATIONS = [
  '#f278ab', // Bubblegum Pink
  '#a855f7', // Royal Violet
  '#3b82f6', // Azure Blue
  '#10b981', // Emerald Mint
  '#f59e0b', // Amber Orange
  '#ef4444', // Ruby Crimson
  '#06b6d4', // Cyan Wave
  '#ec4899', // Hot Magenta
  '#84cc16', // Lime Zing
  '#8b5cf6', // Electric Purple
]

function getLevelColors(level: number) {
  const world = getWorldForLevel(level)
  const subLevel = level % 10
  const palette = LEVEL_SKY_PALETTES[subLevel % LEVEL_SKY_PALETTES.length]
  const bossColor = BOSS_HUE_ROTATIONS[subLevel % BOSS_HUE_ROTATIONS.length]

  return {
    skyTop: palette.top,
    skyBottom: palette.bottom,
    hillDark: palette.hillDark,
    hillLight: palette.hillLight,
    bossColor,
    worldName: world.name,
  }
}

function drawBackground(ctx: CanvasRenderingContext2D, g: GameData) {
  const { w, h } = g
  const colors = getLevelColors(g.level)

  // sky gradient (reactive to current level)
  const grad = ctx.createLinearGradient(0, 0, 0, h)
  grad.addColorStop(0, colors.skyTop)
  grad.addColorStop(1, colors.skyBottom)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)

  // ☀️ smiling sun with slowly spinning rays (positioned clear of top HUD buttons)
  const sx = w * 0.22
  const sy = 80
  ctx.save()
  ctx.translate(sx, sy)
  ctx.rotate(g.time * 0.15)
  ctx.fillStyle = 'rgba(255,217,61,0.55)'
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4)
    ctx.beginPath()
    ctx.moveTo(0, -42)
    ctx.lineTo(7, -60)
    ctx.lineTo(-7, -60)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
  ctx.fillStyle = COLORS.sun
  circle(ctx, sx, sy, 34)
  ctx.fillStyle = COLORS.face
  circle(ctx, sx - 11, sy - 5, 3)
  circle(ctx, sx + 11, sy - 5, 3)
  ctx.strokeStyle = COLORS.face
  ctx.lineWidth = 2.5
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(sx, sy + 2, 10, Math.PI * 0.15, Math.PI * 0.85)
  ctx.stroke()

  // ☁️ drifting clouds
  for (const c of g.clouds) drawCloud(ctx, c.x, c.y, c.s)

  // rolling hills / dynamic horizon
  ctx.fillStyle = colors.hillDark
  ctx.beginPath()
  ctx.ellipse(w * 0.22, h + 60, w * 0.55, 130, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = colors.hillLight
  ctx.beginPath()
  ctx.ellipse(w * 0.82, h + 70, w * 0.55, 120, 0, 0, Math.PI * 2)
  ctx.fill()

  // tiny flowers on the hills 🌸
  for (let i = 0; i < 5; i++) {
    const fx = w * ((i + 0.5) / 5)
    const fy = h - 26 + (i % 2) * 7
    ctx.fillStyle = i % 2 === 0 ? '#ff9ec4' : '#ffffff'
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2 + i
      circle(ctx, fx + Math.cos(a) * 6, fy + Math.sin(a) * 6, 4.5)
    }
    ctx.fillStyle = COLORS.sun
    circle(ctx, fx, fy, 4)
  }
}

/* 💗 a chunky rounded heart (for Bunny's bubbles & Zippy's tummy panel) */
function heartPath(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath()
  ctx.moveTo(x, y + s * 0.9)
  ctx.bezierCurveTo(x - s * 1.2, y + s * 0.1, x - s * 0.75, y - s * 0.9, x, y - s * 0.25)
  ctx.bezierCurveTo(x + s * 0.75, y - s * 0.9, x + s * 1.2, y + s * 0.1, x, y + s * 0.9)
  ctx.closePath()
}

/* 🚀🐬🐰🤖 THE PLAYER — whichever pal you picked on the selection screen!
   Each friend bobs at their own speed (CHARACTERS.bobAmp/bobSpeed) and
   shows a different face: smile · surprised (lost a heart) · cheer (level done). */
function drawPlayer(ctx: CanvasRenderingContext2D, g: GameData) {
  const p = g.player
  const c = CHARACTERS[g.character]
  // gentle hover bob — cheering pals bounce extra high!
  const bob = Math.sin(g.time * c.bobSpeed) * c.bobAmp * (p.cheer > 0 ? 1.9 : 1)
  const py = g.h - 96 + bob
  ctx.save()
  ctx.translate(p.x, py)
  ctx.rotate(p.tilt)
  const expr: FaceExpr = p.surprised > 0 ? 'surprised' : p.cheer > 0 ? 'cheer' : 'smile'
  const blink = p.blink < 0 && p.blink > -0.15
  drawCharacter(ctx, g.character, expr, g.time, blink)
  drawPalHat(ctx, g.cosmetic || "none", g.character)
  ctx.restore()
  // 🫧 the Bubble Shield — a soft shiny bubble that blocks one hit!
  if (g.shield) {
    const pr = 50 + Math.sin(g.time * 3) * 3 // gently breathing
    ctx.save()
    ctx.translate(p.x, py)
    ctx.beginPath()
    ctx.arc(0, 0, pr, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(150,220,255,0.22)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(80,190,240,0.9)'
    ctx.lineWidth = 3
    ctx.stroke()
    // glossy shine
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'
    ctx.lineWidth = 4
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(0, 0, pr - 7, -2.2, -1.4)
    ctx.stroke()
    ctx.restore()
  }
  // ⚡ Phase Dash Invulnerability Aura
  if (g.dashInvuln > 0) {
    const pulse = Math.sin(g.time * 28) * 0.5 + 0.5
    ctx.save()
    ctx.translate(p.x, py)
    ctx.beginPath()
    ctx.arc(0, 0, 48, 0, Math.PI * 2)
    ctx.fillStyle = `rgba(56, 189, 248, ${0.25 * pulse})`
    ctx.fill()
    ctx.strokeStyle = '#38bdf8'
    ctx.lineWidth = 2.5
    ctx.setLineDash([6, 4])
    ctx.stroke()
    ctx.restore()
  }
}

/* 🎨 THE FOUR PALS — every friend is drawn centered at (0,0), about 85px tall.
   Want to change a character? Tweak the shapes & colors right here!
   (The names & colors themselves live in CHARACTERS at the top.) */

function drawPalHat(ctx: CanvasRenderingContext2D, hatId: string, id: CharacterId) {
  if (!hatId || hatId === 'none') return
  ctx.save()
  // Adjust hat anchor per character
  const hx = 0
  let hy = -35
  if (id === 'rocky') hy = -44
  if (id === 'dolly') hy = -28
  if (id === 'bunny') hy = -38
  if (id === 'zippy') hy = -32

  ctx.translate(hx, hy)
  if (hatId === 'hat_party') {
    // Party cone hat
    ctx.beginPath()
    ctx.moveTo(0, -22)
    ctx.lineTo(8, 0)
    ctx.lineTo(-8, 0)
    ctx.closePath()
    ctx.fillStyle = '#ff8fb1'
    ctx.fill()
    ctx.strokeStyle = '#ffd93d'
    ctx.lineWidth = 2
    ctx.stroke()
    // pompom
    circle(ctx, 0, -24, 3)
    ctx.fillStyle = '#ffd93d'
    ctx.fill()
  } else if (hatId === 'hat_shades') {
    // Cool sunglasses
    ctx.fillStyle = '#1e293b'
    roundRectPath(ctx, -14, -4, 12, 8, 2)
    ctx.fill()
    roundRectPath(ctx, 2, -4, 12, 8, 2)
    ctx.fill()
    ctx.strokeStyle = '#f59e0b'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(-2, 0)
    ctx.lineTo(2, 0)
    ctx.stroke()
  } else if (hatId === 'hat_flower') {
    // Flower crown
    const cols = ['#ff8fb1', '#ffd93d', '#70d6ff', '#b18aff', '#ff9f43']
    for (let i = 0; i < 5; i++) {
      const fx = (i - 2) * 6
      circle(ctx, fx, 0, 3.2)
      ctx.fillStyle = cols[i]
      ctx.fill()
    }
  } else if (hatId === 'hat_pirate') {
    // Pirate hat
    ctx.fillStyle = '#0f172a'
    ctx.beginPath()
    ctx.ellipse(0, 0, 16, 6, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(-12, 0)
    ctx.lineTo(0, -14)
    ctx.lineTo(12, 0)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#f8fafc'
    circle(ctx, 0, -6, 2) // mini skull emblem
  } else if (hatId === 'hat_crown') {
    // Golden crown
    crownPath(ctx, -11, -12, 22, 12)
    ctx.fillStyle = '#ffd93d'
    ctx.fill()
    ctx.strokeStyle = '#e8a800'
    ctx.lineWidth = 1.5
    ctx.stroke()
    circle(ctx, 0, -8, 1.8)
    ctx.fillStyle = '#ff4d6d'
    ctx.fill()
  }
  ctx.restore()
}

function drawCharacter(ctx: CanvasRenderingContext2D, id: CharacterId, expr: FaceExpr, t: number, blink = false) {
  const c = CHARACTERS[id]
  ctx.lineJoin = 'round'

  if (id === 'rocky') {
    /* 🚀 ROCKY THE ROCKET — red & white with a smiley round window */
    // 🔥 flame (behind everything) — flickers happily
    const fl = 1 + Math.sin(t * 24) * 0.18
    ctx.fillStyle = COLORS.flame
    ctx.beginPath()
    ctx.ellipse(0, 42, 9 * fl, 16 * fl, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ff9f43'
    ctx.beginPath()
    ctx.ellipse(0, 47, 5 * fl, 9 * fl, 0, 0, Math.PI * 2)
    ctx.fill()
    // fins
    ctx.fillStyle = c.trim
    ctx.beginPath()
    ctx.moveTo(-14, 12)
    ctx.quadraticCurveTo(-30, 26, -26, 38)
    ctx.quadraticCurveTo(-18, 30, -10, 28)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(14, 12)
    ctx.quadraticCurveTo(30, 26, 26, 38)
    ctx.quadraticCurveTo(18, 30, 10, 28)
    ctx.closePath()
    ctx.fill()
    // body
    roundRectPath(ctx, -18, -34, 36, 68, 18)
    ctx.fillStyle = c.body
    ctx.fill()
    ctx.lineWidth = 3
    ctx.strokeStyle = c.trim
    ctx.stroke()
    // round window with the pal's face inside
    ctx.beginPath()
    ctx.arc(0, -4, 12.5, 0, Math.PI * 2)
    ctx.fillStyle = '#dff3ff'
    ctx.fill()
    ctx.strokeStyle = c.trim
    ctx.stroke()
    palFace(ctx, 12, expr, blink)
    // antenna with a golden ball
    ctx.strokeStyle = c.trim
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(0, -34)
    ctx.lineTo(0, -44)
    ctx.stroke()
    ctx.fillStyle = COLORS.flame
    circle(ctx, 0, -47, 4.5)
    ctx.fillStyle = 'rgba(255,255,255,0.8)'
    circle(ctx, -1.5, -48.5, 1.4)
  } else if (id === 'dolly') {
    /* 🐬 DOLLY THE DOLPHIN — a happy dolphin jumping upward */
    // 💦 little splash droplets under the tail
    ctx.fillStyle = 'rgba(150,215,250,0.85)'
    for (let i = 0; i < 3; i++) {
      circle(ctx, (i - 1) * 8, 34 + Math.sin(t * 5 + i * 2) * 3, 3 - i * 0.5)
    }
    // tail flukes (drawn first so the body overlaps them)
    ctx.fillStyle = c.trim
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.translate(side * 6, 27)
      ctx.rotate(side * 0.55)
      ctx.beginPath()
      ctx.ellipse(0, 0, 7, 3.5, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
    // body: a smooth teardrop, nose up!
    ctx.beginPath()
    ctx.moveTo(0, -27)
    ctx.bezierCurveTo(16, -27, 18, -8, 12, 8)
    ctx.bezierCurveTo(9, 16, 5, 22, 3, 25)
    ctx.lineTo(-3, 25)
    ctx.bezierCurveTo(-5, 22, -9, 16, -12, 8)
    ctx.bezierCurveTo(-18, -8, -16, -27, 0, -27)
    ctx.closePath()
    ctx.fillStyle = c.body
    ctx.fill()
    ctx.lineWidth = 3
    ctx.strokeStyle = c.trim
    ctx.stroke()
    // lighter tummy
    ctx.beginPath()
    ctx.ellipse(0, 4, 8, 15, 0, 0, Math.PI * 2)
    ctx.fillStyle = c.belly
    ctx.fill()
    // side flippers
    ctx.fillStyle = c.trim
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.translate(side * 13, 3)
      ctx.rotate(side * 0.6)
      ctx.beginPath()
      ctx.ellipse(0, 0, 4, 8, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
    // 💦 tiny spray dancing above the blowhole
    ctx.fillStyle = 'rgba(190,235,255,0.9)'
    circle(ctx, -4, -33 + Math.sin(t * 4) * 2, 2)
    circle(ctx, 3, -36 + Math.sin(t * 4 + 1) * 2, 1.6)
    // the face (up on the head)
    palFace(ctx, 14, expr, blink, 0, -12)
  } else if (id === 'bunny') {
    /* 🐰 BUNNY BUBBLES — a fluffy pink bunny inside a bubble helmet */
    // 🫧 tiny bubbles floating below
    ctx.fillStyle = 'rgba(150,215,245,0.8)'
    circle(ctx, -8, 30 + Math.sin(t * 3) * 2, 3)
    circle(ctx, 7, 34 + Math.sin(t * 3 + 1.5) * 2, 2.4)
    circle(ctx, 0, 40 + Math.sin(t * 3 + 3) * 2, 1.8)
    // long floppy ears (they sway gently!)
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.translate(side * 8, -26)
      ctx.rotate(side * 0.2 + Math.sin(t * 2 + side) * 0.06)
      ctx.beginPath()
      ctx.ellipse(0, 0, 6.5, 16, 0, 0, Math.PI * 2)
      ctx.fillStyle = c.body
      ctx.fill()
      ctx.lineWidth = 2.5
      ctx.strokeStyle = c.trim
      ctx.stroke()
      ctx.beginPath()
      ctx.ellipse(0, 3, 3, 9.5, 0, 0, Math.PI * 2)
      ctx.fillStyle = c.belly
      ctx.fill()
      ctx.restore()
    }
    // little round body
    ctx.beginPath()
    ctx.ellipse(0, 20, 11, 9, 0, 0, Math.PI * 2)
    ctx.fillStyle = c.body
    ctx.fill()
    ctx.lineWidth = 2.5
    ctx.strokeStyle = c.trim
    ctx.stroke()
    // fluffy head
    ctx.beginPath()
    ctx.arc(0, -2, 17, 0, Math.PI * 2)
    ctx.fillStyle = c.body
    ctx.fill()
    ctx.stroke()
    // the face
    palFace(ctx, 15, expr, blink, 0, -2)
    // 🫧 clear bubble helmet around it all
    ctx.beginPath()
    ctx.arc(0, -6, 27, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(215,242,255,0.18)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(120,200,235,0.95)'
    ctx.lineWidth = 2.5
    ctx.stroke()
    // helmet shine
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'
    ctx.lineWidth = 3
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(0, -6, 22, -2.3, -1.5)
    ctx.stroke()
  } else if (id === 'panda') {
    /* 🐼 PANDA BAMBOO */
    // round ears
    ctx.fillStyle = c.trim
    circle(ctx, -16, -26, 7.5)
    circle(ctx, 16, -26, 7.5)
    // body
    roundRectPath(ctx, -19, -24, 38, 48, 16)
    ctx.fillStyle = c.body
    ctx.fill()
    ctx.strokeStyle = c.trim
    ctx.lineWidth = 3
    ctx.stroke()
    // black arms/vest
    ctx.fillStyle = c.trim
    roundRectPath(ctx, -22, -6, 44, 14, 6)
    ctx.fill()
    // tummy
    ctx.beginPath()
    ctx.ellipse(0, 10, 11, 10, 0, 0, Math.PI * 2)
    ctx.fillStyle = c.belly
    ctx.fill()
    // cute dark eye patches
    ctx.fillStyle = c.trim
    ctx.beginPath()
    ctx.ellipse(-7, -8, 5, 6, -0.3, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(7, -8, 5, 6, 0.3, 0, Math.PI * 2)
    ctx.fill()
    palFace(ctx, 14, expr, blink, 0, -8)
  } else if (id === 'kitty') {
    /* 🐱 KITTY SPARKLE */
    // pointy cat ears
    ctx.fillStyle = c.trim
    ctx.beginPath()
    ctx.moveTo(-16, -18)
    ctx.lineTo(-9, -34)
    ctx.lineTo(-2, -18)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(2, -18)
    ctx.lineTo(9, -34)
    ctx.lineTo(16, -18)
    ctx.closePath()
    ctx.fill()
    // inner ear pink
    ctx.fillStyle = '#ff8fb1'
    circle(ctx, -9, -24, 3.5)
    circle(ctx, 9, -24, 3.5)
    // body
    roundRectPath(ctx, -18, -20, 36, 46, 15)
    ctx.fillStyle = c.body
    ctx.fill()
    ctx.strokeStyle = c.trim
    ctx.lineWidth = 3
    ctx.stroke()
    // tail
    ctx.strokeStyle = c.trim
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(14, 18)
    ctx.quadraticCurveTo(28, 12, 24, -2)
    ctx.stroke()
    // tummy
    ctx.beginPath()
    ctx.ellipse(0, 8, 9, 11, 0, 0, Math.PI * 2)
    ctx.fillStyle = c.belly
    ctx.fill()
    // whiskers
    ctx.strokeStyle = '#5b4a3f'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(-12, -4); ctx.lineTo(-22, -6)
    ctx.moveTo(-12, 0); ctx.lineTo(-22, 2)
    ctx.moveTo(12, -4); ctx.lineTo(22, -6)
    ctx.moveTo(12, 0); ctx.lineTo(22, 2)
    ctx.stroke()
    palFace(ctx, 15, expr, blink, 0, -6)
  } else {
    /* 🤖 ZIPPY THE ROBOT — a small, round, friendly yellow robot */
    // 💨 little jet puffs below
    ctx.fillStyle = 'rgba(255,255,255,0.8)'
    circle(ctx, -6, 31 + Math.sin(t * 10) * 2, 3.5)
    circle(ctx, 6, 34 + Math.sin(t * 10 + 2) * 2, 3)
    // antenna with a blinking light
    ctx.strokeStyle = c.trim
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(0, -24)
    ctx.lineTo(0, -32)
    ctx.stroke()
    ctx.fillStyle = Math.sin(t * 6) > 0 ? '#ff8fb1' : COLORS.flame
    circle(ctx, 0, -35, 4)
    ctx.fillStyle = 'rgba(255,255,255,0.8)'
    circle(ctx, -1.3, -36.3, 1.3)
    // round body
    roundRectPath(ctx, -20, -22, 40, 48, 14)
    ctx.fillStyle = c.body
    ctx.fill()
    ctx.lineWidth = 3
    ctx.strokeStyle = c.trim
    ctx.stroke()
    // side bolts (robot ears!)
    ctx.fillStyle = c.trim
    circle(ctx, -23, 2, 4.5)
    circle(ctx, 23, 2, 4.5)
    // tummy panel with a tiny heart
    roundRectPath(ctx, -12, 2, 24, 16, 6)
    ctx.fillStyle = c.belly
    ctx.fill()
    ctx.lineWidth = 2
    ctx.stroke()
    heartPath(ctx, 0, 9, 5)
    ctx.fillStyle = '#ff8fb1'
    ctx.fill()
    // the face
    palFace(ctx, 16, expr, blink, 0, -8)
  }
}

/* 👑 a golden paper crown (for the boss of level 3!) */
function crownPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const x2 = x + w
  ctx.beginPath()
  ctx.moveTo(x, y + h)
  ctx.lineTo(x, y + h * 0.25)
  ctx.lineTo(x + w * 0.25, y + h * 0.6) // dip
  ctx.lineTo(x + w * 0.5, y) // middle peak
  ctx.lineTo(x + w * 0.75, y + h * 0.6) // dip
  ctx.lineTo(x2, y + h * 0.25)
  ctx.lineTo(x2, y + h)
  ctx.closePath()
}

/* 👾 DRAW THE ENEMIES — one silly smiling friend per type!
   (Their names, colors, sizes & movement all live in ENEMIES at the top.)
   Every friend has big round eyes, a goofy smile & bright cartoon colors. */
function drawEnemy(ctx: CanvasRenderingContext2D, m: Monster, time: number) {
  /* 👑 bosses have their own special big drawings */
  if (m.boss >= 0) {
    ctx.save()
    ctx.translate(m.x, m.y)

    // 🎬 Cinematic K.O. expansion & radiant rainbow light rays
    if (m.koTimer !== undefined && m.koTimer > 0) {
      const koProgress = 1 - (m.koTimer / 1.6) // 0 to 1
      const pulseScale = 1 + koProgress * 0.45 + Math.sin(time * 35) * 0.08
      ctx.scale(pulseScale, pulseScale)

      // Expanding radiant sunburst rays behind K.O. boss
      ctx.save()
      ctx.rotate(time * 2.5)
      const numRays = 12
      const rayLen = m.r * (1.6 + koProgress * 1.5)
      for (let ri = 0; ri < numRays; ri++) {
        const rayAng = (ri / numRays) * Math.PI * 2
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.lineTo(Math.cos(rayAng - 0.12) * rayLen, Math.sin(rayAng - 0.12) * rayLen)
        ctx.lineTo(Math.cos(rayAng + 0.12) * rayLen, Math.sin(rayAng + 0.12) * rayLen)
        ctx.closePath()
        const rayHue = (time * 300 + ri * 30) % 360
        ctx.fillStyle = `hsla(${rayHue}, 100%, 70%, ${0.35 + Math.sin(time * 20) * 0.15})`
        ctx.fill()
      }
      ctx.restore()
    } else {
      const phase = m.bossPhase ?? 1
      // Phase 2 / Phase 3 visual aura rings
      if (phase === 2) {
        ctx.save()
        ctx.beginPath()
        ctx.arc(0, 0, m.r + 10 + Math.sin(time * 8) * 3, 0, Math.PI * 2)
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.75)'
        ctx.lineWidth = 4
        ctx.setLineDash([8, 6])
        ctx.lineDashOffset = -time * 20
        ctx.stroke()
        ctx.restore()
      } else if (phase === 3) {
        ctx.save()
        const auraGrad = ctx.createRadialGradient(0, 0, m.r * 0.8, 0, 0, m.r * 1.5)
        auraGrad.addColorStop(0, 'rgba(255, 0, 85, 0.35)')
        auraGrad.addColorStop(1, 'rgba(255, 0, 85, 0)')
        ctx.fillStyle = auraGrad
        ctx.beginPath()
        ctx.arc(0, 0, m.r * 1.5, 0, Math.PI * 2)
        ctx.fill()

        ctx.beginPath()
        ctx.arc(0, 0, m.r + 12 + Math.sin(time * 14) * 4, 0, Math.PI * 2)
        ctx.strokeStyle = '#ff0055'
        ctx.lineWidth = 4.5
        ctx.setLineDash([10, 5])
        ctx.lineDashOffset = -time * 35
        ctx.stroke()
        ctx.restore()
      }
      const sq = m.hitFlash > 0 ? Math.sin(m.hitFlash * 24) * 0.05 : 0 // boop squash!
      if (sq) ctx.scale(1 + sq, 1 - sq)
    }

    drawBoss(ctx, m, time)
    ctx.restore()
    drawBossBadge(ctx, m) // name tag + little-star health bar + phase badges
    return
  }

  const r = m.r
  ctx.save()
  ctx.translate(m.x, m.y)
  if (m.type === 'ghosty') ctx.globalAlpha = clamp(m.alpha, 0.12, 1) // peek-a-boo!
  const sq = m.hitFlash > 0 ? Math.sin(m.hitFlash * 21) * 0.08 : 0
  if (sq) ctx.scale(1 + sq * 0.6, 1 - sq * 0.6)
  if (m.move !== 'spin') ctx.rotate(Math.sin(m.wob) * 0.09) // gentle wobble
  const outline = 'rgba(0,0,0,0.12)'
  const blinking = m.blink < 0 && m.blink > -0.15
  const giggling = m.type === 'cloud' && m.hp < m.maxHp // booped once = giggles!

  switch (m.type) {
    case 'blobby': {
      /* 🟢 BLOBBY — a happy round blob with golden antennae */
      ctx.strokeStyle = outline
      ctx.lineWidth = 3
      ctx.lineCap = 'round'
      for (const side of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(side * r * 0.4, -r * 0.75)
        ctx.lineTo(side * r * 0.55, -r * 1.25)
        ctx.stroke()
        ctx.fillStyle = COLORS.sun
        circle(ctx, side * r * 0.58, -r * 1.32, r * 0.16)
      }
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, Math.PI * 2)
      ctx.fillStyle = m.color
      ctx.fill()
      ctx.strokeStyle = outline
      ctx.lineWidth = 3
      ctx.stroke()
      ctx.fillStyle = 'rgba(255,255,255,0.35)'
      circle(ctx, -r * 0.35, -r * 0.42, r * 0.16)
      palFace(ctx, r, giggling ? 'cheer' : 'smile', blinking)
      break
    }
    case 'zoe': {
      /* 🟠 ZIGZAG ZOE — an orange squiggle critter wiggling head-first down */
      // wiggly tail: three puffs trailing above, swinging like a ribbon
      for (let i = 3; i >= 1; i--) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,159,67,0.55)' : m.color
        circle(ctx, Math.sin(time * 7 + i * 1.3) * r * 0.35, -i * r * 0.62, r * (0.52 - i * 0.07))
      }
      // round head with a goofy grin
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, Math.PI * 2)
      ctx.fillStyle = m.color
      ctx.fill()
      ctx.strokeStyle = outline
      ctx.lineWidth = 3
      ctx.stroke()
      ctx.fillStyle = 'rgba(255,255,255,0.35)'
      circle(ctx, -r * 0.33, -r * 0.4, r * 0.15)
      palFace(ctx, r * 0.9, 'smile', blinking)
      break
    }
    case 'bob': {
      /* 🟣 BOUNCY BOB — a shiny purple ball, always ready to bounce */
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, Math.PI * 2)
      ctx.fillStyle = m.color
      ctx.fill()
      ctx.strokeStyle = outline
      ctx.lineWidth = 3
      ctx.stroke()
      // a jaunty lighter stripe across its tummy
      ctx.fillStyle = 'rgba(255,255,255,0.3)'
      ctx.beginPath()
      ctx.ellipse(0, r * 0.35, r * 0.72, r * 0.26, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = 'rgba(255,255,255,0.4)'
      circle(ctx, -r * 0.35, -r * 0.42, r * 0.16)
      palFace(ctx, r * 0.9, 'smile', blinking)
      break
    }
    case 'spinny': {
      /* ⭐ SPINNY SPIKE — a yellow star critter twirling like a top */
      starPath(ctx, 0, 0, r * 1.3, r * 0.62, 5, m.spin)
      ctx.fillStyle = m.color
      ctx.fill()
      ctx.strokeStyle = outline
      ctx.lineWidth = 3
      ctx.lineJoin = 'round'
      ctx.stroke()
      palFace(ctx, r * 0.75, 'smile', blinking) // the face stays upright — silly!
      break
    }
    case 'cloud': {
      /* ☁️ SLEEPY CLOUD — fluffy & blue-gray... until you boop it awake! */
      ctx.fillStyle = giggling ? '#d3e0ec' : m.color // lighter after boop one
      circle(ctx, -r * 0.55, r * 0.1, r * 0.55)
      circle(ctx, r * 0.55, r * 0.12, r * 0.5)
      circle(ctx, 0, -r * 0.2, r * 0.72)
      circle(ctx, 0, r * 0.15, r * 0.6)
      // dreamy little z-z-z's while it naps
      if (!giggling) {
        ctx.fillStyle = 'rgba(90,110,140,0.75)'
        ctx.font = `bold ${Math.round(r * 0.55)}px ${FONT}`
        ctx.textAlign = 'center'
        ctx.fillText('z', r * 0.95, -r * 0.75 + Math.sin(time * 2) * 3)
        ctx.fillText('z', r * 1.25, -r * 1.15 + Math.sin(time * 2 + 1) * 3)
      }
      palFace(ctx, r * 0.72, giggling ? 'cheer' : 'smile', blinking)
      break
    }
    case 'ghosty': {
      /* 👻 SNEAKY GHOSTY — a friendly ghost playing peek-a-boo */
      ctx.beginPath()
      ctx.arc(0, -r * 0.15, r * 0.85, Math.PI, 0)
      const w = r * 0.85
      for (let i = 0; i < 4; i++) {
        const x1 = w - ((i + 0.5) * (2 * w)) / 4
        const x2 = w - ((i + 1) * (2 * w)) / 4
        ctx.quadraticCurveTo(x1, r * 0.62 + Math.sin(time * 5 + i) * 3, x2, r * 0.5)
      }
      ctx.closePath()
      ctx.fillStyle = '#ffffff'
      ctx.fill()
      ctx.strokeStyle = 'rgba(120,140,170,0.45)'
      ctx.lineWidth = 2.5
      ctx.stroke()
      palFace(ctx, r * 0.78, 'smile', blinking, 0, -r * 0.1) // rosy cheeks included!
      break
    }
    case 'puffer': {
      /* 🐡 PRICKLY PUFFER — swells up with round spines when close to player */
      const distToPlayer = Math.abs(m.baseX - m.x)
      const swell = clamp(1 + (1 - Math.min(1, distToPlayer / 200)) * 0.35, 1, 1.4)
      ctx.save()
      ctx.scale(swell, swell)
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, Math.PI * 2)
      ctx.fillStyle = m.color
      ctx.fill()
      ctx.strokeStyle = outline
      ctx.lineWidth = 3
      ctx.stroke()
      // little friendly rubber spines
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        circle(ctx, Math.cos(a) * (r + 4), Math.sin(a) * (r + 4), 3)
      }
      palFace(ctx, r * 0.8, giggling ? 'cheer' : 'smile', blinking)
      ctx.restore()
      break
    }
    case 'gummy': {
      /* 🍯 GUMMY GLIDER — sweet dripping honey jelly with wings */
      ctx.beginPath()
      ctx.ellipse(0, 0, r, r * 0.85, 0, 0, Math.PI * 2)
      ctx.fillStyle = m.color
      ctx.fill()
      ctx.strokeStyle = outline
      ctx.lineWidth = 3
      ctx.stroke()
      ctx.fillStyle = 'rgba(255,255,255,0.4)'
      circle(ctx, -r * 0.3, -r * 0.3, r * 0.2)
      palFace(ctx, r * 0.8, 'smile', blinking)
      break
    }
    case 'dragonfly': {
      /* 🛸 DARTING DRAGONFLY — cute flutter wings with hover goggles */
      for (const side of [-1, 1]) {
        ctx.save()
        ctx.translate(side * r * 0.6, -r * 0.3)
        ctx.rotate(side * Math.sin(time * 20) * 0.3)
        ctx.fillStyle = 'rgba(255,255,255,0.7)'
        ctx.beginPath()
        ctx.ellipse(0, 0, r * 0.5, r * 0.2, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, Math.PI * 2)
      ctx.fillStyle = m.color
      ctx.fill()
      ctx.strokeStyle = outline
      ctx.lineWidth = 3
      ctx.stroke()
      palFace(ctx, r * 0.8, 'surprised', blinking)
      break
    }
    case 'armadillo': {
      /* 🛡️ ARMORED ARMADILLO — crystal carapace protects top, soft smile below */
      ctx.beginPath()
      ctx.arc(0, 0, r, Math.PI, 0)
      ctx.fillStyle = '#495057'
      ctx.fill()
      ctx.strokeStyle = outline
      ctx.lineWidth = 3.5
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, Math.PI)
      ctx.fillStyle = m.color
      ctx.fill()
      ctx.strokeStyle = outline
      ctx.lineWidth = 3
      ctx.stroke()
      palFace(ctx, r * 0.75, 'smile', blinking, 0, r * 0.15)
      break
    }
    case 'mitosis': {
      /* 🦠 MITOSIS MITE — twin bubbly nuclei wiggling inside */
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, Math.PI * 2)
      ctx.fillStyle = m.color
      ctx.fill()
      ctx.strokeStyle = outline
      ctx.lineWidth = 3
      ctx.stroke()
      circle(ctx, -r * 0.35, 0, r * 0.28)
      circle(ctx, r * 0.35, 0, r * 0.28)
      palFace(ctx, r * 0.75, 'cheer', blinking)
      break
    }
    case 'cosmo': {
      /* 🌌 CHRONO COSMO — swirling deep galaxy sphere with planetary ring */
      ctx.save()
      ctx.rotate(time * 0.8)
      ctx.beginPath()
      ctx.ellipse(0, 0, r * 1.35, r * 0.45, 0, 0, Math.PI * 2)
      ctx.strokeStyle = '#ffd93d'
      ctx.lineWidth = 3
      ctx.stroke()
      ctx.restore()
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, Math.PI * 2)
      ctx.fillStyle = m.color
      ctx.fill()
      ctx.strokeStyle = outline
      ctx.lineWidth = 3
      ctx.stroke()
      palFace(ctx, r * 0.8, 'smile', blinking)
      break
    }
  }
  ctx.restore()
}

/* 👑 THE THREE BOSSES — one big friendly pal guards the end of every level!
   Level 1 = Giant Jelly 🍮 · Level 2 = Big Bouncy Bunny 🐰 · Level 3 = King Blobby 👑
   They glide side to side & can NEVER reach the ground — boop till they pop! */
function drawBoss(ctx: CanvasRenderingContext2D, m: Monster, time: number) {
  const r = m.r
  const b = BOSSES[Math.min(BOSSES.length - 1, m.boss)]
  const outline = 'rgba(0,0,0,0.13)'
  const blinking = m.blink < 0 && m.blink > -0.15
  const expr: FaceExpr = m.hitFlash > 0 ? 'surprised' : 'smile' // 😮 when booped!
  ctx.lineJoin = 'round'

  if (b.key === 'jelly') {
    /* 🍮 GIANT JELLY — a big wobbly pink jelly with a goofy grin */
    const wob = 1 + Math.sin(time * 3.2) * 0.04
    ctx.save()
    ctx.scale(wob, 2 - wob) // jiggly!
    ctx.beginPath()
    ctx.arc(0, r * 0.1, r, Math.PI, 0) // dome top
    const bumps = 4 // wavy jiggly bottom
    for (let i = 0; i < bumps; i++) {
      const x1 = r - ((i + 0.5) * (2 * r)) / bumps
      const x2 = r - ((i + 1) * (2 * r)) / bumps
      ctx.quadraticCurveTo(x1, r * 0.72 + Math.sin(time * 5 + i) * 4, x2, r * 0.45)
    }
    ctx.closePath()
    ctx.fillStyle = m.color
    ctx.fill()
    ctx.strokeStyle = outline
    ctx.lineWidth = 4
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.4)' // glossy shine
    ctx.beginPath()
    ctx.ellipse(-r * 0.38, -r * 0.32, r * 0.22, r * 0.13, -0.6, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    palFace(ctx, r * 0.6, expr, blinking, 0, r * 0.08)
  } else if (b.key === 'bunny') {
    /* 🐰 BIG BOUNCY BUNNY — a huge lavender puffball with floppy ears */
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.translate(side * r * 0.42, -r * 0.78)
      ctx.rotate(side * 0.22 + Math.sin(time * 2.4 + side) * 0.07)
      ctx.beginPath()
      ctx.ellipse(0, 0, r * 0.2, r * 0.52, 0, 0, Math.PI * 2)
      ctx.fillStyle = m.color
      ctx.fill()
      ctx.strokeStyle = outline
      ctx.lineWidth = 3.5
      ctx.stroke()
      ctx.beginPath()
      ctx.ellipse(0, r * 0.08, r * 0.1, r * 0.32, 0, 0, Math.PI * 2)
      ctx.fillStyle = '#ffd9f0'
      ctx.fill()
      ctx.restore()
    }
    ctx.beginPath() // big round head
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.fillStyle = m.color
    ctx.fill()
    ctx.strokeStyle = outline
    ctx.lineWidth = 4
    ctx.stroke()
    ctx.fillStyle = m.color // fluffy side puffs
    circle(ctx, -r * 0.95, r * 0.25, r * 0.22)
    circle(ctx, r * 0.95, r * 0.25, r * 0.22)
    palFace(ctx, r * 0.62, expr, blinking, 0, -r * 0.05)
    // two tiny buck teeth under the smile
    ctx.fillStyle = '#ffffff'
    roundRectPath(ctx, -r * 0.11, r * 0.32, r * 0.1, r * 0.16, 2)
    ctx.fill()
    roundRectPath(ctx, r * 0.01, r * 0.32, r * 0.1, r * 0.16, 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(0,0,0,0.1)'
    ctx.lineWidth = 1.5
    roundRectPath(ctx, -r * 0.11, r * 0.32, r * 0.22, r * 0.16, 2)
    ctx.stroke()
  } else if (b.key === 'blobby') {
    /* 👑 KING BLOBBY — the biggest green blob of all, wearing a paper crown */
    ctx.beginPath()
    ctx.ellipse(0, 0, r, r * 0.95, 0, 0, Math.PI * 2)
    ctx.fillStyle = m.color
    ctx.fill()
    ctx.strokeStyle = outline
    ctx.lineWidth = 4
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.3)' // lighter royal belly
    ctx.beginPath()
    ctx.ellipse(0, r * 0.25, r * 0.55, r * 0.4, 0, 0, Math.PI * 2)
    ctx.fill()
    // the golden paper crown
    const cw = r * 0.78
    crownPath(ctx, -cw / 2, -r * 1.08, cw, r * 0.42)
    ctx.fillStyle = '#ffd93d'
    ctx.fill()
    ctx.strokeStyle = '#e8a800'
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.fillStyle = '#ffd93d'
    circle(ctx, -cw / 2, -r * 1.08 + r * 0.42 * 0.25, r * 0.06)
    circle(ctx, 0, -r * 1.08, r * 0.06)
    circle(ctx, cw / 2, -r * 1.08 + r * 0.42 * 0.25, r * 0.06)
    ctx.fillStyle = '#ff8fb1' // a tiny pink jewel
    circle(ctx, 0, -r * 1.08 + r * 0.24, r * 0.07)
    palFace(ctx, r * 0.6, expr, blinking, 0, r * 0.05)
  } else if (b.key === 'barnaby') {
    /* 🐚 BARNABY BARNACLE — pearlescent spiral seashell */
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.fillStyle = m.color
    ctx.fill()
    ctx.strokeStyle = outline
    ctx.lineWidth = 4
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(0, 0, r * 0.5, 0, Math.PI * 1.5)
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'
    ctx.lineWidth = 4
    ctx.stroke()
    palFace(ctx, r * 0.65, expr, blinking)
  } else if (b.key === 'owl') {
    /* 🦉 FROSTY SNOW-OWL — round owl face with knitted scarf */
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.fillStyle = m.color
    ctx.fill()
    ctx.strokeStyle = outline
    ctx.lineWidth = 4
    ctx.stroke()
    circle(ctx, -r * 0.6, -r * 0.7, r * 0.25)
    circle(ctx, r * 0.6, -r * 0.7, r * 0.25)
    palFace(ctx, r * 0.65, expr, blinking)
  } else if (b.key === 'luna') {
    /* 🌟 LUNA STAR-WEAVER — crescent moon sprite with golden halo */
    starPath(ctx, 0, 0, r * 1.4, r * 0.75, 8, time)
    ctx.fillStyle = 'rgba(254, 228, 64, 0.45)'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.fillStyle = m.color
    ctx.fill()
    ctx.strokeStyle = outline
    ctx.lineWidth = 4
    ctx.stroke()
    palFace(ctx, r * 0.65, expr, blinking)
  } else if (b.key === 'seals') {
    /* 🦭 PIP & POP CIRCUS SEALS — performing circus barrel seal */
    ctx.beginPath()
    ctx.ellipse(0, 0, r * 1.1, r * 0.9, 0, 0, Math.PI * 2)
    ctx.fillStyle = m.color
    ctx.fill()
    ctx.strokeStyle = outline
    ctx.lineWidth = 4
    ctx.stroke()
    circle(ctx, 0, -r * 1.1, r * 0.3)
    palFace(ctx, r * 0.65, expr, blinking)
  } else if (b.key === 'octo') {
    /* 🐙 OCTO-CLAUS SQUID — big smiling octopus with waving tentacles */
    ctx.beginPath()
    ctx.arc(0, -r * 0.1, r * 0.9, 0, Math.PI * 2)
    ctx.fillStyle = m.color
    ctx.fill()
    ctx.strokeStyle = outline
    ctx.lineWidth = 4
    ctx.stroke()
    for (let i = 0; i < 6; i++) {
      const tx = (i - 2.5) * (r * 0.35)
      circle(ctx, tx, r * 0.8 + Math.sin(time * 5 + i) * 6, r * 0.2)
    }
    palFace(ctx, r * 0.65, expr, blinking, 0, -r * 0.1)
  } else if (b.key === 'bonbon') {
    /* 🍬 BARON VON BONBON — striped peppermint candy nobleman */
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.fillStyle = m.color
    ctx.fill()
    ctx.strokeStyle = outline
    ctx.lineWidth = 4
    ctx.stroke()
    ctx.fillStyle = '#ffffff'
    for (let i = -2; i <= 2; i++) {
      ctx.fillRect(i * (r * 0.35), -r, r * 0.15, r * 2)
    }
    palFace(ctx, r * 0.65, expr, blinking)
  } else if (b.key === 'drake') {
    /* 🐲 BRAMBLE FOREST-DRAKE — gentle emerald woodland dragon */
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.fillStyle = m.color
    ctx.fill()
    ctx.strokeStyle = outline
    ctx.lineWidth = 4
    ctx.stroke()
    circle(ctx, -r * 0.5, -r * 0.8, r * 0.2)
    circle(ctx, r * 0.5, -r * 0.8, r * 0.2)
    palFace(ctx, r * 0.65, expr, blinking)
  } else if (b.key === 'golem') {
    /* 💎 KING CAELUM GEODE — floating geometric quartz golem */
    for (let i = 0; i < 4; i++) {
      const a = time * 2 + (i * Math.PI) / 2
      ctx.fillStyle = '#9d4edd'
      circle(ctx, Math.cos(a) * (r * 1.15), Math.sin(a) * (r * 1.15), r * 0.25)
    }
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.fillStyle = m.color
    ctx.fill()
    ctx.strokeStyle = outline
    ctx.lineWidth = 4
    ctx.stroke()
    palFace(ctx, r * 0.65, expr, blinking)
  } else if (b.key === 'cogswell') {
    /* ⚙️ PROF COGSWELL TANK — clockwork steampunk brass orb */
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.fillStyle = m.color
    ctx.fill()
    ctx.strokeStyle = outline
    ctx.lineWidth = 4
    ctx.stroke()
    for (let i = 0; i < 8; i++) {
      const a = time * 1.5 + (i * Math.PI) / 4
      circle(ctx, Math.cos(a) * (r + 5), Math.sin(a) * (r + 5), 4)
    }
    palFace(ctx, r * 0.65, expr, blinking)
  } else if (b.key === 'stella') {
    /* 👑 SUPERNOVA STELLA — grand rainbow celestial empress */
    starPath(ctx, 0, 0, r * 1.6, r * 0.8, 12, time * 0.5)
    ctx.fillStyle = 'rgba(255,255,255,0.45)'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    const rainbowGrad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r)
    rainbowGrad.addColorStop(0, '#ffffff')
    rainbowGrad.addColorStop(0.4, '#ffd93d')
    rainbowGrad.addColorStop(0.8, '#ff8fb1')
    rainbowGrad.addColorStop(1, '#9d4edd')
    ctx.fillStyle = rainbowGrad
    ctx.fill()
    ctx.strokeStyle = '#ffd93d'
    ctx.lineWidth = 4.5
    ctx.stroke()
    palFace(ctx, r * 0.7, expr, blinking)
  }
}

/* the boss's name tag + a row of little stars = its health bar! ⭐ */
function drawBossBadge(ctx: CanvasRenderingContext2D, m: Monster) {
  const b = BOSSES[Math.min(BOSSES.length - 1, m.boss)]
  const phase = m.bossPhase ?? 1
  const nameY = m.y + m.r + 20
  const starsY = m.y + m.r + 40

  ctx.save()
  // Boss Phase Tag above name if Phase 2 or 3
  if (phase === 2) {
    ctx.font = `900 11px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineWidth = 3
    ctx.strokeStyle = 'rgba(255,255,255,0.92)'
    ctx.strokeText('⚡ PHASE 2: FURY ⚡', m.x, m.y + m.r + 5)
    ctx.fillStyle = '#f97316'
    ctx.fillText('⚡ PHASE 2: FURY ⚡', m.x, m.y + m.r + 5)
  } else if (phase === 3) {
    ctx.font = `900 11px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineWidth = 3
    ctx.strokeStyle = 'rgba(255,255,255,0.92)'
    ctx.strokeText('🔥 FINAL PHASE: OVERDRIVE 🔥', m.x, m.y + m.r + 5)
    ctx.fillStyle = '#ff0055'
    ctx.fillText('🔥 FINAL PHASE: OVERDRIVE 🔥', m.x, m.y + m.r + 5)
  }

  ctx.font = `bold 15px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 4
  ctx.strokeStyle = 'rgba(255,255,255,0.92)'
  ctx.strokeText(b.name, m.x, nameY)
  ctx.fillStyle = phase === 3 ? '#ff0055' : phase === 2 ? '#f97316' : (m.color || '#f278ab')
  ctx.fillText(b.name, m.x, nameY)
  const gap = 16
  const startX = m.x - ((m.maxHp - 1) * gap) / 2
  for (let i = 0; i < m.maxHp; i++) {
    const alive = i < m.hp
    starPath(ctx, startX + i * gap, starsY, alive ? 6.5 : 5, alive ? 2.8 : 2.2, 5, -Math.PI / 2)
    ctx.fillStyle = alive ? (phase === 3 ? '#ff0055' : phase === 2 ? '#f97316' : '#ffd93d') : 'rgba(0,0,0,0.13)'
    ctx.fill()
    if (alive) {
      ctx.strokeStyle = phase === 3 ? '#990033' : phase === 2 ? '#c2410c' : '#e8a800'
      ctx.lineWidth = 1.5
      ctx.stroke()
    }
  }
  ctx.restore()
}

/* 🫧 THE FOUR BUBBLES — each pal fires their own!
   star ⭐ (Rocky) · water 💧 (Dolly) · heart 💗 (Bunny) · rainbow 🌈 (Zippy) */
function drawShot(ctx: CanvasRenderingContext2D, s: Shot, time: number, vfx = 'classic') {
  // 🌟 Render luminous shot trail
  if (s.trail && s.trail.length > 1) {
    ctx.save()
    for (let tIdx = 0; tIdx < s.trail.length - 1; tIdx++) {
      const p1 = s.trail[tIdx]
      const p2 = s.trail[tIdx + 1]
      const alpha = (p1.alpha || 0.5) * 0.65
      ctx.beginPath()
      ctx.moveTo(p1.x, p1.y)
      ctx.lineTo(p2.x, p2.y)
      const trailStroke =
        vfx === 'neon'
          ? `rgba(0, 242, 254, ${alpha})`
          : vfx === 'stardust'
          ? `rgba(255, 217, 61, ${alpha})`
          : vfx === 'rainbow'
          ? `hsla(${(time * 360 + tIdx * 25) % 360}, 100%, 70%, ${alpha})`
          : vfx === 'galaxy'
          ? `rgba(192, 132, 252, ${alpha})`
          : `rgba(125, 211, 252, ${alpha})`
      ctx.strokeStyle = trailStroke
      ctx.lineWidth = Math.max(2, s.r * (1 - tIdx / s.trail.length) * 0.85)
      ctx.lineCap = 'round'
      ctx.stroke()
    }
    ctx.restore()
  }

  /* 💥 the GIANT POP — a huge sparkly bubble with stars spinning around it! */
  if (s.giant) {
    const rr = s.r + Math.sin(time * 9) * 3
    const hue = (time * 300) % 360
    ctx.beginPath()
    ctx.arc(s.x, s.y, rr, 0, Math.PI * 2)
    ctx.fillStyle = `hsla(${hue}, 90%, 88%, 0.55)`
    ctx.fill()
    ctx.strokeStyle = `hsl(${hue}, 85%, 58%)`
    ctx.lineWidth = 4
    ctx.stroke()
    for (let i = 0; i < 3; i++) {
      const a = time * 3 + i * 2.1
      starPath(ctx, s.x + Math.cos(a) * (rr + 11), s.y + Math.sin(a) * (rr + 11), 6.5, 2.7, 5, a)
      ctx.fillStyle = '#ffd93d'
      ctx.fill()
    }
    ctx.fillStyle = 'rgba(255,255,255,0.9)'
    circle(ctx, s.x - rr * 0.35, s.y - rr * 0.35, 4.5)
    return
  }
  if (s.kind === 'star') {
    // ⭐ Rocky's golden star bubble
    starPath(ctx, s.x, s.y, s.r + 2, (s.r + 2) * 0.45, 5, s.wob * 2 - Math.PI / 2)
    ctx.fillStyle = COLORS.sun
    ctx.fill()
    ctx.strokeStyle = '#e8a800'
    ctx.lineWidth = 2
    ctx.lineJoin = 'round'
    ctx.stroke()
  } else if (s.kind === 'water') {
    // 💧 Dolly's splashy water bubble
    ctx.beginPath()
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(190,235,255,0.92)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(80,180,225,0.95)'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.9)'
    circle(ctx, s.x - 3.5, s.y - 3.5, 2.8)
  } else if (s.kind === 'heart') {
    // 💗 Bunny's wobbly love bubble
    heartPath(ctx, s.x, s.y, s.r + 2)
    ctx.fillStyle = '#ff9ec4'
    ctx.fill()
    ctx.strokeStyle = '#f278ab'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.85)'
    circle(ctx, s.x - s.r * 0.35, s.y - s.r * 0.5, 2.2)
  } else {
    // 🌈 Zippy's rainbow bubble — it cycles colors as it flies!
    const hue = (time * 220 + s.wob * 57) % 360
    ctx.beginPath()
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
    ctx.fillStyle = `hsla(${hue}, 90%, 88%, 0.92)`
    ctx.fill()
    ctx.strokeStyle = `hsl(${hue}, 85%, 58%)`
    ctx.lineWidth = 2.5
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.9)'
    circle(ctx, s.x - 3.5, s.y - 3.5, 2.8)
  }
}

/* 🎁 draw a gift power-up: a big glowing bubble with a friendly symbol
   inside — bright, bubbly & impossible to find scary! */
function drawPowerUp(ctx: CanvasRenderingContext2D, u: PowerUpDrop, time: number) {
  const cfg = POWERUPS[u.type]
  ctx.save()
  ctx.globalAlpha = clamp(u.alpha, 0, 1)
  // soft glow halo that breathes gently
  ctx.beginPath()
  ctx.arc(u.x, u.y, u.r + 9 + Math.sin(time * 3 + u.phase) * 3, 0, Math.PI * 2)
  ctx.fillStyle = withAlpha(cfg.color, 0.22)
  ctx.fill()
  // the shiny bubble
  ctx.beginPath()
  ctx.arc(u.x, u.y, u.r, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  ctx.fill()
  ctx.strokeStyle = cfg.color
  ctx.lineWidth = 3
  ctx.stroke()
  // the friendly symbol inside (emoji = the same everywhere!)
  ctx.font = `${Math.round(u.r * 1.15)}px 'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji', serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(cfg.emoji, u.x, u.y + 2)
  // a little golden sparkle orbiting the gift
  const a = time * 2 + u.phase
  starPath(ctx, u.x + Math.cos(a) * (u.r + 8), u.y + Math.sin(a) * (u.r + 8), 6, 2.4, 5, a)
  ctx.fillStyle = '#ffd93d'
  ctx.fill()
  ctx.restore()
}

/* ⭐ a tiny bonus star tumbling down — catch it for extra stars! */
/* 🌟 an enemy star projectile - red/crimson glowing hazard! */
function drawEnemyStar(ctx: CanvasRenderingContext2D, es: EnemyStar) {
  ctx.save()
  starPath(ctx, es.x, es.y, 12, 5, 5, es.rot)
  ctx.fillStyle = es.color || '#ef4444'
  ctx.fill()
  ctx.restore()
}

function drawStarDrop(ctx: CanvasRenderingContext2D, st: StarDrop) {
  ctx.save()
  ctx.globalAlpha = clamp(st.alpha, 0, 1)
  ctx.fillStyle = 'rgba(255,217,61,0.3)'
  circle(ctx, st.x, st.y, 13)
  starPath(ctx, st.x, st.y, 11, 4.7, 5, st.rot)
  ctx.fillStyle = '#ffd93d'
  ctx.fill()
  ctx.strokeStyle = '#e8a800'
  ctx.lineWidth = 2
  ctx.lineJoin = 'round'
  ctx.stroke()
  ctx.restore()
}

/* ═══════════════════════════════════════════════════════════════════════
   🎉 PARTICLES — confetti, sparkles, pop-rings & floating text
   ═══════════════════════════════════════════════════════════════════════ */
function addText(g: GameData, x: number, y: number, text: string, color: string, size = 22) {
  g.parts.push({
    x, y, vx: 0, vy: -48, life: 1, maxLife: 1, color, size, rot: 0, vr: 0, kind: 'text', text,
  })
}

/* the big happy burst when a monster pops! */
function burst(g: GameData, x: number, y: number, _color?: string) {
  // expanding ring
  g.parts.push({ x, y, vx: 0, vy: 0, life: 0.35, maxLife: 0.35, color: '#ffd93d', size: 12, rot: 0, vr: 0, kind: 'ring' })
  // confetti pieces
  const isCandy = g.vfx === 'candy'
  const count = isCandy ? 22 : 13
  const candyPalette = ['#ff8fb1', '#ffd93d', '#7fd8be', '#c084fc', '#fb923c']
  for (let i = 0; i < count; i++) {
    g.parts.push({
      x, y,
      vx: rand(-170, 170), vy: rand(-280, -60),
      life: rand(0.7, 1.15), maxLife: 1.15,
      color: isCandy ? pick(candyPalette) : pick(COLORS.confetti),
      size: rand(isCandy ? 6 : 5, isCandy ? 11 : 9),
      rot: rand(0, 6), vr: rand(-10, 10),
      kind: 'confetti',
    })
  }
  // golden sparkles
  for (let i = 0; i < 6; i++) {
    g.parts.push({
      x, y,
      vx: rand(-90, 90), vy: rand(-140, -10),
      life: rand(0.4, 0.8), maxLife: 0.8,
      color: pick(['#fff8c9', '#ffd93d', '#ffffff']),
      size: rand(2.5, 4.5),
      rot: rand(0, 6), vr: rand(-6, 6),
      kind: 'sparkle',
    })
  }
  addText(g, x, y - 6, pick(['Pop!', 'Wow!', 'Yay!']), pick(['#ff8fb1', '#7fd8be', '#b18aff']))
  addText(g, x + 16, y - 30, '+1⭐', '#e8a800', 15)
  // keep the particle list short & sweet
  if (g.parts.length > 90) g.parts.splice(0, g.parts.length - 90)
}

/* giant confetti storm for the final victory screen */
function bigCelebration(g: GameData) {
  for (let i = 0; i < 50; i++) {
    g.parts.push({
      x: rand(0, g.w), y: rand(-g.h * 0.4, -10),
      vx: rand(-60, 60), vy: rand(60, 170),
      life: rand(1.6, 2.8), maxLife: 2.8,
      color: pick(COLORS.confetti),
      size: rand(6, 11),
      rot: rand(0, 6), vr: rand(-8, 8),
      kind: 'confetti',
    })
  }
}

/* 🎆 happy fireworks for big celebrations (boss defeats!) */
function fireworks(g: GameData) {
  for (let k = 0; k < 4; k++) {
    const fx = rand(g.w * 0.2, g.w * 0.8)
    const fy = rand(g.h * 0.15, g.h * 0.5)
    // one bright expanding ring per firework
    g.parts.push({ x: fx, y: fy, vx: 0, vy: 0, life: 0.5, maxLife: 0.5, color: pick(COLORS.confetti), size: 10, rot: 0, vr: 0, kind: 'ring' })
    // confetti spraying out in every direction
    for (let i = 0; i < 14; i++) {
      g.parts.push({
        x: fx, y: fy,
        vx: rand(-220, 220), vy: rand(-220, 220),
        life: rand(0.6, 1.1), maxLife: 1.1,
        color: pick(COLORS.confetti),
        size: rand(5, 9),
        rot: rand(0, 6), vr: rand(-10, 10),
        kind: 'confetti',
      })
    }
  }
  // keep the particle list short & sweet
  if (g.parts.length > 90) g.parts.splice(0, g.parts.length - 90)
}

function updateParticles(g: GameData, dt: number) {
  for (let i = g.parts.length - 1; i >= 0; i--) {
    const p = g.parts[i]
    p.life -= dt
    if (p.life <= 0) {
      g.parts.splice(i, 1)
      continue
    }
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.rot += p.vr * dt
    if (p.kind === 'confetti') {
      p.vy += 420 * dt // confetti tumbles down
      p.vx *= 1 - 1.2 * dt
    } else if (p.kind === 'sparkle') {
      p.vy += 140 * dt
    } else if (p.kind === 'ring') {
      p.size += 190 * dt // ring grows outward
    }
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, g: GameData) {
  for (const p of g.parts) {
    const a = clamp(p.life / p.maxLife, 0, 1)
    ctx.globalAlpha = a
    if (p.kind === 'confetti') {
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(p.rot)
      ctx.fillStyle = p.color
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.62)
      ctx.restore()
    } else if (p.kind === 'sparkle') {
      ctx.fillStyle = p.color
      starPath(ctx, p.x, p.y, p.size + 2, (p.size + 2) * 0.4, 4, p.rot)
      ctx.fill()
    } else if (p.kind === 'ring') {
      ctx.strokeStyle = p.color
      ctx.lineWidth = 3.5 * a
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
      ctx.stroke()
    } else if (p.kind === 'ghost') {
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(p.rot)
      ctx.scale(0.85, 0.85)
      ctx.fillStyle = p.color || 'rgba(56, 189, 248, 0.5)'
      ctx.beginPath()
      ctx.arc(0, 0, p.size, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    } else if (p.kind === 'text' && p.text) {
      ctx.font = `bold ${p.size || 22}px ${FONT}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.lineWidth = 4
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'
      ctx.strokeText(p.text, p.x, p.y)
      ctx.fillStyle = p.color
      ctx.fillText(p.text, p.x, p.y)
    }
    ctx.globalAlpha = 1
  }
}

/* everything currently on screen, painted in the right order */

/* 🏹 AIMING TRAJECTORY ARROW
   Draws a bouncy dotted arc with an arrow head showing the shot angle! */
/* 👻 Draw Asynchronous Ghost Rival Pal */
function drawGhostRival(ctx: CanvasRenderingContext2D, g: GameData) {
  const gr = g.ghostRival
  if (!gr || !gr.active) return

  ctx.save()
  // 1. Ghost Trail
  for (let k = 0; k < gr.trail.length; k++) {
    const pt = gr.trail[k]
    const alpha = (k / gr.trail.length) * 0.28
    ctx.beginPath()
    ctx.arc(pt.x, pt.y, 16 * (k / gr.trail.length), 0, Math.PI * 2)
    ctx.fillStyle = `rgba(56, 189, 248, ${alpha})`
    ctx.fill()
  }

  // 2. Holographic Aura & Badge
  ctx.globalAlpha = 0.52
  ctx.shadowColor = gr.defeated ? '#4ade80' : '#38bdf8'
  ctx.shadowBlur = 10

  // 3. Floating Ghost Badge
  ctx.font = 'bold 13px sans-serif'
  ctx.textAlign = 'center'
  ctx.lineWidth = 3
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'
  const tagText = gr.defeated ? `🏆 ${gr.name} (DEFEATED!)` : `👻 ${gr.name} (${gr.score}⭐)`
  ctx.strokeText(tagText, gr.x, gr.y - 42)
  ctx.fillStyle = gr.defeated ? '#4ade80' : '#38bdf8'
  ctx.fillText(tagText, gr.x, gr.y - 42)

  // 4. Ghost Body
  const c = CHARACTERS[gr.pal] || CHARACTERS.rocky
  ctx.beginPath()
  ctx.arc(gr.x, gr.y, 23, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)'
  ctx.fill()
  ctx.strokeStyle = gr.defeated ? '#4ade80' : '#38bdf8'
  ctx.lineWidth = 2.5
  ctx.stroke()

  ctx.font = '24px sans-serif'
  ctx.textBaseline = 'middle'
  ctx.fillText(c.emoji, gr.x, gr.y + 1)

  ctx.restore()
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function render(ctx: CanvasRenderingContext2D, g: GameData) {
  const reducedMotion = prefersReducedMotion()
  ctx.save()
  if (g.shake > 0 && !reducedMotion) {
    const sx = (Math.random() - 0.5) * g.shake * 2
    const sy = (Math.random() - 0.5) * g.shake * 2
    ctx.translate(sx, sy)
  }
  drawBackground(ctx, g)
  for (const st of g.starDrops) drawStarDrop(ctx, st)
  for (const es of g.enemyStars) drawEnemyStar(ctx, es)
  for (const m of g.monsters) drawEnemy(ctx, m, g.time)
  for (const u of g.powerups) drawPowerUp(ctx, u, g.time)
  for (const s of g.shots) drawShot(ctx, s, g.time, g.vfx)
  drawPlayer(ctx, g)
  drawGhostRival(ctx, g)
  drawParticles(ctx, g)
  ctx.restore()

  // ⚡ Phase Dash Speed-Warp & Chromatic Lens Flare
  if (g.dashInvuln > 0 && !reducedMotion) {
    ctx.save()
    const warpAlpha = Math.min(0.35, g.dashInvuln * 1.5)
    ctx.fillStyle = `rgba(56, 189, 248, ${warpAlpha * 0.4})`
    ctx.fillRect(0, 0, g.w, g.h)
    ctx.strokeStyle = `rgba(255, 255, 255, ${warpAlpha * 0.8})`
    ctx.lineWidth = 2.5
    for (let k = 0; k < 12; k++) {
      const rx = (k * 77 + g.time * 400) % g.w
      ctx.beginPath()
      ctx.moveTo(rx, 0)
      ctx.lineTo(rx + (rx - g.w / 2) * 0.25, g.h)
      ctx.stroke()
    }
    ctx.restore()
  }

  // 💥 Giant Pop & Ultimate Shockwave Flare
  if (g.shake > 20 && !reducedMotion) {
    ctx.save()
    const flareAlpha = Math.min(0.28, (g.shake - 20) / 20)
    ctx.fillStyle = `rgba(255, 255, 255, ${flareAlpha})`
    ctx.fillRect(0, 0, g.w, g.h)
    ctx.restore()
  }

  // ⚡ Frenzy Bubble Rush — vibrant rainbow energetic edge aura!
  if (g.frenzyActive) {
    const aura = ctx.createRadialGradient(g.w / 2, g.h / 2, g.h * 0.2, g.w / 2, g.h / 2, g.h * 0.75)
    const hue = (g.time * 260) % 360
    aura.addColorStop(0, 'rgba(255,255,255,0)')
    aura.addColorStop(0.85, `hsla(${hue}, 100%, 75%, 0.18)`)
    aura.addColorStop(1, `hsla(${(hue + 60) % 360}, 100%, 65%, 0.35)`)
    ctx.fillStyle = aura
    ctx.fillRect(0, 0, g.w, g.h)
  }

  // ⚡ Bullet Time / Slow-Mo Matrix Vignette
  if (g.bulletTime > 0) {
    const alpha = Math.min(0.28, g.bulletTime)
    ctx.fillStyle = `rgba(14, 165, 233, ${alpha})`
    ctx.fillRect(0, 0, g.w, g.h)
  }

  // 🚨 Danger Low-HP Heartbeat Pulse Vignette (1 heart remaining)
  if (g.hearts === 1 && g.state === 'playing') {
    const pulse = Math.sin(g.time * 8) * 0.5 + 0.5
    const dangerGrad = ctx.createRadialGradient(g.w / 2, g.h / 2, g.h * 0.28, g.w / 2, g.h / 2, g.h * 0.78)
    dangerGrad.addColorStop(0, 'rgba(255, 0, 0, 0)')
    dangerGrad.addColorStop(0.7, `rgba(220, 20, 60, ${0.14 * pulse})`)
    dangerGrad.addColorStop(1, `rgba(180, 0, 30, ${0.42 * pulse})`)
    ctx.fillStyle = dangerGrad
    ctx.fillRect(0, 0, g.w, g.h)
  }

  // 🐌 Slow Motion dreamy glow — a soft sleepy ring around the edges
  if (g.active?.type === 'slow') {
    const grad = ctx.createRadialGradient(g.w / 2, g.h / 2, g.h * 0.18, g.w / 2, g.h / 2, g.h * 0.72)
    grad.addColorStop(0, 'rgba(255,255,255,0)')
    grad.addColorStop(1, 'rgba(205,190,255,0.30)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, g.w, g.h)
  }
}

/* ═══════════════════════════════════════════════════════════════════════
   🕹 THE GAME COMPONENT — wires everything together
   ═══════════════════════════════════════════════════════════════════════ */
/* 🖼 A tiny canvas that draws any pal — used on the selection cards and
   next to the hearts. Same art as the game, so everyone matches! */
function CharacterPortrait({ id, size, expr = 'smile', hatId }: { id: CharacterId; size: number; expr?: FaceExpr; hatId?: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null)
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const ctx = cv.getContext('2d')
    if (!ctx) return
    const dpr = 2 // draw double-size so faces stay crisp
    cv.width = size * dpr
    cv.height = size * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, size, size)
    ctx.save()
    ctx.translate(size / 2, size / 2 + size * 0.05)
    const scale = size / 110 // pals are drawn about 110px tall at full size
    ctx.scale(scale, scale)
    drawCharacter(ctx, id, expr, 0.4) // a fixed moment = a lively pose
    if (hatId && hatId !== 'none') drawPalHat(ctx, hatId, id)
    ctx.restore()
  }, [id, size, expr, hatId])
  return <canvas ref={ref} style={{ width: size, height: size }} aria-hidden />
}

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const gRef = useRef<GameData | null>(null)
  const audioRef = useRef<GameAudio | null>(null)
  const hapticsRef = useRef<GameHaptics | null>(null)
  const controlsRef = useRef<{
    startGame: (chosenLevel?: number) => void
    startLevel: (levelIndex: number) => void
    openLevelSelect: () => void
    openBazaar: () => void
    closeBazaar: () => void
    buyBooster: (bId: string, cost: number) => void
    toggleCosmetic: (cId: string, cost: number) => void
    pullGachapon: () => void
    toggleVFX: (vId: string, cost: number) => void
    buySecretPal: (pId: CharacterId, cost: number) => void
    showModes: () => void
    pickMode: (mode: Mode) => void
    backToModes: () => void
    selectCharacter: (c: CharacterId) => void
    next: () => void
    togglePause: () => void
    resumeGame: () => void
    restartLevel: () => void
    toggleMute: () => void
    toMenu: () => void
    bye: () => void
    triggerDash: (dir?: number) => void
    triggerUltimate: () => void
    selectPerk: (perkId: string) => void
    applyRecoveredSave: (data: SavedGameData) => void
  } | null>(null)

  // React state = only the pretty HUD & overlay screens (the game itself
  // runs at 60fps inside refs so React never slows it down)
  const [ui, setUi] = useState<UIState>('menu')
  // NOTE: the first render must match the server exactly, so the goal/hearts
  // here are always the kids values — the loop corrects them right after mounting.
  const [hud, setHud] = useState({
    level: 0,
    popped: 0,
    goal: MODES.kids.levels[0].goal,
    hearts: MODES.kids.hearts,
    maxHearts: MODES.kids.hearts,
    score: 0,
    mode: 'kids' as Mode,
    character: 'rocky' as CharacterId,
    bossActive: false,
    bossName: '',
    bossHp: 0,
    bossMaxHp: 1,
    bossPhase: 1,
    bossAttack: '',
    shield: false,
    powerType: null as PowerUpType | null,
    powerStamp: 0,
    frenzyMeter: 0,
    frenzyActive: false,
    streak: 0,
    decayMultiplier: 1.0,
    decayTimer: 0,
    dashCooldown: 0,
    endlessWave: 1,
    perks: [] as string[],
    draftChoices: [] as PerkCard[],
    ultCharge: 0,
    ghostRival: null as RivalGhost | null,
  })
  const [challengeCopied, setChallengeCopied] = useState(false)
  const [stars, setStars] = useState(3)
  const [muted, setMuted] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [hurtKey, setHurtKey] = useState(0) // changing this re-plays the heart-shake
  const [friend, setFriend] = useState<IntroInfo | null>(null) // "Meet a new friend!" pop-up
  const [lastMode, setLastMode] = useState<Mode | null>(null) // ⭐ chip on the mode you played last time
  const [pal, setPal] = useState<CharacterId>('rocky') // pal highlighted on the selection screen
  const [selectedWorld, setSelectedWorld] = useState<number>(1) // active world on the 120-level select map
  const [saveData, setSaveData] = useState<SavedGameData | null>(null)
  const [mounted, setMounted] = useState<boolean>(false)
  const [showRecover, setShowRecover] = useState(false)
  const [recoverCode, setRecoverCode] = useState('')
  const [recoverBusy, setRecoverBusy] = useState(false)
  const [recoverMsg, setRecoverMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const modalStateRef = useRef({ showHelp: false, showRecover: false })
  useEffect(() => {
    modalStateRef.current = { showHelp, showRecover }
  }, [showHelp, showRecover])

  // remember which mode & pal you chose last visit and hydrate save data
  useEffect(() => {
    queueMicrotask(() => {
      setMounted(true)
      try {
        const save = loadLocalSave()
        setSaveData(save)
        const currentMode = save.mode || 'kids'
        const highestLvl = currentMode === 'kids' ? save.kidsHighestLevel : save.adultsHighestLevel
        setSelectedWorld(Math.floor(highestLvl / 10) + 1)
        const saved = localStorage.getItem('bubblePopMode')
        if (isValidMode(saved)) setLastMode(saved)
        const savedPal = localStorage.getItem('bubblePopCharacter')
        if (
          savedPal === 'rocky' ||
          savedPal === 'dolly' ||
          savedPal === 'bunny' ||
          savedPal === 'zippy' ||
          ((savedPal === 'panda' || savedPal === 'kitty') && save.unlockedCharacters?.includes(savedPal))
        ) {
          setPal(savedPal)
        }
      } catch {
        /* private browsing */
      }
    })
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const g = freshGame()
    gRef.current = g
    // Immediate hydration sync so HUD matches stored progress right away
    setTimeout(() => {
      try {
        const s = loadLocalSave()
        setSaveData(s)
        syncHud()
      } catch {}
    }, 0)
    // Debug handle for curious grown-ups: open the browser console and type
    // __bubbleGame or __bubbleHaptics to peek at (or tweak!) the live game state.
    if (typeof window !== 'undefined') (window as unknown as { __bubbleGame: GameData }).__bubbleGame = g
    const audio = new GameAudio()
    audioRef.current = audio
    const haptics = new GameHaptics()
    hapticsRef.current = haptics
    haptics.enabled = !audio.muted
    if (typeof window !== 'undefined') (window as unknown as { __bubbleHaptics: GameHaptics }).__bubbleHaptics = haptics
    const keys = { left: false, right: false, shoot: false }
    const drag = { active: false, id: -1, startX: 0, t0: 0, moved: false }

    /* keep the canvas crisp on every screen size */
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      g.w = wrap.clientWidth
      g.h = wrap.clientHeight
      canvas.width = Math.round(g.w * dpr)
      canvas.height = Math.round(g.h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.player.x = clamp(g.player.x, 40, g.w - 40)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(wrap)

    let bossRushStartMs = 0
    let tookDamageThisLevel = false
    let zenPops = 0
    const bouncedShots = new WeakSet<Shot>()
    const tryUnlockAch = (id: string) => {
      if (unlockAchievement(id)) {
        const def = ACHIEVEMENTS.find((a) => a.id === id)
        if (def) {
          addText(g, g.w / 2, g.h * 0.25, `🏆 ${def.name}!`, '#fbbf24', 24)
        }
        setSaveData(loadLocalSave())
      }
    }

    let lastContinuousSync = 0
    let lastHud = {
      level: -1,
      popped: -1,
      goal: -1,
      hearts: -1,
      maxHearts: -1,
      score: -1,
      mode: '' as string,
      character: '' as string,
      bossActive: false,
      bossHp: 0,
      bossMaxHp: 1,
      bossPhase: 1,
      shield: false,
      powerType: null as PowerUpType | null,
      powerStamp: -1,
      frenzyMeter: -1,
      frenzyActive: false,
      streak: -1,
      decayMultiplier: -1,
      decayTimer: -1,
      dashCooldown: -1,
      endlessWave: -1,
      perksLen: -1,
      draftChoices: null as PerkCard[] | null,
      ultCharge: -1,
      ghostDefeated: undefined as boolean | undefined,
    }
    const syncHud = () => {
      const goal = goalOf(g)
      const maxHearts = getModeConfig(g.mode).hearts
      const bossMon = g.monsters.find((m) => m.boss >= 0)
      const bossActive = Boolean(bossMon)
      const bossCfg = bossMon ? BOSSES[Math.min(BOSSES.length - 1, bossMon.boss)] : null
      const bossName = bossCfg?.name || ''
      const bossHp = bossMon ? Math.max(0, bossMon.hp) : 0
      const bossMaxHp = bossMon ? Math.max(1, bossMon.maxHp) : 1
      const bossPhase = bossMon?.bossPhase ?? 1
      const bossAttack = bossCfg?.specialAttack || ''
      const powerType = g.active?.type ?? null
      const powerStamp = g.active?.startedAt ?? 0
      const fMeter = Math.round(g.frenzyMeter)
      const dMul = Number(g.decayMultiplier.toFixed(1))
      const dTimer = Number(g.decayTimer.toFixed(1))
      const dCooldown = Number(g.dashCooldown.toFixed(1))
      const eWave = g.endlessWave || 1
      const pLen = g.perks?.length || 0
      const uCharge = Math.round(g.ultCharge || 0)
      const ghostDefeated = g.ghostRival?.defeated

      const discreteChanged =
        lastHud.level !== g.level ||
        lastHud.popped !== g.popped ||
        lastHud.hearts !== g.hearts ||
        lastHud.maxHearts !== maxHearts ||
        lastHud.score !== g.score ||
        lastHud.goal !== goal ||
        lastHud.mode !== g.mode ||
        lastHud.character !== g.character ||
        lastHud.bossActive !== bossActive ||
        lastHud.bossHp !== bossHp ||
        lastHud.bossMaxHp !== bossMaxHp ||
        lastHud.bossPhase !== bossPhase ||
        lastHud.shield !== g.shield ||
        lastHud.powerType !== powerType ||
        lastHud.powerStamp !== powerStamp ||
        lastHud.frenzyActive !== g.frenzyActive ||
        lastHud.streak !== g.streak ||
        lastHud.decayMultiplier !== dMul ||
        lastHud.endlessWave !== eWave ||
        lastHud.perksLen !== pLen ||
        lastHud.draftChoices !== g.draftChoices ||
        lastHud.ghostDefeated !== ghostDefeated

      const continuousChanged =
        lastHud.frenzyMeter !== fMeter ||
        lastHud.decayTimer !== dTimer ||
        lastHud.dashCooldown !== dCooldown ||
        lastHud.ultCharge !== uCharge

      if (!discreteChanged && !continuousChanged) return

      const now = performance.now()
      const hitThreshold =
        (lastHud.dashCooldown > 0 && dCooldown === 0) ||
        (lastHud.decayTimer > 0 && dTimer === 0) ||
        (lastHud.ultCharge < 100 && uCharge >= 100)

      if (!discreteChanged && now - lastContinuousSync < 100 && !hitThreshold) return

      if (continuousChanged) lastContinuousSync = now
      lastHud = {
        level: g.level,
        popped: g.popped,
        goal,
        hearts: g.hearts,
        maxHearts,
        score: g.score,
        mode: g.mode,
        character: g.character,
        bossActive,
        bossHp,
        bossMaxHp,
        bossPhase,
        shield: g.shield,
        powerType,
        powerStamp,
        frenzyMeter: fMeter,
        frenzyActive: g.frenzyActive,
        streak: g.streak,
        decayMultiplier: dMul,
        decayTimer: dTimer,
        dashCooldown: dCooldown,
        endlessWave: eWave,
        perksLen: pLen,
        draftChoices: g.draftChoices,
        ultCharge: uCharge,
        ghostDefeated,
      }

      setHud({
        level: g.level,
        popped: g.popped,
        goal,
        hearts: g.hearts,
        maxHearts,
        score: g.score,
        mode: g.mode,
        character: g.character,
        bossActive,
        bossName,
        bossHp,
        bossMaxHp,
        bossPhase,
        bossAttack,
        shield: g.shield,
        powerType,
        powerStamp,
        frenzyMeter: fMeter,
        frenzyActive: g.frenzyActive,
        streak: g.streak,
        decayMultiplier: dMul,
        decayTimer: dTimer,
        dashCooldown: dCooldown,
        endlessWave: eWave,
        perks: [...(g.perks || [])],
        draftChoices: g.draftChoices || [],
        ultCharge: uCharge,
        ghostRival: g.ghostRival ? { ...g.ghostRival } : null,
      })
    }

    /* 🫧 fire your pal's special bubble! (star / water / heart / rainbow)
       🌈 with the Rainbow Bubbles power, every shot is a fan of THREE! */
    const shootNow = () => {
      if (g.state !== 'playing' || g.player.cool > 0) return
      const kind = CHARACTERS[g.character].bubble
      const py = g.h - 96

      // ⚡ FRENZY BUBBLE RUSH: Hyper-speed triple rainbow barrage!
      if (g.frenzyActive) {
        g.player.cool = 0.11 // Ultra rapid-fire
        const angles = [-0.22, 0, 0.22]
        for (const ang of angles) {
          g.shots.push({
            x: g.player.x + (ang === 0 ? 0 : ang * 45),
            y: py - 44,
            vy: -PLAYER.shotSpeed * 1.35 * Math.cos(ang),
            vx: PLAYER.shotSpeed * 1.35 * Math.sin(ang),
            r: 13,
            kind: 'rainbow',
            wob: rand(0, 6),
            pierce: 2,
          })
        }
        audio.frenzyShoot()
        return
      }

      if (g.mode === 'adults' || g.mode === 'endless' || g.mode === 'boss_rush' || g.mode === 'daily') {
        // 🎯 GROWN-UPS, ENDLESS, BOSS RUSH & DAILY: Character perks + optional angled bank shots
        const fan = g.active?.type === 'rainbow' ? [-0.24, 0, 0.24] : [0]
        const aim = g.player.aimAngle ?? 0
        const bankBounce = Math.abs(aim) > 0.12 ? 1 : 0

        if (g.character === 'rocky') {
          // 🚀 Rocky: Heavy Piercing Star Shot (pierces 2 enemies!)
          g.player.cool = 0.52
          for (const offset of fan) {
            const ang = offset + aim
            g.shots.push({
              x: g.player.x,
              y: py - 44,
              vy: -PLAYER.shotSpeed * 1.15 * Math.cos(ang),
              vx: PLAYER.shotSpeed * 1.15 * Math.sin(ang),
              r: 15,
              kind: 'star',
              wob: rand(0, 6),
              pierce: 2,
              bounces: bankBounce,
            })
          }
        } else if (g.character === 'dolly') {
          // 🐬 Dolly: Twin Hydro-Volley (fires 2 parallel bubbles side by side)
          g.player.cool = 0.44
          for (const sign of [-1, 1]) {
            for (const offset of fan) {
              const ang = offset + aim
              g.shots.push({
                x: g.player.x + 14 * sign,
                y: py - 44,
                vy: -PLAYER.shotSpeed * Math.cos(ang),
                vx: PLAYER.shotSpeed * Math.sin(ang),
                r: 9,
                kind: 'water',
                wob: rand(0, 6),
                bounces: bankBounce,
              })
            }
          }
        } else if (g.character === 'bunny') {
          // 🐰 Bunny: Rapid-Fire Love Blaster (super fast fire rate!)
          g.player.cool = 0.22
          for (const offset of fan) {
            const ang = offset + aim
            g.shots.push({
              x: g.player.x,
              y: py - 44,
              vy: -PLAYER.shotSpeed * 1.1 * Math.cos(ang),
              vx: PLAYER.shotSpeed * 1.1 * Math.sin(ang),
              r: 10,
              kind: 'heart',
              wob: rand(0, 6),
              bounces: bankBounce,
            })
          }
        } else if (g.character === 'zippy') {
          // 🤖 Zippy: Rainbow Pop
          g.player.cool = 0.40
          for (const offset of fan) {
            const ang = offset + aim
            g.shots.push({
              x: g.player.x,
              y: py - 44,
              vy: -PLAYER.shotSpeed * Math.cos(ang),
              vx: PLAYER.shotSpeed * Math.sin(ang),
              r: 12,
              kind: 'rainbow',
              wob: rand(0, 6),
              bounces: Math.max(1, bankBounce),
            })
          }
        } else if (g.character === 'panda') {
          // 🐼 Panda: Giant Clover Piercer (pierces 3 enemies!)
          g.player.cool = 0.58
          for (const offset of fan) {
            const ang = offset + aim
            g.shots.push({
              x: g.player.x,
              y: py - 44,
              vy: -PLAYER.shotSpeed * Math.cos(ang),
              vx: PLAYER.shotSpeed * Math.sin(ang),
              r: 16,
              kind: 'star',
              wob: rand(0, 6),
              pierce: 3,
              bounces: bankBounce,
            })
          }
        } else {
          // 🐱 Kitty: Sparkle Spread (fires 3 mini heart pellets)
          g.player.cool = 0.38
          const pelletOffsets = [-0.18, 0, 0.18]
          for (const pOff of pelletOffsets) {
            for (const offset of fan) {
              const ang = offset + pOff + aim
              g.shots.push({
                x: g.player.x,
                y: py - 44,
                vy: -PLAYER.shotSpeed * 0.95 * Math.cos(ang),
                vx: PLAYER.shotSpeed * 0.95 * Math.sin(ang),
                r: 8,
                kind: 'heart',
                wob: rand(0, 6),
                bounces: bankBounce,
              })
            }
          }
        }
      } else {
        // 🧒 KIDS MODE: Unchanged! Simple, friendly, straight shots
        g.player.cool = getModeConfig(g.mode).shootCooldown
        const fan = g.active?.type === 'rainbow' ? [-0.24, 0, 0.24] : [0]
        for (const offset of fan) {
          g.shots.push({
            x: g.player.x,
            y: py - 44,
            vy: -PLAYER.shotSpeed * Math.cos(offset),
            vx: PLAYER.shotSpeed * Math.sin(offset),
            r: kind === 'star' ? 12 : kind === 'heart' ? 11 : 10,
            kind,
            wob: rand(0, 6),
          })
        }
      }

      // ⚡ Milestone 2 Endless Rogue-Lite Perk Upgrades
      if (g.mode === 'endless') {
        if (g.perks?.includes('recoil')) {
          g.player.cool *= 0.72 // 28% faster fire rate!
        }
        if (g.perks?.includes('volley')) {
          // Flank shots
          for (const s of [-20, 20]) {
            g.shots.push({
              x: g.player.x + s,
              y: py - 40,
              vy: -PLAYER.shotSpeed * 1.05,
              vx: s * 1.8,
              r: 9,
              kind,
              wob: rand(0, 6),
              pierce: g.perks?.includes('pierce') ? 2 : undefined,
            })
          }
        }
        if (g.perks?.includes('pierce')) {
          for (let sIdx = g.shots.length - 1; sIdx >= Math.max(0, g.shots.length - 6); sIdx--) {
            const sh = g.shots[sIdx]
            sh.pierce = (sh.pierce || 1) + 1
          }
        }
      }
      audio.shoot()
    }

    /* ⚡ Phase Dash / Reflex Dodge — sudden warp burst with invulnerability frames */
    const triggerDash = (dir?: number) => {
      if (g.state !== 'playing' || g.dashCooldown > 0) return
      const p = g.player
      const d = dir ?? (keys.left ? -1 : keys.right ? 1 : p.tilt < -0.05 ? -1 : p.tilt > 0.05 ? 1 : 1)
      const dashDist = 135 * d
      const newX = clamp(p.x + dashDist, 45, g.w - 45)

      // Spawn ghost trail after-images
      for (let step = 0; step <= 3; step++) {
        const t = step / 3
        g.parts.push({
          x: lerp(p.x, newX, t),
          y: g.h - 96,
          vx: 0,
          vy: 0,
          life: 0.24 - step * 0.04,
          maxLife: 0.24,
          color: 'rgba(56, 189, 248, 0.65)',
          size: 30,
          rot: p.tilt,
          vr: 0,
          kind: 'ghost',
        })
      }

      p.x = newX
      g.dashCooldown = 1.1
      g.dashInvuln = 0.22
      g.shake = Math.max(g.shake, 4)
      audio.dash()
      haptics.dash()
      addText(g, p.x, g.h - 130, '⚡ DASH!', '#38bdf8', 19)
      syncHud()
    }

    /* 💥 PAL OVERDRIVE ULTIMATE — Chargeable signature super ability! */
    const triggerUltimate = () => {
      if (g.state !== 'playing' || (g.ultCharge || 0) < 100) return
      g.ultCharge = 0
      g.shake = 22
      audio.giantPop()
      audio.frenzyStart()
      haptics.ultimate()

      const c = CHARACTERS[g.character]
      const palY = g.h - 96

      // Giant Screen-wide Announcer Text
      addText(g, g.w / 2, g.h * 0.38, `${c.emoji} ${c.ultName.toUpperCase()}!`, '#ffd93d', 34)

      // Ring pulse VFX from the player
      for (let k = 0; k < 4; k++) {
        g.parts.push({
          x: g.player.x,
          y: palY - 14,
          vx: 0,
          vy: 0,
          life: 0.65,
          maxLife: 0.65,
          color: c.body,
          size: 40 * (k + 1),
          rot: 0,
          vr: 0,
          kind: 'ring',
        })
      }

      if (g.character === 'rocky') {
        // 🚀 ROCKY: METEOR BARRAGE — 18 giant piercing shooting stars rain down
        for (let s = 0; s < 18; s++) {
          const sx = rand(40, g.w - 40)
          const sy = -rand(20, 240)
          g.shots.push({
            x: sx,
            y: sy,
            vy: PLAYER.shotSpeed * rand(1.5, 2.2),
            vx: rand(-30, 30),
            r: rand(16, 24),
            kind: 'star',
            wob: rand(0, 6),
            pierce: 5,
          })
        }
        g.enemyStars.length = 0
      } else if (g.character === 'dolly') {
        // 🐬 DOLLY: TSUNAMI VORTEX — cleansing whirlpool sweeps all projectiles into stars, lifts & damages enemies
        g.tsunamiActive = 3.0
        for (const es of g.enemyStars) {
          g.starDrops.push({
            x: es.x,
            y: es.y,
            vx: rand(-60, 60),
            vy: -110,
            rot: 0,
            vr: 3,
            alpha: 1,
          })
          burst(g, es.x, es.y, '#38bdf8')
        }
        g.enemyStars.length = 0
        for (const m of g.monsters) {
          m.hp = Math.max(1, m.hp - 4)
          m.hitFlash = 0.5
          if (m.boss < 0) m.y = Math.max(50, m.y - 140)
          burst(g, m.x, m.y, '#0284c7')
        }
      } else if (g.character === 'bunny') {
        // 🐰 BUNNY: HEART BLOSSOM — bullet time time-freeze + converts up to 5 stars into gifts & heals player!
        g.bulletTime = 1.8
        const maxH = getModeConfig(g.mode).hearts
        if (g.hearts < maxH) {
          g.hearts++
          addText(g, g.player.x, palY - 45, '💗 +1 HEART RESTORED!', '#f43f5e', 22)
        }
        for (const es of g.enemyStars) {
          g.powerups.push({
            x: es.x,
            baseX: es.x,
            y: es.y,
            vy: 60,
            r: 22,
            type: Math.random() < 0.4 ? 'heart' : 'shield',
            phase: 0,
            alpha: 1,
          })
          burst(g, es.x, es.y, '#f43f5e')
        }
        g.enemyStars.length = 0
        for (const m of g.monsters) {
          m.hp = Math.max(1, m.hp - 3)
          m.hitFlash = 0.5
          burst(g, m.x, m.y, '#f43f5e')
        }
      } else if (g.character === 'zippy') {
        // 🤖 ZIPPY: LASER OVERLOAD — twin hypersonic ricochet laser beams bounce for 4.5 seconds
        g.laserTimer = 4.5
        g.enemyStars.length = 0
        for (const dir of [-1, -0.5, 0.5, 1]) {
          g.shots.push({
            x: g.player.x + dir * 24,
            y: palY - 40,
            vy: -PLAYER.shotSpeed * 1.8,
            vx: dir * 320,
            r: 16,
            kind: 'rainbow',
            wob: rand(0, 6),
            bounces: 8,
            pierce: 6,
          })
        }
      } else if (g.character === 'panda') {
        // 🐼 PANDA: BAMBOO HURRICANE — emerald crescent barrage slicing all rows
        g.enemyStars.length = 0
        for (let row = 0; row < 5; row++) {
          const sy = 80 + row * 80
          for (const sgn of [-1, 1]) {
            g.shots.push({
              x: sgn < 0 ? 20 : g.w - 20,
              y: sy,
              vy: 0,
              vx: sgn * -380,
              r: 18,
              kind: 'star',
              wob: 0,
              pierce: 6,
            })
          }
        }
        for (const m of g.monsters) {
          m.hp = Math.max(1, m.hp - 4)
          m.hitFlash = 0.5
          burst(g, m.x, m.y, '#10b981')
        }
      } else {
        // 🐱 KITTY: SUPERNOVA SPARKLE — 360-degree radiant celestial glitter explosion
        g.enemyStars.length = 0
        for (let ang = 0; ang < Math.PI * 2; ang += Math.PI / 10) {
          g.shots.push({
            x: g.player.x,
            y: palY - 20,
            vy: -PLAYER.shotSpeed * 1.3 * Math.cos(ang),
            vx: PLAYER.shotSpeed * 1.3 * Math.sin(ang),
            r: 13,
            kind: 'heart',
            wob: rand(0, 6),
            pierce: 4,
          })
        }
        for (const m of g.monsters) {
          m.hp = Math.max(1, m.hp - 3)
          m.hitFlash = 0.5
          burst(g, m.x, m.y, '#f59e0b')
        }
      }
      if (!prefersReducedMotion()) g.hitStop = 0.05
      void nativeHaptic('heavy')

      syncHud()
    }

    /* start a (new) level with a cheerful GO! banner */
    const beginLevel = () => {
      g.popped = 0
      g.monsters.length = 0
      g.shots.length = 0
      g.spawnT = 0.6
      g.bossSpawned = false // every level gets its own big pal at the end!
      g.powerups.length = 0 // fresh sky, fresh gifts!
      g.starDrops.length = 0
      g.enemyStars.length = 0
      g.puSpawnT = g.level === 0 ? rand(5, 9) : rand(8, 13) // first gift comes soon
      g.introQueue.length = 0 // drop any pop-ups that are still waiting
      g.player.x = g.w / 2
      g.player.cool = 0
      g.player.surprised = 0 // fresh face, fresh level!
      g.player.cheer = 0
      g.dragging = false
      g.frenzyMeter = 0
      g.frenzyActive = false
      g.frenzyTimer = 0
      g.streak = 0
      g.shake = 0
      g.hitStop = 0
      g.bulletTime = 0
      g.dashCooldown = 0
      g.dashInvuln = 0
      g.decayMultiplier = 1.0
      g.decayTimer = 0
      g.laserTimer = 0
      g.tsunamiActive = 0
      g.targetX = null
      g.targetY = null
      tookDamageThisLevel = false
      if (g.mode === 'boss_rush' && g.level === 0) {
        bossRushStartMs = performance.now()
      }
      if (g.mode === 'zen') {
        zenPops = 0
      }
      // Apply pre-level booster if bought
      const activeSave = loadLocalSave()
      if (activeSave.activeBooster === 'shield') {
        g.shield = true
        addText(g, g.w / 2, g.h * 0.45, '🫧 BOOSTER: SHIELD READY!', '#38bdf8', 22)
      } else if (activeSave.activeBooster === 'heart') {
        g.hearts = getModeConfig(g.mode).hearts + 1
        addText(g, g.w / 2, g.h * 0.45, '💗 BOOSTER: +1 EXTRA HEART!', '#f43f5e', 22)
      } else if (activeSave.activeBooster === 'magnet') {
        g.active = { type: 'magnet', t: 25, max: 25, startedAt: g.time }
        addText(g, g.w / 2, g.h * 0.45, '🧲 BOOSTER: STAR MAGNET!', '#fbbf24', 22)
      }
      // Consume booster after starting
      if (activeSave.activeBooster) {
        activeSave.activeBooster = null
        saveLocalProgress(activeSave)
        setSaveData(activeSave)
      }
      g.cosmetic = activeSave.activeCosmetic || 'none'
      g.vfx = activeSave.activeVFX || 'classic'

      // 👻 Set up Ghost Rival for endless or adult runs
      if (!g.ghostRival && (g.mode === 'endless' || g.mode === 'adults')) {
        const rivalScore = g.mode === 'endless' ? Math.max(300, (activeSave.endlessHighScore || 500)) : 400
        g.ghostRival = {
          active: true,
          name: activeSave.profile?.displayName ? `Ghost ${activeSave.profile.displayName}` : '⚡ Turbo Rival',
          score: rivalScore,
          wave: activeSave.endlessMaxWave || 4,
          pal: 'zippy',
          x: g.w * 0.35,
          y: g.h - 96,
          targetX: g.w * 0.35,
          wob: 0,
          shootTimer: 0.8,
          defeated: false,
          trail: [],
        }
      } else if (g.ghostRival) {
        g.ghostRival.x = g.w * 0.35
        g.ghostRival.y = g.h - 96
        g.ghostRival.targetX = g.w * 0.35
        g.ghostRival.defeated = false
        g.ghostRival.trail = []
      }
      g.state = 'playing'
      setUi('playing')
      const worldCfg = getWorldForGame(g)
      audio.setTempo(worldCfg.audioTempoBpm)
      audio.setBossMode(false)
      void setImmersiveMode(true)
      void requestWakeLock()
      if (g.mode === 'endless') {
        addText(g, g.w / 2, g.h * 0.35, `🌊 WAVE ${g.endlessWave || 1} — GO!`, '#38bdf8', 34)
      } else if (g.mode === 'boss_rush') {
        addText(g, g.w / 2, g.h * 0.35, `🏆 BOSS ${g.level + 1} / 12 — FIGHT!`, '#f43f5e', 30)
      } else if (g.mode === 'daily') {
        addText(g, g.w / 2, g.h * 0.35, `📅 DAILY POP (${getTodayDateStr()}) — GO!`, '#0ea5e9', 26)
      } else if (g.mode === 'zen') {
        addText(g, g.w / 2, g.h * 0.35, '🪷 ZEN POP — RELAX & POP!', '#14b8a6', 28)
      } else {
        addText(g, g.w / 2, g.h * 0.35, `${levelsOf(g.mode)[g.level].name} — GO!`, '#ff8fb1')
      }
      audio.startMusic(getModeConfig(g.mode).fastMusic)
      syncHud()
    }

    /* mode picked! now off to choose your pal 🚀🐬🐰🤖 */
    const pickMode = (m: Mode) => {
      audio.init()
      audio.click()
      g.mode = m
      try {
        localStorage.setItem('bubblePopMode', m) // remember it for next visit
        const save = loadLocalSave()
        save.mode = m
        const resumeL = m === 'kids' ? save.kidsHighestLevel : save.adultsHighestLevel
        g.level = clamp(resumeL, 0, 119)
        saveLocalProgress(save)
        setSaveData(save)
        setSelectedWorld(Math.floor(g.level / 10) + 1)
      } catch {
        /* private browsing — no problem */
      }
      g.state = 'charSelect'
      setUi('charSelect')
      syncHud()
    }

    /* change your mind — back to the mode screen */
    const backToModes = () => {
      audio.click()
      g.state = 'modeSelect'
      setUi('modeSelect')
    }

    /* tap a pal card — hear their happy pop & see them glow! */
    const selectCharacter = (c: CharacterId) => {
      audio.init()
      if (SECRET_PALS.some((sp) => sp.id === c) && !loadLocalSave().unlockedCharacters?.includes(c)) {
        audio.oops()
        return
      }
      g.character = c
      audio.popFor(c) // preview this pal's pop sound!
      setPal(c)
      try {
        localStorage.setItem('bubblePopCharacter', c) // remember your pal
      } catch {
        /* private browsing — no problem */
      }
    }

    /* LET'S GO! → Resume at your highest unlocked level (or chosen level) with your pal! */
    const startGame = (chosenLevel?: number) => {
      audio.init()
      audio.click()
      const save = loadLocalSave()
      setSaveData(save)
      if (g.mode === 'endless') {
        g.endlessWave = 1
        g.perks = []
        g.draftChoices = []
        g.shieldPopsCount = 0
        g.endlessPopsInWave = 0
      }
      const highest =
        g.mode === 'kids'
          ? save.kidsHighestLevel
          : g.mode === 'adults'
          ? save.adultsHighestLevel
          : 0
      const targetLvl = chosenLevel !== undefined ? chosenLevel : highest
      g.level = clamp(targetLvl, 0, 119)
      g.score = save.totalStars || 0
      g.hearts = getModeConfig(g.mode).hearts
      g.seen = {} // every new playthrough re-introduces the friends 👋
      g.seenPower = {} // ...and the power-up how-to pop-ups too! 🎁
      g.active = null
      g.shield = false
      beginLevel()
    }

    /* ⚡ Endless Overdrive Rogue-Lite Perk Drafting */
    const triggerPerkDraft = () => {
      // Clear hazards & projectiles to protect player
      g.enemyStars.length = 0
      g.monsters.length = 0
      g.bossSpawned = false
      audio.levelUp()
      haptics.celebrate()
      g.shake = 10
      // Pick 3 random distinct perks from ALL_PERKS
      const pool = [...ALL_PERKS]
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]]
      }
      g.draftChoices = pool.slice(0, 3)
      g.state = 'perkDraft'
      setUi('perkDraft')
      syncHud()
    }

    const selectPerk = (perkId: string) => {
      const perk = ALL_PERKS.find((p) => p.id === perkId)
      if (!perk) return
      g.perks = g.perks || []
      g.perks.push(perkId)

      // Instant perk trigger bonuses
      if (perkId === 'siphon') {
        const maxHearts = getModeConfig(g.mode).hearts
        if (g.hearts < maxHearts) g.hearts++
      }
      if (perkId === 'shield') {
        g.shield = true
      }

      audio.newFriend()
      audio.pop(g.streak)
      haptics.pop()
      g.shake = 12
      addText(g, g.w / 2, g.h * 0.45, `+ ${perk.name}! ⚡`, '#ffd93d', 30)

      // Advance wave
      g.endlessWave = (g.endlessWave || 1) + 1
      g.popped = 0
      g.endlessPopsInWave = 0
      g.shieldPopsCount = 0
      g.bossSpawned = false
      g.spawnT = 0.5
      g.draftChoices = []
      g.state = 'playing'
      setUi('playing')
      addText(g, g.w / 2, g.h * 0.35, `🌊 WAVE ${g.endlessWave} — GO!`, '#38bdf8', 34)
      syncHud()
    }

    /* Start any specific level directly from the 120-level select map */
    const startLevel = (levelIndex: number) => {
      startGame(levelIndex)
    }

    /* Open the interactive 12-World / 120-Level selection map */
    const openLevelSelect = () => {
      audio.init()
      audio.click()
      const save = loadLocalSave()
      setSaveData(save)
      const currentHighest = g.mode === 'kids' ? save.kidsHighestLevel : save.adultsHighestLevel
      setSelectedWorld(Math.floor(currentHighest / 10) + 1)
      g.state = 'levelSelect'
      setUi('levelSelect')
    }

    /* ⏸️ Pause the action anytime in the middle of gameplay */
    const togglePause = () => {
      audio.click()
      if (g.state === 'playing') {
        g.state = 'paused'
        setUi('paused')
        void releaseWakeLock()
      } else if (g.state === 'paused') {
        g.state = 'playing'
        setUi('playing')
        void requestWakeLock()
      }
    }

    const resumeGame = () => {
      audio.click()
      if (g.state === 'paused') {
        g.state = 'playing'
        setUi('playing')
        void requestWakeLock()
      }
    }

    const restartLevel = () => {
      audio.click()
      g.score = loadLocalSave().totalStars || 0
      g.hearts = getModeConfig(g.mode).hearts
      g.active = null
      g.shield = false
      beginLevel()
    }

    const next = () => {
      audio.click()
      g.level++
      g.hearts = getModeConfig(g.mode).hearts // fresh hearts every level — kind & easy!
      beginLevel()
    }

    /* go back to the menu (lets you switch between kids & grown-ups mode) */
    const toMenu = () => {
      audio.click()
      persistStars(g.score)
      g.state = 'menu'
      g.monsters.length = 0
      g.shots.length = 0
      g.powerups.length = 0
      g.starDrops.length = 0
      g.enemyStars.length = 0
      g.active = null
      g.shield = false
      audio.stopMusic()
      void releaseWakeLock()
      void setImmersiveMode(false)
      setUi('menu')
      syncHud()
    }

    /* menu: the big START button was pressed — now show "who's flying today?" */
    const showModes = () => {
      audio.init()
      audio.click()
      g.state = 'modeSelect'
      setUi('modeSelect')
    }

    /* 👋 quit (lives only on the end screens) → a friendly goodbye screen */
    const bye = () => {
      audio.click()
      g.monsters.length = 0
      g.shots.length = 0
      g.powerups.length = 0
      g.starDrops.length = 0
      g.enemyStars.length = 0
      g.active = null
      g.shield = false
      g.state = 'bye'
      setUi('bye')
    }

    /* level finished! pop the leftovers into confetti and show the reward */
    const completeLevel = () => {
      const hasBoss = g.monsters.some((mm) => mm.boss >= 0)
      for (const m of g.monsters) {
        burst(g, m.x, m.y, m.color)
        g.score++
      }
      persistStars(g.score)
      g.monsters.length = 0
      g.shots.length = 0
      if (g.mode === 'endless') {
        triggerPerkDraft()
        return
      }
      // hush any "new friend" pop-ups — the reward screen takes the stage!
      g.introQueue.length = 0
      if (introTimer.id) clearTimeout(introTimer.id)
      g.introBusy = false
      setFriend(null)
      g.player.cheer = 3 // 🥳 your pal cheers behind the reward screen!
      const maxHearts = getModeConfig(g.mode).hearts
      const earned = g.hearts >= maxHearts ? 3 : g.hearts >= Math.ceil(maxHearts / 2) ? 2 : 1
      setStars(earned)
      try {
        if (g.mode === 'kids' || g.mode === 'adults') {
          const updatedSave = recordLevelCompletion(g.mode, g.level, earned, g.score, hasBoss)
          setSaveData(updatedSave)
        } else if (g.mode === 'daily') {
          const updatedSave = recordDailyChallenge(getTodayDateStr(), g.score)
          setSaveData(updatedSave)
          if ((updatedSave.dailyStreak || 0) >= 3) tryUnlockAch('daily_3')
        } else if (g.mode === 'boss_rush' && g.level >= BOSSES.length - 1) {
          const elapsed = Math.max(1000, Math.round(performance.now() - bossRushStartMs))
          const updatedSave = recordBossRushClear(elapsed)
          setSaveData(updatedSave)
          tryUnlockAch('boss_rush_clear')
        }
      } catch {}
      const isFinalStage =
        g.mode === 'daily' ||
        (g.mode === 'boss_rush' && g.level >= BOSSES.length - 1) ||
        ((g.mode === 'kids' || g.mode === 'adults') && g.level >= levelsOf(g.mode).length - 1)
      if (isFinalStage) {
        bigCelebration(g)
        g.state = 'won'
        setUi('won')
        audio.stopMusic()
        audio.win()
        haptics.celebrate()
      } else {
        g.state = 'levelClear'
        setUi('levelClear')
        audio.levelUp()
        haptics.celebrate()
      }
      syncHud()
    }

    /* a monster reached the ground — lose one heart, stay cheerful */
    const loseHeart = (m: Monster) => {
      if (g.mode === 'zen') {
        m.y = Math.max(60, m.y - 180)
        burst(g, m.x, m.y, '#14b8a6')
        audio.giggle()
        addText(g, clamp(m.x, 60, g.w - 60), g.h - 150, 'Boing! 🪷', '#14b8a6', 18)
        return
      }
      tookDamageThisLevel = true
      g.hearts--
      g.streak = 0 // Reset pop streak on mistake
      g.shake = 16 // screen shake!
      g.decayMultiplier = 1.0
      g.decayTimer = 0
      if (!g.frenzyActive) g.frenzyMeter = Math.max(0, g.frenzyMeter - 25)
      syncHud()
      g.player.surprised = 1.2 // 😮 "uh-oh!" face for a moment
      setHurtKey((k) => k + 1)
      audio.oops()
      haptics.hurt()
      void nativeHaptic('medium')
      addText(g, clamp(m.x, 60, g.w - 60), g.h - 150, 'Oops!', '#ff8fb1')

      // 🧒 KIDS MODE SAFETY NET: The "No Game Over" Bubble Rescue
      if (g.hearts <= 0) {
        if (g.mode === 'kids') {
          g.hearts = MODES.kids.hearts
          audio.giantPop()
          addText(g, g.w / 2, g.h * 0.5, '🫧 BUBBLE RESCUE! 🌟', '#ffd93d', 26)
          // shower stars and push active low hazards back
          for (let k = 0; k < 12; k++) {
            g.parts.push({
              x: g.player.x + rand(-30, 30),
              y: g.h - 120,
              vx: rand(-120, 120),
              vy: rand(-160, -40),
              life: rand(0.5, 0.9),
              maxLife: 0.9,
              color: pick(['#ffd93d', '#ff8fb1', '#70d6ff']),
              size: rand(4, 7),
              rot: 0,
              vr: rand(-5, 5),
              kind: 'confetti',
            })
          }
          for (const mm of g.monsters) {
            if (mm.boss < 0 && mm.y > g.h * 0.5) mm.y -= 160
          }
        } else {
          if (g.mode === 'endless') {
            try {
              const updatedSave = recordEndlessRun(g.score, g.endlessWave || 1)
              setSaveData(updatedSave)
            } catch {}
          }
          g.state = 'over'
          setUi('over')
          audio.stopMusic()
          audio.gameOverJingle()
        }
      }
      syncHud()
    }

    /* 👋 "Meet a new friend!" pop-up plumbing — each pop-up gets the stage
       for ~2.6 seconds, with a happy chime, then the next one takes over. */
    const introTimer = { id: null as ReturnType<typeof setTimeout> | null }
    const showNextIntro = () => {
      if (g.introBusy || g.introQueue.length === 0) return
      const info = g.introQueue.shift()
      if (!info) return
      g.introBusy = true
      setFriend(info)
      audio.newFriend()
      if (introTimer.id) clearTimeout(introTimer.id)
      introTimer.id = setTimeout(() => {
        setFriend(null)
        g.introBusy = false
        showNextIntro() // is another friend waiting in line?
      }, 2600)
    }

    /* ════════ 🎁 POWER-UP plumbing — gifts, bonus stars & the GIANT POP ════════
       Everything a collected gift DOES lives right here, in one cozy spot. */

    /* 👑 the big pal is popped — fireworks & a big star bonus!
       (used by bubble boops AND by the Giant Pop) */
    const defeatBoss = (j: number) => {
      const m = g.monsters[j]
      const b = BOSSES[Math.min(BOSSES.length - 1, m.boss)]
      g.monsters.splice(j, 1)
      g.shake = 28 // massive boss explosion shake
      burst(g, m.x, m.y, m.color)
      fireworks(g)
      g.score += b.bonus
      persistStars(g.score)
      addText(g, m.x, m.y - 46, `+${b.bonus} ⭐ VICTORY BONUS!`, '#e8a800', 28)
      addText(g, m.x, m.y - 82, 'VICTORY POP! 🎆', '#ff007f', 36)
      audio.bossDown()
      audio.giantPop()
      haptics.bossPhase()
      void nativeHaptic('heavy')
      tryUnlockAch('first_boss')
      if (!tookDamageThisLevel) tryUnlockAch('no_damage_boss')
      completeLevel()
    }

    /* ⭐ a bonus star was caught — sparkle & score! */
    const collectStar = (st: StarDrop) => {
      g.score += PU.starValue
      persistStars(g.score)
      audio.pop(g.streak)
      haptics.pop()
      addText(g, st.x, st.y - 8, `+${PU.starValue}⭐`, '#e8a800', 17)
      for (let k = 0; k < 6; k++) {
        g.parts.push({
          x: st.x, y: st.y,
          vx: rand(-90, 90), vy: rand(-130, -20),
          life: rand(0.3, 0.6), maxLife: 0.6,
          color: pick(['#fff8c9', '#ffd93d', '#ffffff']),
          size: rand(2, 4), rot: 0, vr: rand(-5, 5), kind: 'sparkle',
        })
      }
    }

    /* hearts are low? the Heart Refill drops much more often 💗
       hearts are full? it almost never drops (no wasted gifts!) */
    const heartWeight = () => (g.hearts <= 2 ? 3 : g.hearts >= getModeConfig(g.mode).hearts ? 0.25 : 1)

    /* which gift floats down next? a friendly weighted pick */
    const pickPowerType = (): PowerUpType => {
      const keys = Object.keys(POWERUPS) as PowerUpType[]
      const wOf = (k: PowerUpType) => POWERUPS[k].weight * (k === 'heart' ? heartWeight() : 1)
      let total = 0
      for (const k of keys) total += wOf(k)
      let roll = Math.random() * total
      for (const k of keys) {
        roll -= wOf(k)
        if (roll <= 0) return k
      }
      return 'shield'
    }

    /* a gift bubble appears at the top & drifts down ever so gently */
    const spawnPowerUp = () => {
      const type = pickPowerType()
      const x = rand(70, g.w - 70)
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

    /* COLLECTED! happy sound · sparkles · your pal does a little cheer 🥳 */
    const collectPowerUp = (type: PowerUpType, x: number, y: number) => {
      const cfg = POWERUPS[type]
      audio.powerUp()
      haptics.pop()
      for (let i = 0; i < 10; i++) {
        g.parts.push({
          x, y,
          vx: rand(-120, 120), vy: rand(-170, -20),
          life: rand(0.4, 0.85), maxLife: 0.85,
          color: pick(['#fff8c9', '#ffd93d', '#ffffff', cfg.color]),
          size: rand(2.5, 5),
          rot: rand(0, 6), vr: rand(-6, 6),
          kind: 'sparkle',
        })
      }
      g.player.cheer = 1.1 // a little hip-hip-hooray bounce!
      addText(g, clamp(x, 80, g.w - 80), y - 26, `${cfg.emoji} ${cfg.name}!`, cfg.color, 20)
      if (type === 'heart') {
        const maxHearts = getModeConfig(g.mode).hearts
        if (g.hearts < maxHearts) {
          g.hearts++ // one heart back — up to the maximum!
          addText(g, g.player.x, g.h - 170, '+1 💗', '#ff8fb1', 22)
        } else {
          addText(g, g.player.x, g.h - 170, 'Hearts full!', '#ff8fb1', 18)
        }
      } else if (type === 'shield') {
        g.shield = true // a soft bubble that blocks one hit
      } else if (type === 'giant') {
        launchGiant()
      } else {
        // timed powers: only ONE at a time — a new gift replaces the old one!
        g.active = { type, t: cfg.duration, max: cfg.duration, startedAt: g.time }
      }
      // first time ever getting this gift? show the friendly how-to pop-up!
      if (!g.seenPower[type]) {
        g.seenPower[type] = true
        g.introQueue.push({ name: cfg.name, emoji: cfg.emoji, hint: cfg.tip, power: true })
        showNextIntro()
      }
      syncHud()
    }

    /* 💥 the Giant Pop: one super-sized bubble rises from your pal… */
    const launchGiant = () => {
      g.shots.push({
        x: g.player.x,
        y: g.h - 150,
        vy: -PLAYER.shotSpeed * 0.62,
        r: 27,
        kind: 'rainbow',
        wob: 0,
        giant: true,
      })
    }

    /* …and BURSTS into a giant confetti party that pops EVERY friend on
       screen at once! (Big bosses only lose a few star points — no shortcuts
       past the level's big pal!) */
    const giantBurst = (gx: number, gy: number) => {
      audio.giantPop()
      haptics.ultimate()
      g.shake = 16
      fireworks(g)
      addText(g, gx, gy, 'GIANT POP!', '#b18aff', 30)
      for (let j = g.monsters.length - 1; j >= 0; j--) {
        const m = g.monsters[j]
        if (m.boss >= 0) {
          m.hp -= PU.bossDamage // bosses only lose a few star points!
          m.hitFlash = 0.35
          addText(g, m.x + rand(-20, 20), m.y - m.r * 0.5, pick(['Boing!', 'Oof!', 'Wow!']), '#f278ab', 22)
          if (m.hp <= 0 && m.koTimer === undefined) {
            m.hp = 0
            m.koTimer = 1.6
            g.bulletTime = 1.6
            g.shake = 16
            audio.frenzyStart()
            addText(g, m.x, m.y - m.r - 28, '👑 K.O.!', '#ffd93d', 34)
            continue
          }
          continue
        }
        burst(g, m.x, m.y, m.color)
        g.popped++
        g.score++
        persistStars(g.score)
        g.ultCharge = Math.min(100, (g.ultCharge || 0) + 8)
        g.monsters.splice(j, 1)
      }
      // did the giant pop finish the goal? then here comes the boss!
      const goal = goalOf(g)
      const hasBoss = g.monsters.some((mm) => mm.boss >= 0)
      if (g.mode !== 'zen' && g.popped >= goal && !g.bossSpawned && !hasBoss) spawnBoss()
      syncHud()
    }

    /* 👾 make a new silly friend at the top of the sky!
       Which friend? A weighted pick from every enemy whose "fromLevel"
       has arrived — so new pals join the party gradually, level by level. */
    const spawnMonster = (L: LevelConfig) => {
      const [rMin, rMax] = getModeConfig(g.mode).monsterRadius // grown-ups get tinier targets!
      const types = (Object.keys(ENEMIES) as EnemyType[]).filter((k) => {
        const from = ENEMIES[k].fromLevel
        if (g.mode === 'endless') {
          return (g.endlessWave || 1) * 3 >= from
        }
        return g.level >= from
      })
      let total = 0
      for (const k of types) total += ENEMIES[k].weight
      let roll = Math.random() * total
      let type: EnemyType = types[0]
      for (const k of types) {
        roll -= ENEMIES[k].weight
        if (roll <= 0) {
          type = k
          break
        }
      }
      const cfg = ENEMIES[type]
      const r = rand(rMin, rMax) * cfg.sizeMul
      // never appear right on top of the player — keep a friendly gap!
      let baseX = g.w / 2
      for (let tries = 0; tries < 8; tries++) {
        baseX = rand(r + 12, g.w - r - 12)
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
        wobSpeed: rand(1.5, 3),
        drift: L.drift * rand(0.6, 1.2),
        speedMul: cfg.speedMul * rand(0.9, 1.1),
        blink: rand(1, 3),
        vx:
          cfg.move === 'bounce'
            ? rand(70, 120) * (Math.random() < 0.5 ? -1 : 1) // bounces off the walls!
            : rand(45, 75) * (Math.random() < 0.5 ? -1 : 1), // gentle cloud drift
        alpha: 1,
        hitFlash: 0,
        spin: rand(0, Math.PI * 2),
        settled: false,
        targetY: 0,
        shootT: rand(2.5, 6.0),
      })
      // first time this friend ever appears? roll out the welcome banner!
      if (!g.seen[type]) {
        g.seen[type] = true
        g.introQueue.push({ name: cfg.name, emoji: cfg.emoji, hint: cfg.hint })
        showNextIntro()
      }
    }

    /* 👑 HERE COMES THE BOSS! One big friendly pal guards the end of every
       level (Giant Jelly → Big Bouncy Bunny → King Blobby). It glides side
       to side, can never reach the ground, and pops into fireworks when
       all of its little health stars are booped away! */
    const spawnBoss = () => {
      const bIdx = g.mode === 'endless' ? Math.max(0, Math.floor(((g.endlessWave || 1) / 5) - 1)) % BOSSES.length : Math.floor(g.level / 10)
      const b = BOSSES[Math.min(BOSSES.length - 1, bIdx)]
      const r = clamp(g.w * 0.075, 38, 56) * (g.mode === 'adults' ? 0.85 : 1)
      const hp = bossHpOf(g, b)
      const lvlColors = getLevelColors(g.mode === 'endless' ? (g.endlessWave || 1) * 3 : g.level)
      g.monsters.push({
        id: g.nextMonsterId++,
        x: g.w / 2,
        y: -r - 20,
        baseX: g.w / 2,
        r,
        color: lvlColors.bossColor || b.color,
        type: 'blobby', // bosses are drawn by drawBoss(), type is unused
        move: 'straight',
        boss: bIdx,
        hp,
        maxHp: hp,
        wob: 0,
        wobSpeed: 1.5,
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
      g.introQueue.push({ name: b.name, emoji: b.emoji, hint: 'boop it until every star is gone!', boss: true })
      showNextIntro()
      addText(g, g.w / 2, g.h * 0.38, g.mode === 'endless' ? '⚡ ELITE BOSS WAVE!' : 'BOSS TIME!', '#f278ab', 30)
      syncHud()
    }

    /* ════════ THE HEARTBEAT: runs ~60 times per second ════════ */
    const update = (dt: number) => {
      g.time += dt
      // 🐌 Slow Motion: enemy-time crawls at half speed while the glow is on!
      g.et += dt * (g.active?.type === 'slow' ? 0.5 : 1)
      // pal mood timers tick even behind menus (so the cheer keeps dancing!)
      if (g.player.surprised > 0) g.player.surprised -= dt
      if (g.player.cheer > 0) g.player.cheer -= dt
      g.player.blink -= dt
      if (g.player.blink < -0.15) g.player.blink = rand(2, 4.5)
      // clouds drift in every state (even behind the menus — so cozy)
      for (const c of g.clouds) {
        c.x -= c.v * dt
        if (c.x < -120) {
          c.x = g.w + 120
          c.y = rand(30, g.h * 0.35)
        }
      }
      updateParticles(g, g.state === 'paused' ? 0 : dt)
      if (g.state !== 'playing') return

      /* ⚡ FRENZY BUBBLE RUSH DURATION & RAINBOW TRAIL */
      if (g.frenzyActive) {
        g.frenzyTimer -= dt
        g.frenzyMeter = Math.max(0, (g.frenzyTimer / 6) * 100)
        // Spawn energetic rainbow sparkles around the player
        if (Math.random() < 0.65) {
          g.parts.push({
            x: g.player.x + rand(-35, 35),
            y: g.h - 96 + rand(-20, 20),
            vx: rand(-60, 60),
            vy: rand(-90, -20),
            life: rand(0.3, 0.6),
            maxLife: 0.6,
            color: pick(COLORS.confetti),
            size: rand(3, 6),
            rot: 0,
            vr: rand(-6, 6),
            kind: 'sparkle',
          })
        }
        if (g.frenzyTimer <= 0) {
          g.frenzyActive = false
          g.frenzyMeter = 0
          addText(g, g.player.x, g.h - 140, 'Rush Finished!', '#38bdf8', 18)
          syncHud()
        }
      } else {
        // Slow gentle meter decay if player is idle for too long
        if (g.frenzyMeter > 0) {
          g.frenzyMeter = Math.max(0, g.frenzyMeter - dt * 4.5)
        }
      }

      // ⚡ Adrenaline screen shake & dash timer decay
      if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 32)
      if (g.dashCooldown > 0) g.dashCooldown = Math.max(0, g.dashCooldown - dt)
      if (g.dashInvuln > 0) g.dashInvuln = Math.max(0, g.dashInvuln - dt)
      if (g.laserTimer > 0) g.laserTimer = Math.max(0, g.laserTimer - dt)
      if (g.tsunamiActive > 0) g.tsunamiActive = Math.max(0, g.tsunamiActive - dt)

      // ⏱️ Time-Attack Rush Multiplier decay
      if (g.decayTimer > 0) {
        g.decayTimer -= dt
        if (g.decayTimer <= 0) {
          g.decayTimer = 0
        }
      } else if (g.decayMultiplier > 1.0) {
        g.decayMultiplier = Math.max(1.0, g.decayMultiplier - dt * 0.75)
      }

      // 🚨 Climax music tempo escalation (boss low HP or 1 heart or frenzy)
      const bossEnemy = g.monsters.find((m) => m.boss >= 0)
      const bossCritical = bossEnemy && bossEnemy.hp / bossEnemy.maxHp <= 0.35
      const dangerHearts = g.hearts === 1
      audio.setClimax(Boolean(bossCritical || dangerHearts || g.frenzyActive))
      audio.setBossMode(Boolean(bossEnemy))

      showNextIntro() // any "Meet a new friend!" pop-ups waiting their turn?

      /* ── player movement & grown-ups bank-shot aiming ── */
      const p = g.player
      if (p.aimAngle === undefined) p.aimAngle = 0

      // 🚀 Standard responsive movement for all modes (arrows completely removed)
      let vx = 0
      const speedBonus = (g.mode === 'endless' && g.perks?.includes('recoil')) ? 1.22 : (g.mode === 'adults' ? 1.15 : 1)
      if (keys.left) vx -= PLAYER.speed * speedBonus
      if (keys.right) vx += PLAYER.speed * speedBonus
      if (g.dragging && g.targetX !== null) {
        vx = clamp((g.targetX - p.x) * 10, -PLAYER.speed * 1.4 * (speedBonus > 1 ? 1.15 : 1), PLAYER.speed * 1.4 * (speedBonus > 1 ? 1.15 : 1))
      }
      p.x = clamp(p.x + vx * dt, 40, g.w - 40)
      const lean = clamp(vx / PLAYER.speed, -1, 1) * 0.22
      p.tilt += (lean - p.tilt) * Math.min(1, dt * 10)
      if (g.mode === 'adults' || g.mode === 'endless' || g.mode === 'boss_rush' || g.mode === 'daily') {
        const targetAim = clamp(p.tilt * 1.4, -0.42, 0.42)
        p.aimAngle += (targetAim - p.aimAngle) * Math.min(1, dt * 8)
      } else {
        p.aimAngle = 0
      }
      p.cool -= dt
      if (keys.shoot) shootNow()

      /* ── spawning: slow at first, gently speeding up ── */
      const palY = g.h - 96
      const worldGimmick = getWorldForGame(g).gimmickType
      const endlessWaveNum = g.endlessWave || 1
      const L: LevelConfig = g.mode === 'endless'
        ? {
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
            bossIndex: endlessWaveNum % 5 === 0 ? ((Math.floor(endlessWaveNum / 5) - 1) % BOSSES.length) : -1,
          }
        : g.mode === 'boss_rush'
        ? generateBossRushLevel(g.level)
        : g.mode === 'daily'
        ? generateDailyLevel(getTodayDateStr())
        : g.mode === 'zen'
        ? levelsOf('kids')[0]
        : levelsOf(g.mode)[g.level]
      const goal = goalOf(g)
      const progress = Math.min(1, g.popped / goal)
      g.spawnT -= dt
      // once the goal is reached the boss arrives — regular friends take a break
      if (g.spawnT <= 0 && g.monsters.length < L.maxOnScreen && g.popped < goal) {
        spawnMonster(L)
        const gap = lerp(L.spawnEvery, L.spawnEveryMin, progress) * (g.turbo ? 0.12 : 1) * rand(0.75, 1.25)
        g.spawnT = gap
      }

      // ⚡ Endless Mode: Check wave completion on non-boss waves
      if (g.mode === 'endless' && ((g.endlessWave || 1) % 5 !== 0) && g.popped >= goal && g.monsters.length === 0) {
        triggerPerkDraft()
        return
      }

      /* ── 🎁 gift power-ups drift down every little while ──
         Level 1 gets them MORE often, so little kids feel helped! */
      g.puSpawnT -= dt
      // 🧒 Kids Mode Dynamic Pity Spawner: drops assistance if hearts <= 2
      const pityTrigger = g.mode === 'kids' && g.hearts <= 2 && g.powerups.length === 0
      if ((g.puSpawnT <= 0 || pityTrigger) && g.powerups.length < 2) {
        spawnPowerUp()
        const range = g.level === 0 ? PU.everyLevel1 : PU.every
        g.puSpawnT = rand(range[0], range[1]) * (g.turbo ? 0.25 : 1)
      }

      /* ── enemy friends floating down — each with their own silly move! ──
         🐌 during Slow Motion everything in here runs at HALF speed! */
      const slowF = g.active?.type === 'slow' ? 0.5 : 1
      const fall = lerp(L.fallSpeed, L.fallSpeedMax, progress)
      for (let i = g.monsters.length - 1; i >= 0; i--) {
        const m = g.monsters[i]
        m.wob += m.wobSpeed * dt * slowF
        m.blink -= dt
        if (m.blink < -0.15) m.blink = rand(2, 4)
        if (m.hitFlash > 0) m.hitFlash -= dt

        /* 👑 bosses glide side to side near the top & can NEVER reach the
           ground — so they can never scare you. Just boop their stars away! */
        if (m.boss >= 0) {
          if (m.koTimer !== undefined && m.koTimer > 0) {
            m.koTimer -= dt
            m.hitFlash = 1.0
            if (Math.random() < 0.65) {
              g.parts.push({
                x: m.x + rand(-m.r * 1.1, m.r * 1.1),
                y: m.y + rand(-m.r * 1.1, m.r * 1.1),
                vx: rand(-120, 120),
                vy: rand(-120, 120),
                life: 0.45,
                maxLife: 0.45,
                color: pick(['#ffd93d', '#ff007f', '#38bdf8', '#a855f7', '#ffffff']),
                size: rand(4, 8),
                rot: rand(0, 6),
                vr: rand(-5, 5),
                kind: 'sparkle',
              })
            }
            g.shake = Math.max(g.shake, (1.6 - m.koTimer) * 12)
            if (m.koTimer <= 0) {
              m.koTimer = 0
              defeatBoss(i)
            }
            continue
          }

          if (!m.settled) {
            m.y += 90 * dt // floats down to its comfy hover spot first
            if (m.y >= m.targetY) {
              m.y = m.targetY
              m.settled = true
            }
          } else {
            const b = BOSSES[Math.min(BOSSES.length - 1, m.boss)]
            const phase = m.bossPhase ?? 1
            const phaseSpeedMul = phase === 3 ? 1.65 : phase === 2 ? 1.35 : 1.0
            const swingSpeed = b.swingSpeed * phaseSpeedMul
            m.y = m.targetY + Math.sin(g.et * swingSpeed * 1.4) * (12 + (phase - 1) * 4)
            m.x = g.w / 2 + Math.sin(g.et * swingSpeed) * g.w * b.swingAmp

            // Phase 3 Overdrive Flame Trail particles
            if (phase === 3 && Math.random() < 0.45) {
              g.parts.push({
                x: m.x + rand(-m.r * 0.6, m.r * 0.6),
                y: m.y + rand(-m.r * 0.4, m.r * 0.4),
                vx: rand(-30, 30),
                vy: rand(20, 80),
                life: 0.35,
                maxLife: 0.35,
                color: pick(['#ff0055', '#ff5500', '#ffd93d']),
                size: rand(3, 6),
                rot: 0,
                vr: 1,
                kind: 'sparkle',
              })
            }
          }
          continue
        }

        switch (m.move) {
          case 'straight': // Blobby: floats slowly straight down
            m.y += fall * m.speedMul * slowF * dt
            break
          case 'zigzag': // Zigzag Zoe: gentle side-to-side wiggles
            m.y += fall * m.speedMul * slowF * dt
            m.x = clamp(m.baseX + Math.sin(m.wob) * m.drift, m.r, g.w - m.r)
            break
          case 'bounce': {
            // Bouncy Bob: bounces off the screen edges while slowly sinking
            m.y += fall * m.speedMul * slowF * dt
            m.x += m.vx * dt * slowF
            if (m.x < m.r) {
              m.x = m.r
              m.vx = Math.abs(m.vx)
            }
            if (m.x > g.w - m.r) {
              m.x = g.w - m.r
              m.vx = -Math.abs(m.vx)
            }
            break
          }
          case 'spin': // Spinny Spike: twirls & drifts down a bit faster
            m.y += fall * m.speedMul * slowF * dt
            m.x = clamp(m.baseX + Math.sin(m.wob) * m.drift * 0.5, m.r, g.w - m.r)
            m.spin += dt * 4.5 * slowF
            break
          case 'drift': // Sleepy Cloud: drifts across the whole sky (wraps around)
            m.y += fall * m.speedMul * slowF * dt
            m.x += m.vx * dt * slowF
            if (m.x < -m.r) m.x = g.w + m.r
            if (m.x > g.w + m.r) m.x = -m.r
            break
          case 'fade': // Sneaky Ghosty: peek-a-boo! fades in & out
            m.y += fall * m.speedMul * slowF * dt
            m.x = clamp(m.baseX + Math.sin(m.wob) * m.drift * 0.6, m.r, g.w - m.r)
            m.alpha = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(g.et * 1.7 + m.wob))
            break
          case 'puffer': // Prickly Puffer: slows down as it gets closer
            m.y += fall * m.speedMul * slowF * dt
            m.x = clamp(m.baseX + Math.sin(m.wob) * m.drift * 0.4, m.r, g.w - m.r)
            break
          case 'trail': // Gummy Glider: descends leaving honey drifts
            m.y += fall * m.speedMul * slowF * dt
            m.x = clamp(m.baseX + Math.sin(m.wob * 0.8) * m.drift * 0.7, m.r, g.w - m.r)
            break
          case 'dive': { // Darting Dragonfly: hovers then telegraphs and dives toward player X!
            const divePhase = Math.sin(m.wob * 2.6)
            if (divePhase > 0.35 && m.y > 60 && m.y < palY - 40) {
              const toPlayerX = p.x - m.x
              m.x += clamp(toPlayerX * 3.5 * dt, -260 * dt, 260 * dt)
              m.y += fall * m.speedMul * slowF * dt * 2.3
              if (Math.random() < 0.35) {
                g.parts.push({
                  x: m.x + rand(-6, 6),
                  y: m.y - m.r,
                  vx: rand(-20, 20),
                  vy: -rand(30, 80),
                  life: 0.2,
                  maxLife: 0.2,
                  color: '#fb7185',
                  size: rand(2, 4),
                  rot: 0,
                  vr: 1,
                  kind: 'sparkle',
                })
              }
            } else {
              m.y += fall * m.speedMul * slowF * dt * 0.75
              m.x = clamp(m.baseX + Math.cos(m.wob) * m.drift, m.r, g.w - m.r)
            }
            break
          }
          case 'armored': // Armored Armadillo: heavy downward roll
            m.y += fall * m.speedMul * slowF * dt
            m.x = clamp(m.baseX + Math.sin(m.wob * 0.5) * m.drift * 0.3, m.r, g.w - m.r)
            break
          case 'mitosis': // Mitosis Mite: quick jittery drift
            m.y += fall * m.speedMul * slowF * dt
            m.x = clamp(m.baseX + Math.sin(m.wob * 1.5) * m.drift * 0.9, m.r, g.w - m.r)
            break
          case 'teleport': // Chrono Cosmo: quantum hops sideways
            m.y += fall * m.speedMul * slowF * dt
            m.x = clamp(m.baseX + Math.sin(Math.floor(g.et * 1.2)) * (g.w * 0.25), m.r, g.w - m.r)
            break
        }

        // 🌍 World Physics Gimmicks on regular enemies
        if (worldGimmick === 'updraft' || worldGimmick === 'buoyancy') {
          m.y -= fall * 0.12 * slowF * dt
        } else if (worldGimmick === 'crosswind') {
          m.x = clamp(m.x + Math.sin(g.time * 1.4) * 32 * dt, m.r, g.w - m.r)
        } else if (worldGimmick === 'conveyor') {
          m.x = clamp(m.x + (m.id % 2 === 0 ? 18 : -18) * dt, m.r, g.w - m.r)
        }

        // ⚡ Near-miss check for aggressive diving enemies
        if (m.move === 'dive' && !m.nearMissed && m.y > palY - 80 && m.y < palY + 20) {
          const mdx = p.x - m.x
          const mdy = palY - 14 - m.y
          const mdistSq = mdx * mdx + mdy * mdy
          if (mdistSq >= 38 * 38 && mdistSq < 78 * 78) {
            m.nearMissed = true
            g.bulletTime = (g.mode === 'endless' && g.perks?.includes('matrix')) ? 0.75 : 0.35
            g.shake = 6
            g.frenzyMeter = Math.min(100, g.frenzyMeter + 20)
            audio.nearMiss()
            haptics.nearMiss()
            addText(g, p.x, palY - 45, '⚡ DIVE DODGE! +20% RUSH', '#f59e0b', 20)

            if (g.mode === 'endless' && g.perks?.includes('grazing')) {
              for (let sIdx = g.enemyStars.length - 1; sIdx >= 0; sIdx--) {
                const star = g.enemyStars[sIdx]
                const sdist = Math.hypot(star.x - p.x, star.y - palY)
                if (sdist < 180) {
                  burst(g, star.x, star.y, '#38bdf8')
                  g.enemyStars.splice(sIdx, 1)
                }
              }
              addText(g, p.x, palY - 68, '⚡ EMP SHOCKWAVE!', '#38bdf8', 20)
            }
          }
        }

        if (m.y - m.r > g.h - 14) {
          g.monsters.splice(i, 1)
          if (g.shield) {
            // 🫧 the Bubble Shield pops with a happy sound & saves the heart!
            g.shield = false
            audio.shieldPop()
            haptics.hurt()
            addText(g, clamp(m.x, 60, g.w - 60), g.h - 140, 'Shield saved you!', '#3fa8d8', 20)
            for (let k = 0; k < 10; k++) {
              g.parts.push({
                x: g.player.x, y: g.h - 120,
                vx: rand(-150, 150), vy: rand(-180, -20),
                life: rand(0.4, 0.8), maxLife: 0.8,
                color: pick(['#bfe9ff', '#ffffff', '#8fd8ff']),
                size: rand(3, 5), rot: 0, vr: rand(-5, 5), kind: 'sparkle',
              })
            }
            syncHud()
          } else {
            loseHeart(m)
          }
          if (g.state !== 'playing') return
        }
      }

      /* 🌟 ENEMY STAR ATTACKS: Controlled, capped & smooth */
      const hasBoss = g.monsters.some((m) => m.boss >= 0)
      const maxStarsAllowed = hasBoss ? 6 : (g.mode === 'kids' ? 2 : 4)
      if (g.enemyStars.length < maxStarsAllowed) {
        for (const m of g.monsters) {
          if (m.y < 40 || m.y > g.h - 160) continue
          if (m.koTimer !== undefined && m.koTimer > 0) continue // KO sequence: boss ceases firing
          if (m.shootT === undefined) m.shootT = rand(3.0, 7.0)
          m.shootT -= dt * slowF
          if (m.shootT <= 0 && g.enemyStars.length < maxStarsAllowed) {
            const isBoss = m.boss >= 0
            const phase = isBoss ? (m.bossPhase ?? 1) : 1
            m.shootT = isBoss
              ? phase === 3
                ? rand(1.5, 2.4)
                : phase === 2
                ? rand(1.9, 3.0)
                : rand(2.4, 4.0)
              : g.mode === 'adults'
              ? rand(4.0, 7.5)
              : rand(6.5, 11.0)

            const dxToPlayer = p.x - m.x
            const aimFactor = clamp(dxToPlayer * 0.35, -60, 60)
            const starVy = rand(140, 200)

            // Phase 1: 1 star. Phase 2: dual spread. Phase 3: 3-star fan burst!
            const spreads = isBoss
              ? phase === 3
                ? [-34, 0, 34]
                : phase === 2
                ? [-20, 20]
                : [0]
              : [0]

            for (const sp of spreads) {
              if (g.enemyStars.length >= maxStarsAllowed) break
              g.enemyStars.push({
                x: m.x,
                y: m.y + m.r + 4,
                vx: aimFactor + sp,
                vy: starVy,
                rot: rand(0, Math.PI * 2),
                vr: rand(2.5, 5.0) * (Math.random() < 0.5 ? -1 : 1),
                color: isBoss ? (phase === 3 ? '#ff0055' : phase === 2 ? '#f97316' : '#f43f5e') : '#fb7185',
              })
            }
          }
        }
      }

      /* 👻 GHOST RIVAL ASYNCHRONOUS RACER SIMULATION */
      if (g.ghostRival && g.ghostRival.active && g.state === 'playing') {
        const gr = g.ghostRival
        gr.wob += dt * 3
        if (g.monsters.length > 0) {
          const targetM = g.monsters[Math.floor((g.time * 0.8) % g.monsters.length)]
          if (targetM) gr.targetX = targetM.x
        } else {
          gr.targetX = g.w / 2 + Math.sin(g.time * 1.5) * (g.w * 0.35)
        }
        gr.x += (gr.targetX - gr.x) * Math.min(1, dt * 4.5)
        gr.y = (g.h - 96) + Math.sin(gr.wob) * 8

        // Trail points
        gr.trail.unshift({ x: gr.x, y: gr.y, alpha: 0.6 })
        if (gr.trail.length > 10) gr.trail.pop()
        for (const pt of gr.trail) pt.alpha *= 0.88

        // Cosmetic Ghost bubble pops
        gr.shootTimer -= dt
        if (gr.shootTimer <= 0) {
          gr.shootTimer = rand(0.6, 1.4)
          g.parts.push({
            x: gr.x,
            y: gr.y - 18,
            vx: rand(-12, 12),
            vy: -220,
            life: 0.7,
            maxLife: 0.7,
            color: 'rgba(56, 189, 248, 0.45)',
            size: 13,
            rot: 0,
            vr: 0,
            kind: 'sparkle',
          })
        }

        // Check victory over rival
        if (!gr.defeated && g.score >= gr.score) {
          gr.defeated = true
          g.score += 100
          persistStars(g.score)
          audio.win()
          haptics.celebrate()
          g.shake = 18
          fireworks(g)
          addText(g, g.w / 2, g.h * 0.38, '🏆 RIVAL DEFEATED! +100⭐', '#ffd93d', 30)
          addText(g, g.w / 2, g.h * 0.45, `You conquered ${gr.name}!`, '#38bdf8', 22)
        }
      }

      /* 🌟 ENEMY STARS MOVEMENT & PLAYER DAMAGE */
      for (let i = g.enemyStars.length - 1; i >= 0; i--) {
        const es = g.enemyStars[i]
        es.y += es.vy * slowF * dt
        es.x += es.vx * slowF * dt
        es.rot += es.vr * dt

        // Check collision with player character
        const dx = p.x - es.x
        const dy = (palY - 14) - es.y
        const distSq = dx * dx + dy * dy

        if (distSq < 36 * 36) {
          if (g.dashInvuln > 0) {
            // Dodged through projectile with Phase Dash!
            g.enemyStars.splice(i, 1)
            audio.nearMiss()
            haptics.nearMiss()
            addText(g, p.x, palY - 45, '💨 DODGED!', '#38bdf8', 20)
            continue
          }
          g.enemyStars.splice(i, 1)
          g.shake = 16
          if (g.shield) {
            g.shield = false
            audio.shieldPop()
            haptics.hurt()
            addText(g, p.x, g.h - 140, 'Shield saved you!', '#38bdf8', 20)
          } else {
            g.hearts--
            g.streak = 0
            g.decayMultiplier = 1.0
            g.decayTimer = 0
            if (!g.frenzyActive) g.frenzyMeter = Math.max(0, g.frenzyMeter - 25)
            g.player.surprised = 1.0
            setHurtKey((k) => (k + 1) % 1000)
            audio.oops()
            haptics.hurt()
            addText(g, p.x, g.h - 150, 'Ouch! 💔', '#f43f5e', 22)
            if (g.hearts <= 0) {
              if (g.mode === 'kids') {
                g.hearts = MODES.kids.hearts
                audio.giantPop()
                addText(g, g.w / 2, g.h * 0.5, '🫧 BUBBLE RESCUE! 🌟', '#ffd93d', 26)
              } else {
                if (g.mode === 'endless') {
                  try {
                    const updatedSave = recordEndlessRun(g.score, g.endlessWave || 1)
                    setSaveData(updatedSave)
                  } catch {}
                }
                g.state = 'over'
                setUi('over')
                audio.stopMusic()
                audio.gameOverJingle()
              }
            }
          }
          syncHud()
          continue
        }

        // ⚡ Near-Miss Danger Zone & Slow-Mo Bullet Time
        if (!es.nearMissed && distSq >= 36 * 36 && distSq < 72 * 72 && !g.dashInvuln) {
          es.nearMissed = true
          g.bulletTime = (g.mode === 'endless' && g.perks?.includes('matrix')) ? 0.75 : 0.35
          g.shake = 5
          g.frenzyMeter = Math.min(100, g.frenzyMeter + 20)
          audio.nearMiss()
          haptics.nearMiss()
          addText(g, p.x, palY - 45, '⚡ NEAR MISS! +20% RUSH', '#f59e0b', 20)

          if (g.mode === 'endless' && g.perks?.includes('grazing')) {
            for (let sIdx = g.enemyStars.length - 1; sIdx >= 0; sIdx--) {
              const star = g.enemyStars[sIdx]
              const sdist = Math.hypot(star.x - p.x, star.y - palY)
              if (sdist < 180) {
                burst(g, star.x, star.y, '#38bdf8')
                g.enemyStars.splice(sIdx, 1)
              }
            }
            addText(g, p.x, palY - 68, '⚡ EMP SHOCKWAVE!', '#38bdf8', 20)
          }
          for (let k = 0; k < 5; k++) {
            g.parts.push({
              x: es.x,
              y: es.y,
              vx: rand(-60, 60),
              vy: rand(-60, 60),
              life: 0.32,
              maxLife: 0.32,
              color: '#38bdf8',
              size: rand(3, 5),
              rot: 0,
              vr: 2,
              kind: 'sparkle',
            })
          }
        }

        // Clean removal
        if (es.y > g.h + 20 || es.x < -30 || es.x > g.w + 30) {
          g.enemyStars.splice(i, 1)
        }
      }

      /* ── bubbles flying up & popping monsters ── */
      for (let i = g.shots.length - 1; i >= 0; i--) {
        const s = g.shots[i]
        if (worldGimmick === 'ice_bounce' && !s.bounces && Math.abs(s.vx ?? 0) > 10) {
          s.bounces = 1
        }
        if (worldGimmick === 'crosswind') {
          s.vx = (s.vx ?? 0) + Math.sin(g.time * 1.6) * 45 * dt
        } else if (worldGimmick === 'gravity_well') {
          s.vx = (s.vx ?? 0) + (g.w / 2 - s.x) * 0.35 * dt
        }
        s.y += s.vy * dt
        s.x += (s.vx ?? 0) * dt

        // 🤖 Wall Bounce: reflects off left and right canvas edges
        if (s.bounces && s.bounces > 0) {
          if (s.x < s.r && (s.vx ?? 0) < 0) {
            s.x = s.r
            s.vx = -s.vx!
            s.bounces--
            bouncedShots.add(s)
            g.parts.push({
              x: s.x, y: s.y, vx: rand(20, 60), vy: rand(-30, 30),
              life: 0.3, maxLife: 0.3, color: '#ffd93d', size: 6, rot: 0, vr: 0, kind: 'sparkle'
            })
          } else if (s.x > g.w - s.r && (s.vx ?? 0) > 0) {
            s.x = g.w - s.r
            s.vx = -s.vx!
            s.bounces--
            bouncedShots.add(s)
            g.parts.push({
              x: s.x, y: s.y, vx: rand(-60, -20), vy: rand(-30, 30),
              life: 0.3, maxLife: 0.3, color: '#ffd93d', size: 6, rot: 0, vr: 0, kind: 'sparkle'
            })
          }
        }

        // 🌟 Record shot trail points
        if (!s.trail) s.trail = []
        s.trail.unshift({ x: s.x, y: s.y, alpha: 1.0 })
        if (s.trail.length > 8) s.trail.pop()
        for (const pt of s.trail) pt.alpha *= 0.88

        // Custom Star Bazaar VFX handling
        if (g.vfx === 'stardust' && Math.random() < 0.35) {
          g.parts.push({
            x: s.x + rand(-4, 4), y: s.y + rand(4, 12), vx: rand(-20, 20), vy: rand(20, 50),
            life: 0.32, maxLife: 0.32, color: '#ffd93d', size: rand(2.5, 4.5), rot: 0, vr: rand(-4, 4),
            kind: 'sparkle'
          })
        } else if (g.vfx === 'neon' && Math.random() < 0.4) {
          g.parts.push({
            x: s.x + rand(-3, 3), y: s.y + rand(2, 10), vx: rand(-30, 30), vy: rand(30, 70),
            life: 0.25, maxLife: 0.25, color: '#00f2fe', size: 3, rot: 0, vr: 0,
            kind: 'sparkle'
          })
        } else if (g.vfx === 'rainbow' && Math.random() < 0.35) {
          g.parts.push({
            x: s.x + rand(-4, 4), y: s.y + rand(4, 12), vx: rand(-25, 25), vy: rand(20, 60),
            life: 0.3, maxLife: 0.3, color: pick(['#ff007f', '#ffd93d', '#38bdf8', '#a855f7']), size: 3.5, rot: 0, vr: 0,
            kind: 'confetti'
          })
        } else if (g.vfx === 'music' && Math.random() < 0.25) {
          g.parts.push({
            x: s.x, y: s.y, vx: rand(-20, 20), vy: rand(10, 40),
            life: 0.4, maxLife: 0.4, color: '#ec4899', size: 14, rot: 0, vr: 0,
            kind: 'text', text: '♪'
          })
        } else if (g.vfx === 'galaxy' && Math.random() < 0.3) {
          g.parts.push({
            x: s.x, y: s.y, vx: rand(-15, 15), vy: rand(15, 35),
            life: 0.35, maxLife: 0.35, color: '#c084fc', size: 3, rot: 0, vr: 0,
            kind: 'sparkle'
          })
        }
 // rainbow fans fly at a slight angle!
        s.wob += dt * 6
        s.x += Math.sin(s.wob) * 9 * dt

        // 🧒 KIDS MODE ASSIST: Soft magnetic homing toward nearest enemy within 180px
        if (g.mode === 'kids' && !s.giant && g.monsters.length > 0) {
          let nearestM: Monster | null = null
          let minDistSq = 180 * 180
          for (const m of g.monsters) {
            if (m.y < s.y && m.y > 40) {
              const ddx = m.x - s.x
              const ddy = m.y - s.y
              const dsq = ddx * ddx + ddy * ddy
              if (dsq < minDistSq) {
                minDistSq = dsq
                nearestM = m
              }
            }
          }
          if (nearestM) {
            const pull = (nearestM.x - s.x) * 4.5 * dt
            s.x += pull
          }
        }
        if (s.y < -50 || s.y > g.h + 80 || s.x < -80 || s.x > g.w + 80) {
          g.shots.splice(i, 1)
          continue
        }

        /* 💥 the GIANT POP bubble — it bursts when it bumps into anything
              (or drifts near the top) and pops EVERY friend on screen! */
        if (s.giant) {
          let bump = s.y < g.h * 0.3
          for (const m of g.monsters) {
            const dx = s.x - m.x
            const dy = s.y - m.y
            const rr = m.r + s.r
            if (dx * dx + dy * dy < rr * rr) {
              bump = true
              break
            }
          }
          if (bump) {
            g.shots.splice(i, 1)
            giantBurst(s.x, s.y)
            if (g.state !== 'playing') return
          }
          continue
        }

        /* 🎁 bubbles can also pop gifts open… */
        let got = false
        for (let j = g.powerups.length - 1; j >= 0; j--) {
          const u = g.powerups[j]
          const dx = s.x - u.x
          const dy = s.y - u.y
          const rr = u.r + s.r
          if (dx * dx + dy * dy < rr * rr) {
            g.powerups.splice(j, 1)
            collectPowerUp(u.type, u.x, u.y)
            got = true
            break
          }
        }
        /* …and catch bonus stars! ⭐ */
        if (!got) {
          for (let j = g.starDrops.length - 1; j >= 0; j--) {
            const st = g.starDrops[j]
            const dx = s.x - st.x
            const dy = s.y - st.y
            const rr = 20 + s.r
            if (dx * dx + dy * dy < rr * rr) {
              g.starDrops.splice(j, 1)
              collectStar(st)
              got = true
              break
            }
          }
        }
        if (got) {
          g.shots.splice(i, 1)
          continue
        }
        for (let j = g.monsters.length - 1; j >= 0; j--) {
          const m = g.monsters[j]
          // Sneaky Ghosty plays peek-a-boo — bubbles fly right through when hidden!
          if (m.type === 'ghosty' && m.alpha < 0.55) continue
          const dx = s.x - m.x
          const dy = s.y - m.y
          // Kids Mode: +35% projectile forgiveness & wider hit zone
          const radiusTolerance = g.mode === 'kids' ? 1.35 : 1.05
          const rr = (m.r + s.r) * radiusTolerance
          if (dx * dx + dy * dy < rr * rr) {
            // Pierce check for Rocky / Panda (tracked by monster instance ID)
            if (s.pierce && s.pierce > 1) {
              if (!s.hitIds) s.hitIds = []
              if (s.hitIds.includes(m.id)) continue
              s.hitIds.push(m.id)
              s.pierce--
            } else {
              g.shots.splice(i, 1)
            }
            m.hp--
            m.hitFlash = 0.25 // squishy boop reaction!
            if (m.boss >= 0) {
              /* 👑 booping the big boss! */
              audio.bossHit()
              haptics.bossHit()
              g.shake = 8
              g.hitStop = 0.05
              g.score++
              persistStars(g.score)
              g.ultCharge = Math.min(100, (g.ultCharge || 0) + 3)
              addText(g, m.x + rand(-20, 20), m.y - m.r * 0.4, pick(['Boing!', 'Boop!', 'Pop!']), '#f278ab', 20)
              addText(g, m.x + 28, m.y - m.r * 0.4 - 24, '+1⭐', '#e8a800', 14)

              // Check Phase Transition (Phase 1 > 66%, Phase 2 33-66%, Phase 3 < 33%)
              const prevPhase = m.bossPhase ?? 1
              const hpRatio = m.hp / m.maxHp
              const newPhase = hpRatio <= 0.33 ? 3 : hpRatio <= 0.66 ? 2 : 1
              if (newPhase > prevPhase && m.hp > 0) {
                m.bossPhase = newPhase
                g.shake = 16
                g.bulletTime = 0.4
                if (!prefersReducedMotion()) g.hitStop = 0.05
                audio.powerUp()
                haptics.bossPhase()
                void nativeHaptic('medium')
                for (let k = 0; k < 3; k++) {
                  g.parts.push({
                    x: m.x,
                    y: m.y,
                    vx: 0,
                    vy: 0,
                    life: 0.55,
                    maxLife: 0.55,
                    color: newPhase === 3 ? '#ff0055' : '#f59e0b',
                    size: m.r * (1 + k * 0.45),
                    rot: 0,
                    vr: 0,
                    kind: 'ring',
                  })
                }
                if (newPhase === 2) {
                  addText(g, m.x, m.y - m.r - 26, '⚡ PHASE 2: FURY!', '#f59e0b', 26)
                } else if (newPhase === 3) {
                  addText(g, m.x, m.y - m.r - 26, '🔥 FINAL PHASE: OVERDRIVE!', '#ff0055', 28)
                }
              }

              if (m.hp <= 0 && m.koTimer === undefined) {
                // 🎬 Trigger Cinematic K.O. Finisher Sequence!
                m.hp = 0
                m.koTimer = 1.6 // 1.6s cinematic slow-mo finisher
                g.bulletTime = 1.6
                g.shake = 12
                audio.frenzyStart()
                haptics.ultimate()
                addText(g, m.x, m.y - m.r - 30, '👑 K.O.!', '#ffd93d', 34)
              }
            } else if (m.hp <= 0) {
              // popped! confetti party! 🎉
              g.monsters.splice(j, 1)
              burst(g, m.x, m.y, m.color) // confetti + sparkles!
              g.popped++
              g.score++
              persistStars(g.score)
              audio.popFor(g.character, g.streak) // your pal's harmonic pentatonic pop!
              haptics.pop()
              void nativeHaptic('light')

              if (bouncedShots.has(s)) tryUnlockAch('bank_shot_ace')
              if (g.vfx === 'candy') tryUnlockAch('candy_popper')
              if (g.mode === 'zen') {
                zenPops++
                if (zenPops >= 50) tryUnlockAch('zen_master')
              }

              // 🌊⚡ Elemental Combos & Chain Reactions
              if (s.kind === 'star' || s.kind === 'rainbow' || m.type === 'mitosis' || m.type === 'puffer') {
                for (let k = g.monsters.length - 1; k >= 0; k--) {
                  const other = g.monsters[k]
                  if (other.boss >= 0) continue
                  const cdx = other.x - m.x
                  const cdy = other.y - m.y
                  if (cdx * cdx + cdy * cdy < 70 * 70) {
                    other.hp--
                    other.hitFlash = 0.3
                    if (other.hp <= 0) {
                      g.monsters.splice(k, 1)
                      burst(g, other.x, other.y, other.color)
                      g.popped++
                      g.score++
                      addText(g, other.x, other.y - 10, '⚡ COMBO!', '#38bdf8', 15)
                    }
                  }
                }
              }

              // ⏱️ Adrenaline Decaying Rush Multiplier
              const maxMul = (g.mode === 'endless' && g.perks?.includes('adrenaline')) ? 5.0 : 3.5
              const dDuration = (g.mode === 'endless' && g.perks?.includes('adrenaline')) ? 3.8 : 2.6
              g.decayTimer = dDuration
              g.decayMultiplier = Math.min(maxMul, Number((g.decayMultiplier + 0.25).toFixed(2)))
              const bonusStars = Math.floor(g.decayMultiplier) - 1
              if (bonusStars > 0) {
                g.score += bonusStars
                persistStars(g.score)
                addText(g, m.x + 28, m.y - m.r * 0.4 - 24, `+${bonusStars}⭐ RUSH!`, '#f59e0b', 15)
              }

              // ⚡ Milestone 2 Endless Rogue-Lite Perk triggers
              if (g.mode === 'endless') {
                g.endlessPopsInWave = (g.endlessPopsInWave || 0) + 1
                g.shieldPopsCount = (g.shieldPopsCount || 0) + 1

                if (g.perks?.includes('shield') && g.shieldPopsCount >= 15) {
                  g.shieldPopsCount = 0
                  if (!g.shield) {
                    g.shield = true
                    audio.powerUp()
                    addText(g, g.player.x, g.h - 130, '🫧 KINETIC WARD READY!', '#38bdf8', 20)
                  }
                }

                if (g.perks?.includes('siphon') && g.endlessPopsInWave % 25 === 0) {
                  const maxH = getModeConfig(g.mode).hearts
                  if (g.hearts < maxH) {
                    g.hearts++
                    audio.powerUp()
                    addText(g, g.player.x, g.h - 130, '💖 HEART SIPHON!', '#f43f5e', 22)
                  }
                }

                if (g.perks?.includes('chain')) {
                  const targets = g.monsters.filter((om) => om !== m && om.y > 20 && om.y < g.h - 50)
                  if (targets.length > 0) {
                    const t = pick(targets)
                    t.hp--
                    t.hitFlash = 0.35
                    burst(g, t.x, t.y, '#a855f7')
                    addText(g, t.x, t.y - 12, '⚡ CHAIN!', '#c084fc', 16)
                  }
                }
              }

              // 🦠 Splitting Cluster Enemy (Mitosis Mite)
              if (m.type === 'mitosis' && m.r > 20) {
                for (const dir of [-1, 1]) {
                  g.monsters.push({
                    id: g.nextMonsterId++,
                    x: clamp(m.x + dir * 22, 30, g.w - 30),
                    y: m.y - 12,
                    baseX: m.x + dir * 28,
                    r: m.r * 0.65,
                    color: m.color,
                    type: 'mitosis',
                    move: 'bounce',
                    boss: -1,
                    hp: 1,
                    maxHp: 1,
                    wob: rand(0, Math.PI * 2),
                    wobSpeed: 6,
                    drift: 28,
                    speedMul: 1.35,
                    blink: 2,
                    vx: dir * rand(90, 160),
                    alpha: 1,
                    hitFlash: 0,
                    spin: 0,
                    settled: true,
                    targetY: 0,
                  })
                }
                addText(g, m.x, m.y - 20, '💥 SPLIT!', '#a855f7', 18)
              }

              // ⚡ Increment streak and Frenzy Meter
              g.streak++
              if (g.streak % 3 === 0 && g.streak >= 3) {
                const comboMsg = g.streak >= 9 ? `🔥 ${g.streak}x MEGA STREAK! 🔥` : g.streak >= 6 ? `⚡ ${g.streak}x SUPER STREAK! ⚡` : `⭐ ${g.streak}x COMBO! ⭐`
                addText(g, m.x, m.y - 30, comboMsg, '#ffd93d', 19)
              }

              if (!g.frenzyActive) {
                // Each pop grants +12% meter (+18% in kids mode)
                const gain = g.mode === 'kids' ? 18 : 13
                g.frenzyMeter = Math.min(100, g.frenzyMeter + gain)
                if (g.frenzyMeter >= 100) {
                  g.frenzyActive = true
                  g.frenzyTimer = 6.0 // 6 seconds of ecstasy!
                  fireworks(g)
                  audio.frenzyStart()
                  addText(g, g.w / 2, g.h * 0.42, '⚡ BUBBLE RUSH ACTIVATED! ⚡', '#ff007f', 28)
                  addText(g, g.w / 2, g.h * 0.42 + 32, '🌈 UNLIMITED RAINBOW SHOTS! 🌈', '#ffd93d', 20)
                }
              }

              // 💥 Pal Ultimate Gauge Charging
              const ultGain = g.mode === 'kids' ? 7.5 : 5.0
              const prevUlt = g.ultCharge || 0
              g.ultCharge = Math.min(100, prevUlt + ultGain)
              if (prevUlt < 100 && g.ultCharge >= 100) {
                audio.newFriend()
                g.shake = 8
                addText(g, g.player.x, g.h - 130, '💥 ULTIMATE READY! (E)', '#ffd93d', 22)
              }
              syncHud()
              // sometimes a happy little bonus star tumbles out! ⭐
              if (Math.random() < PU.starChance) {
                g.starDrops.push({ x: m.x, y: m.y, vx: rand(-50, 50), vy: -90, rot: rand(0, 6), vr: rand(-5, 5), alpha: 1 })
              }
              if (g.streak >= 10) tryUnlockAch('frenzy_10')
              // goal reached? time for the level's big friendly boss (or wave clear)!
              if (g.mode === 'endless') {
                if ((g.endlessWave || 1) % 5 === 0) {
                  if (g.popped >= goal && !g.bossSpawned) spawnBoss()
                } else {
                  if (g.popped >= goal && g.monsters.length === 0) {
                    triggerPerkDraft()
                  }
                }
              } else if (g.mode !== 'zen') {
                if (g.popped >= goal && !g.bossSpawned) spawnBoss()
              }
            } else {
              if (s.kind === 'water') {
                m.speedMul = Math.max(0.45, m.speedMul * 0.85)
              }
              // "tee-hee!" — Sleepy Cloud giggles & turns lighter after boop one
              audio.giggle()
              addText(g, m.x, m.y - m.r - 8, 'Tee-hee!', '#5f7d9c', 18)
            }
            break
          }
        }
        if (g.state !== 'playing') return
      }

      /* ── ⏳ the timed power-up counts down ── */
      if (g.active) {
        g.active.t -= dt
        if (g.active.t <= 0) {
          // the power gently says goodbye with a few sleepy sparkles
          for (let k = 0; k < 6; k++) {
            g.parts.push({
              x: g.player.x + rand(-30, 30), y: g.h - 110 + rand(-24, 24),
              vx: rand(-40, 40), vy: rand(-80, -20),
              life: rand(0.3, 0.6), maxLife: 0.6,
              color: '#fff8c9', size: rand(2, 4), rot: 0, vr: rand(-4, 4), kind: 'sparkle',
            })
          }
          g.active = null
          syncHud()
        }
      }

      /* ── 🎁⭐ gifts & bonus stars drift down — catch them! ── */
      const magnet = g.active?.type === 'magnet' || (g.mode === 'endless' && g.perks?.includes('magnet'))
      // palY defined above for enemy stars and powerups
      for (let i = g.powerups.length - 1; i >= 0; i--) {
        const u = g.powerups[i]
        if (magnet) {
          // ⭐ Star Magnet: gifts fly to you like happy little homing birds!
          const dx = p.x - u.x
          const dy = palY - 20 - u.y
          const d = Math.hypot(dx, dy) || 1
          u.x += (dx / d) * 300 * dt
          u.y += (dy / d) * 300 * dt
        } else {
          u.y += u.vy * dt
          u.x = u.baseX + Math.sin(g.time * 1.4 + u.phase) * 16
        }
        // touched by your pal? collect! (bubbles can pop gifts too — see above!)
        const dxp = p.x - u.x
        const dyp = palY - 10 - u.y
        if (dxp * dxp + dyp * dyp < 58 * 58) {
          g.powerups.splice(i, 1)
          collectPowerUp(u.type, u.x, u.y)
          continue
        }
        // missed? gifts fade away gently at the bottom — no penalty, ever 💛
        if (u.y > g.h - 46) {
          u.alpha -= dt * 1.6
          if (u.alpha <= 0) g.powerups.splice(i, 1)
        }
      }
      for (let i = g.starDrops.length - 1; i >= 0; i--) {
        const st = g.starDrops[i]
        if (magnet) {
          const dx = p.x - st.x
          const dy = palY - 10 - st.y
          const d = Math.hypot(dx, dy) || 1
          st.x += (dx / d) * 300 * dt
          st.y += (dy / d) * 300 * dt
        } else {
          st.vy += 240 * dt // stars tumble down with a tiny bit of gravity
          st.x += st.vx * dt
          st.y += st.vy * dt
          st.rot += st.vr * dt
        }
        const dxp = p.x - st.x
        const dyp = palY - 10 - st.y
        if (dxp * dxp + dyp * dyp < 46 * 46) {
          g.starDrops.splice(i, 1)
          collectStar(st)
          continue
        }
        if (st.y > g.h - 30) {
          st.alpha -= dt * 2
          if (st.alpha <= 0) g.starDrops.splice(i, 1)
        }
      }
      syncHud()
    }

    /* ── keyboard controls ── */
    let lastLeftTap = 0
    let lastRightTap = 0
    const gameKeys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Spacebar', 'Shift']
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return

      if (e.key === 'Escape') {
        if (modalStateRef.current.showHelp) {
          setShowHelp(false)
          return
        }
        if (modalStateRef.current.showRecover) {
          setShowRecover(false)
          return
        }
        if (g.state === 'bazaar') {
          closeBazaar()
          return
        }
        if (g.state === 'levelSelect' || g.state === 'modeSelect') {
          toMenu()
          return
        }
        if (g.state === 'charSelect') {
          backToModes()
          return
        }
        if (g.state === 'playing' || g.state === 'paused') {
          togglePause()
        }
        return
      }

      if (modalStateRef.current.showHelp || modalStateRef.current.showRecover) return

      if ((e.key === 'p' || e.key === 'P') && (g.state === 'playing' || g.state === 'paused')) {
        togglePause()
        return
      }

      if (g.state !== 'playing') return
      if (gameKeys.includes(e.key)) e.preventDefault() // stop the page from scrolling
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        const now = performance.now()
        if (now - lastLeftTap < 280) triggerDash(-1)
        lastLeftTap = now
        keys.left = true
      }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        const now = performance.now()
        if (now - lastRightTap < 280) triggerDash(1)
        lastRightTap = now
        keys.right = true
      }
      if (e.key === 'Shift') {
        triggerDash()
      }
      if (e.key === 'e' || e.key === 'E' || e.key === 'f' || e.key === 'F' || e.key === 'q' || e.key === 'Q') {
        triggerUltimate()
      }
      if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        keys.shoot = true
        audio.init()
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false
      if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.shoot = false
    }
    const onBlur = () => {
      keys.left = keys.right = keys.shoot = false // no stuck keys when tab loses focus
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)

    /* ── touch & mouse controls (pointer events cover both) ──
       drag = move the rocket · quick tap = shoot 🫧                */
    const rectPos = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      return { x: e.clientX - rect.left, y: e.clientY - rect.top }
    }
    const onPointerDown = (e: PointerEvent) => {
      audio.init()
      if (drag.active) return
      drag.active = true
      drag.id = e.pointerId
      const pos = rectPos(e)
      drag.startX = pos.x
      drag.t0 = performance.now()
      drag.moved = false
      canvas.setPointerCapture(e.pointerId)
      if (g.state === 'playing') {
        g.dragging = true
        g.targetX = pos.x
        g.targetY = pos.y
      }
    }
    const onPointerMove = (e: PointerEvent) => {
      if (!drag.active || e.pointerId !== drag.id) return
      const pos = rectPos(e)
      if (Math.abs(pos.x - drag.startX) > 12) drag.moved = true
      if (g.state === 'playing' && g.dragging) {
        g.targetX = pos.x
        g.targetY = pos.y
      }
    }
    const onPointerUp = (e: PointerEvent) => {
      if (!drag.active || e.pointerId !== drag.id) return
      drag.active = false
      g.dragging = false
      const quick = performance.now() - drag.t0 < 350
      if (g.state === 'playing' && !drag.moved && quick) {
        shootNow() // tap to shoot!
      }
    }
    const onPointerCancel = () => {
      drag.active = false
      g.dragging = false
    }
    const onContextMenu = (e: Event) => e.preventDefault()
    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerup', onPointerUp)
    canvas.addEventListener('pointercancel', onPointerCancel)
    canvas.addEventListener('contextmenu', onContextMenu)

    /* buttons in the overlays call these through the ref */
    const toggleMute = () => {
      audio.init()
      audio.setMuted(!audio.muted)
      setMuted(audio.muted)
      haptics.enabled = !audio.muted
      audio.click()
    }
    
    const openBazaar = () => {
      audio.init()
      audio.click()
      const save = loadLocalSave()
      setSaveData(save)
      g.state = 'bazaar'
      setUi('bazaar')
    }

    const closeBazaar = () => {
      audio.click()
      g.state = 'menu'
      setUi('menu')
    }

    const buyBooster = (bId: string, cost: number) => {
      audio.init()
      const save = loadLocalSave()
      if ((save.totalStars || 0) < cost) {
        audio.oops()
        return
      }
      if (save.activeBooster === bId) {
        // Toggle off / cancel booster
        save.activeBooster = null
        save.totalStars += cost
        audio.pop()
      } else {
        // Refund previous booster if active
        if (save.activeBooster) {
          const prevB = BOOSTERS.find(b => b.id === save.activeBooster)
          if (prevB) save.totalStars += prevB.cost
        }
        save.totalStars -= cost
        save.activeBooster = bId
        audio.powerUp()
      }
      saveLocalProgress(save)
      setSaveData({ ...save })
      g.score = save.totalStars
      syncHud()
    }

    const toggleCosmetic = (cId: string, cost: number) => {
      audio.init()
      const save = loadLocalSave()
      if (!save.unlockedCosmetics) save.unlockedCosmetics = []

      if (save.unlockedCosmetics.includes(cId)) {
        // Already owned: equip or unequip
        audio.click()
        save.activeCosmetic = save.activeCosmetic === cId ? 'none' : cId
        g.cosmetic = save.activeCosmetic
      } else {
        // Needs purchase
        if ((save.totalStars || 0) < cost) {
          audio.oops()
          return
        }
        save.totalStars -= cost
        save.unlockedCosmetics.push(cId)
        save.activeCosmetic = cId
        g.cosmetic = cId
        audio.levelUp()
      }
      saveLocalProgress(save)
      setSaveData({ ...save })
      g.score = save.totalStars
      syncHud()
    }

    
    const pullGachapon = () => {
      audio.init()
      const save = loadLocalSave()
      const cost = 20
      if ((save.totalStars || 0) < cost) {
        audio.oops()
        return
      }
      save.totalStars -= cost
      if (!save.unlockedStickers) save.unlockedStickers = []
      // Roll a sticker (biased towards uncollected)
      const uncollected = STICKERS.filter(st => !save.unlockedStickers!.includes(st.id))
      const won = uncollected.length > 0 ? pick(uncollected) : pick(STICKERS)
      if (!save.unlockedStickers.includes(won.id)) {
        save.unlockedStickers.push(won.id)
      }
      audio.giantPop()
      audio.win()
      saveLocalProgress(save)
      setSaveData({ ...save })
      g.score = save.totalStars
      syncHud()
    }

    const toggleVFX = (vId: string, cost: number) => {
      audio.init()
      const save = loadLocalSave()
      if (!save.unlockedVFX) save.unlockedVFX = ['classic']
      if (save.unlockedVFX.includes(vId)) {
        audio.click()
        save.activeVFX = vId
      } else {
        if ((save.totalStars || 0) < cost) {
          audio.oops()
          return
        }
        save.totalStars -= cost
        save.unlockedVFX.push(vId)
        save.activeVFX = vId
        audio.levelUp()
      }
      saveLocalProgress(save)
      setSaveData({ ...save })
      g.score = save.totalStars
      syncHud()
    }

    const buySecretPal = (pId: CharacterId, cost: number) => {
      audio.init()
      const save = loadLocalSave()
      if (!save.unlockedCharacters) save.unlockedCharacters = ['rocky']
      if (save.unlockedCharacters.includes(pId)) {
        audio.click()
        selectCharacter(pId)
        return
      }
      if ((save.totalStars || 0) < cost) {
        audio.oops()
        return
      }
      save.totalStars -= cost
      save.unlockedCharacters.push(pId)
      saveLocalProgress(save)
      setSaveData({ ...save })
      selectCharacter(pId)
      audio.levelUp()
      g.score = save.totalStars
      syncHud()
    }

    const applyRecoveredSave = (data: SavedGameData) => {
      const m: Mode = data.mode === 'adults' || data.mode === 'endless' ? data.mode : 'kids'
      const highestLvl = m === 'kids' ? data.kidsHighestLevel : data.adultsHighestLevel
      const activeChar = data.profile?.activeCharacter
      const validChar: CharacterId =
        activeChar === 'rocky' ||
        activeChar === 'dolly' ||
        activeChar === 'bunny' ||
        activeChar === 'zippy' ||
        ((activeChar === 'panda' || activeChar === 'kitty') && data.unlockedCharacters?.includes(activeChar))
          ? activeChar
          : 'rocky'
      g.mode = m
      g.level = clamp(highestLvl, 0, 119)
      g.score = data.totalStars || 0
      g.character = validChar
      g.cosmetic = data.activeCosmetic || 'none'
      g.vfx = data.activeVFX || 'classic'
      setSaveData({ ...data })
      setPal(validChar)
      setLastMode(m)
      setSelectedWorld(Math.floor(g.level / 10) + 1)
      try {
        localStorage.setItem('bubblePopMode', m)
        localStorage.setItem('bubblePopCharacter', validChar)
      } catch {}
      audio.levelUp()
      syncHud()
    }

    controlsRef.current = { startGame, startLevel, openLevelSelect, openBazaar, closeBazaar, buyBooster, toggleCosmetic, pullGachapon, toggleVFX, buySecretPal, showModes, pickMode, backToModes, selectCharacter, next, togglePause, resumeGame, restartLevel, toggleMute, toMenu, bye, triggerDash, triggerUltimate, selectPerk, applyRecoveredSave }

    /* ── go! ── */
    let raf = 0
    let last = performance.now()
    const loop = (now: number) => {
      const rawDt = (now - last) / 1000
      last = now

      // ⏱️ Hit-stop tactile micro freeze
      if (g.hitStop > 0) {
        g.hitStop = Math.max(0, g.hitStop - rawDt)
        render(ctx, g)
        raf = requestAnimationFrame(loop)
        return
      }

      // Ignore huge delta spikes (e.g. background tab or system pause)
      let dt = Math.min(0.05, Math.max(0.001, rawDt))
      if (g.bulletTime > 0) {
        g.bulletTime = Math.max(0, g.bulletTime - rawDt)
        dt *= 0.26 // Matrix slow-motion!
      }

      try {
        if (g.state === 'paused') {
          render(ctx, g)
        } else {
          update(dt)
          render(ctx, g)
        }
      } catch (err) {
        console.error('Frame update error caught:', err)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    const removeBackBtn = setupAndroidBackButton(() => {
      if (modalStateRef.current.showHelp) {
        setShowHelp(false)
        return true
      }
      if (modalStateRef.current.showRecover) {
        setShowRecover(false)
        return true
      }
      if (g.state === 'bazaar') {
        closeBazaar()
        return true
      }
      if (g.state === 'levelSelect' || g.state === 'modeSelect') {
        toMenu()
        return true
      }
      if (g.state === 'charSelect') {
        backToModes()
        return true
      }
      if (g.state === 'playing' || g.state === 'paused') {
        togglePause()
        return true
      }
      return false
    })

    return () => {
      cancelAnimationFrame(raf)
      removeBackBtn()
      if (introTimer.id) {
        clearTimeout(introTimer.id)
        introTimer.id = null
      }
      ro.disconnect()
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointercancel', onPointerCancel)
      canvas.removeEventListener('contextmenu', onContextMenu)
      audio.stopMusic()
      void releaseWakeLock()
      void setImmersiveMode(false)
      controlsRef.current = null
    }
  }, [])

  const goal = hud.goal
  const pct = goal <= 0 ? 100 : Math.min(100, Math.round((hud.popped / goal) * 100))
  const powerCfg = hud.powerType ? POWERUPS[hud.powerType] : null

  return (
    <main
      className="flex min-h-[100dvh] flex-col bg-amber-50"
      style={{ fontFamily: FONT, WebkitTapHighlightColor: 'transparent' }}
    >
      {/* little CSS animations used by the overlays & HUD */}
      <style>{`
        @keyframes pop-in-kf { 0% { transform: scale(.55); opacity: 0 } 65% { transform: scale(1.07) } 100% { transform: scale(1); opacity: 1 } }
        .pop-in { animation: pop-in-kf .38s cubic-bezier(.34,1.56,.64,1) both }
        @keyframes star-pop-kf { 0% { transform: scale(0) rotate(-40deg); opacity: 0 } 70% { transform: scale(1.3) rotate(10deg); opacity: 1 } 100% { transform: scale(1) rotate(0deg) } }
        .star-pop { animation: star-pop-kf .55s cubic-bezier(.34,1.56,.64,1) both }
        @keyframes heart-shake-kf { 0%,100% { transform: translateX(0) } 20% { transform: translateX(-7px) } 40% { transform: translateX(7px) } 60% { transform: translateX(-5px) } 80% { transform: translateX(5px) } }
        .heart-shake { animation: heart-shake-kf .5s ease }
        @keyframes score-pop-kf { 0% { transform: scale(1.7) } 100% { transform: scale(1) } }
        .score-pop { display:inline-block; animation: score-pop-kf .3s ease }
        @keyframes floaty-kf { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-10px) } }
        .floaty { animation: floaty-kf 2.4s ease-in-out infinite }
        @keyframes wiggle-kf { 0%,100% { transform: rotate(-4deg) } 50% { transform: rotate(4deg) } }
        .wiggle { animation: wiggle-kf 1.2s ease-in-out infinite }
        @keyframes ring-drain-kf { from { stroke-dashoffset: 0 } to { stroke-dashoffset: 163.4 } }
        @keyframes rainbow-pulse { 0% { filter: hue-rotate(0deg); } 100% { filter: hue-rotate(360deg); } }
        @keyframes frenzy-shake { 0%,100% { transform: scale(1); } 50% { transform: scale(1.06); } }
        .frenzy-glow { animation: rainbow-pulse 2s linear infinite; }
        .frenzy-active-badge { animation: frenzy-shake 0.45s ease-in-out infinite, rainbow-pulse 2s linear infinite; }
        @media (prefers-reduced-motion: reduce) {
          .pop-in, .star-pop, .heart-shake, .score-pop, .floaty, .wiggle, .frenzy-glow, .frenzy-active-badge {
            animation: none !important;
          }
        }
      `}</style>

      {/* ════════ THE GAME WORLD ════════ */}
      <div
        ref={wrapRef}
        className="relative min-h-0 flex-1 select-none overflow-hidden"
        style={{ touchAction: 'none' }}
      >
        <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" aria-label="Bubble Pop Adventure game" role="img" />

        {/* ── HUD: pal face + hearts, shield badge & power-up ring (top-left) ── */}
        <div className="pointer-events-none absolute left-3 top-3 z-30 flex flex-row flex-wrap items-center gap-1.5 sm:flex-col sm:items-start sm:gap-2">
          <div key={hurtKey} className={`flex items-center gap-1 rounded-full bg-white/85 py-1.5 pl-2 pr-3 shadow-md sm:gap-1.5 sm:py-2 sm:pl-3 sm:pr-4 ${hud.hearts < hud.maxHearts ? 'heart-shake' : ''}`}>
            <CharacterPortrait id={hud.character} size={30} hatId={saveData?.activeCosmetic} />
            {Array.from({ length: getModeConfig(hud.mode).hearts }, (_, i) => (
              <Heart
                key={i}
                aria-hidden
                className={`h-5 w-5 sm:h-[26px] sm:w-[26px] ${i < hud.hearts ? 'fill-rose-500 text-rose-500' : 'fill-gray-200 text-gray-300'}`}
              />
            ))}
            <span className="sr-only">{hud.hearts} of {getModeConfig(hud.mode).hearts} hearts left</span>
          </div>

          {/* 🫧 the Bubble Shield is ready — it will block one hit! */}
          {hud.shield && (
            <div className="flex items-center gap-1.5 rounded-full bg-white/85 px-2.5 py-1 shadow-md sm:py-1.5 sm:pl-3 sm:pr-4">
              <span className="text-lg sm:text-xl" aria-hidden>🫧</span>
              <span className="hidden text-xs font-extrabold text-sky-600 sm:inline">shield ready!</span>
              <span className="sr-only">Bubble shield will block one hit</span>
            </div>
          )}

          {/* ⏳ countdown ring for the timed power-up that is running */}
          {powerCfg && (
            <div
              key={`${hud.powerType}-${hud.powerStamp}`}
              className="flex items-center gap-1 rounded-full bg-white/85 py-1 pl-1 pr-2.5 shadow-md sm:gap-1.5 sm:py-1.5 sm:pl-1.5 sm:pr-4"
            >
              <svg width="30" height="30" viewBox="0 0 60 60" className="sm:h-9 sm:w-9" role="img" aria-label={`${powerCfg.name}: time left`}>
                <circle cx="30" cy="30" r="26" fill="none" stroke="#f1e7d7" strokeWidth="7" />
                <circle
                  cx="30"
                  cy="30"
                  r="26"
                  fill="none"
                  stroke={powerCfg.color}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray="163.4"
                  strokeDashoffset="0"
                  transform="rotate(-90 30 30)"
                  style={{ animation: `ring-drain-kf ${powerCfg.duration}s linear forwards` }}
                />
              </svg>
              <span className="text-lg sm:text-xl" aria-hidden>{powerCfg.emoji}</span>
              <span className="hidden text-xs font-extrabold leading-tight text-gray-600 sm:inline">{powerCfg.name}</span>
            </div>
          )}
        </div>

        {/* ── HUD: level & progress (top-center; below top row on phones) ── */}
        <div className="pointer-events-none absolute left-1/2 top-[104px] z-10 w-44 -translate-x-1/2 rounded-2xl bg-white/85 px-3 py-1.5 text-center shadow-md sm:top-3 sm:w-52 sm:px-4 sm:py-2">
          <div className="text-sm font-extrabold text-amber-600 sm:text-base">
            {hud.mode === 'endless'
              ? `🌊 WAVE ${hud.endlessWave}`
              : hud.mode === 'boss_rush'
              ? `🏆 BOSS ${hud.level + 1} / 12`
              : hud.mode === 'daily'
              ? '📅 DAILY POP'
              : hud.mode === 'zen'
              ? '🪷 ZEN POP'
              : getModeConfig(hud.mode).levels[hud.level]?.name || `Level ${hud.level + 1}`}
          </div>
          <div className="text-[10px] font-bold text-amber-500">
            {hud.mode === 'endless'
              ? `Endless Overdrive · ${hud.perks.length} Perks`
              : hud.mode === 'boss_rush'
              ? '12-Boss Gauntlet'
              : hud.mode === 'daily'
              ? `Streak: ${saveData?.dailyStreak || 0} days`
              : hud.mode === 'zen'
              ? 'Cozy Endless Sandbox'
              : `World ${Math.floor(hud.level / 10) + 1} of 12`}
          </div>
          {hud.bossActive ? (
            <div className="mt-1">
              <div className="flex items-center justify-between text-[10px] font-black text-rose-600">
                <span className="truncate">{hud.bossName || 'BOSS'}</span>
                <span>{hud.bossHp}/{hud.bossMaxHp}</span>
              </div>
              <div className="mt-0.5 h-2.5 w-full overflow-hidden rounded-full bg-rose-100 ring-1 ring-rose-200">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-pink-500 via-rose-500 to-amber-500 transition-all duration-150"
                  style={{ width: `${Math.min(100, Math.max(0, Math.round((hud.bossHp / hud.bossMaxHp) * 100)))}%` }}
                />
              </div>
              <div className="mt-0.5 truncate text-[9px] font-extrabold text-pink-600">
                {hud.bossPhase >= 3 ? '🔥 OVERDRIVE' : hud.bossPhase === 2 ? '⚡ FURY' : '⭐ BOSS'}
                {hud.bossAttack ? ` · ${hud.bossAttack}` : ''}
              </div>
            </div>
          ) : (
            <>
              <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-amber-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-pink-400 to-amber-400 transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="mt-0.5 text-xs font-bold text-gray-500">
                {hud.mode === 'zen' ? `${hud.popped} popped 🪷` : `${Math.min(hud.popped, goal)} / ${goal} popped`}
              </div>
            </>
          )}

          {/* ⚡ FRENZY / BUBBLE RUSH METER */}
          <div className="mt-2 flex flex-col items-center pt-1 border-t border-amber-100">
            <div className="flex items-center justify-between w-full px-0.5 text-[10px] font-black">
              <span className={hud.frenzyActive ? 'text-rose-600 frenzy-active-badge' : 'text-amber-600'}>
                {hud.frenzyActive ? '⚡ BUBBLE RUSH!' : '⚡ FRENZY'}
              </span>
              <span className={hud.frenzyActive ? 'text-rose-600 font-extrabold' : 'text-amber-500'}>
                {hud.frenzyActive ? 'MAX!' : `${hud.frenzyMeter}%`}
              </span>
            </div>
            <div className="mt-0.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 ring-1 ring-amber-200">
              <div
                className={`h-full rounded-full transition-all duration-150 ${
                  hud.frenzyActive
                    ? 'bg-gradient-to-r from-red-500 via-amber-400 via-emerald-400 to-indigo-500 frenzy-glow'
                    : 'bg-gradient-to-r from-amber-300 via-orange-400 to-rose-500'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, hud.frenzyMeter))}%` }}
              />
            </div>
            {hud.streak >= 3 && !hud.frenzyActive && (
              <span className="mt-0.5 text-[9px] font-black text-rose-500 animate-pulse">
                {hud.streak}x Combo Streak! 🔥
              </span>
            )}
            {hud.decayMultiplier > 1.0 && (
              <div className="mt-1 flex items-center justify-between w-full px-0.5 text-[9px] font-black text-amber-600">
                <span className="animate-pulse">🔥 {hud.decayMultiplier.toFixed(1)}x RUSH</span>
                <span className="text-amber-500 font-bold">{hud.decayTimer.toFixed(1)}s</span>
              </div>
            )}
            {hud.mode === 'endless' && hud.perks.length > 0 && (
              <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1 pt-1 border-t border-indigo-100 w-full">
                {hud.perks.map((pId, idx) => {
                  const perk = ALL_PERKS.find(p => p.id === pId)
                  if (!perk) return null
                  return (
                    <span
                      key={`${pId}-${idx}`}
                      title={`${perk.name}: ${perk.desc}`}
                      className="flex items-center gap-0.5 rounded-full bg-indigo-50 px-1.5 py-0.5 text-[9px] font-black text-indigo-700 ring-1 ring-indigo-200"
                    >
                      <span>{perk.emoji}</span>
                      <span className="hidden sm:inline">{perk.name}</span>
                    </span>
                  )
                })}
              </div>
            )}
            {hud.ghostRival && (
              <div
                className={`mt-1 flex items-center justify-between w-full px-2 py-0.5 rounded-full text-[9px] font-black ${
                  hud.ghostRival.defeated
                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-300'
                    : 'bg-cyan-50 text-cyan-800 ring-1 ring-cyan-300 animate-pulse'
                }`}
              >
                <span>{hud.ghostRival.defeated ? '🏆 RIVAL DEFEATED!' : `👻 ${hud.ghostRival.name}`}</span>
                <span>{hud.ghostRival.score}⭐</span>
              </div>
            )}
          </div>
        </div>

        {/* ── HUD: score + mute + pause buttons (top-right, always tappable) ── */}
        <div className="absolute right-3 top-3 z-30 flex flex-col items-end gap-1.5 sm:gap-2">
          <div className="pointer-events-none flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1.5 shadow-md sm:px-4 sm:py-2">
            <Star aria-hidden className="h-5 w-5 fill-amber-400 text-amber-400 sm:h-6 sm:w-6" />
            <span key={hud.score} className="score-pop text-lg font-extrabold text-amber-600 sm:text-xl">
              {hud.score}
            </span>
            <span className="sr-only">stars collected</span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Pause / Resume Button (visible while playing or paused) */}
            {(ui === 'playing' || ui === 'paused') && (
              <button
                onClick={(e) => {
                  e.currentTarget.blur()
                  controlsRef.current?.togglePause()
                }}
                className={`flex h-10 w-10 items-center justify-center rounded-full shadow-md transition active:scale-90 sm:h-12 sm:w-12 ${
                  ui === 'paused'
                    ? 'bg-amber-400 text-white ring-4 ring-amber-200'
                    : 'bg-white/90 text-amber-600 hover:bg-white'
                }`}
                aria-label={ui === 'paused' ? 'Continue game' : 'Pause game'}
                title={ui === 'paused' ? 'Continue (Esc / P)' : 'Pause (Esc / P)'}
              >
                {ui === 'paused' ? <Play size={20} className="fill-white sm:h-6 sm:w-6" /> : <Pause size={20} className="fill-amber-600 sm:h-6 sm:w-6" />}
              </button>
            )}

            {/* Help / Support Button */}
            <button
              onClick={(e) => {
                e.currentTarget.blur()
                setShowHelp(true)
              }}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-amber-600 shadow-md transition hover:bg-white hover:text-amber-700 active:scale-90 sm:h-12 sm:w-12"
              aria-label="Help and Contact Support"
              title="Help & Contact"
            >
              <HelpCircle size={20} className="sm:h-6 sm:w-6" />
            </button>

            {/* Mute Button */}
            <button
              onClick={(e) => {
                e.currentTarget.blur()
                controlsRef.current?.toggleMute()
              }}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/90 shadow-md transition active:scale-90 sm:h-12 sm:w-12"
              aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
            >
              {muted ? <VolumeX size={20} className="text-gray-500 sm:h-6 sm:w-6" /> : <Volume2 size={20} className="text-emerald-600 sm:h-6 sm:w-6" />}
            </button>
          </div>
        </div>

        {/* 👋 "MEET A NEW FRIEND!" pop-up (also for the big bosses 👑) */}
        {friend && (
          <div className="pointer-events-none absolute left-1/2 top-[210px] z-30 w-[86%] max-w-xs -translate-x-1/2 sm:top-[116px]">
            <div className="pop-in rounded-3xl border-4 border-amber-200 bg-white/95 px-4 py-3 text-center shadow-xl">
              <div className="text-[11px] font-extrabold uppercase tracking-wide text-amber-500">
                {friend.boss ? '👑 Here comes a BIG friend!' : friend.power ? '🎁 POWER-UP GET!' : '✨ Meet a new friend!'}
              </div>
              <div className="mt-1 flex items-center justify-center gap-2">
                <span className={`${friend.boss ? 'wiggle' : 'floaty'} text-3xl`} aria-hidden>
                  {friend.emoji}
                </span>
                <span className="text-lg font-extrabold text-pink-500">{friend.name}</span>
              </div>
              <div className="mt-0.5 text-xs font-bold text-gray-500">{friend.hint}</div>
            </div>
          </div>
        )}

        {/* tiny desktop hint */}
        <div className="pointer-events-none absolute bottom-2 left-24 z-10 hidden text-xs font-bold text-slate-600/70 sm:block">
          ← → move · space = pop · shift = dash · E = ultimate 💥
        </div>

        {/* 💥 PAL OVERDRIVE ULTIMATE BUTTON */}
        {ui === 'playing' && (
          <button
            onClick={(e) => {
              e.currentTarget.blur()
              controlsRef.current?.triggerUltimate()
            }}
            disabled={hud.ultCharge < 100}
            className={`absolute bottom-4 left-4 z-30 flex h-14 w-14 sm:h-16 sm:w-16 flex-col items-center justify-center rounded-full font-black shadow-lg transition active:scale-90 ${
              hud.ultCharge >= 100
                ? 'bg-gradient-to-r from-amber-400 via-rose-500 to-purple-600 text-white ring-4 ring-amber-300 animate-pulse hover:brightness-110 shadow-amber-400/50 cursor-pointer'
                : 'bg-slate-800/80 text-slate-300 ring-2 ring-slate-600 cursor-not-allowed opacity-80'
            }`}
            title={`${CHARACTERS[hud.character].ultName} (${CHARACTERS[hud.character].ultDesc}) — Key: E`}
            aria-label={`${CHARACTERS[hud.character].ultName} Super Move`}
          >
            <span className="text-xl sm:text-2xl drop-shadow" aria-hidden>
              {hud.ultCharge >= 100 ? '💥' : CHARACTERS[hud.character].emoji}
            </span>
            <span className="text-[10px] sm:text-[11px] font-black leading-none drop-shadow">
              {hud.ultCharge >= 100 ? 'READY!' : `${hud.ultCharge}%`}
            </span>
            <span className="hidden sm:inline text-[8px] font-bold text-amber-200">KEY: E</span>
          </button>
        )}

        {/* ⚡ Mobile & Desktop Phase Dash Button */}
        {ui === 'playing' && (
          <button
            onClick={(e) => {
              e.currentTarget.blur()
              controlsRef.current?.triggerDash()
            }}
            disabled={hud.dashCooldown > 0}
            className={`absolute bottom-4 right-4 z-30 flex h-14 w-14 sm:h-16 sm:w-16 flex-col items-center justify-center rounded-full font-black shadow-lg transition active:scale-90 ${
              hud.dashCooldown > 0
                ? 'bg-slate-700/60 text-slate-300 ring-2 ring-slate-400 cursor-not-allowed opacity-75'
                : 'bg-gradient-to-r from-sky-400 to-blue-500 text-white ring-4 ring-sky-300/80 hover:brightness-110'
            }`}
            title="Phase Dash (Shift / Double-Tap)"
            aria-label="Phase Dash"
          >
            <span className="text-xl sm:text-2xl leading-none">⚡</span>
            <span className="text-[10px] font-black uppercase leading-none mt-0.5">
              {hud.dashCooldown > 0 ? `${hud.dashCooldown.toFixed(1)}s` : 'Dash'}
            </span>
          </button>
        )}

                
        {/* ════════ OVERLAY: ⭐ STAR BAZAAR & TOY SHOP ════════ */}
        {ui === 'bazaar' && (
          <BazaarModal
            saveData={saveData}
            hudScore={hud.score}
            hudCharacter={hud.character}
            onBuyBooster={(id, cost) => controlsRef.current?.buyBooster(id, cost)}
            onToggleCosmetic={(id, cost) => controlsRef.current?.toggleCosmetic(id, cost)}
            onPullGachapon={() => controlsRef.current?.pullGachapon()}
            onToggleVFX={(id, cost) => controlsRef.current?.toggleVFX(id, cost)}
            onBuySecretPal={(id, cost) => controlsRef.current?.buySecretPal(id, cost)}
            onClose={() => controlsRef.current?.closeBazaar()}
          />
        )}

{/* ════════ OVERLAY: GAME PAUSED ════════ */}
        {ui === 'paused' && (
          <div role="dialog" aria-modal="true" aria-label="Game Paused" className="absolute inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/40 p-4 backdrop-blur-sm">
            <div className="pop-in my-auto w-full max-w-sm rounded-3xl border-4 border-amber-300 bg-white p-6 text-center shadow-2xl sm:p-7">
              <div className="floaty text-5xl" aria-hidden>⏸️</div>
              <h2 className="mt-2 text-2xl font-black text-amber-600 sm:text-3xl">Game Paused</h2>
              <p className="mt-1 text-sm font-bold text-gray-500">
                {getModeConfig(hud.mode).levels[hud.level]?.name || `Level ${hud.level + 1}`} · World {Math.floor(hud.level / 10) + 1}
              </p>

              {/* Status summary */}
              <div className="my-4 flex items-center justify-center gap-4 rounded-2xl bg-amber-50 py-3 text-xs font-black text-amber-800">
                <div className="flex items-center gap-1">
                  <Heart size={16} className="fill-rose-500 text-rose-500" />
                  <span>{hud.hearts} / {getModeConfig(hud.mode).hearts} Hearts</span>
                </div>
                <span className="text-amber-200">|</span>
                <div className="flex items-center gap-1">
                  <Star size={16} className="fill-amber-400 text-amber-400" />
                  <span>{hud.score} Stars</span>
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex flex-col gap-2.5">
                <button
                  onClick={(e) => {
                    e.currentTarget.blur()
                    controlsRef.current?.resumeGame()
                  }}
                  className="flex h-14 w-full items-center justify-center gap-2.5 rounded-full bg-emerald-500 text-xl font-black text-white shadow-lg shadow-emerald-200 transition hover:bg-emerald-600 active:scale-95"
                >
                  <Play size={24} className="fill-white" aria-hidden /> CONTINUE
                </button>

                <button
                  onClick={(e) => {
                    e.currentTarget.blur()
                    controlsRef.current?.restartLevel()
                  }}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-amber-200 bg-amber-50 text-sm font-black text-amber-700 shadow-sm transition hover:bg-amber-100 active:scale-95"
                >
                  <RotateCcw size={18} aria-hidden /> Restart Level
                </button>

                <button
                  onClick={(e) => {
                    e.currentTarget.blur()
                    controlsRef.current?.openLevelSelect()
                  }}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-pink-200 bg-pink-50 text-sm font-black text-pink-700 shadow-sm transition hover:bg-pink-100 active:scale-95"
                >
                  <span>🗺️ Level Select Map</span>
                </button>

                <button
                  onClick={(e) => {
                    e.currentTarget.blur()
                    controlsRef.current?.toMenu()
                  }}
                  className="mt-1 w-full rounded-full py-2 text-xs font-bold text-gray-400 underline underline-offset-2 transition hover:text-pink-500"
                >
                  Back to Main Menu
                </button>
              </div>

              <div className="mt-3 text-[11px] font-bold text-gray-400">
                Press <kbd className="rounded bg-gray-100 px-1 py-0.5 font-mono text-[10px] text-gray-600">Esc</kbd> or <kbd className="rounded bg-gray-100 px-1 py-0.5 font-mono text-[10px] text-gray-600">P</kbd> to resume
              </div>
            </div>
          </div>
        )}

        {/* ════════ OVERLAY: START MENU ════════ */}
        {ui === 'menu' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-white/55 p-4 backdrop-blur-[2px]">
            <div className="pop-in my-auto w-full max-w-md rounded-3xl border-4 border-amber-200 bg-white p-6 text-center shadow-2xl sm:p-8">
              <div className="floaty text-6xl" aria-hidden>🚀</div>
              <h1 className="mt-2 text-3xl font-extrabold text-pink-500 sm:text-4xl">Bubble Pop Adventure!</h1>
              <p className="mt-2 flex items-center justify-center gap-1.5 text-base font-bold text-gray-500">
                <Sparkles size={18} className="text-amber-400" aria-hidden />
                Pop the silly monsters with bubbles &amp; stars!
                <Sparkles size={18} className="text-amber-400" aria-hidden />
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2 text-sm font-bold text-gray-600">
                <div className="rounded-2xl bg-amber-50 px-2 py-3">
                  <span className="text-lg" aria-hidden>⬅️➡️</span>
                  <div>move</div>
                </div>
                <div className="rounded-2xl bg-pink-50 px-2 py-3">
                  <span className="text-lg" aria-hidden>🫧</span>
                  <div>space = shoot</div>
                </div>
              </div>
              <p className="mt-2 text-xs font-bold text-gray-400">On a tablet? Drag to move, tap to pop!</p>

              {/* ── RESUME LEVEL / PLAY BUTTONS ── */}
              <div className="mt-6 flex flex-col gap-2.5">
                {/* Primary RESUME button if saved level or progress exists */}
                {hud.level > 0 ? (
                  <button
                    onClick={(e) => {
                      e.currentTarget.blur()
                      controlsRef.current?.startGame()
                    }}
                    className="flex h-16 w-full items-center justify-center gap-3 rounded-full bg-emerald-500 text-xl font-extrabold text-white shadow-lg shadow-emerald-200 transition hover:bg-emerald-600 active:scale-95"
                  >
                    <Play size={26} aria-hidden />
                    <span className="flex flex-col items-start leading-tight">
                      <span>RESUME LEVEL {hud.level + 1}</span>
                      <span className="text-xs font-semibold text-emerald-100">
                        {getModeConfig(hud.mode).levels[hud.level]?.name || `World ${Math.floor(hud.level / 10) + 1}`} · {MODES[hud.mode]?.label || 'Kids'}
                      </span>
                    </span>
                  </button>
                ) : (
                  <button
                    onClick={(e) => {
                      e.currentTarget.blur()
                      controlsRef.current?.showModes()
                    }}
                    className="flex h-16 w-full items-center justify-center gap-3 rounded-full bg-amber-400 text-2xl font-extrabold text-white shadow-lg shadow-amber-200 transition hover:bg-amber-500 active:scale-95"
                  >
                    <Play size={30} aria-hidden /> START GAME
                  </button>
                )}

                {/* Level Select button */}
                <button
                  onClick={(e) => {
                    e.currentTarget.blur()
                    controlsRef.current?.openLevelSelect()
                  }}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-amber-300 bg-amber-50 text-base font-extrabold text-amber-800 shadow-sm transition hover:bg-amber-100 active:scale-95"
                >
                  <span className="text-lg" aria-hidden>🗺️</span>
                  <span>SELECT LEVEL (1–120)</span>
                </button>
                {/* 🛍️ Star Bazaar Shop Button - appears once player reaches Level 5+ */}
                {(() => {
                  const s = saveData || (mounted ? loadLocalSave() : null)
                  const curMode = s?.mode || 'kids'
                  const highestLvl = s ? (curMode === 'kids' ? s.kidsHighestLevel : s.adultsHighestLevel) : 0
                  if (highestLvl < 4) return null

                  return (
                    <button
                      onClick={(e) => {
                        e.currentTarget.blur()
                        controlsRef.current?.openBazaar()
                      }}
                      className="flex h-13 w-full items-center justify-center gap-2 rounded-full border-2 border-amber-300 bg-gradient-to-r from-amber-100 to-amber-200/80 px-4 py-3 text-base font-black text-amber-900 shadow-sm transition hover:from-amber-200 hover:to-amber-300 active:scale-95"
                    >
                      <span className="text-xl" aria-hidden>⭐</span>
                      <span>STAR BAZAAR & TOY SHOP</span>
                      <span className="rounded-full bg-amber-400 px-2 py-0.5 text-xs text-white">✨ SHOP</span>
                    </button>
                  )
                })()}


                {/* Switch Mode / Pal / New Adventure button */}
                {hud.level > 0 && (
                  <button
                    onClick={(e) => {
                      e.currentTarget.blur()
                      controlsRef.current?.showModes()
                    }}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-slate-100 text-sm font-bold text-slate-700 transition hover:bg-slate-200 active:scale-95"
                  >
                    <span>🧒 / 🧑‍🚀 Switch Mode or Character</span>
                  </button>
                )}

                <button
                  onClick={(e) => {
                    e.currentTarget.blur()
                    setRecoverMsg(null)
                    setShowRecover(true)
                  }}
                  className="flex h-10 w-full items-center justify-center gap-1.5 rounded-full border border-amber-200 bg-white text-xs font-extrabold text-amber-700 transition hover:bg-amber-50 active:scale-95"
                >
                  <span>🔑 Restore Save with Passcode</span>
                </button>
              </div>
              <p className="mt-3 text-xs font-bold text-gray-400">12 Magical Worlds · 120 Bubbly Levels · Auto-Saved 🫧</p>
            </div>
          </div>
        )}

        
        {/* ════════ OVERLAY: 120-LEVEL & 12-WORLD SELECT MAP ════════ */}
        {ui === 'levelSelect' && (
          <div role="dialog" aria-modal="true" aria-label="World Map and Level Select" className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-white/60 p-3 backdrop-blur-[2px]">
            <div className="pop-in my-auto flex max-h-[95vh] w-full max-w-lg flex-col rounded-3xl border-4 border-amber-200 bg-white p-4 shadow-2xl sm:p-6">
              {/* Header with Mode indicator */}
              <div className="flex items-center justify-between border-b border-amber-100 pb-3">
                <button
                  onClick={() => controlsRef.current?.toMenu()}
                  className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-200 active:scale-95"
                >
                  ← Menu
                </button>
                <div className="text-center">
                  <h2 className="text-xl font-extrabold text-pink-500 sm:text-2xl">World Map</h2>
                  <div className="text-xs font-bold text-gray-400">
                    Mode: <span className="font-extrabold text-amber-600">{MODES[hud.mode]?.emoji} {MODES[hud.mode]?.label}</span> · ⭐ {hud.score} stars
                  </div>
                </div>
                <button
                  onClick={() => controlsRef.current?.showModes()}
                  className="rounded-full bg-pink-100 px-3 py-1.5 text-xs font-extrabold text-pink-700 transition hover:bg-pink-200 active:scale-95"
                >
                  Change Mode
                </button>
              </div>

              {/* World Carousel Navigation */}
              {(() => {
                const wId = (selectedWorld as 1|2|3|4|5|6|7|8|9|10|11|12)
                const wCfg = WORLDS[wId] || WORLDS[1]
                const curSave = saveData || (mounted ? loadLocalSave() : null)
                const highestLevel = curSave ? (hud.mode === 'kids' ? curSave.kidsHighestLevel : curSave.adultsHighestLevel) : 0
                const recordMap = curSave ? (hud.mode === 'kids' ? curSave.kidsLevelsRecord : curSave.adultsLevelsRecord) : {}

                return (
                  <div className="flex flex-1 flex-col overflow-y-auto pt-3">
                    {/* World Banner Card */}
                    <div
                      className="relative flex items-center justify-between rounded-2xl p-3.5 shadow-sm"
                      style={{
                        background: `linear-gradient(135deg, ${wCfg.skyTop}, ${wCfg.skyBottom})`,
                      }}
                    >
                      <button
                        onClick={() => setSelectedWorld((prev) => (prev > 1 ? prev - 1 : 12))}
                        aria-label="Previous World"
                        className="flex h-10 w-10 items-center justify-center rounded-full bg-white/80 text-xl font-black text-slate-700 shadow transition hover:bg-white active:scale-90"
                      >
                        ‹
                      </button>

                      <div className="flex flex-col items-center text-center">
                        <span className="text-3xl floaty" aria-hidden>{wCfg.emoji}</span>
                        <span className="text-xs font-black uppercase tracking-wider text-slate-600">
                          World {wCfg.id} of 12
                        </span>
                        <h3 className="text-lg font-black text-slate-800 sm:text-xl">
                          {wCfg.name}
                        </h3>
                        <span className="text-[11px] font-bold text-slate-600">
                          {wCfg.subtitle}
                        </span>
                        <span className="mt-1 inline-flex items-center rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-extrabold text-slate-700 shadow-sm">
                          ✨ {wCfg.gimmickName}
                        </span>
                      </div>

                      <button
                        onClick={() => setSelectedWorld((prev) => (prev < 12 ? prev + 1 : 1))}
                        aria-label="Next World"
                        className="flex h-10 w-10 items-center justify-center rounded-full bg-white/80 text-xl font-black text-slate-700 shadow transition hover:bg-white active:scale-90"
                      >
                        ›
                      </button>
                    </div>

                    {/* 10-Level Grid for the selected world */}
                    <div className="mt-4 grid grid-cols-5 gap-2.5 sm:gap-3">
                      {Array.from({ length: 10 }, (_, i) => {
                        const levelIndex = (wId - 1) * 10 + i
                        const levelNumber = levelIndex + 1
                        const isUnlocked = levelIndex <= highestLevel
                        const isCurrent = levelIndex === hud.level
                        const isBoss = i === 9
                        const rec = recordMap[levelIndex]
                        const earnedStars = rec?.stars || 0

                        return (
                          <button
                            key={levelIndex}
                            disabled={!isUnlocked}
                            onClick={() => {
                              if (isUnlocked) {
                                controlsRef.current?.startLevel(levelIndex)
                              }
                            }}
                            className={`relative flex flex-col items-center justify-center rounded-2xl p-2 transition ${
                              isUnlocked
                                ? isCurrent
                                  ? 'border-3 border-emerald-400 bg-emerald-50 shadow-md ring-2 ring-emerald-300 active:scale-95'
                                  : 'border-2 border-amber-200 bg-amber-50/70 hover:border-amber-400 hover:bg-amber-100/60 shadow-sm active:scale-95'
                                : 'cursor-not-allowed border-2 border-gray-200 bg-gray-100 opacity-50'
                            }`}
                          >
                            {/* Level Number or Lock Icon */}
                            <span className="text-base font-black text-slate-700">
                              {isUnlocked ? levelNumber : '🔒'}
                            </span>

                            {/* Boss Crown or Target indicator */}
                            {isBoss ? (
                              <span className="text-xs" title="Boss Level">👑</span>
                            ) : (
                              <span className="text-[10px] font-bold text-slate-400">
                                {isUnlocked ? (isCurrent ? 'Play' : 'Go') : 'Lock'}
                              </span>
                            )}

                            {/* Star rating dots */}
                            {isUnlocked && (
                              <div className="mt-1 flex items-center gap-0.5">
                                {[1, 2, 3].map((s) => (
                                  <span
                                    key={s}
                                    className={`text-[9px] ${
                                      s <= earnedStars ? 'text-amber-400' : 'text-gray-300'
                                    }`}
                                  >
                                    ★
                                  </span>
                                ))}
                              </div>
                            )}

                            {isCurrent && (
                              <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[8px] font-bold text-white shadow">
                                ✓
                              </span>
                            )}
                          </button>
                        )
                      })}
                    </div>

                    {/* Quick jump to Highest Unlocked Level */}
                    <div className="mt-5 flex flex-col gap-2">
                      <button
                        onClick={() => {
                          controlsRef.current?.startLevel(highestLevel)
                        }}
                        className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-emerald-500 text-base font-black text-white shadow-md shadow-emerald-200 transition hover:bg-emerald-600 active:scale-95"
                      >
                        <Play size={20} aria-hidden /> JUMP TO LEVEL {highestLevel + 1}
                      </button>

                      <div className="flex items-center justify-between text-xs font-bold text-gray-400 px-1">
                        <span>Recovery Code:</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
                            {mounted && curSave ? curSave.profile.recoveryCode : 'LOADING...'}
                          </span>
                          <button
                            onClick={() => {
                              setRecoverMsg(null)
                              setShowRecover(true)
                            }}
                            className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-extrabold text-sky-700 hover:bg-sky-200"
                          >
                            Restore
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })()}
            </div>
          </div>
        )}

        {/* ════════ OVERLAY: WHO'S FLYING TODAY? (only after pressing START) ════════ */}
        {ui === 'modeSelect' && (
          <div role="dialog" aria-modal="true" aria-label="Select Game Mode" className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-white/55 p-4 backdrop-blur-[2px]">
            <div className="pop-in my-auto w-full max-w-md rounded-3xl border-4 border-pink-200 bg-white p-6 text-center shadow-2xl sm:p-8">
              <div className="floaty text-6xl" aria-hidden>🚀</div>
              <h2 className="mt-2 text-3xl font-extrabold text-pink-500 sm:text-4xl">Who&rsquo;s flying today?</h2>
              <p className="mt-1 text-base font-bold text-gray-500">Pick your adventure and go!</p>
              <button
                onClick={(e) => {
                  e.currentTarget.blur()
                  controlsRef.current?.pickMode('kids')
                }}
                className="relative mt-5 flex h-16 w-full items-center justify-center gap-3 rounded-full bg-emerald-400 text-xl font-extrabold text-white shadow-lg shadow-emerald-200 transition hover:bg-emerald-500 active:scale-95"
              >
                <span className="text-3xl" aria-hidden>🧒</span>
                <span className="flex flex-col items-start leading-tight">
                  <span>{MODES.kids.label}</span>
                  <span className="text-[11px] font-bold text-white/90">{MODES.kids.blurb}</span>
                </span>
                {lastMode === 'kids' && (
                  <span className="absolute -top-2 right-3 rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold text-emerald-500 shadow" aria-hidden>⭐ last time</span>
                )}
              </button>
              <button
                onClick={(e) => {
                  e.currentTarget.blur()
                  controlsRef.current?.pickMode('adults')
                }}
                className="relative mt-2 flex h-16 w-full items-center justify-center gap-3 rounded-full bg-pink-400 text-xl font-extrabold text-white shadow-lg shadow-pink-200 transition hover:bg-pink-500 active:scale-95"
              >
                <span className="text-3xl" aria-hidden>🧑‍🚀</span>
                <span className="flex flex-col items-start leading-tight">
                  <span>{MODES.adults.label}</span>
                  <span className="text-[11px] font-bold text-white/90">{MODES.adults.blurb}</span>
                </span>
                {lastMode === 'adults' && (
                  <span className="absolute -top-2 right-3 rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold text-pink-500 shadow" aria-hidden>⭐ last time</span>
                )}
              </button>
              <button
                onClick={(e) => {
                  e.currentTarget.blur()
                  controlsRef.current?.pickMode('endless')
                }}
                className="relative mt-2 flex h-16 w-full items-center justify-center gap-3 rounded-full bg-gradient-to-r from-violet-600 to-indigo-600 text-xl font-extrabold text-white shadow-lg shadow-indigo-300 transition hover:from-violet-500 hover:to-indigo-500 active:scale-95 border-2 border-indigo-200"
              >
                <span className="text-3xl" aria-hidden>⚡</span>
                <span className="flex flex-col items-start leading-tight">
                  <span className="flex items-center gap-2">
                    {MODES.endless.label}
                    <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-slate-900 tracking-wider">NEW</span>
                  </span>
                  <span className="text-[11px] font-bold text-indigo-100">{MODES.endless.blurb}</span>
                </span>
                {lastMode === 'endless' && (
                  <span className="absolute -top-2 right-3 rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold text-indigo-600 shadow" aria-hidden>⭐ last time</span>
                )}
              </button>

              <button
                onClick={(e) => {
                  e.currentTarget.blur()
                  controlsRef.current?.pickMode('boss_rush')
                }}
                className="relative mt-2 flex h-14 w-full items-center justify-center gap-3 rounded-full bg-gradient-to-r from-rose-500 to-amber-500 text-lg font-extrabold text-white shadow-md transition hover:brightness-105 active:scale-95"
              >
                <span className="text-2xl" aria-hidden>🏆</span>
                <span className="flex flex-col items-start leading-tight">
                  <span>{MODES.boss_rush.label}</span>
                  <span className="text-[10px] font-bold text-white/90">{MODES.boss_rush.blurb}</span>
                </span>
              </button>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  onClick={(e) => {
                    e.currentTarget.blur()
                    controlsRef.current?.pickMode('daily')
                  }}
                  className="flex h-14 items-center justify-center gap-2 rounded-full bg-sky-500 px-3 text-sm font-extrabold text-white shadow-md transition hover:bg-sky-600 active:scale-95"
                >
                  <span className="text-xl" aria-hidden>📅</span>
                  <span className="flex flex-col items-start leading-tight">
                    <span>{MODES.daily.label}</span>
                    <span className="text-[9px] font-bold text-sky-100">Streak {saveData?.dailyStreak || 0}d</span>
                  </span>
                </button>
                <button
                  onClick={(e) => {
                    e.currentTarget.blur()
                    controlsRef.current?.pickMode('zen')
                  }}
                  className="flex h-14 items-center justify-center gap-2 rounded-full bg-teal-500 px-3 text-sm font-extrabold text-white shadow-md transition hover:bg-teal-600 active:scale-95"
                >
                  <span className="text-xl" aria-hidden>🪷</span>
                  <span className="flex flex-col items-start leading-tight">
                    <span>{MODES.zen.label}</span>
                    <span className="text-[9px] font-bold text-teal-100">No-fail cozy</span>
                  </span>
                </button>
              </div>

              <button
                onClick={(e) => {
                  e.currentTarget.blur()
                  controlsRef.current?.toMenu()
                }}
                className="mt-4 w-full rounded-full py-2 text-sm font-bold text-gray-400 underline underline-offset-2 transition hover:text-pink-500"
              >
                go back
              </button>
            </div>
          </div>
        )}

        {/* ════════ OVERLAY: PICK YOUR PAL! (after choosing a mode) ════════ */}
        {ui === 'charSelect' && (
          <div role="dialog" aria-modal="true" aria-label="Pick Your Pal" className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-white/55 p-4 backdrop-blur-[2px]">
            <div className="pop-in my-auto w-full max-w-md rounded-3xl border-4 border-amber-200 bg-white p-5 text-center shadow-2xl sm:p-6">
              <h2 className="text-2xl font-extrabold text-pink-500 sm:text-3xl">Pick your pal! 🎉</h2>
              <p className="mt-1 text-sm font-bold text-gray-500">
                {hud.mode === 'endless'
                  ? `⚡ Endless Overdrive · Wave 1 · Best Wave: ${saveData?.endlessMaxWave || 1} · High Score: ${saveData?.endlessHighScore || 0} ⭐`
                  : `Level ${hud.level + 1} of 120 · ⭐ ${hud.score} stars collected!`}
              </p>
              <div className="mx-auto mt-2 flex items-center justify-center gap-1.5 rounded-full bg-amber-100/80 px-3 py-1 text-xs font-extrabold text-amber-800">
                <span>Passcode:</span>
                <span className="font-mono tracking-wider">{mounted && saveData ? saveData.profile.recoveryCode : 'LOADING...'}</span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {CHARACTER_LIST.map((id) => {
                  const c = CHARACTERS[id]
                  const secretDef = SECRET_PALS.find((sp) => sp.id === id)
                  const isUnlocked = !secretDef || (saveData?.unlockedCharacters || []).includes(id)
                  const sel = pal === id && isUnlocked
                  return (
                    <button
                      key={id}
                      disabled={!isUnlocked}
                      onClick={(e) => {
                        e.currentTarget.blur()
                        if (isUnlocked) controlsRef.current?.selectCharacter(id)
                      }}
                      aria-pressed={sel}
                      className={`relative flex flex-col items-center rounded-3xl border-4 px-2 pb-3 pt-2 transition ${
                        !isUnlocked
                          ? 'cursor-not-allowed border-dashed border-slate-200 bg-slate-100/70 opacity-65'
                          : sel
                          ? 'scale-[1.03] border-amber-300 bg-amber-50 shadow-xl shadow-amber-100 active:scale-95'
                          : 'border-amber-100 bg-white shadow-md hover:border-amber-200 active:scale-95'
                      }`}
                    >
                      <div className={sel ? 'wiggle' : isUnlocked ? 'floaty' : 'grayscale'}>
                        <CharacterPortrait id={id} size={86} hatId={sel ? saveData?.activeCosmetic : undefined} />
                      </div>
                      <span className="mt-1 text-sm font-extrabold leading-tight text-gray-700">{c.name}</span>
                      <span className="mt-0.5 text-[11px] font-bold text-gray-400">{c.tagline}</span>
                      {isUnlocked ? (
                        <span className="mt-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[9px] font-black text-indigo-600 ring-1 ring-indigo-200">
                          ⚡ {c.ultName}
                        </span>
                      ) : (
                        <span className="mt-1 rounded-full bg-slate-200 px-2 py-0.5 text-[9px] font-black text-slate-600">
                          🔒 Lvl {secretDef.reqLevel} · {secretDef.cost} ⭐ in Bazaar
                        </span>
                      )}
                      {sel && (
                        <span className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border-2 border-amber-300 bg-white shadow" aria-hidden>
                          <Check size={15} strokeWidth={3.5} className="text-amber-500" />
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
              <button
                onClick={(e) => {
                  e.currentTarget.blur()
                  controlsRef.current?.startGame()
                }}
                className="mt-4 flex h-16 w-full items-center justify-center gap-3 rounded-full bg-amber-400 text-2xl font-extrabold text-white shadow-lg shadow-amber-200 transition hover:bg-amber-500 active:scale-95"
              >
                <Play size={30} aria-hidden /> LET&rsquo;S GO!
              </button>
              <div className="mt-2 flex items-center justify-center gap-4">
                {hud.mode !== 'endless' && (
                  <>
                    <button
                      onClick={(e) => {
                        e.currentTarget.blur()
                        controlsRef.current?.openLevelSelect()
                      }}
                      className="rounded-full py-2 text-sm font-extrabold text-amber-700 underline underline-offset-2 transition hover:text-amber-800"
                    >
                      🗺️ Choose Level
                    </button>
                    <span className="text-gray-300">·</span>
                  </>
                )}
                <button
                  onClick={(e) => {
                    e.currentTarget.blur()
                    controlsRef.current?.backToModes()
                  }}
                  className="rounded-full py-2 text-sm font-bold text-gray-400 underline underline-offset-2 transition hover:text-pink-500"
                >
                  go back
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ════════ OVERLAY: LEVEL COMPLETE (reward screen) ════════ */}
        {ui === 'levelClear' && (
          <div role="dialog" aria-modal="true" aria-label="Level Complete" className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-white/55 p-4 backdrop-blur-[2px]">
            <div className="pop-in my-auto w-full max-w-md rounded-3xl border-4 border-pink-200 bg-white p-6 text-center shadow-2xl sm:p-8">
              <PartyPopper size={52} className="mx-auto text-pink-500" aria-hidden />
              <h2 className="mt-2 text-3xl font-extrabold text-pink-500 sm:text-4xl">
                {getModeConfig(hud.mode).levels[hud.level]?.name || `Level ${hud.level + 1}`} Complete!
              </h2>
              <p className="mt-1 text-base font-bold text-gray-500">
                You popped {goal} silly friends — and booped the boss! 🎉
              </p>
              <div className="mt-4 flex items-center justify-center gap-2">
                {[0, 1, 2].map((i) => (
                  <Star
                    key={i}
                    size={56}
                    aria-hidden
                    className={`star-pop ${i < stars ? 'fill-amber-400 text-amber-400 drop-shadow-md' : 'fill-gray-100 text-gray-200'}`}
                    style={{ animationDelay: `${i * 0.18}s` }}
                  />
                ))}
              </div>
              <p className="mt-3 text-lg font-extrabold text-amber-500">
                {stars === 3 ? 'PERFECT! All hearts safe!' : stars === 2 ? 'Amazing flying!' : 'You did it — hooray!'}
              </p>
              <p className="mt-1 flex items-center justify-center gap-1 text-sm font-bold text-rose-400">
                <Heart size={16} className="fill-rose-400 text-rose-400" aria-hidden /> +{getModeConfig(hud.mode).hearts} fresh hearts for the next level!
              </p>
              <p className="mt-1 text-sm font-bold text-amber-500">
                {CHARACTERS[hud.character].emoji} {CHARACTERS[hud.character].name} is so proud of you!
              </p>
              <button
                onClick={(e) => {
                  e.currentTarget.blur()
                  controlsRef.current?.next()
                }}
                className="mt-5 flex h-16 w-full items-center justify-center gap-3 rounded-full bg-amber-400 text-2xl font-extrabold text-white shadow-lg shadow-amber-200 transition hover:bg-amber-500 active:scale-95"
              >
                NEXT LEVEL <ArrowRight size={28} aria-hidden />
              </button>
              <button
                onClick={(e) => {
                  e.currentTarget.blur()
                  if (typeof window !== 'undefined') {
                    const origin = window.location.origin
                    const path = window.location.pathname
                    const name = encodeURIComponent(saveData?.profile?.displayName || 'Champ')
                    const targetScore = Math.max(100, hud.score)
                    const targetWave = hud.endlessWave || hud.level + 1
                    const url = `${origin}${path}?challenge=1&rival=${targetScore}&wave=${targetWave}&name=${name}&char=${hud.character}`
                    if (navigator.clipboard) {
                      navigator.clipboard.writeText(url)
                      setChallengeCopied(true)
                      setTimeout(() => setChallengeCopied(false), 3000)
                    }
                  }
                }}
                className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-amber-300 bg-amber-50 text-base font-extrabold text-amber-700 shadow-sm transition hover:bg-amber-100 active:scale-95"
              >
                <Share2 size={20} aria-hidden /> {challengeCopied ? '✨ CHALLENGE LINK COPIED!' : '🔗 SHARE 1-CLICK CHALLENGE'}
              </button>
            </div>
          </div>
        )}

        {/* ════════ OVERLAY: PERK CARD DRAFT (Endless Overdrive) ════════ */}
        {ui === 'perkDraft' && (
          <div role="dialog" aria-modal="true" aria-label="Choose an Overdrive Perk" className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-slate-950/80 p-4 backdrop-blur-md">
            <div className="pop-in my-auto w-full max-w-2xl rounded-3xl border-4 border-indigo-400/60 bg-gradient-to-b from-slate-900 to-indigo-950 p-6 text-center shadow-2xl sm:p-8">
              <div className="inline-flex items-center gap-2 rounded-full bg-indigo-500/20 px-4 py-1.5 text-xs font-black tracking-widest text-indigo-300 ring-1 ring-indigo-400/40 uppercase">
                ⚡ Wave {hud.endlessWave} Cleared ⚡
              </div>
              <h2 className="mt-3 text-3xl font-black text-white sm:text-4xl tracking-tight">
                CHOOSE AN OVERDRIVE PERK
              </h2>
              <p className="mt-1.5 text-sm font-bold text-indigo-200">
                Enhance your pal with stackable rogue-lite powers for the next wave!
              </p>

              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                {hud.draftChoices.map((perk) => {
                  const isLegendary = perk.rarity === 'Legendary'
                  const isRare = perk.rarity === 'Rare'
                  return (
                    <button
                      key={perk.id}
                      onClick={(e) => {
                        e.currentTarget.blur()
                        controlsRef.current?.selectPerk(perk.id)
                      }}
                      className={`group relative flex flex-col items-center justify-between rounded-2xl border-2 p-5 text-center transition hover:-translate-y-1.5 hover:shadow-2xl active:scale-95 ${
                        isLegendary
                          ? 'border-amber-400/80 bg-gradient-to-b from-amber-950/40 to-slate-900 hover:border-amber-300 hover:shadow-amber-500/30'
                          : isRare
                          ? 'border-indigo-400/80 bg-gradient-to-b from-indigo-950/40 to-slate-900 hover:border-indigo-300 hover:shadow-indigo-500/30'
                          : 'border-emerald-400/80 bg-gradient-to-b from-emerald-950/40 to-slate-900 hover:border-emerald-300 hover:shadow-emerald-500/30'
                      }`}
                    >
                      {/* Rarity Tag */}
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider ${
                          isLegendary
                            ? 'bg-amber-400 text-slate-950'
                            : isRare
                            ? 'bg-indigo-400 text-slate-950'
                            : 'bg-emerald-400 text-slate-950'
                        }`}
                      >
                        {perk.rarity}
                      </span>

                      {/* Perk Icon */}
                      <div className="my-3 text-5xl transition group-hover:scale-110 drop-shadow">
                        {perk.emoji}
                      </div>

                      {/* Title & Badge */}
                      <div className="w-full">
                        <div className="text-lg font-black text-white">{perk.name}</div>
                        <div className="mt-1 rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-black text-indigo-300">
                          {perk.badge}
                        </div>
                        <p className="mt-2 text-xs font-semibold leading-relaxed text-slate-300">
                          {perk.desc}
                        </p>
                      </div>

                      {/* Select Button */}
                      <div className="mt-4 w-full rounded-xl bg-white/10 py-2 text-xs font-black tracking-wider text-white transition group-hover:bg-white group-hover:text-slate-950">
                        SELECT PERK
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {/* ════════ OVERLAY: GREAT TRY (out of hearts — always encouraging!) ════════ */}
        {ui === 'over' && (
          <div role="dialog" aria-modal="true" aria-label="Game Over" className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-white/55 p-4 backdrop-blur-[2px]">
            <div className="pop-in my-auto w-full max-w-md rounded-3xl border-4 border-pink-200 bg-white p-6 text-center shadow-2xl sm:p-8">
              {hud.mode === 'endless' ? (
                <>
                  <div className="text-6xl" aria-hidden>⚡</div>
                  <h2 className="mt-2 text-3xl font-black text-indigo-600 sm:text-4xl">OVERDRIVE RUN OVER</h2>
                  <p className="mt-2 text-base font-bold text-gray-600">
                    You survived to <span className="text-indigo-600 font-extrabold">Wave {hud.endlessWave}</span>!
                  </p>
                  <div className="my-3 flex flex-col gap-1 rounded-2xl bg-indigo-50 p-3 text-sm font-bold text-indigo-900 border border-indigo-200">
                    <div className="flex justify-between items-center">
                      <span>🏆 Best Wave Reached:</span>
                      <span className="font-black text-indigo-600">Wave {saveData?.endlessMaxWave || hud.endlessWave}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>⭐ Endless High Score:</span>
                      <span className="font-black text-amber-500">{saveData?.endlessHighScore || hud.score} ⭐</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>⚡ Perks Drafted:</span>
                      <span className="font-black text-purple-600">{hud.perks.length} Perks</span>
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.currentTarget.blur()
                      controlsRef.current?.startGame()
                    }}
                    className="mt-4 flex h-16 w-full items-center justify-center gap-3 rounded-full bg-gradient-to-r from-violet-600 to-indigo-600 text-2xl font-extrabold text-white shadow-lg shadow-indigo-300 transition hover:from-violet-500 hover:to-indigo-500 active:scale-95"
                  >
                    <RotateCcw size={28} aria-hidden /> PLAY AGAIN
                  </button>
                  <button
                    onClick={(e) => {
                      e.currentTarget.blur()
                      if (typeof window !== 'undefined') {
                        const origin = window.location.origin
                        const path = window.location.pathname
                        const name = encodeURIComponent(saveData?.profile?.displayName || 'Champ')
                        const targetScore = Math.max(100, hud.score)
                        const targetWave = hud.endlessWave || hud.level + 1
                        const url = `${origin}${path}?challenge=1&rival=${targetScore}&wave=${targetWave}&name=${name}&char=${hud.character}`
                        if (navigator.clipboard) {
                          navigator.clipboard.writeText(url)
                          setChallengeCopied(true)
                          setTimeout(() => setChallengeCopied(false), 3000)
                        }
                      }
                    }}
                    className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-indigo-300 bg-indigo-50 text-base font-extrabold text-indigo-700 shadow-sm transition hover:bg-indigo-100 active:scale-95"
                  >
                    <Share2 size={20} aria-hidden /> {challengeCopied ? '✨ CHALLENGE LINK COPIED!' : '🔗 SHARE 1-CLICK CHALLENGE'}
                  </button>
                  <button
                    onClick={(e) => {
                      e.currentTarget.blur()
                      controlsRef.current?.toMenu()
                    }}
                    className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-slate-200 bg-white text-base font-extrabold text-slate-600 shadow-sm transition hover:bg-slate-50 active:scale-95"
                  >
                    <DoorOpen size={20} aria-hidden /> MAIN MENU
                  </button>
                </>
              ) : (
                <>
                  <div className="text-6xl" aria-hidden>🌈</div>
                  <h2 className="mt-2 text-3xl font-extrabold text-pink-500 sm:text-4xl">Great try! Play again?</h2>
                  <p className="mt-2 text-base font-bold text-gray-500">
                    The silly monsters say “good game!” 👾
                  </p>
                  <p className="mt-1 text-sm font-bold text-amber-500">
                    {CHARACTERS[hud.character].emoji} {CHARACTERS[hud.character].name} says “Great try, friend!”
                  </p>
                  <p className="mt-3 flex items-center justify-center gap-1.5 text-lg font-extrabold text-amber-500">
                    <Star size={22} className="fill-amber-400 text-amber-400" aria-hidden /> You collected {hud.score} stars!
                  </p>
                  <button
                    onClick={(e) => {
                      e.currentTarget.blur()
                      controlsRef.current?.startGame()
                    }}
                    className="mt-5 flex h-16 w-full items-center justify-center gap-3 rounded-full bg-pink-400 text-2xl font-extrabold text-white shadow-lg shadow-pink-200 transition hover:bg-pink-500 active:scale-95"
                  >
                    <RotateCcw size={28} aria-hidden /> PLAY AGAIN
                  </button>
                  <button
                    onClick={(e) => {
                      e.currentTarget.blur()
                      if (typeof window !== 'undefined') {
                        const origin = window.location.origin
                        const path = window.location.pathname
                        const name = encodeURIComponent(saveData?.profile?.displayName || 'Champ')
                        const targetScore = Math.max(100, hud.score)
                        const targetWave = hud.endlessWave || hud.level + 1
                        const url = `${origin}${path}?challenge=1&rival=${targetScore}&wave=${targetWave}&name=${name}&char=${hud.character}`
                        if (navigator.clipboard) {
                          navigator.clipboard.writeText(url)
                          setChallengeCopied(true)
                          setTimeout(() => setChallengeCopied(false), 3000)
                        }
                      }
                    }}
                    className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-pink-300 bg-pink-50 text-base font-extrabold text-pink-700 shadow-sm transition hover:bg-pink-100 active:scale-95"
                  >
                    <Share2 size={20} aria-hidden /> {challengeCopied ? '✨ CHALLENGE LINK COPIED!' : '🔗 SHARE 1-CLICK CHALLENGE'}
                  </button>
                  <button
                    onClick={(e) => {
                      e.currentTarget.blur()
                      controlsRef.current?.bye()
                    }}
                    className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-rose-200 bg-white text-base font-extrabold text-rose-400 shadow-sm transition hover:bg-rose-50 active:scale-95"
                  >
                    <DoorOpen size={20} aria-hidden /> QUIT GAME
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* ════════ OVERLAY: CHAMPION (all 3 levels finished!) ════════ */}
        {ui === 'won' && (
          <div role="dialog" aria-modal="true" aria-label="Victory Champion" className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-white/55 p-4 backdrop-blur-[2px]">
            <div className="pop-in my-auto w-full max-w-md rounded-3xl border-4 border-amber-300 bg-white p-6 text-center shadow-2xl sm:p-8">
              <Trophy size={56} className="mx-auto wiggle text-amber-400" aria-hidden />
              <h2 className="mt-2 text-3xl font-extrabold text-amber-500 sm:text-4xl">
                {hud.mode === 'adults' ? 'GROWN-UP LEGEND!' : 'YOU DID IT!'}
              </h2>
              <p className="mt-1 text-base font-bold text-gray-500">
                {hud.mode === 'adults' ? 'You conquered Grown-Ups Mode — a Bubble Pop Legend! 🏆' : 'You’re an official Bubble Pop Champion! 🏆'}
              </p>
              <div className="mt-4 flex items-center justify-center gap-2">
                {[0, 1, 2].map((i) => (
                  <Star key={i} size={52} aria-hidden className="star-pop fill-amber-400 text-amber-400 drop-shadow-md" style={{ animationDelay: `${i * 0.15}s` }} />
                ))}
              </div>
              <p className="mt-4 flex items-center justify-center gap-1.5 text-xl font-extrabold text-pink-500">
                <Star size={24} className="fill-amber-400 text-amber-400" aria-hidden /> {hud.score} stars collected!
              </p>
              <p className="mt-1 text-sm font-bold text-amber-500">
                {CHARACTERS[hud.character].emoji} {CHARACTERS[hud.character].name} cheered the whole way!
              </p>
              <button
                onClick={(e) => {
                  e.currentTarget.blur()
                  controlsRef.current?.startGame()
                }}
                className="mt-5 flex h-16 w-full items-center justify-center gap-3 rounded-full bg-emerald-400 text-2xl font-extrabold text-white shadow-lg shadow-emerald-200 transition hover:bg-emerald-500 active:scale-95"
              >
                <RotateCcw size={28} aria-hidden /> PLAY AGAIN
              </button>
              <button
                onClick={(e) => {
                  e.currentTarget.blur()
                  controlsRef.current?.bye()
                }}
                className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-rose-200 bg-white text-base font-extrabold text-rose-400 shadow-sm transition hover:bg-rose-50 active:scale-95"
              >
                <DoorOpen size={20} aria-hidden /> QUIT GAME
              </button>
            </div>
          </div>
        )}
        {/* ════════ OVERLAY: GOODBYE 👋 (after quitting from an end screen) ════════ */}
        {ui === 'bye' && (
          <div role="dialog" aria-modal="true" aria-label="Goodbye" className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-white/55 p-4 backdrop-blur-[2px]">
            <div className="pop-in my-auto w-full max-w-md rounded-3xl border-4 border-amber-200 bg-white p-6 text-center shadow-2xl sm:p-8">
              <div className="floaty text-6xl" aria-hidden>👋</div>
              <h2 className="mt-2 text-3xl font-extrabold text-pink-500 sm:text-4xl">Thanks for playing!</h2>
              <p className="mt-2 text-base font-bold text-gray-500">
                The silly monsters will miss you! 👾
              </p>
              <button
                onClick={(e) => {
                  e.currentTarget.blur()
                  controlsRef.current?.pickMode('boss_rush')
                }}
                className="relative mt-2 flex h-14 w-full items-center justify-center gap-3 rounded-full bg-gradient-to-r from-rose-500 to-amber-500 text-lg font-extrabold text-white shadow-md transition hover:brightness-105 active:scale-95"
              >
                <span className="text-2xl" aria-hidden>🏆</span>
                <span className="flex flex-col items-start leading-tight">
                  <span>{MODES.boss_rush.label}</span>
                  <span className="text-[10px] font-bold text-white/90">{MODES.boss_rush.blurb}</span>
                </span>
              </button>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  onClick={(e) => {
                    e.currentTarget.blur()
                    controlsRef.current?.pickMode('daily')
                  }}
                  className="flex h-14 items-center justify-center gap-2 rounded-full bg-sky-500 px-3 text-sm font-extrabold text-white shadow-md transition hover:bg-sky-600 active:scale-95"
                >
                  <span className="text-xl" aria-hidden>📅</span>
                  <span className="flex flex-col items-start leading-tight">
                    <span>{MODES.daily.label}</span>
                    <span className="text-[9px] font-bold text-sky-100">Streak {saveData?.dailyStreak || 0}d</span>
                  </span>
                </button>
                <button
                  onClick={(e) => {
                    e.currentTarget.blur()
                    controlsRef.current?.pickMode('zen')
                  }}
                  className="flex h-14 items-center justify-center gap-2 rounded-full bg-teal-500 px-3 text-sm font-extrabold text-white shadow-md transition hover:bg-teal-600 active:scale-95"
                >
                  <span className="text-xl" aria-hidden>🪷</span>
                  <span className="flex flex-col items-start leading-tight">
                    <span>{MODES.zen.label}</span>
                    <span className="text-[9px] font-bold text-teal-100">No-fail cozy</span>
                  </span>
                </button>
              </div>

              <button
                onClick={(e) => {
                  e.currentTarget.blur()
                  controlsRef.current?.toMenu()
                }}
                className="mt-5 flex h-16 w-full items-center justify-center gap-3 rounded-full bg-emerald-400 text-2xl font-extrabold text-white shadow-lg shadow-emerald-200 transition hover:bg-emerald-500 active:scale-95"
              >
                <Play size={30} aria-hidden /> COME BACK &amp; PLAY
              </button>
              <p className="mt-3 text-xs font-bold text-gray-400">You can close this tab now — or stay and pop a few more! 💛</p>
            </div>
          </div>
        )}
      </div>

      {/* ════════ FOOTER (sticks to the bottom, always) ════════ */}
      <footer className="mt-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t-2 border-amber-100 bg-amber-50 px-4 py-1.5 text-center text-[11px] font-bold text-amber-700 sm:text-xs">
        <span>Made with 💛 for little heroes · Parents: tweak speeds, colors &amp; sounds at the top of the game file</span>
        <button
          onClick={() => setShowHelp(true)}
          className="inline-flex items-center gap-1 rounded-full bg-amber-200/80 px-2.5 py-0.5 text-amber-900 transition hover:bg-amber-300 hover:text-black"
        >
          <HelpCircle size={13} />
          <span>Need Help? Contact Support</span>
        </button>
      </footer>
      <RecoverModal
        open={showRecover}
        recoverCode={recoverCode}
        recoverBusy={recoverBusy}
        recoverMsg={recoverMsg}
        onCodeChange={setRecoverCode}
        onClose={() => setShowRecover(false)}
        onSubmit={async (e) => {
          e.preventDefault()
          const trimmed = recoverCode.trim()
          if (!trimmed || recoverBusy) return
          setRecoverBusy(true)
          setRecoverMsg(null)
          const res = await recoverCloudProgress(trimmed)
          setRecoverBusy(false)
          if (res.ok && res.data) {
            controlsRef.current?.applyRecoveredSave(res.data)
            setRecoverMsg({ ok: true, text: `Save restored! Welcome back, ${res.data.profile.displayName}!` })
          } else {
            setRecoverMsg({ ok: false, text: res.error || 'Could not find a save for that passcode.' })
          }
        }}
      />

      <HelpModal open={showHelp} onClose={() => setShowHelp(false)} />

    </main>
  )
}
