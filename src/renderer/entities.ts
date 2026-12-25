import {
  BOSSES,
  CHARACTERS,
  CharacterId,
  clamp,
  COLORS,
  EnemyStar,
  FaceExpr,
  FONT,
  GameData,
  Monster,
  POWERUPS,
  PowerUpDrop,
  Shot,
  StarDrop,
} from '@/lib/bubble/constants'
import { circle, palFace, roundRectPath, starPath, withAlpha } from './backgrounds'

export function heartPath(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath()
  ctx.moveTo(x, y + s * 0.9)
  ctx.bezierCurveTo(x - s * 1.2, y + s * 0.1, x - s * 0.75, y - s * 0.9, x, y - s * 0.25)
  ctx.bezierCurveTo(x + s * 0.75, y - s * 0.9, x + s * 1.2, y + s * 0.1, x, y + s * 0.9)
  ctx.closePath()
}

/* 🚀🐬🐰🤖 THE PLAYER — whichever pal you picked on the selection screen!
   Each friend bobs at their own speed (CHARACTERS.bobAmp/bobSpeed) and
   shows a different face: smile · surprised (lost a heart) · cheer (level done). */
export function drawPlayer(ctx: CanvasRenderingContext2D, g: GameData) {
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

export function drawPalHat(ctx: CanvasRenderingContext2D, hatId: string, id: CharacterId) {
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

export function drawCharacter(ctx: CanvasRenderingContext2D, id: CharacterId, expr: FaceExpr, t: number, blink = false) {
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
export function crownPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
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
export function drawEnemy(ctx: CanvasRenderingContext2D, m: Monster, time: number) {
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
export function drawBoss(ctx: CanvasRenderingContext2D, m: Monster, time: number) {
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
export function drawBossBadge(ctx: CanvasRenderingContext2D, m: Monster) {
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
export function drawShot(ctx: CanvasRenderingContext2D, s: Shot, time: number, vfx = 'classic') {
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
export function drawPowerUp(ctx: CanvasRenderingContext2D, u: PowerUpDrop, time: number) {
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
export function drawEnemyStar(ctx: CanvasRenderingContext2D, es: EnemyStar) {
  ctx.save()
  starPath(ctx, es.x, es.y, 12, 5, 5, es.rot)
  ctx.fillStyle = es.color || '#ef4444'
  ctx.fill()
  ctx.restore()
}

export function drawStarDrop(ctx: CanvasRenderingContext2D, st: StarDrop) {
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
