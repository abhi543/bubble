import { clamp, COLORS, GameData, Monster, pick, PLAYER, rand, Shot } from '@/lib/bubble/constants'
import { WorldConfig } from '@/lib/levels'
import { InputState, StepEvent } from './types'

export function addText(g: GameData, x: number, y: number, text: string, color: string, size = 22) {
  g.parts.push({
    x,
    y,
    vx: 0,
    vy: -48,
    life: 1,
    maxLife: 1,
    color,
    size,
    rot: 0,
    vr: 0,
    kind: 'text',
    text,
  })
}

export function burst(g: GameData, x: number, y: number, _color?: string) {
  g.parts.push({ x, y, vx: 0, vy: 0, life: 0.35, maxLife: 0.35, color: '#ffd93d', size: 12, rot: 0, vr: 0, kind: 'ring' })
  const isCandy = g.vfx === 'candy'
  const count = isCandy ? 22 : 13
  const candyPalette = ['#ff8fb1', '#ffd93d', '#7fd8be', '#c084fc', '#fb923c']
  for (let i = 0; i < count; i++) {
    g.parts.push({
      x,
      y,
      vx: rand(-170, 170),
      vy: rand(-280, -60),
      life: rand(0.7, 1.15),
      maxLife: 1.15,
      color: isCandy ? pick(candyPalette) : pick(COLORS.confetti),
      size: rand(isCandy ? 6 : 5, isCandy ? 11 : 9),
      rot: rand(0, 6),
      vr: rand(-10, 10),
      kind: 'confetti',
    })
  }
  for (let i = 0; i < 6; i++) {
    g.parts.push({
      x,
      y,
      vx: rand(-90, 90),
      vy: rand(-140, -10),
      life: rand(0.4, 0.8),
      maxLife: 0.8,
      color: pick(['#fff8c9', '#ffd93d', '#ffffff']),
      size: rand(2.5, 4.5),
      rot: rand(0, 6),
      vr: rand(-6, 6),
      kind: 'sparkle',
    })
  }
}

export function bigCelebration(g: GameData) {
  for (let b = 0; b < 5; b++) {
    const cx = rand(g.w * 0.2, g.w * 0.8)
    const cy = rand(g.h * 0.2, g.h * 0.6)
    for (let i = 0; i < 22; i++) {
      const ang = rand(0, Math.PI * 2)
      const sp = rand(60, 260)
      g.parts.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 60,
        life: rand(1.1, 1.8),
        maxLife: 1.8,
        color: pick(COLORS.confetti),
        size: rand(6, 11),
        rot: rand(0, 6),
        vr: rand(-9, 9),
        kind: 'confetti',
      })
    }
  }
}

export function fireworks(g: GameData) {
  for (let b = 0; b < 3; b++) {
    const cx = rand(g.w * 0.25, g.w * 0.75)
    const cy = rand(g.h * 0.18, g.h * 0.48)
    g.parts.push({ x: cx, y: cy, vx: 0, vy: 0, life: 0.5, maxLife: 0.5, color: '#ffd93d', size: 18, rot: 0, vr: 0, kind: 'ring' })
    for (let i = 0; i < 20; i++) {
      const ang = rand(0, Math.PI * 2)
      const sp = rand(70, 240)
      g.parts.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 30,
        life: rand(0.9, 1.5),
        maxLife: 1.5,
        color: pick(COLORS.confetti),
        size: rand(5, 10),
        rot: rand(0, 6),
        vr: rand(-8, 8),
        kind: 'confetti',
      })
    }
  }
}

export function updateParticles(g: GameData, dt: number) {
  for (let i = g.parts.length - 1; i >= 0; i--) {
    const pt = g.parts[i]
    pt.life -= dt
    if (pt.life <= 0) {
      g.parts.splice(i, 1)
      continue
    }
    pt.x += pt.vx * dt
    pt.y += pt.vy * dt
    if (pt.kind === 'confetti') pt.vy += 260 * dt
    if (pt.kind === 'ring') pt.size += 220 * dt
    pt.rot += pt.vr * dt
  }
}

export function stepPlayerMovement(g: GameData, dt: number, input: InputState, events: StepEvent[]) {
  const p = g.player
  if (p.aimAngle === undefined) p.aimAngle = 0
  let vx = 0
  const speedBonus = g.mode === 'endless' && g.perks?.includes('recoil') ? 1.22 : g.mode === 'adults' ? 1.15 : 1
  if (input.left) vx -= PLAYER.speed * speedBonus
  if (input.right) vx += PLAYER.speed * speedBonus
  if (g.dragging && g.targetX !== null) {
    vx = clamp(
      (g.targetX - p.x) * 10,
      -PLAYER.speed * 1.4 * (speedBonus > 1 ? 1.15 : 1),
      PLAYER.speed * 1.4 * (speedBonus > 1 ? 1.15 : 1)
    )
  }
  const prevX = p.x
  p.x = clamp(p.x + vx * dt, 40, g.w - 40)
  if (Math.abs(p.x - prevX) > 0.5) {
    events.push({ type: 'onboarding', action: 'move' })
  }
  const lean = clamp(vx / PLAYER.speed, -1, 1) * 0.22
  p.tilt += (lean - p.tilt) * Math.min(1, dt * 10)
  if (g.mode === 'adults' || g.mode === 'endless' || g.mode === 'boss_rush' || g.mode === 'daily') {
    const targetAim = clamp(p.tilt * 1.4, -0.42, 0.42)
    p.aimAngle += (targetAim - p.aimAngle) * Math.min(1, dt * 8)
  } else {
    p.aimAngle = 0
  }
  p.cool -= dt
}

export function applyWorldGimmickToEnemy(
  m: Monster,
  worldGimmick: WorldConfig['gimmickType'],
  fall: number,
  slowF: number,
  time: number,
  w: number,
  dt: number
) {
  if (worldGimmick === 'updraft' || worldGimmick === 'buoyancy') {
    m.y -= fall * 0.12 * slowF * dt
  } else if (worldGimmick === 'crosswind') {
    m.x = clamp(m.x + Math.sin(time * 1.4) * 32 * dt, m.r, w - m.r)
  } else if (worldGimmick === 'conveyor') {
    m.x = clamp(m.x + (m.id % 2 === 0 ? 18 : -18) * dt, m.r, w - m.r)
  }
}

export function stepShotMotion(
  s: Shot,
  worldGimmick: WorldConfig['gimmickType'],
  g: GameData,
  dt: number,
  bouncedShots?: WeakSet<Shot>
) {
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

  if (s.bounces && s.bounces > 0) {
    if (s.x < s.r && (s.vx ?? 0) < 0) {
      s.x = s.r
      s.vx = -s.vx!
      s.bounces--
      bouncedShots?.add(s)
      g.parts.push({
        x: s.x,
        y: s.y,
        vx: rand(20, 60),
        vy: rand(-30, 30),
        life: 0.3,
        maxLife: 0.3,
        color: '#ffd93d',
        size: 6,
        rot: 0,
        vr: 0,
        kind: 'sparkle',
      })
    } else if (s.x > g.w - s.r && (s.vx ?? 0) > 0) {
      s.x = g.w - s.r
      s.vx = -s.vx!
      s.bounces--
      bouncedShots?.add(s)
      g.parts.push({
        x: s.x,
        y: s.y,
        vx: rand(-60, -20),
        vy: rand(-30, 30),
        life: 0.3,
        maxLife: 0.3,
        color: '#ffd93d',
        size: 6,
        rot: 0,
        vr: 0,
        kind: 'sparkle',
      })
    }
  }

  if (!s.trail) s.trail = []
  s.trail.unshift({ x: s.x, y: s.y, alpha: 1.0 })
  if (s.trail.length > 8) s.trail.pop()
  for (const pt of s.trail) pt.alpha *= 0.88

  if (g.vfx === 'stardust' && Math.random() < 0.35) {
    g.parts.push({
      x: s.x + rand(-4, 4),
      y: s.y + rand(4, 12),
      vx: rand(-20, 20),
      vy: rand(20, 50),
      life: 0.32,
      maxLife: 0.32,
      color: '#ffd93d',
      size: rand(2.5, 4.5),
      rot: 0,
      vr: rand(-4, 4),
      kind: 'sparkle',
    })
  } else if (g.vfx === 'neon' && Math.random() < 0.4) {
    g.parts.push({
      x: s.x + rand(-3, 3),
      y: s.y + rand(2, 10),
      vx: rand(-30, 30),
      vy: rand(30, 70),
      life: 0.25,
      maxLife: 0.25,
      color: '#00f2fe',
      size: 3,
      rot: 0,
      vr: 0,
      kind: 'sparkle',
    })
  } else if (g.vfx === 'rainbow' && Math.random() < 0.35) {
    g.parts.push({
      x: s.x + rand(-4, 4),
      y: s.y + rand(4, 12),
      vx: rand(-25, 25),
      vy: rand(20, 60),
      life: 0.3,
      maxLife: 0.3,
      color: pick(['#ff007f', '#ffd93d', '#38bdf8', '#a855f7']),
      size: 3.5,
      rot: 0,
      vr: 0,
      kind: 'confetti',
    })
  } else if (g.vfx === 'music' && Math.random() < 0.25) {
    g.parts.push({
      x: s.x,
      y: s.y,
      vx: rand(-20, 20),
      vy: rand(10, 40),
      life: 0.4,
      maxLife: 0.4,
      color: '#ec4899',
      size: 14,
      rot: 0,
      vr: 0,
      kind: 'text',
      text: '♪',
    })
  } else if (g.vfx === 'galaxy' && Math.random() < 0.3) {
    g.parts.push({
      x: s.x,
      y: s.y,
      vx: rand(-15, 15),
      vy: rand(15, 35),
      life: 0.35,
      maxLife: 0.35,
      color: '#c084fc',
      size: 3,
      rot: 0,
      vr: 0,
      kind: 'sparkle',
    })
  }

  s.wob += dt * 6
  s.x += Math.sin(s.wob) * 9 * dt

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
      s.x += (nearestM.x - s.x) * 4.5 * dt
    }
  }
}
