'use client'

import { Heart, HelpCircle, Pause, Play, Star, Volume2, VolumeX } from 'lucide-react'
import {
  ALL_PERKS,
  CHARACTERS,
  CharacterId,
  getModeConfig,
  IntroInfo,
  Mode,
  PerkCard,
  POWERUPS,
  PowerUpType,
  RivalGhost,
  UIState,
} from '@/lib/bubble/constants'
import { SavedGameData } from '@/lib/storage'
import { CharacterPortrait } from './CharacterPortrait'

export interface HudState {
  level: number
  popped: number
  goal: number
  hearts: number
  maxHearts: number
  score: number
  mode: Mode
  character: CharacterId
  bossActive: boolean
  bossName: string
  bossHp: number
  bossMaxHp: number
  bossPhase: number
  bossAttack: string
  shield: boolean
  powerType: PowerUpType | null
  powerStamp: number
  frenzyMeter: number
  frenzyActive: boolean
  streak: number
  decayMultiplier: number
  decayTimer: number
  dashCooldown: number
  endlessWave: number
  perks: string[]
  draftChoices: PerkCard[]
  ultCharge: number
  ghostRival: RivalGhost | null
}

export type OnboardingStep = 'move' | 'shoot' | 'dash' | 'done'

interface GameHudProps {
  ui: UIState
  hud: HudState
  saveData: SavedGameData | null
  hurtKey: number
  muted: boolean
  friend: IntroInfo | null
  onboardingStep: OnboardingStep
  onTogglePause: () => void
  onOpenHelp: () => void
  onToggleMute: () => void
  onTriggerUltimate: () => void
  onTriggerDash: () => void
}

export function GameHud({
  ui,
  hud,
  saveData,
  hurtKey,
  muted,
  friend,
  onboardingStep,
  onTogglePause,
  onOpenHelp,
  onToggleMute,
  onTriggerUltimate,
  onTriggerDash,
}: GameHudProps) {
  const goal = hud.goal
  const pct = goal <= 0 ? 100 : Math.min(100, Math.round((hud.popped / goal) * 100))
  const powerCfg = hud.powerType ? POWERUPS[hud.powerType] : null

  return (
    <>
      {/* ── HUD: pal face + hearts, shield badge & power-up ring (top-left) ── */}
      <div className="pointer-events-none absolute left-3 top-3 z-30 flex flex-row flex-wrap items-center gap-1.5 sm:flex-col sm:items-start sm:gap-2">
        <div
          key={hurtKey}
          className={`flex items-center gap-1 rounded-full bg-white/85 py-1.5 pl-2 pr-3 shadow-md sm:gap-1.5 sm:py-2 sm:pl-3 sm:pr-4 ${
            hud.hearts < hud.maxHearts ? 'heart-shake' : ''
          }`}
        >
          <CharacterPortrait id={hud.character} size={30} hatId={saveData?.activeCosmetic} />
          {Array.from({ length: getModeConfig(hud.mode).hearts }, (_, i) => (
            <Heart
              key={i}
              aria-hidden
              className={`h-5 w-5 sm:h-[26px] sm:w-[26px] ${
                i < hud.hearts ? 'fill-rose-500 text-rose-500' : 'fill-gray-200 text-gray-300'
              }`}
            />
          ))}
          <span className="sr-only">
            {hud.hearts} of {getModeConfig(hud.mode).hearts} hearts left
          </span>
        </div>

        {hud.shield && (
          <div className="flex items-center gap-1.5 rounded-full bg-white/85 px-2.5 py-1 shadow-md sm:py-1.5 sm:pl-3 sm:pr-4">
            <span className="text-lg sm:text-xl" aria-hidden>
              🫧
            </span>
            <span className="hidden text-xs font-extrabold text-sky-600 sm:inline">shield ready!</span>
            <span className="sr-only">Bubble shield will block one hit</span>
          </div>
        )}

        {powerCfg && (
          <div
            key={`${hud.powerType}-${hud.powerStamp}`}
            className="flex items-center gap-1 rounded-full bg-white/85 py-1 pl-1 pr-2.5 shadow-md sm:gap-1.5 sm:py-1.5 sm:pl-1.5 sm:pr-4"
          >
            <svg
              width="30"
              height="30"
              viewBox="0 0 60 60"
              className="sm:h-9 sm:w-9"
              role="img"
              aria-label={`${powerCfg.name}: time left`}
            >
              <circle cx="30" cy="30" r="26" fill="none" stroke="#f1e7d7" strokeWidth="7" />
              <circle
                cx="30"
                cy="30"
                r="26"
                fill="none"
                stroke={powerCfg.color}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray="163.4"
                strokeDashoffset="0"
                transform="rotate(-90 30 30)"
                style={{ animation: `ring-drain-kf ${powerCfg.duration}s linear forwards` }}
              />
            </svg>
            <span className="text-lg sm:text-xl" aria-hidden>
              {powerCfg.emoji}
            </span>
            <span className="hidden text-xs font-extrabold leading-tight text-gray-600 sm:inline">
              {powerCfg.name}
            </span>
          </div>
        )}
      </div>

      {/* ── HUD: level & progress (top-center; below top row on phones) ── */}
      <div className="pointer-events-none absolute left-1/2 top-[104px] z-10 w-44 -translate-x-1/2 rounded-2xl bg-white/85 px-3 py-1.5 text-center shadow-md sm:top-3 sm:w-52 sm:px-4 sm:py-2">
        <div className="text-sm font-extrabold text-amber-600 sm:text-base">
          {hud.mode === 'endless'
            ? `🌊 WAVE ${hud.endlessWave}`
            : hud.mode === 'boss_rush'
            ? `🏆 BOSS ${hud.level + 1} / 12`
            : hud.mode === 'daily'
            ? '📅 DAILY POP'
            : hud.mode === 'zen'
            ? '🪷 ZEN POP'
            : getModeConfig(hud.mode).levels[hud.level]?.name || `Level ${hud.level + 1}`}
        </div>
        <div className="text-[10px] font-bold text-amber-500">
          {hud.mode === 'endless'
            ? `Endless Overdrive · ${hud.perks.length} Perks`
            : hud.mode === 'boss_rush'
            ? '12-Boss Gauntlet'
            : hud.mode === 'daily'
            ? `Streak: ${saveData?.dailyStreak || 0} days`
            : hud.mode === 'zen'
            ? 'Cozy Endless Sandbox'
            : `World ${Math.floor(hud.level / 10) + 1} of 12`}
        </div>
        {hud.bossActive ? (
          <div className="mt-1">
            <div className="flex items-center justify-between text-[10px] font-black text-rose-600">
              <span className="truncate">{hud.bossName || 'BOSS'}</span>
              <span>
                {hud.bossHp}/{hud.bossMaxHp}
              </span>
            </div>
            <div className="mt-0.5 h-2.5 w-full overflow-hidden rounded-full bg-rose-100 ring-1 ring-rose-200">
              <div
                className="h-full rounded-full bg-gradient-to-r from-pink-500 via-rose-500 to-amber-500 transition-all duration-150"
                style={{
                  width: `${Math.min(100, Math.max(0, Math.round((hud.bossHp / hud.bossMaxHp) * 100)))}%`,
                }}
              />
            </div>
            <div className="mt-0.5 truncate text-[9px] font-extrabold text-pink-600">
              {hud.bossPhase >= 3 ? '🔥 OVERDRIVE' : hud.bossPhase === 2 ? '⚡ FURY' : '⭐ BOSS'}
              {hud.bossAttack ? ` · ${hud.bossAttack}` : ''}
            </div>
          </div>
        ) : (
          <>
            <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-amber-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-pink-400 to-amber-400 transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
            <div className="mt-0.5 text-xs font-bold text-gray-500">
              {hud.mode === 'zen' ? `${hud.popped} popped 🪷` : `${Math.min(hud.popped, goal)} / ${goal} popped`}
            </div>
          </>
        )}

        <div className="mt-2 flex flex-col items-center border-t border-amber-100 pt-1">
          <div className="flex w-full items-center justify-between px-0.5 text-[10px] font-black">
            <span className={hud.frenzyActive ? 'frenzy-active-badge text-rose-600' : 'text-amber-600'}>
              {hud.frenzyActive ? '⚡ BUBBLE RUSH!' : '⚡ FRENZY'}
            </span>
            <span className={hud.frenzyActive ? 'font-extrabold text-rose-600' : 'text-amber-500'}>
              {hud.frenzyActive ? 'MAX!' : `${hud.frenzyMeter}%`}
            </span>
          </div>
          <div className="mt-0.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 ring-1 ring-amber-200">
            <div
              className={`h-full rounded-full transition-all duration-150 ${
                hud.frenzyActive
                  ? 'frenzy-glow bg-gradient-to-r from-red-500 via-amber-400 via-emerald-400 to-indigo-500'
                  : 'bg-gradient-to-r from-amber-300 via-orange-400 to-rose-500'
              }`}
              style={{ width: `${Math.min(100, Math.max(0, hud.frenzyMeter))}%` }}
            />
          </div>
          {hud.streak >= 3 && !hud.frenzyActive && (
            <span className="mt-0.5 animate-pulse text-[9px] font-black text-rose-500">
              {hud.streak}x Combo Streak! 🔥
            </span>
          )}
          {hud.decayMultiplier > 1.0 && (
            <div className="mt-1 flex w-full items-center justify-between px-0.5 text-[9px] font-black text-amber-600">
              <span className="animate-pulse">🔥 {hud.decayMultiplier.toFixed(1)}x RUSH</span>
              <span className="font-bold text-amber-500">{hud.decayTimer.toFixed(1)}s</span>
            </div>
          )}
          {hud.mode === 'endless' && hud.perks.length > 0 && (
            <div className="mt-1.5 flex w-full flex-wrap items-center justify-center gap-1 border-t border-indigo-100 pt-1">
              {hud.perks.map((pId, idx) => {
                const perk = ALL_PERKS.find((p) => p.id === pId)
                if (!perk) return null
                return (
                  <span
                    key={`${pId}-${idx}`}
                    title={`${perk.name}: ${perk.desc}`}
                    className="flex items-center gap-0.5 rounded-full bg-indigo-50 px-1.5 py-0.5 text-[9px] font-black text-indigo-700 ring-1 ring-indigo-200"
                  >
                    <span>{perk.emoji}</span>
                    <span className="hidden sm:inline">{perk.name}</span>
                  </span>
                )
              })}
            </div>
          )}
          {hud.ghostRival && (
            <div
              className={`mt-1 flex w-full items-center justify-between rounded-full px-2 py-0.5 text-[9px] font-black ${
                hud.ghostRival.defeated
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-300'
                  : 'animate-pulse bg-cyan-50 text-cyan-800 ring-1 ring-cyan-300'
              }`}
            >
              <span>{hud.ghostRival.defeated ? '🏆 RIVAL DEFEATED!' : `👻 ${hud.ghostRival.name}`}</span>
              <span>{hud.ghostRival.score}⭐</span>
            </div>
          )}
        </div>
      </div>

      {/* ── HUD: score + mute + pause buttons (top-right, always tappable) ── */}
      <div className="absolute right-3 top-3 z-30 flex flex-col items-end gap-1.5 sm:gap-2">
        <div className="pointer-events-none flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1.5 shadow-md sm:px-4 sm:py-2">
          <Star aria-hidden className="h-5 w-5 fill-amber-400 text-amber-400 sm:h-6 sm:w-6" />
          <span key={hud.score} className="score-pop text-lg font-extrabold text-amber-600 sm:text-xl">
            {hud.score}
          </span>
          <span className="sr-only">stars collected</span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {(ui === 'playing' || ui === 'paused') && (
            <button
              onClick={(e) => {
                e.currentTarget.blur()
                onTogglePause()
              }}
              className={`flex h-10 w-10 items-center justify-center rounded-full shadow-md transition active:scale-90 sm:h-12 sm:w-12 ${
                ui === 'paused'
                  ? 'bg-amber-400 text-white ring-4 ring-amber-200'
                  : 'bg-white/90 text-amber-600 hover:bg-white'
              }`}
              aria-label={ui === 'paused' ? 'Continue game' : 'Pause game'}
              title={ui === 'paused' ? 'Continue (Esc / P)' : 'Pause (Esc / P)'}
            >
              {ui === 'paused' ? (
                <Play size={20} className="fill-white sm:h-6 sm:w-6" />
              ) : (
                <Pause size={20} className="fill-amber-600 sm:h-6 sm:w-6" />
              )}
            </button>
          )}

          <button
            onClick={(e) => {
              e.currentTarget.blur()
              onOpenHelp()
            }}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-amber-600 shadow-md transition hover:bg-white hover:text-amber-700 active:scale-90 sm:h-12 sm:w-12"
            aria-label="Help and Contact Support"
            title="Help & Contact"
          >
            <HelpCircle size={20} className="sm:h-6 sm:w-6" />
          </button>

          <button
            onClick={(e) => {
              e.currentTarget.blur()
              onToggleMute()
            }}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/90 shadow-md transition active:scale-90 sm:h-12 sm:w-12"
            aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
          >
            {muted ? (
              <VolumeX size={20} className="text-gray-500 sm:h-6 sm:w-6" />
            ) : (
              <Volume2 size={20} className="text-emerald-600 sm:h-6 sm:w-6" />
            )}
          </button>
        </div>
      </div>

      {/* 👋 "MEET A NEW FRIEND!" pop-up */}
      {friend && (
        <div className="pointer-events-none absolute left-1/2 top-[210px] z-30 w-[86%] max-w-xs -translate-x-1/2 sm:top-[116px]">
          <div className="pop-in rounded-3xl border-4 border-amber-200 bg-white/95 px-4 py-3 text-center shadow-xl">
            <div className="text-[11px] font-extrabold uppercase tracking-wide text-amber-500">
              {friend.boss ? '👑 Here comes a BIG friend!' : friend.power ? '🎁 POWER-UP GET!' : '✨ Meet a new friend!'}
            </div>
            <div className="mt-1 flex items-center justify-center gap-2">
              <span className={`${friend.boss ? 'wiggle' : 'floaty'} text-3xl`} aria-hidden>
                {friend.emoji}
              </span>
              <span className="text-lg font-extrabold text-pink-500">{friend.name}</span>
            </div>
            <div className="mt-0.5 text-xs font-bold text-gray-500">{friend.hint}</div>
          </div>
        </div>
      )}

      {/* 🎓 INTERACTIVE LEVEL 1 ONBOARDING HINT */}
      {ui === 'playing' && hud.level === 0 && onboardingStep !== 'done' && (
        <div
          aria-live="polite"
          className="pointer-events-none absolute bottom-20 left-1/2 z-20 -translate-x-1/2 rounded-full border-2 border-amber-300 bg-white/90 px-4 py-1.5 text-xs font-black text-amber-800 shadow-lg backdrop-blur-sm sm:bottom-12"
        >
          {onboardingStep === 'move'
            ? 'Step 1/3: Drag or press ⬅️ ➡️ to steer!'
            : onboardingStep === 'shoot'
            ? 'Step 2/3: Tap or press SPACE to shoot bubbles! 🫧'
            : 'Step 3/3: Tap ⚡ Dash or press SHIFT to zip!'}
        </div>
      )}

      <div className="pointer-events-none absolute bottom-2 left-24 z-10 hidden text-xs font-bold text-slate-600/70 sm:block">
        ← → move · space = pop · shift = dash · E = ultimate 💥
      </div>

      {ui === 'playing' && (
        <button
          onClick={(e) => {
            e.currentTarget.blur()
            onTriggerUltimate()
          }}
          disabled={hud.ultCharge < 100}
          className={`absolute bottom-4 left-4 z-30 flex h-14 w-14 flex-col items-center justify-center rounded-full font-black shadow-lg transition active:scale-90 sm:h-16 sm:w-16 ${
            hud.ultCharge >= 100
              ? 'animate-pulse cursor-pointer bg-gradient-to-r from-amber-400 via-rose-500 to-purple-600 text-white shadow-amber-400/50 ring-4 ring-amber-300 hover:brightness-110'
              : 'cursor-not-allowed bg-slate-800/80 text-slate-300 opacity-80 ring-2 ring-slate-600'
          }`}
          title={`${CHARACTERS[hud.character].ultName} (${CHARACTERS[hud.character].ultDesc}) — Key: E`}
          aria-label={`${CHARACTERS[hud.character].ultName} Super Move`}
        >
          <span className="text-xl drop-shadow sm:text-2xl" aria-hidden>
            {hud.ultCharge >= 100 ? '💥' : CHARACTERS[hud.character].emoji}
          </span>
          <span className="text-[10px] font-black leading-none drop-shadow sm:text-[11px]">
            {hud.ultCharge >= 100 ? 'READY!' : `${hud.ultCharge}%`}
          </span>
          <span className="hidden text-[8px] font-bold text-amber-200 sm:inline">KEY: E</span>
        </button>
      )}

      {ui === 'playing' && (
        <button
          onClick={(e) => {
            e.currentTarget.blur()
            onTriggerDash()
          }}
          disabled={hud.dashCooldown > 0}
          className={`absolute bottom-4 right-4 z-30 flex h-14 w-14 flex-col items-center justify-center rounded-full font-black shadow-lg transition active:scale-90 sm:h-16 sm:w-16 ${
            hud.dashCooldown > 0
              ? 'cursor-not-allowed bg-slate-700/60 text-slate-300 opacity-75 ring-2 ring-slate-400'
              : 'bg-gradient-to-r from-sky-400 to-blue-500 text-white ring-4 ring-sky-300/80 hover:brightness-110'
          }`}
          title="Phase Dash (Shift / Double-Tap)"
          aria-label="Phase Dash"
        >
          <span className="text-xl leading-none sm:text-2xl">⚡</span>
          <span className="mt-0.5 text-[10px] font-black uppercase leading-none">
            {hud.dashCooldown > 0 ? `${hud.dashCooldown.toFixed(1)}s` : 'Dash'}
          </span>
        </button>
      )}
    </>
  )
}
