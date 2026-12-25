import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

const MAX_PAYLOAD_BYTES = 16 * 1024
const MAX_RECENT_EVENTS = 100
const RATE_LIMIT_WINDOW_MS = 60_000
const RATE_LIMIT_MAX_POST = 120
const RATE_LIMIT_MAX_GET = 30
const MAX_RATE_LIMIT_IPS = 5000

const rateLimitStore = new Map<string, number[]>()
const eventCounts = new Map<string, number>()
const recentEvents: Array<{ name: string; ts: number; props?: Record<string, string | number | boolean> }> = []
let lastUpdatedAt = 0

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  const realIp = req.headers.get('x-real-ip')?.trim()
  return forwarded || realIp || 'unknown'
}

function checkRateLimit(bucketKey: string, limit: number): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now()
  const cutoff = now - RATE_LIMIT_WINDOW_MS
  const existing = rateLimitStore.get(bucketKey) ?? []
  const recent = existing.filter((ts) => ts > cutoff)

  if (recent.length >= limit) {
    const oldest = recent[0] ?? now
    const retryAfterSec = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000))
    rateLimitStore.set(bucketKey, recent)
    return { allowed: false, retryAfterSec }
  }

  if (!rateLimitStore.has(bucketKey) && rateLimitStore.size >= MAX_RATE_LIMIT_IPS) {
    const firstKey = rateLimitStore.keys().next().value
    if (firstKey) rateLimitStore.delete(firstKey)
  }

  recent.push(now)
  rateLimitStore.set(bucketKey, recent)
  return { allowed: true, retryAfterSec: 0 }
}

const telemetrySchema = z.object({
  name: z.string().trim().min(1).max(64),
  ts: z.number().finite().nonnegative().optional(),
  props: z
    .record(
      z.string().trim().min(1).max(32),
      z.union([z.string().max(64), z.number().finite(), z.boolean()])
    )
    .refine((obj) => Object.keys(obj).length <= 12, { message: 'Too many props' })
    .optional(),
})

export async function POST(req: NextRequest) {
  const ip = getClientIp(req)
  const rl = checkRateLimit(`POST:${ip}`, RATE_LIMIT_MAX_POST)
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    )
  }

  try {
    const raw = await req.text()
    if (Buffer.byteLength(raw, 'utf8') > MAX_PAYLOAD_BYTES) {
      return NextResponse.json({ success: false, error: 'Payload too large' }, { status: 413 })
    }

    let rawJson: unknown
    try {
      rawJson = JSON.parse(raw)
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid JSON syntax' }, { status: 400 })
    }

    const parsed = telemetrySchema.safeParse(rawJson)
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid telemetry event',
          details: parsed.error.issues.slice(0, 5).map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        },
        { status: 400 }
      )
    }

    const { name, props, ts } = parsed.data
    const eventTs = ts ?? Date.now()
    eventCounts.set(name, (eventCounts.get(name) ?? 0) + 1)
    recentEvents.push(props ? { name, ts: eventTs, props } : { name, ts: eventTs })
    if (recentEvents.length > MAX_RECENT_EVENTS) {
      recentEvents.splice(0, recentEvents.length - MAX_RECENT_EVENTS)
    }
    lastUpdatedAt = eventTs

    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ success: false, error: 'Failed to record telemetry' }, { status: 500 })
  }
}

export async function GET(req: NextRequest) {
  const ip = getClientIp(req)
  const rl = checkRateLimit(`GET:${ip}`, RATE_LIMIT_MAX_GET)
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    )
  }

  return NextResponse.json({
    success: true,
    counts: Object.fromEntries(eventCounts.entries()),
    recentCount: recentEvents.length,
    lastUpdatedAt,
  })
}
