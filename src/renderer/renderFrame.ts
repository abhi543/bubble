import { GameData } from '@/lib/bubble/constants'
import { drawBackground } from './backgrounds'
import { drawGhostRival, drawParticles } from './effects'
import { drawEnemy, drawEnemyStar, drawPlayer, drawPowerUp, drawShot, drawStarDrop } from './entities'

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function render(ctx: CanvasRenderingContext2D, g: GameData) {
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
