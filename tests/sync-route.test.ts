import { beforeEach, describe, it, mock } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { createDefaultSave } from '../src/lib/storage.ts'

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@/lib/db') {
      return { url: new URL('../src/lib/db.ts', import.meta.url).href, shortCircuit: true }
    }
    if (specifier === 'next/server') {
      return nextResolve('next/server.js', context)
    }
    return nextResolve(specifier, context)
  },
})

interface StoredRow {
  id: string
  recoveryCode: string
  writeToken: string | null
  data: string
}

const fakeTable = new Map<string, StoredRow>()

function findByCode(code: string): StoredRow | undefined {
  for (const row of fakeTable.values()) {
    if (row.recoveryCode === code) return row
  }
  return undefined
}

const mockDb = {
  playerSave: {
    findUnique: async ({
      where,
      select,
    }: {
      where: { id?: string; recoveryCode?: string }
      select?: Record<string, boolean>
    }) => {
      const row = where.id ? fakeTable.get(where.id) : where.recoveryCode ? findByCode(where.recoveryCode) : undefined
      if (!row) return null
      if (!select) return { ...row }
      const out: Record<string, unknown> = {}
      for (const key of Object.keys(select)) {
        if (select[key]) out[key] = row[key as keyof StoredRow]
      }
      return out
    },
    upsert: async ({
      where,
      create,
      update,
    }: {
      where: { id: string }
      create: StoredRow
      update: Partial<StoredRow>
    }) => {
      const existing = fakeTable.get(where.id)
      const next: StoredRow = existing
        ? { ...existing, ...update }
        : { ...create }
      fakeTable.set(where.id, next)
      return next
    },
  },
}

// Mock @/lib/db before importing route.ts
await mock.module('../src/lib/db.ts', {
  namedExports: { db: mockDb },
})

const { POST, GET } = await import('../src/app/api/sync/route.ts')
const { NextRequest } = await import('next/server')

function makePostRequest(body: string, headers: Record<string, string> = {}, ip = '10.0.0.1') {
  return new NextRequest('http://localhost:3000/api/sync', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': ip,
      ...headers,
    },
    body,
  })
}

function makeGetRequest(query: string, ip = '10.0.0.1') {
  return new NextRequest(`http://localhost:3000/api/sync?${query}`, {
    method: 'GET',
    headers: { 'x-forwarded-for': ip },
  })
}

describe('/api/sync route', () => {
  beforeEach(() => {
    fakeTable.clear()
  })

  it('upserts valid save, protects writeToken, and omits writeToken on GET', async () => {
    const save = createDefaultSave()
    const token = 'write-token-secret-123456'

    const res = await POST(makePostRequest(JSON.stringify(save), { 'x-write-token': token }, '10.0.0.2'))
    assert.equal(res.status, 200)
    const body = await res.json()
    assert.equal(body.success, true)

    // Mismatched writeToken -> 403
    const badRes = await POST(
      makePostRequest(JSON.stringify(save), { 'x-write-token': 'wrong-token-123456789' }, '10.0.0.2')
    )
    assert.equal(badRes.status, 403)

    // GET by recoveryCode returns data without writeToken
    const getRes = await GET(makeGetRequest(`code=${encodeURIComponent(save.profile.recoveryCode)}`, '10.0.0.2'))
    assert.equal(getRes.status, 200)
    const getBody = await getRes.json()
    assert.equal(getBody.success, true)
    assert.equal(getBody.data.profile.id, save.profile.id)
    assert.equal('writeToken' in getBody.data, false)
  })

  it('returns 400 on invalid JSON or invalid Zod schema and 413 on >100KB payload', async () => {
    const badJson = await POST(makePostRequest('{bad json', {}, '10.0.0.3'))
    assert.equal(badJson.status, 400)

    const badSchema = await POST(makePostRequest(JSON.stringify({ profile: { id: '' } }), {}, '10.0.0.3'))
    assert.equal(badSchema.status, 400)

    const huge = 'x'.repeat(101 * 1024)
    const tooLarge = await POST(makePostRequest(huge, {}, '10.0.0.3'))
    assert.equal(tooLarge.status, 413)
  })

  it('returns 409 on recoveryCode collision across different player IDs', async () => {
    const save1 = createDefaultSave()
    const save2 = createDefaultSave()
    save2.profile.recoveryCode = save1.profile.recoveryCode

    const r1 = await POST(makePostRequest(JSON.stringify(save1), { 'x-write-token': 'token-one-12345678' }, '10.0.0.4'))
    assert.equal(r1.status, 200)

    const r2 = await POST(makePostRequest(JSON.stringify(save2), { 'x-write-token': 'token-two-12345678' }, '10.0.0.4'))
    assert.equal(r2.status, 409)
  })

  it('returns 429 when GET rate limit is exceeded for an IP', async () => {
    const ip = '10.0.0.99'
    let lastStatus = 200
    for (let i = 0; i < 31; i++) {
      const res = await GET(makeGetRequest('code=MISSING-CODE-11', ip))
      lastStatus = res.status
    }
    assert.equal(lastStatus, 429)
  })

  it('validates bossRushBestMs bounds, dailyBestDate format, and new modes', async () => {
    const save = createDefaultSave()
    save.mode = 'boss_rush'
    save.bossRushBestMs = 500 // below 1000ms minimum
    const badTime = await POST(makePostRequest(JSON.stringify(save), {}, '10.0.0.5'))
    assert.equal(badTime.status, 400)

    save.bossRushBestMs = 45000
    save.dailyBestDate = 'not-a-date'
    const badDate = await POST(makePostRequest(JSON.stringify(save), {}, '10.0.0.5'))
    assert.equal(badDate.status, 400)

    save.dailyBestDate = '2026-12-25'
    save.dailyStreak = 4
    save.achievements = ['first_boss', 'boss_rush_clear']
    const ok = await POST(makePostRequest(JSON.stringify(save), { 'x-write-token': 'token-ok-123456789' }, '10.0.0.5'))
    assert.equal(ok.status, 200)
  })
})
