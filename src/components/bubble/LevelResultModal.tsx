'use client'

import { ArrowRight, DoorOpen, Heart, PartyPopper, Play, RotateCcw, Share2, Star, Trophy } from 'lucide-react'
import { CHARACTERS, getModeConfig, UIState } from '@/lib/bubble/constants'
import { SavedGameData } from '@/lib/storage'
import { HudState } from './GameHud'

interface LevelResultModalProps {
  ui: UIState
  hud: HudState
  stars: number
  saveData: SavedGameData | null
  challengeCopied: boolean
  onResume: () => void
  onRestartLevel: () => void
  onOpenLevelSelect: () => void
  onToMenu: () => void
  onNext: () => void
  onStartGame: () => void
  onBye: () => void
  onCopyChallenge: () => void
}

export function LevelResultModal({
  ui,
  hud,
  stars,
  saveData,
  challengeCopied,
  onResume,
  onRestartLevel,
  onOpenLevelSelect,
  onToMenu,
  onNext,
  onStartGame,
  onBye,
  onCopyChallenge,
}: LevelResultModalProps) {
  if (ui === 'paused') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Game Paused"
        className="absolute inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/40 p-4 backdrop-blur-sm"
      >
        <div className="pop-in my-auto w-full max-w-sm rounded-3xl border-4 border-amber-300 bg-white p-6 text-center shadow-2xl sm:p-7">
          <div className="floaty text-5xl" aria-hidden>
            ⏸️
          </div>
          <h2 className="mt-2 text-2xl font-black text-amber-600 sm:text-3xl">Game Paused</h2>
          <p className="mt-1 text-sm font-bold text-gray-500">
            {getModeConfig(hud.mode).levels[hud.level]?.name || `Level ${hud.level + 1}`} · World{' '}
            {Math.floor(hud.level / 10) + 1}
          </p>

          <div className="my-4 flex items-center justify-center gap-4 rounded-2xl bg-amber-50 py-3 text-xs font-black text-amber-800">
            <div className="flex items-center gap-1">
              <Heart size={16} className="fill-rose-500 text-rose-500" />
              <span>
                {hud.hearts} / {getModeConfig(hud.mode).hearts} Hearts
              </span>
            </div>
            <span className="text-amber-200">|</span>
            <div className="flex items-center gap-1">
              <Star size={16} className="fill-amber-400 text-amber-400" />
              <span>{hud.score} Stars</span>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              onClick={(e) => {
                e.currentTarget.blur()
                onResume()
              }}
              className="flex h-14 w-full items-center justify-center gap-2.5 rounded-full bg-emerald-500 text-xl font-black text-white shadow-lg shadow-emerald-200 transition hover:bg-emerald-600 active:scale-95"
            >
              <Play size={24} className="fill-white" aria-hidden /> CONTINUE
            </button>

            <button
              onClick={(e) => {
                e.currentTarget.blur()
                onRestartLevel()
              }}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-amber-200 bg-amber-50 text-sm font-black text-amber-700 shadow-sm transition hover:bg-amber-100 active:scale-95"
            >
              <RotateCcw size={18} aria-hidden /> Restart Level
            </button>

            <button
              onClick={(e) => {
                e.currentTarget.blur()
                onOpenLevelSelect()
              }}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-pink-200 bg-pink-50 text-sm font-black text-pink-700 shadow-sm transition hover:bg-pink-100 active:scale-95"
            >
              <span>🗺️ Level Select Map</span>
            </button>

            <button
              onClick={(e) => {
                e.currentTarget.blur()
                onToMenu()
              }}
              className="mt-1 w-full rounded-full py-2 text-xs font-bold text-gray-400 underline underline-offset-2 transition hover:text-pink-500"
            >
              Back to Main Menu
            </button>
          </div>

          <div className="mt-3 text-[11px] font-bold text-gray-400">
            Press <kbd className="rounded bg-gray-100 px-1 py-0.5 font-mono text-[10px] text-gray-600">Esc</kbd> or{' '}
            <kbd className="rounded bg-gray-100 px-1 py-0.5 font-mono text-[10px] text-gray-600">P</kbd> to resume
          </div>
        </div>
      </div>
    )
  }

  if (ui === 'levelClear') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Level Complete"
        className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-white/55 p-4 backdrop-blur-[2px]"
      >
        <div className="pop-in my-auto w-full max-w-md rounded-3xl border-4 border-pink-200 bg-white p-6 text-center shadow-2xl sm:p-8">
          <PartyPopper size={52} className="mx-auto text-pink-500" aria-hidden />
          <h2 className="mt-2 text-3xl font-extrabold text-pink-500 sm:text-4xl">
            {getModeConfig(hud.mode).levels[hud.level]?.name || `Level ${hud.level + 1}`} Complete!
          </h2>
          <p className="mt-1 text-base font-bold text-gray-500">
            You popped {hud.goal} silly friends — and booped the boss! 🎉
          </p>
          <div className="mt-4 flex items-center justify-center gap-2">
            {[0, 1, 2].map((i) => (
              <Star
                key={i}
                size={56}
                aria-hidden
                className={`star-pop ${
                  i < stars ? 'fill-amber-400 text-amber-400 drop-shadow-md' : 'fill-gray-100 text-gray-200'
                }`}
                style={{ animationDelay: `${i * 0.18}s` }}
              />
            ))}
          </div>
          <p className="mt-3 text-lg font-extrabold text-amber-500">
            {stars === 3 ? 'PERFECT! All hearts safe!' : stars === 2 ? 'Amazing flying!' : 'You did it — hooray!'}
          </p>
          <p className="mt-1 flex items-center justify-center gap-1 text-sm font-bold text-rose-400">
            <Heart size={16} className="fill-rose-400 text-rose-400" aria-hidden /> +{getModeConfig(hud.mode).hearts}{' '}
            fresh hearts for the next level!
          </p>
          <p className="mt-1 text-sm font-bold text-amber-500">
            {CHARACTERS[hud.character].emoji} {CHARACTERS[hud.character].name} is so proud of you!
          </p>
          <button
            onClick={(e) => {
              e.currentTarget.blur()
              onNext()
            }}
            className="mt-5 flex h-16 w-full items-center justify-center gap-3 rounded-full bg-amber-400 text-2xl font-extrabold text-white shadow-lg shadow-amber-200 transition hover:bg-amber-500 active:scale-95"
          >
            NEXT LEVEL <ArrowRight size={28} aria-hidden />
          </button>
          <button
            onClick={(e) => {
              e.currentTarget.blur()
              onCopyChallenge()
            }}
            className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-amber-300 bg-amber-50 text-base font-extrabold text-amber-700 shadow-sm transition hover:bg-amber-100 active:scale-95"
          >
            <Share2 size={20} aria-hidden />{' '}
            {challengeCopied ? '✨ CHALLENGE LINK COPIED!' : '🔗 SHARE 1-CLICK CHALLENGE'}
          </button>
        </div>
      </div>
    )
  }

  if (ui === 'over') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Game Over"
        className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-white/55 p-4 backdrop-blur-[2px]"
      >
        <div className="pop-in my-auto w-full max-w-md rounded-3xl border-4 border-pink-200 bg-white p-6 text-center shadow-2xl sm:p-8">
          {hud.mode === 'endless' ? (
            <>
              <div className="text-6xl" aria-hidden>
                ⚡
              </div>
              <h2 className="mt-2 text-3xl font-black text-indigo-600 sm:text-4xl">OVERDRIVE RUN OVER</h2>
              <p className="mt-2 text-base font-bold text-gray-600">
                You survived to <span className="font-extrabold text-indigo-600">Wave {hud.endlessWave}</span>!
              </p>
              <div className="my-3 flex flex-col gap-1 rounded-2xl border border-indigo-200 bg-indigo-50 p-3 text-sm font-bold text-indigo-900">
                <div className="flex items-center justify-between">
                  <span>🏆 Best Wave Reached:</span>
                  <span className="font-black text-indigo-600">
                    Wave {saveData?.endlessMaxWave || hud.endlessWave}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>⭐ Endless High Score:</span>
                  <span className="font-black text-amber-500">{saveData?.endlessHighScore || hud.score} ⭐</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>⚡ Perks Drafted:</span>
                  <span className="font-black text-purple-600">{hud.perks.length} Perks</span>
                </div>
              </div>
              <button
                onClick={(e) => {
                  e.currentTarget.blur()
                  onStartGame()
                }}
                className="mt-4 flex h-16 w-full items-center justify-center gap-3 rounded-full bg-gradient-to-r from-violet-600 to-indigo-600 text-2xl font-extrabold text-white shadow-lg shadow-indigo-300 transition hover:from-violet-500 hover:to-indigo-500 active:scale-95"
              >
                <RotateCcw size={28} aria-hidden /> PLAY AGAIN
              </button>
              <button
                onClick={(e) => {
                  e.currentTarget.blur()
                  onCopyChallenge()
                }}
                className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-indigo-300 bg-indigo-50 text-base font-extrabold text-indigo-700 shadow-sm transition hover:bg-indigo-100 active:scale-95"
              >
                <Share2 size={20} aria-hidden />{' '}
                {challengeCopied ? '✨ CHALLENGE LINK COPIED!' : '🔗 SHARE 1-CLICK CHALLENGE'}
              </button>
              <button
                onClick={(e) => {
                  e.currentTarget.blur()
                  onToMenu()
                }}
                className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-slate-200 bg-white text-base font-extrabold text-slate-600 shadow-sm transition hover:bg-slate-50 active:scale-95"
              >
                <DoorOpen size={20} aria-hidden /> MAIN MENU
              </button>
            </>
          ) : (
            <>
              <div className="text-6xl" aria-hidden>
                🌈
              </div>
              <h2 className="mt-2 text-3xl font-extrabold text-pink-500 sm:text-4xl">Great try! Play again?</h2>
              <p className="mt-2 text-base font-bold text-gray-500">The silly monsters say “good game!” 👾</p>
              <p className="mt-1 text-sm font-bold text-amber-500">
                {CHARACTERS[hud.character].emoji} {CHARACTERS[hud.character].name} says “Great try, friend!”
              </p>
              <p className="mt-3 flex items-center justify-center gap-1.5 text-lg font-extrabold text-amber-500">
                <Star size={22} className="fill-amber-400 text-amber-400" aria-hidden /> You collected {hud.score}{' '}
                stars!
              </p>
              <button
                onClick={(e) => {
                  e.currentTarget.blur()
                  onStartGame()
                }}
                className="mt-5 flex h-16 w-full items-center justify-center gap-3 rounded-full bg-pink-400 text-2xl font-extrabold text-white shadow-lg shadow-pink-200 transition hover:bg-pink-500 active:scale-95"
              >
                <RotateCcw size={28} aria-hidden /> PLAY AGAIN
              </button>
              <button
                onClick={(e) => {
                  e.currentTarget.blur()
                  onCopyChallenge()
                }}
                className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-pink-300 bg-pink-50 text-base font-extrabold text-pink-700 shadow-sm transition hover:bg-pink-100 active:scale-95"
              >
                <Share2 size={20} aria-hidden />{' '}
                {challengeCopied ? '✨ CHALLENGE LINK COPIED!' : '🔗 SHARE 1-CLICK CHALLENGE'}
              </button>
              <button
                onClick={(e) => {
                  e.currentTarget.blur()
                  onBye()
                }}
                className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-rose-200 bg-white text-base font-extrabold text-rose-400 shadow-sm transition hover:bg-rose-50 active:scale-95"
              >
                <DoorOpen size={20} aria-hidden /> QUIT GAME
              </button>
            </>
          )}
        </div>
      </div>
    )
  }

  if (ui === 'won') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Victory Champion"
        className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-white/55 p-4 backdrop-blur-[2px]"
      >
        <div className="pop-in my-auto w-full max-w-md rounded-3xl border-4 border-amber-300 bg-white p-6 text-center shadow-2xl sm:p-8">
          <Trophy size={56} className="wiggle mx-auto text-amber-400" aria-hidden />
          <h2 className="mt-2 text-3xl font-extrabold text-amber-500 sm:text-4xl">
            {hud.mode === 'adults' ? 'GROWN-UP LEGEND!' : 'YOU DID IT!'}
          </h2>
          <p className="mt-1 text-base font-bold text-gray-500">
            {hud.mode === 'adults'
              ? 'You conquered Grown-Ups Mode — a Bubble Pop Legend! 🏆'
              : 'You’re an official Bubble Pop Champion! 🏆'}
          </p>
          <div className="mt-4 flex items-center justify-center gap-2">
            {[0, 1, 2].map((i) => (
              <Star
                key={i}
                size={52}
                aria-hidden
                className="star-pop fill-amber-400 text-amber-400 drop-shadow-md"
                style={{ animationDelay: `${i * 0.15}s` }}
              />
            ))}
          </div>
          <p className="mt-4 flex items-center justify-center gap-1.5 text-xl font-extrabold text-pink-500">
            <Star size={24} className="fill-amber-400 text-amber-400" aria-hidden /> {hud.score} stars collected!
          </p>
          <p className="mt-1 text-sm font-bold text-amber-500">
            {CHARACTERS[hud.character].emoji} {CHARACTERS[hud.character].name} cheered the whole way!
          </p>
          <button
            onClick={(e) => {
              e.currentTarget.blur()
              onStartGame()
            }}
            className="mt-5 flex h-16 w-full items-center justify-center gap-3 rounded-full bg-emerald-400 text-2xl font-extrabold text-white shadow-lg shadow-emerald-200 transition hover:bg-emerald-500 active:scale-95"
          >
            <RotateCcw size={28} aria-hidden /> PLAY AGAIN
          </button>
          <button
            onClick={(e) => {
              e.currentTarget.blur()
              onBye()
            }}
            className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-rose-200 bg-white text-base font-extrabold text-rose-400 shadow-sm transition hover:bg-rose-50 active:scale-95"
          >
            <DoorOpen size={20} aria-hidden /> QUIT GAME
          </button>
        </div>
      </div>
    )
  }

  if (ui === 'bye') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Goodbye"
        className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-white/55 p-4 backdrop-blur-[2px]"
      >
        <div className="pop-in my-auto w-full max-w-md rounded-3xl border-4 border-amber-200 bg-white p-6 text-center shadow-2xl sm:p-8">
          <div className="floaty text-6xl" aria-hidden>
            👋
          </div>
          <h2 className="mt-2 text-3xl font-extrabold text-pink-500 sm:text-4xl">Thanks for playing!</h2>
          <p className="mt-2 text-base font-bold text-gray-500">The silly monsters will miss you! 👾</p>
          <button
            onClick={(e) => {
              e.currentTarget.blur()
              onToMenu()
            }}
            className="mt-5 flex h-16 w-full items-center justify-center gap-3 rounded-full bg-emerald-400 text-2xl font-extrabold text-white shadow-lg shadow-emerald-200 transition hover:bg-emerald-500 active:scale-95"
          >
            <Play size={30} aria-hidden /> COME BACK &amp; PLAY
          </button>
          <p className="mt-3 text-xs font-bold text-gray-400">
            You can close this tab now — or stay and pop a few more! 💛
          </p>
        </div>
      </div>
    )
  }

  return null
}
