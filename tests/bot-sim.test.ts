import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

registerHooks({
  resolve(specifier, context, nextResolve) {
    let candidateUrl: URL | null = null
    if (specifier.startsWith('@/')) {
      candidateUrl = new URL(`../src/${specifier.slice(2)}`, import.meta.url)
    } else if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith('file:///')) {
      candidateUrl = new URL(specifier, context.parentURL)
    }
    if (candidateUrl) {
      const basePath = fileURLToPath(candidateUrl)
      if (existsSync(basePath)) {
        if (basePath.endsWith('.json')) {
          return { url: candidateUrl.href, format: 'json', shortCircuit: true }
        }
        return { url: candidateUrl.href, shortCircuit: true }
      }
      if (existsSync(`${basePath}.ts`)) {
        return { url: `${candidateUrl.href}.ts`, shortCircuit: true }
      }
      if (existsSync(`${basePath}.tsx`)) {
        return { url: `${candidateUrl.href}.tsx`, shortCircuit: true }
      }
    }
    return nextResolve(specifier, context)
  },
  load(url, context, nextLoad) {
    if (url.startsWith('file:///') && (url.endsWith('.ts') || url.endsWith('.tsx')) && !url.includes('node_modules')) {
      const source = readFileSync(fileURLToPath(url), 'utf8')
      const { outputText } = ts.transpileModule(source, {
        fileName: url,
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
        },
      })
      return { format: 'module', source: outputText, shortCircuit: true }
    }
    return nextLoad(url, context)
  },
})

const { createHeadlessGameState } = await import('../src/engine/types.ts')
const { step } = await import('../src/engine/step.ts')

function assertFiniteGameState(g: ReturnType<typeof createHeadlessGameState>, label: string) {
  assert.ok(Number.isFinite(g.player.x), `${label}: player.x must be finite`)
  assert.ok(Number.isFinite(g.score), `${label}: score must be finite`)
  assert.ok(Number.isFinite(g.hearts), `${label}: hearts must be finite`)
  assert.ok(Number.isFinite(g.time), `${label}: time must be finite`)
  for (const s of g.shots) {
    assert.ok(Number.isFinite(s.x) && Number.isFinite(s.y), `${label}: shot coords must be finite`)
  }
  for (const m of g.monsters) {
    assert.ok(Number.isFinite(m.x) && Number.isFinite(m.y), `${label}: monster coords must be finite`)
  }
}

function runPlaytestBot(opts: {
  mode: 'kids' | 'adults' | 'endless' | 'boss_rush' | 'daily' | 'zen'
  level: number
  ticks?: number
}) {
  const g = createHeadlessGameState({
    mode: opts.mode,
    level: opts.level,
    state: 'playing',
    w: 480,
    h: 720,
    hearts: 10,
  })
  const bouncedShots = new WeakSet<(typeof g.shots)[number]>()
  const ticks = opts.ticks ?? 1200 // 20 seconds of simulated gameplay at 60 FPS
  let totalEvents = 0

  for (let i = 0; i < ticks; i++) {
    if (g.state !== 'playing') break

    // Simple AI: track lowest active enemy (or center if none)
    let targetX = g.w / 2
    if (g.monsters.length > 0) {
      let lowest = g.monsters[0]
      for (const m of g.monsters) {
        if (m.y > lowest.y) lowest = m
      }
      targetX = lowest.x
    }

    const dx = targetX - g.player.x
    const events = step(
      g,
      1 / 60,
      {
        left: dx < -8,
        right: dx > 8,
        shoot: true,
      },
      { reducedMotion: true, bouncedShots }
    )
    totalEvents += events.length

    if (i % 120 === 0) {
      assertFiniteGameState(g, `${opts.mode}@L${opts.level}#${i}`)
    }
  }

  assertFiniteGameState(g, `${opts.mode}@L${opts.level}:end`)
  return { g, totalEvents }
}

describe('headless AI playtest bot (tests/bot-sim.test.ts)', () => {
  const scenarios: Array<{
    name: string
    mode: 'kids' | 'adults' | 'endless' | 'boss_rush' | 'daily' | 'zen'
    level: number
  }> = [
    { name: 'Kids Mode Level 1', mode: 'kids', level: 0 },
    { name: 'Adults Mode World 4 (ice_bounce)', mode: 'adults', level: 32 },
    { name: 'Adults Mode World 1 Boss', mode: 'adults', level: 9 },
    { name: 'Boss Rush Gauntlet #1', mode: 'boss_rush', level: 0 },
    { name: 'Boss Rush Gauntlet #12 (Stella)', mode: 'boss_rush', level: 11 },
    { name: 'Daily Pop Challenge', mode: 'daily', level: 0 },
    { name: 'Zen Pop Cozy Mode', mode: 'zen', level: 0 },
  ]

  for (const s of scenarios) {
    it(`simulates ${s.name} cleanly with zero NaNs or crashes`, () => {
      const { g, totalEvents } = runPlaytestBot({ mode: s.mode, level: s.level, ticks: 1200 })
      assert.ok(totalEvents > 0, `${s.name} should emit simulation events`)
      assert.ok(g.popped > 0 || g.score > 0 || g.state === 'levelClear', `${s.name} should make progress`)
    })
  }
})
