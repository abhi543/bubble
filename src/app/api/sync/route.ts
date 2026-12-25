import { timingSafeEqual } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'

const MAX_PAYLOAD_BYTES = 100 * 1024
const RATE_LIMIT_WINDOW_MS = 60_000
const RATE_LIMIT_MAX_GET = 30
const RATE_LIMIT_MAX_POST = 60
const MAX_RATE_LIMIT_IPS = 5000

const rateLimitStore = new Map<string, number[]>()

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

function tokensMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8')
  const bufB = Buffer.from(b, 'utf8')
  if (bufA.length !== bufB.length) return false
  return timingSafeEqual(bufA, bufB)
}

const levelRecordSchema = z.object({
  status: z.enum(['locked', 'unlocked', 'completed']),
  stars: z.number().int().min(0).max(3),
  highScore: z.number().int().min(0).max(100_000_000),
  bossDefeated: z.boolean(),
  clearedAt: z.number().finite().nonnegative().nullable(),
})

const boundedLevelMapSchema = z
  .record(z.string().regex(/^\d{1,3}$/), levelRecordSchema)
  .refine((rec) => Object.keys(rec).length <= 130, { message: 'Too many level records' })

const savedGameDataSchema = z.object({
  profile: z.object({
    id: z.string().trim().min(1).max(64),
    recoveryCode: z.string().trim().min(1).max(64),
    displayName: z.string().trim().min(1).max(64),
    activeCharacter: z.string().trim().min(1).max(32),
    createdAt: z.number().finite().nonnegative(),
    lastSyncAt: z.number().finite().nonnegative(),
  }),
  mode: z.enum(['kids', 'adults', 'endless', 'boss_rush', 'daily', 'zen']),
  kidsHighestLevel: z.number().int().min(0).max(120),
  adultsHighestLevel: z.number().int().min(0).max(120),
  kidsStarsTotal: z.number().int().min(0).max(10_000),
  adultsStarsTotal: z.number().int().min(0).max(10_000),
  kidsLevelsRecord: boundedLevelMapSchema,
  adultsLevelsRecord: boundedLevelMapSchema,
  unlockedCharacters: z.array(z.string().trim().min(1).max(32)).max(20),
  unlockedCosmetics: z.array(z.string().trim().min(1).max(32)).max(50),
  activeCosmetic: z.string().trim().max(32).optional(),
  activeBooster: z.string().trim().max(32).nullable().optional(),
  activeVFX: z.string().trim().max(32).optional(),
  unlockedVFX: z.array(z.string().trim().min(1).max(32)).max(50).optional(),
  unlockedStickers: z.array(z.string().trim().min(1).max(32)).max(100).optional(),
  islandItems: z.array(z.string().trim().min(1).max(32)).max(50).optional(),
  zenUnlocked: z.boolean().optional(),
  totalStars: z.number().int().min(0).max(100_000_000),
  totalScore: z.number().int().min(0).max(100_000_000).optional(),
  endlessHighScore: z.number().int().min(0).max(100_000_000).optional(),
  bestEndlessScore: z.number().int().min(0).max(100_000_000).optional(),
  endlessMaxWave: z.number().int().min(0).max(100_000).optional(),
  achievements: z.array(z.string().trim().min(1).max(64)).max(100).optional(),
  bossRushBestMs: z.number().int().min(1000).max(86_400_000).optional(),
  dailyBestDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  dailyStreak: z.number().int().min(0).max(10_000).optional(),
  writeToken: z.string().trim().min(16).max(128).optional(),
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

    const parsed = savedGameDataSchema.safeParse(rawJson)
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid payload',
          details: parsed.error.issues.slice(0, 5).map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        },
        { status: 400 }
      )
    }

    const { writeToken: bodyToken, ...saveData } = parsed.data
    const headerToken = req.headers.get('x-write-token')?.trim()
    const writeToken = headerToken || bodyToken
    const code = saveData.profile.recoveryCode.toUpperCase()
    const id = saveData.profile.id

    const existingById = await db.playerSave.findUnique({
      where: { id },
      select: { id: true, writeToken: true },
    })

    if (existingById?.writeToken) {
      if (!writeToken || !tokensMatch(writeToken, existingById.writeToken)) {
        return NextResponse.json({ success: false, error: 'Forbidden: invalid write token' }, { status: 403 })
      }
    }

    const existingByCode = await db.playerSave.findUnique({
      where: { recoveryCode: code },
      select: { id: true },
    })
    if (existingByCode && existingByCode.id !== id) {
      return NextResponse.json({ success: false, error: 'Recovery code already in use' }, { status: 409 })
    }

    const serialized = JSON.stringify({
      ...saveData,
      profile: {
        ...saveData.profile,
        recoveryCode: code,
      },
    })

    await db.playerSave.upsert({
      where: { id },
      create: {
        id,
        recoveryCode: code,
        writeToken: writeToken ?? null,
        data: serialized,
      },
      update: {
        recoveryCode: code,
        ...(existingById?.writeToken == null && writeToken ? { writeToken } : {}),
        data: serialized,
      },
    })

    return NextResponse.json({
      success: true,
      lastSyncAt: Date.now(),
      serverAcknowledged: true,
    })
  } catch {
    return NextResponse.json({ success: false, error: 'Failed to sync save profile' }, { status: 500 })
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

  try {
    const { searchParams } = new URL(req.url)
    const code = searchParams.get('code')?.toUpperCase().trim().slice(0, 64)
    const playerId = (searchParams.get('playerId') || searchParams.get('id'))?.trim().slice(0, 64)

    if (!code && !playerId) {
      return NextResponse.json({ success: false, error: 'Missing code or id parameter' }, { status: 400 })
    }

    const record = code
      ? await db.playerSave.findUnique({ where: { recoveryCode: code }, select: { data: true } })
      : await db.playerSave.findUnique({ where: { id: playerId! }, select: { data: true } })

    if (!record) {
      return NextResponse.json({ success: false, error: 'Save profile not found' }, { status: 404 })
    }

    const data = JSON.parse(record.data)
    return NextResponse.json({ success: true, data })
  } catch {
    return NextResponse.json({ success: false, error: 'Failed to load save profile' }, { status: 500 })
  }
}

