import {
  BOSSES,
  CHARACTERS,
  clamp,
  GameData,
  getModeConfig,
  lerp,
  MODES,
  Monster,
  pick,
  PLAYER,
  POWERUPS,
  PowerUpType,
  PU,
  rand,
  StarDrop,
} from '@/lib/bubble/constants'
import { addText, burst, fireworks } from './physics'
import { goalOf, spawnBoss } from './spawner'
import { InputState, StepEvent } from './types'

export function fireShot(g: GameData, events: StepEvent[]) {
  if (g.state !== 'playing' || g.player.cool > 0) return
  const kind = CHARACTERS[g.character].bubble
  const py = g.h - 96
  events.push({ type: 'onboarding', action: 'shoot' })

  if (g.frenzyActive) {
    g.player.cool = 0.11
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
    events.push({ type: 'sound', name: 'frenzyShoot' })
    return
  }

  if (g.mode === 'adults' || g.mode === 'endless' || g.mode === 'boss_rush' || g.mode === 'daily') {
    const fan = g.active?.type === 'rainbow' ? [-0.24, 0, 0.24] : [0]
    const aim = g.player.aimAngle ?? 0
    const bankBounce = Math.abs(aim) > 0.12 ? 1 : 0

    if (g.character === 'rocky') {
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
      g.player.cool = 0.4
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

  if (g.mode === 'endless') {
    if (g.perks?.includes('recoil')) {
      g.player.cool *= 0.72
    }
    if (g.perks?.includes('volley')) {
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
  events.push({ type: 'sound', name: 'shoot' })
}

export function performDash(g: GameData, input: InputState, dir: number | undefined, events: StepEvent[]) {
  if (g.state !== 'playing' || g.dashCooldown > 0) return
  const p = g.player
  const d = dir ?? (input.left ? -1 : input.right ? 1 : p.tilt < -0.05 ? -1 : p.tilt > 0.05 ? 1 : 1)
  const dashDist = 135 * d
  const newX = clamp(p.x + dashDist, 45, g.w - 45)

  for (let s = 0; s <= 3; s++) {
    const t = s / 3
    g.parts.push({
      x: lerp(p.x, newX, t),
      y: g.h - 96,
      vx: 0,
      vy: 0,
      life: 0.28 + t * 0.08,
      maxLife: 0.36,
      color: CHARACTERS[g.character].body,
      size: 16 - s * 2,
      rot: 0,
      vr: 0,
      kind: 'ghost',
    })
  }

  p.x = newX
  p.tilt = d * 0.35
  g.dashCooldown = 1.4
  g.dashInvuln = 0.25
  g.shake = 5
  events.push({ type: 'haptic', style: 'medium', kind: 'dash' })
  events.push({ type: 'onboarding', action: 'dash' })
  addText(g, p.x, g.h - 135, '⚡ DASH!', '#38bdf8', 18)
}

export function performUltimate(g: GameData, events: StepEvent[], reducedMotion = false) {
  if (g.state !== 'playing' || (g.ultCharge || 0) < 100) return
  g.ultCharge = 0
  g.shake = 24
  g.bulletTime = 0.45
  const c = CHARACTERS[g.character]
  events.push({ type: 'sound', name: 'frenzyStart' })
  events.push({ type: 'sound', name: 'giantPop' })
  events.push({ type: 'haptic', style: 'heavy', kind: 'ultimate' })
  addText(g, g.w / 2, g.h * 0.32, `💥 ${c.ultName.toUpperCase()}! 💥`, '#ffd93d', 30)

  const palY = g.h - 96
  if (g.character === 'rocky') {
    for (let k = 0; k < 18; k++) {
      g.shots.push({
        x: rand(40, Math.max(60, g.w - 40)),
        y: g.h - 40 + rand(0, 60),
        vy: -PLAYER.shotSpeed * 1.45,
        vx: rand(-90, 90),
        r: 18,
        kind: 'star',
        wob: rand(0, 6),
        pierce: 4,
      })
    }
  } else if (g.character === 'dolly') {
    g.tsunamiActive = 1.4
    for (const es of g.enemyStars) {
      g.starDrops.push({
        x: es.x,
        y: es.y,
        vx: rand(-40, 40),
        vy: -80,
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
  if (!reducedMotion) g.hitStop = 0.05
}

export function collectStar(g: GameData, st: StarDrop, events: StepEvent[]) {
  g.score += PU.starValue
  events.push({ type: 'persistStars', score: g.score })
  events.push({ type: 'sound', name: 'pop', streak: g.streak })
  events.push({ type: 'haptic', style: 'light', kind: 'pop' })
  addText(g, st.x, st.y - 8, `+${PU.starValue}⭐`, '#e8a800', 17)
  for (let k = 0; k < 6; k++) {
    g.parts.push({
      x: st.x,
      y: st.y,
      vx: rand(-90, 90),
      vy: rand(-130, -20),
      life: rand(0.3, 0.6),
      maxLife: 0.6,
      color: pick(['#fff8c9', '#ffd93d', '#ffffff']),
      size: rand(2, 4),
      rot: 0,
      vr: rand(-5, 5),
      kind: 'sparkle',
    })
  }
}

export function collectPowerUp(g: GameData, type: PowerUpType, x: number, y: number, events: StepEvent[]) {
  const cfg = POWERUPS[type]
  events.push({ type: 'sound', name: 'powerUp' })
  events.push({ type: 'haptic', style: 'light', kind: 'pop' })
  for (let i = 0; i < 10; i++) {
    g.parts.push({
      x,
      y,
      vx: rand(-120, 120),
      vy: rand(-170, -20),
      life: rand(0.4, 0.85),
      maxLife: 0.85,
      color: pick(['#fff8c9', '#ffd93d', '#ffffff', cfg.color]),
      size: rand(2.5, 5),
      rot: rand(0, 6),
      vr: rand(-6, 6),
      kind: 'sparkle',
    })
  }
  g.player.cheer = 1.1
  addText(g, clamp(x, 80, g.w - 80), y - 26, `${cfg.emoji} ${cfg.name}!`, cfg.color, 20)
  if (type === 'heart') {
    const maxHearts = getModeConfig(g.mode).hearts
    if (g.hearts < maxHearts) {
      g.hearts++
      addText(g, g.player.x, g.h - 170, '+1 💗', '#ff8fb1', 22)
    } else {
      addText(g, g.player.x, g.h - 170, 'Hearts full!', '#ff8fb1', 18)
    }
  } else if (type === 'shield') {
    g.shield = true
  } else if (type === 'giant') {
    g.shots.push({
      x: g.player.x,
      y: g.h - 150,
      vy: -PLAYER.shotSpeed * 0.62,
      r: 27,
      kind: 'rainbow',
      wob: 0,
      giant: true,
    })
  } else {
    g.active = { type, t: cfg.duration, max: cfg.duration, startedAt: g.time }
  }
  if (!g.seenPower[type]) {
    g.seenPower[type] = true
    const info = { name: cfg.name, emoji: cfg.emoji, hint: cfg.tip, power: true }
    g.introQueue.push(info)
    events.push({ type: 'intro', info })
  }
}

export function defeatBoss(g: GameData, j: number, events: StepEvent[]) {
  const m = g.monsters[j]
  const b = BOSSES[Math.min(BOSSES.length - 1, m.boss)]
  g.monsters.splice(j, 1)
  g.shake = 28
  burst(g, m.x, m.y, m.color)
  fireworks(g)
  g.score += b.bonus
  events.push({ type: 'persistStars', score: g.score })
  addText(g, m.x, m.y - 46, `+${b.bonus} ⭐ VICTORY BONUS!`, '#e8a800', 28)
  addText(g, m.x, m.y - 82, 'VICTORY POP! 🎆', '#ff007f', 36)
  events.push({ type: 'sound', name: 'bossDown' })
  events.push({ type: 'sound', name: 'giantPop' })
  events.push({ type: 'haptic', style: 'heavy', kind: 'bossPhase' })
  events.push({ type: 'achievement', id: 'first_boss' })
  events.push({ type: 'levelComplete', hasBoss: true })
}

export function giantBurst(g: GameData, gx: number, gy: number, events: StepEvent[]) {
  events.push({ type: 'sound', name: 'giantPop' })
  events.push({ type: 'haptic', style: 'heavy', kind: 'ultimate' })
  g.shake = 16
  fireworks(g)
  addText(g, gx, gy, 'GIANT POP!', '#b18aff', 30)
  for (let j = g.monsters.length - 1; j >= 0; j--) {
    const m = g.monsters[j]
    if (m.boss >= 0) {
      m.hp -= PU.bossDamage
      m.hitFlash = 0.35
      addText(g, m.x + rand(-20, 20), m.y - m.r * 0.5, pick(['Boing!', 'Oof!', 'Wow!']), '#f278ab', 22)
      if (m.hp <= 0 && m.koTimer === undefined) {
        m.hp = 0
        m.koTimer = 1.6
        g.bulletTime = 1.6
        g.shake = 16
        events.push({ type: 'sound', name: 'frenzyStart' })
        addText(g, m.x, m.y - m.r - 28, '👑 K.O.!', '#ffd93d', 34)
        continue
      }
      continue
    }
    burst(g, m.x, m.y, m.color)
    g.popped++
    g.score++
    events.push({ type: 'persistStars', score: g.score })
    g.ultCharge = Math.min(100, (g.ultCharge || 0) + 8)
    g.monsters.splice(j, 1)
  }
  const goal = goalOf(g)
  const hasBoss = g.monsters.some((mm) => mm.boss >= 0)
  if (g.mode !== 'zen' && g.popped >= goal && !g.bossSpawned && !hasBoss) {
    spawnBoss(g, events)
  }
}

export function loseHeart(g: GameData, m: Monster, events: StepEvent[]) {
  if (g.mode === 'zen') {
    m.y = Math.max(60, m.y - 180)
    burst(g, m.x, m.y, '#14b8a6')
    events.push({ type: 'sound', name: 'giggle' })
    addText(g, clamp(m.x, 60, g.w - 60), g.h - 150, 'Boing! 🪷', '#14b8a6', 18)
    return
  }
  g.hearts--
  g.streak = 0
  g.shake = 16
  g.decayMultiplier = 1.0
  g.decayTimer = 0
  if (!g.frenzyActive) g.frenzyMeter = Math.max(0, g.frenzyMeter - 25)
  g.player.surprised = 1.2
  events.push({ type: 'hurtKey' })
  events.push({ type: 'sound', name: 'oops' })
  events.push({ type: 'haptic', style: 'medium', kind: 'hurt' })
  addText(g, clamp(m.x, 60, g.w - 60), g.h - 150, 'Oops!', '#ff8fb1')

  if (g.hearts <= 0) {
    if (g.mode === 'kids') {
      g.hearts = MODES.kids.hearts
      events.push({ type: 'sound', name: 'giantPop' })
      addText(g, g.w / 2, g.h * 0.5, '🫧 BUBBLE RESCUE! 🌟', '#ffd93d', 26)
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
      g.state = 'over'
      events.push({ type: 'gameOver' })
    }
  }
}
