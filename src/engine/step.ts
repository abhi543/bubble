import {
  BOSSES,
  clamp,
  COLORS,
  GameData,
  getModeConfig,
  lerp,
  pick,
  PU,
  rand,
  Shot,
} from '@/lib/bubble/constants'
import {
  collectPowerUp,
  collectStar,
  defeatBoss,
  fireShot,
  giantBurst,
  loseHeart,
} from './combat'
import {
  addText,
  applyWorldGimmickToEnemy,
  burst,
  fireworks,
  stepPlayerMovement,
  stepShotMotion,
  updateParticles,
} from './physics'
import {
  getActiveLevelConfig,
  getWorldForGame,
  goalOf,
  spawnBoss,
  spawnMonster,
  spawnPowerUp,
} from './spawner'
import { InputState, StepEvent } from './types'

export interface StepOptions {
  reducedMotion?: boolean
  bouncedShots?: WeakSet<Shot>
}

export function step(g: GameData, dt: number, input: InputState, opts: StepOptions = {}): StepEvent[] {
  const events: StepEvent[] = []
  const reducedMotion = opts.reducedMotion ?? false
  const bouncedShots = opts.bouncedShots

  g.time += dt
  g.et += dt * (g.active?.type === 'slow' ? 0.5 : 1)
  if (g.player.surprised > 0) g.player.surprised -= dt
  if (g.player.cheer > 0) g.player.cheer -= dt
  g.player.blink -= dt
  if (g.player.blink < -0.15) g.player.blink = rand(2, 4.5)

  for (const c of g.clouds) {
    c.x -= c.v * dt
    if (c.x < -120) {
      c.x = g.w + 120
      c.y = rand(30, g.h * 0.35)
    }
  }

  updateParticles(g, g.state === 'paused' ? 0 : dt)
  if (g.state !== 'playing') return events

  if (g.frenzyActive) {
    g.frenzyTimer -= dt
    g.frenzyMeter = Math.max(0, (g.frenzyTimer / 6) * 100)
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
    }
  } else if (g.frenzyMeter > 0) {
    g.frenzyMeter = Math.max(0, g.frenzyMeter - dt * 4.5)
  }

  if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 32)
  if (g.dashCooldown > 0) g.dashCooldown = Math.max(0, g.dashCooldown - dt)
  if (g.dashInvuln > 0) g.dashInvuln = Math.max(0, g.dashInvuln - dt)
  if (g.laserTimer > 0) g.laserTimer = Math.max(0, g.laserTimer - dt)
  if (g.tsunamiActive > 0) g.tsunamiActive = Math.max(0, g.tsunamiActive - dt)

  if (g.decayTimer > 0) {
    g.decayTimer -= dt
    if (g.decayTimer <= 0) g.decayTimer = 0
  } else if (g.decayMultiplier > 1.0) {
    g.decayMultiplier = Math.max(1.0, g.decayMultiplier - dt * 0.75)
  }

  const bossEnemy = g.monsters.find((m) => m.boss >= 0)
  const bossCritical = Boolean(bossEnemy && bossEnemy.hp / bossEnemy.maxHp <= 0.35)
  const dangerHearts = g.hearts === 1
  events.push({
    type: 'climax',
    active: Boolean(bossCritical || dangerHearts || g.frenzyActive),
    bossActive: Boolean(bossEnemy),
  })

  stepPlayerMovement(g, dt, input, events)
  if (input.shoot) fireShot(g, events)

  const p = g.player
  const palY = g.h - 96
  const worldGimmick = getWorldForGame(g).gimmickType
  const L = getActiveLevelConfig(g)
  const goal = goalOf(g)
  const progress = goal <= 0 ? 1 : Math.min(1, g.popped / goal)

  g.spawnT -= dt
  if (g.spawnT <= 0 && g.monsters.length < L.maxOnScreen && g.popped < goal) {
    spawnMonster(g, L, events)
    const gap = lerp(L.spawnEvery, L.spawnEveryMin, progress) * (g.turbo ? 0.12 : 1) * rand(0.75, 1.25)
    g.spawnT = gap
  }

  if (g.mode === 'endless' && (g.endlessWave || 1) % 5 !== 0 && g.popped >= goal && g.monsters.length === 0) {
    events.push({ type: 'perkDraft' })
    return events
  }

  if (g.mode === 'boss_rush' && !g.bossSpawned && !bossEnemy) {
    spawnBoss(g, events)
  }

  g.puSpawnT -= dt
  const pityTrigger = g.mode === 'kids' && g.hearts <= 2 && g.powerups.length === 0
  if ((g.puSpawnT <= 0 || pityTrigger) && g.powerups.length < 2) {
    spawnPowerUp(g)
    const range = g.level === 0 ? PU.everyLevel1 : PU.every
    g.puSpawnT = rand(range[0], range[1]) * (g.turbo ? 0.25 : 1)
  }

  const slowF = g.active?.type === 'slow' ? 0.5 : 1
  const fall = lerp(L.fallSpeed, L.fallSpeedMax, progress)
  for (let i = g.monsters.length - 1; i >= 0; i--) {
    const m = g.monsters[i]
    m.wob += m.wobSpeed * dt * slowF
    m.blink -= dt
    if (m.blink < -0.15) m.blink = rand(2, 4)
    if (m.hitFlash > 0) m.hitFlash -= dt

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
          defeatBoss(g, i, events)
        }
        continue
      }

      if (!m.settled) {
        m.y += 90 * dt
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
      case 'straight':
        m.y += fall * m.speedMul * slowF * dt
        break
      case 'zigzag':
        m.y += fall * m.speedMul * slowF * dt
        m.x = clamp(m.baseX + Math.sin(m.wob) * m.drift, m.r, g.w - m.r)
        break
      case 'bounce':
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
      case 'spin':
        m.y += fall * m.speedMul * slowF * dt
        m.x = clamp(m.baseX + Math.sin(m.wob) * m.drift * 0.5, m.r, g.w - m.r)
        m.spin += dt * 4.5 * slowF
        break
      case 'drift':
        m.y += fall * m.speedMul * slowF * dt
        m.x += m.vx * dt * slowF
        if (m.x < -m.r) m.x = g.w + m.r
        if (m.x > g.w + m.r) m.x = -m.r
        break
      case 'fade':
        m.y += fall * m.speedMul * slowF * dt
        m.x = clamp(m.baseX + Math.sin(m.wob) * m.drift * 0.6, m.r, g.w - m.r)
        m.alpha = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(g.et * 1.7 + m.wob))
        break
      case 'puffer':
        m.y += fall * m.speedMul * slowF * dt
        m.x = clamp(m.baseX + Math.sin(m.wob) * m.drift * 0.4, m.r, g.w - m.r)
        break
      case 'trail':
        m.y += fall * m.speedMul * slowF * dt
        m.x = clamp(m.baseX + Math.sin(m.wob * 0.8) * m.drift * 0.7, m.r, g.w - m.r)
        break
      case 'dive': {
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
      case 'armored':
        m.y += fall * m.speedMul * slowF * dt
        m.x = clamp(m.baseX + Math.sin(m.wob * 0.5) * m.drift * 0.3, m.r, g.w - m.r)
        break
      case 'mitosis':
        m.y += fall * m.speedMul * slowF * dt
        m.x = clamp(m.baseX + Math.sin(m.wob * 1.5) * m.drift * 0.9, m.r, g.w - m.r)
        break
      case 'teleport':
        m.y += fall * m.speedMul * slowF * dt
        m.x = clamp(m.baseX + Math.sin(Math.floor(g.et * 1.2)) * (g.w * 0.25), m.r, g.w - m.r)
        break
    }

    applyWorldGimmickToEnemy(m, worldGimmick, fall, slowF, g.time, g.w, dt)

    if (m.move === 'dive' && !m.nearMissed && m.y > palY - 80 && m.y < palY + 20) {
      const mdx = p.x - m.x
      const mdy = palY - 14 - m.y
      const mdistSq = mdx * mdx + mdy * mdy
      if (mdistSq >= 38 * 38 && mdistSq < 78 * 78) {
        m.nearMissed = true
        g.bulletTime = g.mode === 'endless' && g.perks?.includes('matrix') ? 0.75 : 0.35
        g.shake = 6
        g.frenzyMeter = Math.min(100, g.frenzyMeter + 20)
        events.push({ type: 'sound', name: 'pop' })
        events.push({ type: 'haptic', style: 'medium', kind: 'nearMiss' })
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
        g.shield = false
        events.push({ type: 'sound', name: 'shieldPop' })
        events.push({ type: 'haptic', style: 'medium', kind: 'hurt' })
        addText(g, clamp(m.x, 60, g.w - 60), g.h - 140, 'Shield saved you!', '#3fa8d8', 20)
        for (let k = 0; k < 10; k++) {
          g.parts.push({
            x: g.player.x,
            y: g.h - 120,
            vx: rand(-150, 150),
            vy: rand(-180, -20),
            life: rand(0.4, 0.8),
            maxLife: 0.8,
            color: pick(['#bfe9ff', '#ffffff', '#8fd8ff']),
            size: rand(3, 5),
            rot: 0,
            vr: rand(-5, 5),
            kind: 'sparkle',
          })
        }
      } else {
        loseHeart(g, m, events)
      }
      if (g.state !== 'playing') return events
    }
  }

  const hasBoss = g.monsters.some((m) => m.boss >= 0)
  const maxStarsAllowed = hasBoss ? 6 : g.mode === 'kids' ? 2 : 4
  if (g.enemyStars.length < maxStarsAllowed) {
    for (const m of g.monsters) {
      if (m.y < 40 || m.y > g.h - 160) continue
      if (m.koTimer !== undefined && m.koTimer > 0) continue
      if (m.shootT === undefined) m.shootT = rand(3.0, 7.0)
      m.shootT -= dt * slowF
      if (m.shootT <= 0 && g.enemyStars.length < maxStarsAllowed) {
        const isBoss = m.boss >= 0
        const phase = isBoss ? m.bossPhase ?? 1 : 1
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
        const spreads = isBoss ? (phase === 3 ? [-34, 0, 34] : phase === 2 ? [-20, 20] : [0]) : [0]

        for (const sp of spreads) {
          if (g.enemyStars.length >= maxStarsAllowed) break
          g.enemyStars.push({
            x: m.x,
            y: m.y + m.r + 4,
            vx: aimFactor + sp,
            vy: starVy,
            rot: rand(0, Math.PI * 2),
            vr: rand(2.5, 5.0) * (Math.random() < 0.5 ? -1 : 1),
            color: m.boss >= 0 ? '#ffd93d' : '#ff9f43',
          })
        }
      }
    }
  }

  for (let i = g.enemyStars.length - 1; i >= 0; i--) {
    const es = g.enemyStars[i]
    es.y += es.vy * slowF * dt
    es.x += es.vx * slowF * dt
    es.rot += es.vr * dt

    const dx = p.x - es.x
    const dy = palY - 14 - es.y
    const distSq = dx * dx + dy * dy

    if (distSq < 34 * 34) {
      g.enemyStars.splice(i, 1)
      if (g.dashInvuln > 0) {
        g.score += 2
        events.push({ type: 'persistStars', score: g.score })
        addText(g, p.x, palY - 40, 'PHASE DODGE! +2⭐', '#38bdf8', 18)
        continue
      }
      if (g.shield) {
        g.shield = false
        events.push({ type: 'sound', name: 'shieldPop' })
        events.push({ type: 'haptic', style: 'medium', kind: 'hurt' })
        addText(g, p.x, palY - 40, 'Shield blocked!', '#3fa8d8', 20)
        burst(g, es.x, es.y, '#8fd8ff')
      } else {
        loseHeart(g, {
          id: -1,
          x: es.x,
          y: es.y,
          baseX: es.x,
          r: 14,
          color: es.color,
          type: 'blobby',
          move: 'straight',
          boss: -1,
          hp: 1,
          maxHp: 1,
          wob: 0,
          wobSpeed: 1,
          drift: 0,
          speedMul: 1,
          blink: 1,
          vx: 0,
          alpha: 1,
          hitFlash: 0,
          spin: 0,
          settled: true,
          targetY: 0,
        }, events)
      }
      if (g.state !== 'playing') return events
      continue
    }

    if (!es.nearMissed && g.dashInvuln <= 0 && distSq >= 34 * 34 && distSq < 68 * 68) {
      es.nearMissed = true
      g.bulletTime = g.mode === 'endless' && g.perks?.includes('matrix') ? 0.75 : 0.35
      g.shake = 5
      g.frenzyMeter = Math.min(100, g.frenzyMeter + 15)
      events.push({ type: 'sound', name: 'pop' })
      events.push({ type: 'haptic', style: 'medium', kind: 'nearMiss' })
      addText(g, p.x, palY - 45, '⚡ CLOSE CALL! +15% RUSH', '#38bdf8', 18)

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
      break
    }

    if (es.y > g.h + 40) {
      g.enemyStars.splice(i, 1)
    }
  }

  for (let i = g.shots.length - 1; i >= 0; i--) {
    const s = g.shots[i]
    stepShotMotion(s, worldGimmick, g, dt, bouncedShots)
    if (s.y < -50 || s.y > g.h + 80 || s.x < -80 || s.x > g.w + 80) {
      g.shots.splice(i, 1)
      continue
    }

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
        giantBurst(g, s.x, s.y, events)
        if (g.state !== 'playing') return events
      }
      continue
    }

    let got = false
    for (let j = g.powerups.length - 1; j >= 0; j--) {
      const u = g.powerups[j]
      const dx = s.x - u.x
      const dy = s.y - u.y
      const rr = u.r + s.r
      if (dx * dx + dy * dy < rr * rr) {
        g.powerups.splice(j, 1)
        collectPowerUp(g, u.type, u.x, u.y, events)
        got = true
        break
      }
    }
    if (!got) {
      for (let j = g.starDrops.length - 1; j >= 0; j--) {
        const st = g.starDrops[j]
        const dx = s.x - st.x
        const dy = s.y - st.y
        const rr = 20 + s.r
        if (dx * dx + dy * dy < rr * rr) {
          g.starDrops.splice(j, 1)
          collectStar(g, st, events)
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
      if (m.type === 'ghosty' && m.alpha < 0.55) continue
      const dx = s.x - m.x
      const dy = s.y - m.y
      const radiusTolerance = g.mode === 'kids' ? 1.35 : 1.05
      const rr = (m.r + s.r) * radiusTolerance
      if (dx * dx + dy * dy < rr * rr) {
        if (s.pierce && s.pierce > 1) {
          if (!s.hitIds) s.hitIds = []
          if (s.hitIds.includes(m.id)) continue
          s.hitIds.push(m.id)
          s.pierce--
        } else {
          g.shots.splice(i, 1)
        }
        m.hp--
        m.hitFlash = 0.25
        if (m.boss >= 0) {
          events.push({ type: 'sound', name: 'bossHit' })
          events.push({ type: 'haptic', style: 'heavy', kind: 'bossHit' })
          g.shake = 8
          g.hitStop = reducedMotion ? 0 : 0.05
          g.score++
          events.push({ type: 'persistStars', score: g.score })
          g.ultCharge = Math.min(100, (g.ultCharge || 0) + 3)
          addText(g, m.x + rand(-20, 20), m.y - m.r * 0.4, pick(['Boing!', 'Boop!', 'Pop!']), '#f278ab', 20)
          addText(g, m.x + 28, m.y - m.r * 0.4 - 24, '+1⭐', '#e8a800', 14)

          const prevPhase = m.bossPhase ?? 1
          const hpRatio = m.hp / m.maxHp
          const newPhase = hpRatio <= 0.33 ? 3 : hpRatio <= 0.66 ? 2 : 1
          if (newPhase > prevPhase && m.hp > 0) {
            m.bossPhase = newPhase
            g.shake = 16
            g.bulletTime = 0.4
            if (!reducedMotion) g.hitStop = 0.05
            events.push({ type: 'sound', name: 'powerUp' })
            events.push({ type: 'haptic', style: 'medium', kind: 'bossPhase' })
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
            m.hp = 0
            m.koTimer = 1.6
            g.bulletTime = 1.6
            g.shake = 12
            events.push({ type: 'sound', name: 'frenzyStart' })
            events.push({ type: 'haptic', style: 'heavy', kind: 'ultimate' })
            addText(g, m.x, m.y - m.r - 30, '👑 K.O.!', '#ffd93d', 34)
          }
        } else if (m.hp <= 0) {
          g.monsters.splice(j, 1)
          burst(g, m.x, m.y, m.color)
          g.popped++
          g.score++
          events.push({ type: 'persistStars', score: g.score })
          events.push({ type: 'sound', name: 'popFor', char: g.character, streak: g.streak })
          events.push({ type: 'haptic', style: 'light', kind: 'pop' })

          if (bouncedShots?.has(s)) events.push({ type: 'achievement', id: 'bank_shot_ace' })
          if (g.vfx === 'candy') events.push({ type: 'achievement', id: 'candy_popper' })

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

          const maxMul = g.mode === 'endless' && g.perks?.includes('adrenaline') ? 5.0 : 3.5
          const dDuration = g.mode === 'endless' && g.perks?.includes('adrenaline') ? 3.8 : 2.6
          g.decayTimer = dDuration
          g.decayMultiplier = Math.min(maxMul, Number((g.decayMultiplier + 0.25).toFixed(2)))
          const bonusStars = Math.floor(g.decayMultiplier) - 1
          if (bonusStars > 0) {
            g.score += bonusStars
            events.push({ type: 'persistStars', score: g.score })
            addText(g, m.x + 28, m.y - m.r * 0.4 - 24, `+${bonusStars}⭐ RUSH!`, '#f59e0b', 15)
          }

          if (g.mode === 'endless') {
            g.endlessPopsInWave = (g.endlessPopsInWave || 0) + 1
            g.shieldPopsCount = (g.shieldPopsCount || 0) + 1

            if (g.perks?.includes('shield') && g.shieldPopsCount >= 15) {
              g.shieldPopsCount = 0
              if (!g.shield) {
                g.shield = true
                events.push({ type: 'sound', name: 'powerUp' })
                addText(g, g.player.x, g.h - 130, '🫧 KINETIC WARD READY!', '#38bdf8', 20)
              }
            }

            if (g.perks?.includes('siphon') && g.endlessPopsInWave % 25 === 0) {
              const maxH = getModeConfig(g.mode).hearts
              if (g.hearts < maxH) {
                g.hearts++
                events.push({ type: 'sound', name: 'powerUp' })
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

          g.streak++
          if (g.streak >= 3) {
            const streakBonus = Math.min(3, Math.floor(g.streak / 3))
            g.score += streakBonus
            events.push({ type: 'persistStars', score: g.score })
            addText(g, m.x, m.y - 32, `${g.streak}x STREAK! +${streakBonus}⭐`, '#ff007f', 18)
          }

          if (!g.frenzyActive) {
            const gain = g.mode === 'kids' ? 18 : 13
            g.frenzyMeter = Math.min(100, g.frenzyMeter + gain)
            if (g.frenzyMeter >= 100) {
              g.frenzyActive = true
              g.frenzyTimer = 6.0
              fireworks(g)
              events.push({ type: 'sound', name: 'frenzyStart' })
              addText(g, g.w / 2, g.h * 0.42, '⚡ BUBBLE RUSH ACTIVATED! ⚡', '#ff007f', 28)
              addText(g, g.w / 2, g.h * 0.42 + 32, '🌈 UNLIMITED RAINBOW SHOTS! 🌈', '#ffd93d', 20)
            }
          }

          const ultGain = g.mode === 'kids' ? 7.5 : 5.0
          const prevUlt = g.ultCharge || 0
          g.ultCharge = Math.min(100, prevUlt + ultGain)
          if (prevUlt < 100 && g.ultCharge >= 100) {
            events.push({ type: 'sound', name: 'newFriend' })
            g.shake = 8
            addText(g, g.player.x, g.h - 130, '💥 ULTIMATE READY! (E)', '#ffd93d', 22)
          }

          if (Math.random() < PU.starChance) {
            g.starDrops.push({ x: m.x, y: m.y, vx: rand(-50, 50), vy: -90, rot: rand(0, 6), vr: rand(-5, 5), alpha: 1 })
          }
          if (g.streak >= 10) events.push({ type: 'achievement', id: 'frenzy_10' })

          if (g.mode === 'endless') {
            if ((g.endlessWave || 1) % 5 === 0) {
              if (g.popped >= goal && !g.bossSpawned) spawnBoss(g, events)
            } else if (g.popped >= goal && g.monsters.length === 0) {
              events.push({ type: 'perkDraft' })
            }
          } else if (g.mode !== 'zen') {
            if (g.popped >= goal && !g.bossSpawned) spawnBoss(g, events)
          }
        } else {
          if (s.kind === 'water') {
            m.speedMul = Math.max(0.45, m.speedMul * 0.85)
          }
          events.push({ type: 'sound', name: 'giggle' })
          addText(g, m.x, m.y - m.r - 8, 'Tee-hee!', '#5f7d9c', 18)
        }
        break
      }
    }
    if (g.state !== 'playing') return events
  }

  if (g.active) {
    g.active.t -= dt
    if (g.active.t <= 0) {
      g.active = null
    }
  }

  const magnetOn = g.active?.type === 'magnet' || (g.mode === 'endless' && g.perks?.includes('magnet'))
  for (let i = g.powerups.length - 1; i >= 0; i--) {
    const u = g.powerups[i]
    u.phase += dt * 2.2
    if (magnetOn) {
      u.x += (g.player.x - u.x) * 4.5 * dt
      u.y += (palY - 12 - u.y) * 4.5 * dt
    } else {
      u.y += u.vy * dt
      u.x = clamp(u.baseX + Math.sin(u.phase) * 24, u.r + 10, g.w - u.r - 10)
    }
    const dxp = g.player.x - u.x
    const dyp = palY - 12 - u.y
    if (dxp * dxp + dyp * dyp < (u.r + 34) * (u.r + 34)) {
      g.powerups.splice(i, 1)
      collectPowerUp(g, u.type, u.x, u.y, events)
      continue
    }
    if (u.y > g.h - 40) {
      u.alpha -= dt * 1.8
      if (u.alpha <= 0) g.powerups.splice(i, 1)
    }
  }

  for (let i = g.starDrops.length - 1; i >= 0; i--) {
    const st = g.starDrops[i]
    st.rot += st.vr * dt
    if (magnetOn) {
      st.x += (g.player.x - st.x) * 6 * dt
      st.y += (palY - 12 - st.y) * 6 * dt
    } else {
      st.vy += 280 * dt
      st.x += st.vx * dt
      st.y += st.vy * dt
    }
    const dxp = g.player.x - st.x
    const dyp = palY - 10 - st.y
    if (dxp * dxp + dyp * dyp < 46 * 46) {
      g.starDrops.splice(i, 1)
      collectStar(g, st, events)
      continue
    }
    if (st.y > g.h - 30) {
      st.alpha -= dt * 2
      if (st.alpha <= 0) g.starDrops.splice(i, 1)
    }
  }

  return events
}
