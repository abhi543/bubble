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

describe('headless engine (src/engine/)', () => {
  it('creates valid initial state and steps player movement & shooting', () => {
    const g = createHeadlessGameState({ mode: 'kids', level: 0, state: 'playing', w: 480, h: 720 })
    const startX = g.player.x

    const moveEvents = step(g, 1 / 60, { left: false, right: true, shoot: false })
    assert.ok(g.player.x > startX, 'player should move right')
    assert.ok(moveEvents.some((e) => e.type === 'onboarding' && e.action === 'move'))

    const shootEvents = step(g, 1 / 60, { left: false, right: false, shoot: true })
    assert.ok(g.shots.length >= 1, 'player should fire a bubble shot')
    assert.ok(shootEvents.some((e) => e.type === 'sound' && e.name === 'shoot'))
  })

  it('does not spawn enemies or fire shots while paused', () => {
    const g = createHeadlessGameState({ mode: 'adults', level: 5, state: 'paused' })
    const spawnBefore = g.spawnT
    const events = step(g, 0.5, { left: true, right: false, shoot: true })
    assert.equal(g.spawnT, spawnBefore)
    assert.equal(g.monsters.length, 0)
    assert.equal(g.shots.length, 0)
    assert.equal(events.length, 0)
  })

  it('keeps zen mode hearts non-lethal even when enemies reach the bottom', () => {
    const g = createHeadlessGameState({ mode: 'zen', level: 0, state: 'playing', hearts: 1, w: 480, h: 720 })
    g.monsters.push({
      id: 999,
      x: 240,
      y: 710,
      baseX: 240,
      r: 24,
      color: '#5ec44f',
      type: 'blobby',
      move: 'straight',
      boss: -1,
      hp: 1,
      maxHp: 1,
      wob: 0,
      wobSpeed: 2,
      drift: 0,
      speedMul: 1,
      blink: 1,
      vx: 0,
      alpha: 1,
      hitFlash: 0,
      spin: 0,
      settled: false,
      targetY: 120,
    })

    for (let i = 0; i < 30; i++) {
      step(g, 1 / 60, { left: false, right: false, shoot: false })
    }
    assert.ok(g.hearts >= 1, 'zen mode should never drop hearts to 0')
    assert.equal(g.state, 'playing')
  })
})
