import { COLORS, FaceExpr, GameData } from '@/lib/bubble/constants'
import { getWorldForLevel } from '@/lib/levels'

export function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

/* turn '#ff8fb1' into 'rgba(255,143,177,0.35)' — for soft glows! */
export function withAlpha(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`
}

export function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/* A five-pointed (or any-pointed!) star path */
export function starPath(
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
export function palFace(ctx: CanvasRenderingContext2D, r: number, expr: FaceExpr, blink: boolean, dx = 0, dy = 0) {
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
export function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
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

export function getLevelColors(level: number) {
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

export function drawBackground(ctx: CanvasRenderingContext2D, g: GameData) {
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
