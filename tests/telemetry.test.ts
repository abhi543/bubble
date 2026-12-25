import { beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { clearTelemetry, getTelemetrySummary, trackEvent } from '../src/lib/telemetry.ts'

function installBrowserStubs() {
  const store = new Map<string, string>()
  const localStorageStub = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v)
    },
    removeItem: (k: string) => {
      store.delete(k)
    },
    clear: () => {
      store.clear()
    },
  }
  ;(globalThis as Record<string, unknown>).window = { location: { protocol: 'https:', origin: 'https://example.com' } }
  ;(globalThis as Record<string, unknown>).localStorage = localStorageStub
  Object.defineProperty(globalThis, 'navigator', {
    value: { onLine: false },
    configurable: true,
  })
}

describe('telemetry.ts', () => {
  beforeEach(() => {
    installBrowserStubs()
    clearTelemetry()
  })

  it('tracks bounded event counts and recent events in localStorage', () => {
    trackEvent('mode_select', { mode: 'boss_rush' })
    trackEvent('level_start', { level: 1, mode: 'kids' })
    trackEvent('level_start', { level: 2, mode: 'kids' })

    const summary = getTelemetrySummary()
    assert.equal(summary.counts.mode_select, 1)
    assert.equal(summary.counts.level_start, 2)
    assert.equal(summary.recent.length, 3)
    assert.equal(summary.recent[0]?.name, 'mode_select')
  })

  it('caps recent events at 50', () => {
    for (let i = 0; i < 65; i++) {
      trackEvent('level_win', { level: i })
    }
    const summary = getTelemetrySummary()
    assert.equal(summary.counts.level_win, 65)
    assert.equal(summary.recent.length, 50)
    assert.equal(summary.recent[49]?.props?.level, 64)
  })
})
