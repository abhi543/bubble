'use client'

import { Play, Sparkles } from 'lucide-react'
import { getModeConfig, Mode, MODES } from '@/lib/bubble/constants'
import { loadLocalSave, SavedGameData } from '@/lib/storage'

interface StartMenuProps {
  level: number
  mode: Mode
  saveData: SavedGameData | null
  mounted: boolean
  onStartGame: () => void
  onShowModes: () => void
  onOpenLevelSelect: () => void
  onOpenBazaar: () => void
  onOpenRecover: () => void
}

export function StartMenu({
  level,
  mode,
  saveData,
  mounted,
  onStartGame,
  onShowModes,
  onOpenLevelSelect,
  onOpenBazaar,
  onOpenRecover,
}: StartMenuProps) {
  const s = saveData || (mounted ? loadLocalSave() : null)
  const curMode = s?.mode || 'kids'
  const highestLvl = s ? (curMode === 'kids' ? s.kidsHighestLevel : s.adultsHighestLevel) : 0

  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-white/55 p-4 backdrop-blur-[2px]">
      <div className="pop-in my-auto w-full max-w-md rounded-3xl border-4 border-amber-200 bg-white p-6 text-center shadow-2xl sm:p-8">
        <div className="floaty text-6xl" aria-hidden>
          🚀
        </div>
        <h1 className="mt-2 text-3xl font-extrabold text-pink-500 sm:text-4xl">Bubble Pop Adventure!</h1>
        <p className="mt-2 flex items-center justify-center gap-1.5 text-base font-bold text-gray-500">
          <Sparkles size={18} className="text-amber-400" aria-hidden />
          Pop the silly monsters with bubbles &amp; stars!
          <Sparkles size={18} className="text-amber-400" aria-hidden />
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2 text-sm font-bold text-gray-600">
          <div className="rounded-2xl bg-amber-50 px-2 py-3">
            <span className="text-lg" aria-hidden>
              ⬅️➡️
            </span>
            <div>move</div>
          </div>
          <div className="rounded-2xl bg-pink-50 px-2 py-3">
            <span className="text-lg" aria-hidden>
              🫧
            </span>
            <div>space = shoot</div>
          </div>
        </div>
        <p className="mt-2 text-xs font-bold text-gray-400">On a tablet? Drag to move, tap to pop!</p>

        <div className="mt-6 flex flex-col gap-2.5">
          {level > 0 ? (
            <button
              onClick={(e) => {
                e.currentTarget.blur()
                onStartGame()
              }}
              className="flex h-16 w-full items-center justify-center gap-3 rounded-full bg-emerald-500 text-xl font-extrabold text-white shadow-lg shadow-emerald-200 transition hover:bg-emerald-600 active:scale-95"
            >
              <Play size={26} aria-hidden />
              <span className="flex flex-col items-start leading-tight">
                <span>RESUME LEVEL {level + 1}</span>
                <span className="text-xs font-semibold text-emerald-100">
                  {getModeConfig(mode).levels[level]?.name || `World ${Math.floor(level / 10) + 1}`} ·{' '}
                  {MODES[mode]?.label || 'Kids'}
                </span>
              </span>
            </button>
          ) : (
            <button
              onClick={(e) => {
                e.currentTarget.blur()
                onShowModes()
              }}
              className="flex h-16 w-full items-center justify-center gap-3 rounded-full bg-amber-400 text-2xl font-extrabold text-white shadow-lg shadow-amber-200 transition hover:bg-amber-500 active:scale-95"
            >
              <Play size={30} aria-hidden /> START GAME
            </button>
          )}

          <button
            onClick={(e) => {
              e.currentTarget.blur()
              onOpenLevelSelect()
            }}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-amber-300 bg-amber-50 text-base font-extrabold text-amber-800 shadow-sm transition hover:bg-amber-100 active:scale-95"
          >
            <span className="text-lg" aria-hidden>
              🗺️
            </span>
            <span>SELECT LEVEL (1–120)</span>
          </button>

          {highestLvl >= 4 && (
            <button
              onClick={(e) => {
                e.currentTarget.blur()
                onOpenBazaar()
              }}
              className="flex h-13 w-full items-center justify-center gap-2 rounded-full border-2 border-amber-300 bg-gradient-to-r from-amber-100 to-amber-200/80 px-4 py-3 text-base font-black text-amber-900 shadow-sm transition hover:from-amber-200 hover:to-amber-300 active:scale-95"
            >
              <span className="text-xl" aria-hidden>
                ⭐
              </span>
              <span>STAR BAZAAR &amp; TOY SHOP</span>
              <span className="rounded-full bg-amber-400 px-2 py-0.5 text-xs text-white">✨ SHOP</span>
            </button>
          )}

          {level > 0 && (
            <button
              onClick={(e) => {
                e.currentTarget.blur()
                onShowModes()
              }}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-slate-100 text-sm font-bold text-slate-700 transition hover:bg-slate-200 active:scale-95"
            >
              <span>🧒 / 🧑‍🚀 Switch Mode or Character</span>
            </button>
          )}

          <button
            onClick={(e) => {
              e.currentTarget.blur()
              onOpenRecover()
            }}
            className="flex h-10 w-full items-center justify-center gap-1.5 rounded-full border border-amber-200 bg-white text-xs font-extrabold text-amber-700 transition hover:bg-amber-50 active:scale-95"
          >
            <span>🔑 Restore Save with Passcode</span>
          </button>
        </div>
        <p className="mt-3 text-xs font-bold text-gray-400">12 Magical Worlds · 120 Bubbly Levels · Auto-Saved 🫧</p>
      </div>
    </div>
  )
}
