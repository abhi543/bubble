import { CHARACTERS, clamp, FONT, GameData } from '@/lib/bubble/constants'
import { starPath } from './backgrounds'

export function drawParticles(ctx: CanvasRenderingContext2D, g: GameData) {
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
export function drawGhostRival(ctx: CanvasRenderingContext2D, g: GameData) {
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

