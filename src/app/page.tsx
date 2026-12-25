'use client'

import { useEffect, useRef, useState } from 'react'
import { HelpCircle } from 'lucide-react'
import {
  loadLocalSave,
  persistStars,
  recordBossRushClear,
  recordDailyChallenge,
  recordEndlessRun,
  recordLevelCompletion,
  recoverCloudProgress,
  saveLocalProgress,
  SavedGameData,
  unlockAchievement,
} from '@/lib/storage'
import {
  ACHIEVEMENTS,
  ALL_PERKS,
  BOOSTERS,
  BOSSES,
  CharacterId,
  clamp,
  FONT,
  GameData,
  getModeConfig,
  IntroInfo,
  levelsOf,
  Mode,
  MODES,
  PerkCard,
  pick,
  PowerUpType,
  rand,
  RivalGhost,
  SECRET_PALS,
  Shot,
  STICKERS,
  UIState,
} from '@/lib/bubble/constants'
import { GameAudio, GameHaptics } from '@/lib/bubble/audio'
import {
  nativeHaptic,
  releaseWakeLock,
  requestWakeLock,
  setImmersiveMode,
  setupAndroidBackButton,
} from '@/lib/bubble/native'
import { step } from '@/engine/step'
import { performDash, performUltimate } from '@/engine/combat'
import { addText, bigCelebration } from '@/engine/physics'
import { getTodayDateStr, getWorldForGame, goalOf, isValidMode } from '@/engine/spawner'
import { createHeadlessGameState, StepEvent } from '@/engine/types'
import { prefersReducedMotion, render } from '@/renderer/renderFrame'
import { BazaarModal } from '@/components/bubble/BazaarModal'
import { CharSelectModal } from '@/components/bubble/CharSelectModal'
import { GameHud, HudState, OnboardingStep } from '@/components/bubble/GameHud'
import { HelpModal } from '@/components/bubble/HelpModal'
import { LevelResultModal } from '@/components/bubble/LevelResultModal'
import { ModeSelectModal } from '@/components/bubble/ModeSelectModal'
import { PerkDraftModal } from '@/components/bubble/PerkDraftModal'
import { RecoverModal } from '@/components/bubble/RecoverModal'
import { StartMenu } from '@/components/bubble/StartMenu'
import { WorldMapModal } from '@/components/bubble/WorldMapModal'

function freshGame(): GameData {
  const save = loadLocalSave()
  let savedPal: CharacterId = 'rocky'
  try {
    const s = typeof window !== 'undefined' ? localStorage.getItem('bubblePopCharacter') : null
    if (
      s === 'rocky' ||
      s === 'dolly' ||
      s === 'bunny' ||
      s === 'zippy' ||
      ((s === 'panda' || s === 'kitty') && save.unlockedCharacters?.includes(s))
    ) {
      savedPal = s
    }
  } catch {
    /* private browsing */
  }
  let initialMode: Mode = isValidMode(save.mode) ? save.mode : 'kids'
  try {
    const localMode = typeof window !== 'undefined' ? localStorage.getItem('bubblePopMode') : null
    if (isValidMode(localMode)) {
      initialMode = localMode
    } else if (localMode) {
      localStorage.setItem('bubblePopMode', initialMode)
    }
  } catch {
    /* private browsing */
  }
  const savedLevel = initialMode === 'kids' ? save.kidsHighestLevel : save.adultsHighestLevel
  const savedScore = save.totalStars || 0

  let initialRival: RivalGhost | undefined = undefined
  if (typeof window !== 'undefined') {
    try {
      const q = new URLSearchParams(window.location.search)
      if (q.has('challenge') || q.has('rival')) {
        const rivalScore = parseInt(q.get('rival') || '450', 10)
        const rivalWave = parseInt(q.get('wave') || '4', 10)
        const rivalName = q.get('name') || 'Shadow Pop'
        const rivalPal = (q.get('char') as CharacterId) || 'zippy'
        initialRival = {
          active: true,
          name: rivalName,
          score: Math.max(100, rivalScore),
          wave: Math.max(1, rivalWave),
          pal: rivalPal,
          x: 400,
          y: 504,
          targetX: 400,
          wob: 0,
          shootTimer: 0.8,
          defeated: false,
          trail: [],
        }
      }
    } catch {
      /* ignore URL parse errors */
    }
  }

  const g = createHeadlessGameState({
    state: 'menu',
    mode: initialMode,
    character: savedPal,
    level: clamp(savedLevel, 0, 119),
    score: savedScore,
    hearts: MODES.kids.hearts,
    turbo: typeof window !== 'undefined' && window.location.search.includes('turbo'),
    cosmetic: save.activeCosmetic || 'none',
    vfx: save.activeVFX || 'classic',
  })
  g.ghostRival = initialRival
  return g
}

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const gRef = useRef<GameData | null>(null)
  const audioRef = useRef<GameAudio | null>(null)
  const hapticsRef = useRef<GameHaptics | null>(null)
  const controlsRef = useRef<{
    startGame: (chosenLevel?: number) => void
    startLevel: (levelIndex: number) => void
    openLevelSelect: () => void
    openBazaar: () => void
    closeBazaar: () => void
    buyBooster: (bId: string, cost: number) => void
    toggleCosmetic: (cId: string, cost: number) => void
    pullGachapon: () => void
    toggleVFX: (vId: string, cost: number) => void
    buySecretPal: (pId: CharacterId, cost: number) => void
    showModes: () => void
    pickMode: (mode: Mode) => void
    backToModes: () => void
    selectCharacter: (c: CharacterId) => void
    next: () => void
    togglePause: () => void
    resumeGame: () => void
    restartLevel: () => void
    toggleMute: () => void
    toMenu: () => void
    bye: () => void
    triggerDash: (dir?: number) => void
    triggerUltimate: () => void
    selectPerk: (perkId: string) => void
    applyRecoveredSave: (data: SavedGameData) => void
  } | null>(null)

  const [ui, setUi] = useState<UIState>('menu')
  const [hud, setHud] = useState<HudState>({
    level: 0,
    popped: 0,
    goal: MODES.kids.levels[0].goal,
    hearts: MODES.kids.hearts,
    maxHearts: MODES.kids.hearts,
    score: 0,
    mode: 'kids',
    character: 'rocky',
    bossActive: false,
    bossName: '',
    bossHp: 0,
    bossMaxHp: 1,
    bossPhase: 1,
    bossAttack: '',
    shield: false,
    powerType: null,
    powerStamp: 0,
    frenzyMeter: 0,
    frenzyActive: false,
    streak: 0,
    decayMultiplier: 1.0,
    decayTimer: 0,
    dashCooldown: 0,
    endlessWave: 1,
    perks: [],
    draftChoices: [],
    ultCharge: 0,
    ghostRival: null,
  })
  const [challengeCopied, setChallengeCopied] = useState(false)
  const [stars, setStars] = useState(3)
  const [muted, setMuted] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [hurtKey, setHurtKey] = useState(0)
  const [friend, setFriend] = useState<IntroInfo | null>(null)
  const [lastMode, setLastMode] = useState<Mode | null>(null)
  const [pal, setPal] = useState<CharacterId>('rocky')
  const [selectedWorld, setSelectedWorld] = useState<number>(1)
  const [saveData, setSaveData] = useState<SavedGameData | null>(null)
  const [mounted, setMounted] = useState<boolean>(false)
  const [showRecover, setShowRecover] = useState(false)
  const [recoverCode, setRecoverCode] = useState('')
  const [recoverBusy, setRecoverBusy] = useState(false)
  const [recoverMsg, setRecoverMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [onboardingStep, setOnboardingStep] = useState<OnboardingStep>('move')

  const modalStateRef = useRef({ showHelp: false, showRecover: false })
  useEffect(() => {
    modalStateRef.current = { showHelp, showRecover }
  }, [showHelp, showRecover])

  useEffect(() => {
    queueMicrotask(() => {
      setMounted(true)
      try {
        const save = loadLocalSave()
        setSaveData(save)
        const currentMode = save.mode || 'kids'
        const highestLvl = currentMode === 'kids' ? save.kidsHighestLevel : save.adultsHighestLevel
        setSelectedWorld(Math.floor(highestLvl / 10) + 1)
        const saved = localStorage.getItem('bubblePopMode')
        if (isValidMode(saved)) setLastMode(saved)
        const savedPal = localStorage.getItem('bubblePopCharacter')
        if (
          savedPal === 'rocky' ||
          savedPal === 'dolly' ||
          savedPal === 'bunny' ||
          savedPal === 'zippy' ||
          ((savedPal === 'panda' || savedPal === 'kitty') && save.unlockedCharacters?.includes(savedPal))
        ) {
          setPal(savedPal)
        }
      } catch {
        /* private browsing */
      }
    })
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const g = freshGame()
    gRef.current = g
    setTimeout(() => {
      try {
        setSaveData(loadLocalSave())
        syncHud()
      } catch {}
    }, 0)

    const audio = new GameAudio()
    audioRef.current = audio
    const haptics = new GameHaptics()
    hapticsRef.current = haptics
    haptics.enabled = !audio.muted

    const keys = { left: false, right: false, shoot: false }
    const drag = { active: false, id: -1, startX: 0, t0: 0, moved: false }
    const bouncedShots = new WeakSet<Shot>()
    let bossRushStartMs = 0
    let tookDamageThisLevel = false

    const tryUnlockAch = (id: string) => {
      if (unlockAchievement(id)) {
        const def = ACHIEVEMENTS.find((a) => a.id === id)
        if (def) addText(g, g.w / 2, g.h * 0.25, `🏆 ${def.name}!`, '#fbbf24', 24)
        setSaveData(loadLocalSave())
      }
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      g.w = wrap.clientWidth
      g.h = wrap.clientHeight
      canvas.width = Math.round(g.w * dpr)
      canvas.height = Math.round(g.h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.player.x = clamp(g.player.x, 40, g.w - 40)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(wrap)

    let lastContinuousSync = 0
    let lastHud = {
      level: -1,
      popped: -1,
      goal: -1,
      hearts: -1,
      maxHearts: -1,
      score: -1,
      mode: '' as string,
      character: '' as string,
      bossActive: false,
      bossHp: 0,
      bossMaxHp: 1,
      bossPhase: 1,
      shield: false,
      powerType: null as PowerUpType | null,
      powerStamp: -1,
      frenzyMeter: -1,
      frenzyActive: false,
      streak: -1,
      decayMultiplier: -1,
      decayTimer: -1,
      dashCooldown: -1,
      endlessWave: -1,
      perksLen: -1,
      draftChoices: null as PerkCard[] | null,
      ultCharge: -1,
      ghostDefeated: undefined as boolean | undefined,
    }

    const syncHud = () => {
      const goal = goalOf(g)
      const maxHearts = getModeConfig(g.mode).hearts
      const bossMon = g.monsters.find((m) => m.boss >= 0)
      const bossActive = Boolean(bossMon)
      const bossCfg = bossMon ? BOSSES[Math.min(BOSSES.length - 1, bossMon.boss)] : null
      const bossName = bossCfg?.name || ''
      const bossHp = bossMon ? Math.max(0, bossMon.hp) : 0
      const bossMaxHp = bossMon ? Math.max(1, bossMon.maxHp) : 1
      const bossPhase = bossMon?.bossPhase ?? 1
      const bossAttack = bossCfg?.specialAttack || ''
      const powerType = g.active?.type ?? null
      const powerStamp = g.active?.startedAt ?? 0
      const fMeter = Math.round(g.frenzyMeter)
      const dMul = Number(g.decayMultiplier.toFixed(1))
      const dTimer = Number(g.decayTimer.toFixed(1))
      const dCooldown = Number(g.dashCooldown.toFixed(1))
      const eWave = g.endlessWave || 1
      const pLen = g.perks?.length || 0
      const uCharge = Math.round(g.ultCharge || 0)
      const ghostDefeated = g.ghostRival?.defeated

      const discreteChanged =
        lastHud.level !== g.level ||
        lastHud.popped !== g.popped ||
        lastHud.hearts !== g.hearts ||
        lastHud.maxHearts !== maxHearts ||
        lastHud.score !== g.score ||
        lastHud.goal !== goal ||
        lastHud.mode !== g.mode ||
        lastHud.character !== g.character ||
        lastHud.bossActive !== bossActive ||
        lastHud.bossHp !== bossHp ||
        lastHud.bossMaxHp !== bossMaxHp ||
        lastHud.bossPhase !== bossPhase ||
        lastHud.shield !== g.shield ||
        lastHud.powerType !== powerType ||
        lastHud.powerStamp !== powerStamp ||
        lastHud.frenzyActive !== g.frenzyActive ||
        lastHud.streak !== g.streak ||
        lastHud.decayMultiplier !== dMul ||
        lastHud.endlessWave !== eWave ||
        lastHud.perksLen !== pLen ||
        lastHud.draftChoices !== g.draftChoices ||
        lastHud.ghostDefeated !== ghostDefeated

      const continuousChanged =
        lastHud.frenzyMeter !== fMeter ||
        lastHud.decayTimer !== dTimer ||
        lastHud.dashCooldown !== dCooldown ||
        lastHud.ultCharge !== uCharge

      if (!discreteChanged && !continuousChanged) return

      const now = performance.now()
      const hitThreshold =
        (lastHud.dashCooldown > 0 && dCooldown === 0) ||
        (lastHud.decayTimer > 0 && dTimer === 0) ||
        (lastHud.ultCharge < 100 && uCharge >= 100)

      if (!discreteChanged && now - lastContinuousSync < 100 && !hitThreshold) return

      if (continuousChanged) lastContinuousSync = now
      lastHud = {
        level: g.level,
        popped: g.popped,
        goal,
        hearts: g.hearts,
        maxHearts,
        score: g.score,
        mode: g.mode,
        character: g.character,
        bossActive,
        bossHp,
        bossMaxHp,
        bossPhase,
        shield: g.shield,
        powerType,
        powerStamp,
        frenzyMeter: fMeter,
        frenzyActive: g.frenzyActive,
        streak: g.streak,
        decayMultiplier: dMul,
        decayTimer: dTimer,
        dashCooldown: dCooldown,
        endlessWave: eWave,
        perksLen: pLen,
        draftChoices: g.draftChoices,
        ultCharge: uCharge,
        ghostDefeated,
      }

      setHud({
        level: g.level,
        popped: g.popped,
        goal,
        hearts: g.hearts,
        maxHearts,
        score: g.score,
        mode: g.mode,
        character: g.character,
        bossActive,
        bossName,
        bossHp,
        bossMaxHp,
        bossPhase,
        bossAttack,
        shield: g.shield,
        powerType,
        powerStamp,
        frenzyMeter: fMeter,
        frenzyActive: g.frenzyActive,
        streak: g.streak,
        decayMultiplier: dMul,
        decayTimer: dTimer,
        dashCooldown: dCooldown,
        endlessWave: eWave,
        perks: [...(g.perks || [])],
        draftChoices: g.draftChoices || [],
        ultCharge: uCharge,
        ghostRival: g.ghostRival ? { ...g.ghostRival } : null,
      })
    }

    const introTimer = { id: null as ReturnType<typeof setTimeout> | null }
    const showNextIntro = () => {
      if (g.introBusy || g.introQueue.length === 0) return
      const info = g.introQueue.shift()
      if (!info) return
      g.introBusy = true
      setFriend(info)
      audio.newFriend()
      if (introTimer.id) clearTimeout(introTimer.id)
      introTimer.id = setTimeout(() => {
        setFriend(null)
        g.introBusy = false
        showNextIntro()
      }, 2600)
    }

    const triggerPerkDraft = () => {
      g.enemyStars.length = 0
      g.monsters.length = 0
      g.bossSpawned = false
      audio.levelUp()
      haptics.celebrate()
      g.shake = 10
      const pool = [...ALL_PERKS]
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[pool[i], pool[j]] = [pool[j], pool[i]]
      }
      g.draftChoices = pool.slice(0, 3)
      g.state = 'perkDraft'
      setUi('perkDraft')
      syncHud()
    }

    const completeLevel = (hasBoss: boolean) => {
      g.score += g.monsters.length
      persistStars(g.score)
      g.monsters.length = 0
      g.shots.length = 0
      if (g.mode === 'endless') {
        triggerPerkDraft()
        return
      }
      g.introQueue.length = 0
      if (introTimer.id) clearTimeout(introTimer.id)
      g.introBusy = false
      setFriend(null)
      g.player.cheer = 3
      const maxHearts = getModeConfig(g.mode).hearts
      const earned = g.hearts >= maxHearts ? 3 : g.hearts >= Math.ceil(maxHearts / 2) ? 2 : 1
      setStars(earned)
      if (!tookDamageThisLevel && hasBoss) tryUnlockAch('no_damage_boss')
      try {
        if (g.mode === 'kids' || g.mode === 'adults') {
          const updatedSave = recordLevelCompletion(g.mode, g.level, earned, g.score, hasBoss)
          setSaveData(updatedSave)
        } else if (g.mode === 'daily') {
          const updatedSave = recordDailyChallenge(getTodayDateStr(), g.score)
          setSaveData(updatedSave)
          if ((updatedSave.dailyStreak || 0) >= 3) tryUnlockAch('daily_3')
        } else if (g.mode === 'boss_rush' && g.level >= BOSSES.length - 1) {
          const elapsed = Math.max(1000, Math.round(performance.now() - bossRushStartMs))
          const updatedSave = recordBossRushClear(elapsed)
          setSaveData(updatedSave)
          tryUnlockAch('boss_rush_clear')
        }
      } catch {}
      const isFinalStage =
        g.mode === 'daily' ||
        (g.mode === 'boss_rush' && g.level >= BOSSES.length - 1) ||
        ((g.mode === 'kids' || g.mode === 'adults') && g.level >= levelsOf(g.mode).length - 1)
      if (isFinalStage) {
        bigCelebration(g)
        g.state = 'won'
        setUi('won')
        audio.stopMusic()
        audio.win()
        haptics.celebrate()
      } else {
        g.state = 'levelClear'
        setUi('levelClear')
        audio.levelUp()
        haptics.celebrate()
      }
      syncHud()
    }

    const handleStepEvents = (events: StepEvent[]) => {
      for (const ev of events) {
        if (ev.type === 'sound') {
          if (ev.name === 'shoot') audio.shoot()
          else if (ev.name === 'frenzyShoot') audio.frenzyShoot()
          else if (ev.name === 'pop') audio.pop(ev.streak)
          else if (ev.name === 'popFor' && ev.char) audio.popFor(ev.char, ev.streak)
          else if (ev.name === 'oops') audio.oops()
          else if (ev.name === 'giggle') audio.giggle()
          else if (ev.name === 'newFriend') audio.newFriend()
          else if (ev.name === 'powerUp') audio.powerUp()
          else if (ev.name === 'shieldPop') audio.shieldPop()
          else if (ev.name === 'giantPop') audio.giantPop()
          else if (ev.name === 'bossHit') audio.bossHit()
          else if (ev.name === 'bossDown') audio.bossDown()
          else if (ev.name === 'frenzyStart') audio.frenzyStart()
        } else if (ev.type === 'haptic') {
          void nativeHaptic(ev.style)
          if (ev.kind === 'pop') haptics.pop()
          else if (ev.kind === 'dash') haptics.dash()
          else if (ev.kind === 'nearMiss') haptics.nearMiss()
          else if (ev.kind === 'bossHit') haptics.bossHit()
          else if (ev.kind === 'bossPhase') haptics.bossPhase()
          else if (ev.kind === 'ultimate') haptics.ultimate()
          else if (ev.kind === 'hurt') {
            tookDamageThisLevel = true
            haptics.hurt()
          } else if (ev.kind === 'celebrate') haptics.celebrate()
        } else if (ev.type === 'persistStars') {
          persistStars(ev.score)
        } else if (ev.type === 'achievement') {
          tryUnlockAch(ev.id)
        } else if (ev.type === 'hurtKey') {
          tookDamageThisLevel = true
          setHurtKey((k) => k + 1)
        } else if (ev.type === 'intro') {
          showNextIntro()
        } else if (ev.type === 'climax') {
          audio.setClimax(ev.active)
          audio.setBossMode(ev.bossActive)
        } else if (ev.type === 'perkDraft') {
          triggerPerkDraft()
        } else if (ev.type === 'levelComplete') {
          completeLevel(ev.hasBoss)
        } else if (ev.type === 'gameOver') {
          if (g.mode === 'endless') {
            try {
              setSaveData(recordEndlessRun(g.score, g.endlessWave || 1))
            } catch {}
          }
          setUi('over')
          audio.stopMusic()
          audio.gameOverJingle()
        } else if (ev.type === 'onboarding') {
          setOnboardingStep((prev) => {
            if (prev === 'move' && ev.action === 'move') return 'shoot'
            if (prev === 'shoot' && ev.action === 'shoot') return 'dash'
            if (prev === 'dash' && ev.action === 'dash') return 'done'
            return prev
          })
        }
      }
    }

    const beginLevel = () => {
      g.popped = 0
      g.monsters.length = 0
      g.shots.length = 0
      g.spawnT = 0.6
      g.bossSpawned = false
      g.powerups.length = 0
      g.starDrops.length = 0
      g.enemyStars.length = 0
      g.puSpawnT = g.level === 0 ? rand(5, 9) : rand(8, 13)
      g.introQueue.length = 0
      g.player.x = g.w / 2
      g.player.cool = 0
      g.player.surprised = 0
      g.player.cheer = 0
      g.dragging = false
      g.frenzyMeter = 0
      g.frenzyActive = false
      g.frenzyTimer = 0
      g.streak = 0
      g.shake = 0
      g.hitStop = 0
      g.bulletTime = 0
      g.dashCooldown = 0
      g.dashInvuln = 0
      g.decayMultiplier = 1.0
      g.decayTimer = 0
      g.laserTimer = 0
      g.tsunamiActive = 0
      g.targetX = null
      g.targetY = null
      tookDamageThisLevel = false
      if (g.mode === 'boss_rush' && g.level === 0) bossRushStartMs = performance.now()
      if (g.level === 0) setOnboardingStep('move')

      const activeSave = loadLocalSave()
      if (activeSave.activeBooster === 'shield') {
        g.shield = true
        addText(g, g.w / 2, g.h * 0.45, '🫧 BOOSTER: SHIELD READY!', '#38bdf8', 22)
      } else if (activeSave.activeBooster === 'heart') {
        g.hearts = getModeConfig(g.mode).hearts + 1
        addText(g, g.w / 2, g.h * 0.45, '💗 BOOSTER: +1 EXTRA HEART!', '#f43f5e', 22)
      } else if (activeSave.activeBooster === 'magnet') {
        g.active = { type: 'magnet', t: 25, max: 25, startedAt: g.time }
        addText(g, g.w / 2, g.h * 0.45, '🧲 BOOSTER: STAR MAGNET!', '#fbbf24', 22)
      }
      if (activeSave.activeBooster) {
        activeSave.activeBooster = null
        saveLocalProgress(activeSave)
        setSaveData(activeSave)
      }
      g.cosmetic = activeSave.activeCosmetic || 'none'
      g.vfx = activeSave.activeVFX || 'classic'

      if (!g.ghostRival && (g.mode === 'endless' || g.mode === 'adults')) {
        const rivalScore = g.mode === 'endless' ? Math.max(300, activeSave.endlessHighScore || 500) : 400
        g.ghostRival = {
          active: true,
          name: activeSave.profile?.displayName ? `Ghost ${activeSave.profile.displayName}` : '⚡ Turbo Rival',
          score: rivalScore,
          wave: activeSave.endlessMaxWave || 4,
          pal: 'zippy',
          x: g.w * 0.35,
          y: g.h - 96,
          targetX: g.w * 0.35,
          wob: 0,
          shootTimer: 0.8,
          defeated: false,
          trail: [],
        }
      } else if (g.ghostRival) {
        g.ghostRival.x = g.w * 0.35
        g.ghostRival.y = g.h - 96
        g.ghostRival.targetX = g.w * 0.35
        g.ghostRival.defeated = false
        g.ghostRival.trail = []
      }

      g.state = 'playing'
      setUi('playing')
      const worldCfg = getWorldForGame(g)
      audio.setTempo(worldCfg.audioTempoBpm)
      audio.setBossMode(false)
      void setImmersiveMode(true)
      void requestWakeLock()

      if (g.mode === 'endless') {
        addText(g, g.w / 2, g.h * 0.35, `🌊 WAVE ${g.endlessWave || 1} — GO!`, '#38bdf8', 34)
      } else if (g.mode === 'boss_rush') {
        addText(g, g.w / 2, g.h * 0.35, `🏆 BOSS ${g.level + 1} / 12 — FIGHT!`, '#f43f5e', 30)
      } else if (g.mode === 'daily') {
        addText(g, g.w / 2, g.h * 0.35, `📅 DAILY POP (${getTodayDateStr()}) — GO!`, '#0ea5e9', 26)
      } else if (g.mode === 'zen') {
        addText(g, g.w / 2, g.h * 0.35, '🪷 ZEN POP — RELAX & POP!', '#14b8a6', 28)
      } else {
        addText(g, g.w / 2, g.h * 0.35, `${levelsOf(g.mode)[g.level].name} — GO!`, '#ff8fb1')
      }
      audio.startMusic(getModeConfig(g.mode).fastMusic)
      syncHud()
    }

    const pickMode = (m: Mode) => {
      audio.init()
      audio.click()
      g.mode = m
      setLastMode(m)
      try {
        localStorage.setItem('bubblePopMode', m)
        const save = loadLocalSave()
        save.mode = m
        const resumeL = m === 'kids' ? save.kidsHighestLevel : m === 'adults' ? save.adultsHighestLevel : 0
        g.level = clamp(resumeL, 0, 119)
        saveLocalProgress(save)
        setSaveData(save)
        setSelectedWorld(Math.floor(g.level / 10) + 1)
      } catch {}
      g.state = 'charSelect'
      setUi('charSelect')
      syncHud()
    }

    const backToModes = () => {
      audio.click()
      g.state = 'modeSelect'
      setUi('modeSelect')
    }

    const selectCharacter = (c: CharacterId) => {
      audio.init()
      if (SECRET_PALS.some((sp) => sp.id === c) && !loadLocalSave().unlockedCharacters?.includes(c)) {
        audio.oops()
        return
      }
      g.character = c
      audio.popFor(c)
      setPal(c)
      try {
        localStorage.setItem('bubblePopCharacter', c)
      } catch {}
    }

    const startGame = (chosenLevel?: number) => {
      audio.init()
      audio.click()
      const save = loadLocalSave()
      setSaveData(save)
      if (g.mode === 'endless') {
        g.endlessWave = 1
        g.perks = []
        g.draftChoices = []
        g.shieldPopsCount = 0
        g.endlessPopsInWave = 0
      }
      const highest = g.mode === 'kids' ? save.kidsHighestLevel : g.mode === 'adults' ? save.adultsHighestLevel : 0
      const targetLvl = chosenLevel !== undefined ? chosenLevel : highest
      g.level = clamp(targetLvl, 0, 119)
      g.score = save.totalStars || 0
      g.hearts = getModeConfig(g.mode).hearts
      g.seen = {}
      g.seenPower = {}
      g.active = null
      g.shield = false
      beginLevel()
    }

    const selectPerk = (perkId: string) => {
      const perk = ALL_PERKS.find((p) => p.id === perkId)
      if (!perk) return
      g.perks = g.perks || []
      g.perks.push(perkId)
      if (perkId === 'siphon') {
        const maxHearts = getModeConfig(g.mode).hearts
        if (g.hearts < maxHearts) g.hearts++
      }
      if (perkId === 'shield') g.shield = true
      audio.newFriend()
      audio.pop(g.streak)
      haptics.pop()
      g.shake = 12
      addText(g, g.w / 2, g.h * 0.45, `+ ${perk.name}! ⚡`, '#ffd93d', 30)

      g.endlessWave = (g.endlessWave || 1) + 1
      g.popped = 0
      g.endlessPopsInWave = 0
      g.shieldPopsCount = 0
      g.bossSpawned = false
      g.spawnT = 0.5
      g.draftChoices = []
      g.state = 'playing'
      setUi('playing')
      addText(g, g.w / 2, g.h * 0.35, `🌊 WAVE ${g.endlessWave} — GO!`, '#38bdf8', 34)
      syncHud()
    }

    const startLevel = (levelIndex: number) => startGame(levelIndex)

    const openLevelSelect = () => {
      audio.init()
      audio.click()
      const save = loadLocalSave()
      setSaveData(save)
      const currentHighest = g.mode === 'kids' ? save.kidsHighestLevel : save.adultsHighestLevel
      setSelectedWorld(Math.floor(currentHighest / 10) + 1)
      g.state = 'levelSelect'
      setUi('levelSelect')
    }

    const togglePause = () => {
      audio.click()
      if (g.state === 'playing') {
        g.state = 'paused'
        setUi('paused')
        void releaseWakeLock()
      } else if (g.state === 'paused') {
        g.state = 'playing'
        setUi('playing')
        void requestWakeLock()
      }
    }

    const resumeGame = () => {
      audio.click()
      if (g.state === 'paused') {
        g.state = 'playing'
        setUi('playing')
        void requestWakeLock()
      }
    }

    const restartLevel = () => {
      audio.click()
      g.score = loadLocalSave().totalStars || 0
      g.hearts = getModeConfig(g.mode).hearts
      g.active = null
      g.shield = false
      beginLevel()
    }

    const next = () => {
      audio.click()
      g.level++
      g.hearts = getModeConfig(g.mode).hearts
      beginLevel()
    }

    const toMenu = () => {
      audio.click()
      persistStars(g.score)
      g.state = 'menu'
      g.monsters.length = 0
      g.shots.length = 0
      g.powerups.length = 0
      g.starDrops.length = 0
      g.enemyStars.length = 0
      g.active = null
      g.shield = false
      audio.stopMusic()
      void releaseWakeLock()
      void setImmersiveMode(false)
      setUi('menu')
      syncHud()
    }

    const showModes = () => {
      audio.init()
      audio.click()
      g.state = 'modeSelect'
      setUi('modeSelect')
    }

    const bye = () => {
      audio.click()
      g.monsters.length = 0
      g.shots.length = 0
      g.powerups.length = 0
      g.starDrops.length = 0
      g.enemyStars.length = 0
      g.active = null
      g.shield = false
      g.state = 'bye'
      setUi('bye')
    }

    const triggerDash = (dir?: number) => {
      const evs: StepEvent[] = []
      performDash(g, keys, dir, evs)
      handleStepEvents(evs)
      syncHud()
    }

    const triggerUltimate = () => {
      const evs: StepEvent[] = []
      performUltimate(g, evs, prefersReducedMotion())
      handleStepEvents(evs)
      syncHud()
    }

    const toggleMute = () => {
      audio.init()
      audio.setMuted(!audio.muted)
      setMuted(audio.muted)
      haptics.enabled = !audio.muted
      audio.click()
    }

    const openBazaar = () => {
      audio.init()
      audio.click()
      setSaveData(loadLocalSave())
      g.state = 'bazaar'
      setUi('bazaar')
    }

    const closeBazaar = () => {
      audio.click()
      g.state = 'menu'
      setUi('menu')
    }

    const buyBooster = (bId: string, cost: number) => {
      audio.init()
      const save = loadLocalSave()
      if ((save.totalStars || 0) < cost) {
        audio.oops()
        return
      }
      if (save.activeBooster === bId) {
        save.activeBooster = null
        save.totalStars += cost
        audio.pop()
      } else {
        if (save.activeBooster) {
          const prevB = BOOSTERS.find((b) => b.id === save.activeBooster)
          if (prevB) save.totalStars += prevB.cost
        }
        save.totalStars -= cost
        save.activeBooster = bId
        audio.powerUp()
      }
      saveLocalProgress(save)
      setSaveData({ ...save })
      g.score = save.totalStars
      syncHud()
    }

    const toggleCosmetic = (cId: string, cost: number) => {
      audio.init()
      const save = loadLocalSave()
      if (!save.unlockedCosmetics) save.unlockedCosmetics = []
      if (save.unlockedCosmetics.includes(cId)) {
        audio.click()
        save.activeCosmetic = save.activeCosmetic === cId ? 'none' : cId
        g.cosmetic = save.activeCosmetic
      } else {
        if ((save.totalStars || 0) < cost) {
          audio.oops()
          return
        }
        save.totalStars -= cost
        save.unlockedCosmetics.push(cId)
        save.activeCosmetic = cId
        g.cosmetic = cId
        audio.levelUp()
      }
      saveLocalProgress(save)
      setSaveData({ ...save })
      g.score = save.totalStars
      syncHud()
    }

    const pullGachapon = () => {
      audio.init()
      const save = loadLocalSave()
      const cost = 20
      if ((save.totalStars || 0) < cost) {
        audio.oops()
        return
      }
      save.totalStars -= cost
      if (!save.unlockedStickers) save.unlockedStickers = []
      const uncollected = STICKERS.filter((st) => !save.unlockedStickers!.includes(st.id))
      const won = uncollected.length > 0 ? pick(uncollected) : pick(STICKERS)
      if (!save.unlockedStickers.includes(won.id)) {
        save.unlockedStickers.push(won.id)
      }
      audio.giantPop()
      audio.win()
      saveLocalProgress(save)
      setSaveData({ ...save })
      g.score = save.totalStars
      syncHud()
    }

    const toggleVFX = (vId: string, cost: number) => {
      audio.init()
      const save = loadLocalSave()
      if (!save.unlockedVFX) save.unlockedVFX = ['classic']
      if (save.unlockedVFX.includes(vId)) {
        audio.click()
        save.activeVFX = vId
      } else {
        if ((save.totalStars || 0) < cost) {
          audio.oops()
          return
        }
        save.totalStars -= cost
        save.unlockedVFX.push(vId)
        save.activeVFX = vId
        audio.levelUp()
      }
      saveLocalProgress(save)
      setSaveData({ ...save })
      g.score = save.totalStars
      syncHud()
    }

    const buySecretPal = (pId: CharacterId, cost: number) => {
      audio.init()
      const save = loadLocalSave()
      if (!save.unlockedCharacters) save.unlockedCharacters = ['rocky']
      if (save.unlockedCharacters.includes(pId)) {
        audio.click()
        selectCharacter(pId)
        return
      }
      if ((save.totalStars || 0) < cost) {
        audio.oops()
        return
      }
      save.totalStars -= cost
      save.unlockedCharacters.push(pId)
      saveLocalProgress(save)
      setSaveData({ ...save })
      selectCharacter(pId)
      audio.levelUp()
      g.score = save.totalStars
      syncHud()
    }

    const applyRecoveredSave = (data: SavedGameData) => {
      const m: Mode = isValidMode(data.mode) ? data.mode : 'kids'
      const highestLvl = m === 'kids' ? data.kidsHighestLevel : data.adultsHighestLevel
      const activeChar = data.profile?.activeCharacter
      const validChar: CharacterId =
        activeChar === 'rocky' ||
        activeChar === 'dolly' ||
        activeChar === 'bunny' ||
        activeChar === 'zippy' ||
        ((activeChar === 'panda' || activeChar === 'kitty') && data.unlockedCharacters?.includes(activeChar))
          ? activeChar
          : 'rocky'
      g.mode = m
      g.level = clamp(highestLvl, 0, 119)
      g.score = data.totalStars || 0
      g.character = validChar
      g.cosmetic = data.activeCosmetic || 'none'
      g.vfx = data.activeVFX || 'classic'
      setSaveData({ ...data })
      setPal(validChar)
      setLastMode(m)
      setSelectedWorld(Math.floor(g.level / 10) + 1)
      try {
        localStorage.setItem('bubblePopMode', m)
        localStorage.setItem('bubblePopCharacter', validChar)
      } catch {}
      audio.levelUp()
      syncHud()
    }

    controlsRef.current = {
      startGame,
      startLevel,
      openLevelSelect,
      openBazaar,
      closeBazaar,
      buyBooster,
      toggleCosmetic,
      pullGachapon,
      toggleVFX,
      buySecretPal,
      showModes,
      pickMode,
      backToModes,
      selectCharacter,
      next,
      togglePause,
      resumeGame,
      restartLevel,
      toggleMute,
      toMenu,
      bye,
      triggerDash,
      triggerUltimate,
      selectPerk,
      applyRecoveredSave,
    }

    let lastLeftTap = 0
    let lastRightTap = 0
    const gameKeys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Spacebar', 'Shift']
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key === 'Escape') {
        if (modalStateRef.current.showHelp) {
          setShowHelp(false)
          return
        }
        if (modalStateRef.current.showRecover) {
          setShowRecover(false)
          return
        }
        if (g.state === 'bazaar') {
          closeBazaar()
          return
        }
        if (g.state === 'levelSelect' || g.state === 'modeSelect') {
          toMenu()
          return
        }
        if (g.state === 'charSelect') {
          backToModes()
          return
        }
        if (g.state === 'playing' || g.state === 'paused') togglePause()
        return
      }
      if (modalStateRef.current.showHelp || modalStateRef.current.showRecover) return
      if ((e.key === 'p' || e.key === 'P') && (g.state === 'playing' || g.state === 'paused')) {
        togglePause()
        return
      }
      if (g.state !== 'playing') return
      if (gameKeys.includes(e.key)) e.preventDefault()
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        const now = performance.now()
        if (now - lastLeftTap < 280) triggerDash(-1)
        lastLeftTap = now
        keys.left = true
      }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        const now = performance.now()
        if (now - lastRightTap < 280) triggerDash(1)
        lastRightTap = now
        keys.right = true
      }
      if (e.key === 'Shift') triggerDash()
      if (e.key === 'e' || e.key === 'E' || e.key === 'f' || e.key === 'F' || e.key === 'q' || e.key === 'Q') {
        triggerUltimate()
      }
      if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        keys.shoot = true
        audio.init()
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false
      if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        keys.shoot = false
      }
    }
    const onBlur = () => {
      keys.left = keys.right = keys.shoot = false
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)

    const rectPos = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      return { x: e.clientX - rect.left, y: e.clientY - rect.top }
    }
    const onPointerDown = (e: PointerEvent) => {
      audio.init()
      if (drag.active) return
      drag.active = true
      drag.id = e.pointerId
      const pos = rectPos(e)
      drag.startX = pos.x
      drag.t0 = performance.now()
      drag.moved = false
      canvas.setPointerCapture(e.pointerId)
      if (g.state === 'playing') {
        g.dragging = true
        g.targetX = pos.x
        g.targetY = pos.y
      }
    }
    const onPointerMove = (e: PointerEvent) => {
      if (!drag.active || e.pointerId !== drag.id) return
      const pos = rectPos(e)
      if (Math.abs(pos.x - drag.startX) > 12) drag.moved = true
      if (g.state === 'playing' && g.dragging) {
        g.targetX = pos.x
        g.targetY = pos.y
      }
    }
    const onPointerUp = (e: PointerEvent) => {
      if (!drag.active || e.pointerId !== drag.id) return
      drag.active = false
      g.dragging = false
      const quick = performance.now() - drag.t0 < 350
      if (g.state === 'playing' && !drag.moved && quick) {
        const prevCool = g.player.cool
        g.player.cool = Math.min(0, prevCool)
        const evs = step(g, 0.001, { ...keys, shoot: true }, { reducedMotion: prefersReducedMotion(), bouncedShots })
        handleStepEvents(evs)
        syncHud()
      }
    }
    const onPointerCancel = () => {
      drag.active = false
      g.dragging = false
    }
    const onContextMenu = (e: Event) => e.preventDefault()
    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerup', onPointerUp)
    canvas.addEventListener('pointercancel', onPointerCancel)
    canvas.addEventListener('contextmenu', onContextMenu)

    let raf = 0
    let last = performance.now()
    const loop = (now: number) => {
      const rawDt = (now - last) / 1000
      last = now
      if (g.hitStop > 0) {
        g.hitStop = Math.max(0, g.hitStop - rawDt)
        render(ctx, g)
        raf = requestAnimationFrame(loop)
        return
      }
      let dt = Math.min(0.05, Math.max(0.001, rawDt))
      if (g.bulletTime > 0) {
        g.bulletTime = Math.max(0, g.bulletTime - rawDt)
        dt *= 0.26
      }
      try {
        if (g.state !== 'paused') {
          const evs = step(g, dt, keys, { reducedMotion: prefersReducedMotion(), bouncedShots })
          handleStepEvents(evs)
          syncHud()
        }
        render(ctx, g)
      } catch (err) {
        console.error('Frame update error caught:', err)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    const removeBackBtn = setupAndroidBackButton(() => {
      if (modalStateRef.current.showHelp) {
        setShowHelp(false)
        return true
      }
      if (modalStateRef.current.showRecover) {
        setShowRecover(false)
        return true
      }
      if (g.state === 'bazaar') {
        closeBazaar()
        return true
      }
      if (g.state === 'levelSelect' || g.state === 'modeSelect') {
        toMenu()
        return true
      }
      if (g.state === 'charSelect') {
        backToModes()
        return true
      }
      if (g.state === 'playing' || g.state === 'paused') {
        togglePause()
        return true
      }
      return false
    })

    return () => {
      cancelAnimationFrame(raf)
      removeBackBtn()
      if (introTimer.id) {
        clearTimeout(introTimer.id)
        introTimer.id = null
      }
      ro.disconnect()
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointercancel', onPointerCancel)
      canvas.removeEventListener('contextmenu', onContextMenu)
      audio.stopMusic()
      void releaseWakeLock()
      void setImmersiveMode(false)
      controlsRef.current = null
    }
  }, [])

  const copyChallengeLink = () => {
    if (typeof window === 'undefined') return
    const origin = window.location.origin
    const path = window.location.pathname
    const name = encodeURIComponent(saveData?.profile?.displayName || 'Champ')
    const targetScore = Math.max(100, hud.score)
    const targetWave = hud.endlessWave || hud.level + 1
    const url = `${origin}${path}?challenge=1&rival=${targetScore}&wave=${targetWave}&name=${name}&char=${hud.character}`
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(url)
      setChallengeCopied(true)
      setTimeout(() => setChallengeCopied(false), 3000)
    }
  }

  return (
    <main
      className="flex min-h-[100dvh] flex-col bg-amber-50"
      style={{ fontFamily: FONT, WebkitTapHighlightColor: 'transparent' }}
    >
      <style>{`
        @keyframes pop-in-kf { 0% { transform: scale(.55); opacity: 0 } 65% { transform: scale(1.07) } 100% { transform: scale(1); opacity: 1 } }
        .pop-in { animation: pop-in-kf .38s cubic-bezier(.34,1.56,.64,1) both }
        @keyframes star-pop-kf { 0% { transform: scale(0) rotate(-40deg); opacity: 0 } 70% { transform: scale(1.3) rotate(10deg); opacity: 1 } 100% { transform: scale(1) rotate(0deg) } }
        .star-pop { animation: star-pop-kf .55s cubic-bezier(.34,1.56,.64,1) both }
        @keyframes heart-shake-kf { 0%,100% { transform: translateX(0) } 20% { transform: translateX(-7px) } 40% { transform: translateX(7px) } 60% { transform: translateX(-5px) } 80% { transform: translateX(5px) } }
        .heart-shake { animation: heart-shake-kf .5s ease }
        @keyframes score-pop-kf { 0% { transform: scale(1.7) } 100% { transform: scale(1) } }
        .score-pop { display:inline-block; animation: score-pop-kf .3s ease }
        @keyframes floaty-kf { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-10px) } }
        .floaty { animation: floaty-kf 2.4s ease-in-out infinite }
        @keyframes wiggle-kf { 0%,100% { transform: rotate(-4deg) } 50% { transform: rotate(4deg) } }
        .wiggle { animation: wiggle-kf 1.2s ease-in-out infinite }
        @keyframes ring-drain-kf { from { stroke-dashoffset: 0 } to { stroke-dashoffset: 163.4 } }
        @keyframes rainbow-pulse { 0% { filter: hue-rotate(0deg); } 100% { filter: hue-rotate(360deg); } }
        @keyframes frenzy-shake { 0%,100% { transform: scale(1); } 50% { transform: scale(1.06); } }
        .frenzy-glow { animation: rainbow-pulse 2s linear infinite; }
        .frenzy-active-badge { animation: frenzy-shake 0.45s ease-in-out infinite, rainbow-pulse 2s linear infinite; }
        @media (prefers-reduced-motion: reduce) {
          .pop-in, .star-pop, .heart-shake, .score-pop, .floaty, .wiggle, .frenzy-glow, .frenzy-active-badge {
            animation: none !important;
          }
        }
      `}</style>

      <div
        ref={wrapRef}
        className="relative min-h-0 flex-1 select-none overflow-hidden"
        style={{ touchAction: 'none' }}
      >
        <canvas
          ref={canvasRef}
          className="absolute inset-0 block h-full w-full"
          aria-label="Bubble Pop Adventure game"
          role="img"
        />

        <GameHud
          ui={ui}
          hud={hud}
          saveData={saveData}
          hurtKey={hurtKey}
          muted={muted}
          friend={friend}
          onboardingStep={onboardingStep}
          onTogglePause={() => controlsRef.current?.togglePause()}
          onOpenHelp={() => setShowHelp(true)}
          onToggleMute={() => controlsRef.current?.toggleMute()}
          onTriggerUltimate={() => controlsRef.current?.triggerUltimate()}
          onTriggerDash={() => controlsRef.current?.triggerDash()}
        />

        {ui === 'bazaar' && (
          <BazaarModal
            saveData={saveData}
            hudScore={hud.score}
            hudCharacter={hud.character}
            onBuyBooster={(id, cost) => controlsRef.current?.buyBooster(id, cost)}
            onToggleCosmetic={(id, cost) => controlsRef.current?.toggleCosmetic(id, cost)}
            onPullGachapon={() => controlsRef.current?.pullGachapon()}
            onToggleVFX={(id, cost) => controlsRef.current?.toggleVFX(id, cost)}
            onBuySecretPal={(id, cost) => controlsRef.current?.buySecretPal(id, cost)}
            onClose={() => controlsRef.current?.closeBazaar()}
          />
        )}

        {ui === 'menu' && (
          <StartMenu
            level={hud.level}
            mode={hud.mode}
            saveData={saveData}
            mounted={mounted}
            onStartGame={() => controlsRef.current?.startGame()}
            onShowModes={() => controlsRef.current?.showModes()}
            onOpenLevelSelect={() => controlsRef.current?.openLevelSelect()}
            onOpenBazaar={() => controlsRef.current?.openBazaar()}
            onOpenRecover={() => {
              setRecoverMsg(null)
              setShowRecover(true)
            }}
          />
        )}

        {ui === 'levelSelect' && (
          <WorldMapModal
            mode={hud.mode}
            level={hud.level}
            score={hud.score}
            selectedWorld={selectedWorld}
            saveData={saveData}
            mounted={mounted}
            onSelectWorld={setSelectedWorld}
            onStartLevel={(idx) => controlsRef.current?.startLevel(idx)}
            onToMenu={() => controlsRef.current?.toMenu()}
            onShowModes={() => controlsRef.current?.showModes()}
            onOpenRecover={() => {
              setRecoverMsg(null)
              setShowRecover(true)
            }}
          />
        )}

        {ui === 'modeSelect' && (
          <ModeSelectModal
            lastMode={lastMode}
            saveData={saveData}
            onPickMode={(m) => controlsRef.current?.pickMode(m)}
            onBack={() => controlsRef.current?.toMenu()}
          />
        )}

        {ui === 'charSelect' && (
          <CharSelectModal
            mode={hud.mode}
            level={hud.level}
            score={hud.score}
            pal={pal}
            saveData={saveData}
            mounted={mounted}
            onSelectCharacter={(id) => controlsRef.current?.selectCharacter(id)}
            onStartGame={() => controlsRef.current?.startGame()}
            onOpenLevelSelect={() => controlsRef.current?.openLevelSelect()}
            onBackToModes={() => controlsRef.current?.backToModes()}
          />
        )}

        {ui === 'perkDraft' && (
          <PerkDraftModal
            endlessWave={hud.endlessWave}
            draftChoices={hud.draftChoices}
            onSelectPerk={(id) => controlsRef.current?.selectPerk(id)}
          />
        )}

        <LevelResultModal
          ui={ui}
          hud={hud}
          stars={stars}
          saveData={saveData}
          challengeCopied={challengeCopied}
          onResume={() => controlsRef.current?.resumeGame()}
          onRestartLevel={() => controlsRef.current?.restartLevel()}
          onOpenLevelSelect={() => controlsRef.current?.openLevelSelect()}
          onToMenu={() => controlsRef.current?.toMenu()}
          onNext={() => controlsRef.current?.next()}
          onStartGame={() => controlsRef.current?.startGame()}
          onBye={() => controlsRef.current?.bye()}
          onCopyChallenge={copyChallengeLink}
        />
      </div>

      <footer className="mt-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t-2 border-amber-100 bg-amber-50 px-4 py-1.5 text-center text-[11px] font-bold text-amber-700 sm:text-xs">
        <span>Made with 💛 for little heroes · Bubble Pop Adventure</span>
        <button
          onClick={() => setShowHelp(true)}
          className="inline-flex items-center gap-1 rounded-full bg-amber-200/80 px-2.5 py-0.5 text-amber-900 transition hover:bg-amber-300 hover:text-black"
        >
          <HelpCircle size={13} />
          <span>Need Help? Contact Support</span>
        </button>
      </footer>

      <RecoverModal
        open={showRecover}
        recoverCode={recoverCode}
        recoverBusy={recoverBusy}
        recoverMsg={recoverMsg}
        onCodeChange={setRecoverCode}
        onClose={() => setShowRecover(false)}
        onSubmit={async (e) => {
          e.preventDefault()
          const trimmed = recoverCode.trim()
          if (!trimmed || recoverBusy) return
          setRecoverBusy(true)
          setRecoverMsg(null)
          const res = await recoverCloudProgress(trimmed)
          setRecoverBusy(false)
          if (res.ok && res.data) {
            controlsRef.current?.applyRecoveredSave(res.data)
            setRecoverMsg({ ok: true, text: `Save restored! Welcome back, ${res.data.profile.displayName}!` })
          } else {
            setRecoverMsg({ ok: false, text: res.error || 'Could not find a save for that passcode.' })
          }
        }}
      />

      <HelpModal open={showHelp} onClose={() => setShowHelp(false)} />
    </main>
  )
}
