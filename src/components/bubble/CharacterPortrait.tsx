'use client'

import { useEffect, useRef } from 'react'
import { CharacterId, FaceExpr } from '@/lib/bubble/constants'
import { drawCharacter, drawPalHat } from '@/renderer/entities'

export function CharacterPortrait({
  id,
  size,
  expr = 'smile',
  hatId,
}: {
  id: CharacterId
  size: number
  expr?: FaceExpr
  hatId?: string
}) {
  const ref = useRef<HTMLCanvasElement | null>(null)
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const ctx = cv.getContext('2d')
    if (!ctx) return
    const dpr = 2
    cv.width = size * dpr
    cv.height = size * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, size, size)
    ctx.save()
    ctx.translate(size / 2, size / 2 + size * 0.05)
    const scale = size / 110
    ctx.scale(scale, scale)
    drawCharacter(ctx, id, expr, 0.4)
    if (hatId && hatId !== 'none') drawPalHat(ctx, hatId, id)
    ctx.restore()
  }, [id, size, expr, hatId])
  return <canvas ref={ref} style={{ width: size, height: size }} aria-hidden />
}
