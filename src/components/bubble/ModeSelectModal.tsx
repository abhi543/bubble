'use client'

import { Mode, MODES } from '@/lib/bubble/constants'
import { SavedGameData } from '@/lib/storage'

interface ModeSelectModalProps {
  lastMode: Mode | null
  saveData: SavedGameData | null
  onPickMode: (mode: Mode) => void
  onBack: () => void
}

export function ModeSelectModal({ lastMode, saveData, onPickMode, onBack }: ModeSelectModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Select Game Mode"
      className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-white/55 p-4 backdrop-blur-[2px]"
    >
      <div className="pop-in my-auto w-full max-w-md rounded-3xl border-4 border-pink-200 bg-white p-6 text-center shadow-2xl sm:p-8">
        <div className="floaty text-6xl" aria-hidden>
          🚀
        </div>
        <h2 className="mt-2 text-3xl font-extrabold text-pink-500 sm:text-4xl">Who&rsquo;s flying today?</h2>
        <p className="mt-1 text-base font-bold text-gray-500">Pick your adventure and go!</p>

        <button
          onClick={(e) => {
            e.currentTarget.blur()
            onPickMode('kids')
          }}
          className="relative mt-5 flex h-16 w-full items-center justify-center gap-3 rounded-full bg-emerald-400 text-xl font-extrabold text-white shadow-lg shadow-emerald-200 transition hover:bg-emerald-500 active:scale-95"
        >
          <span className="text-3xl" aria-hidden>
            🧒
          </span>
          <span className="flex flex-col items-start leading-tight">
            <span>{MODES.kids.label}</span>
            <span className="text-[11px] font-bold text-white/90">{MODES.kids.blurb}</span>
          </span>
          {lastMode === 'kids' && (
            <span
              className="absolute -top-2 right-3 rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold text-emerald-500 shadow"
              aria-hidden
            >
              ⭐ last time
            </span>
          )}
        </button>

        <button
          onClick={(e) => {
            e.currentTarget.blur()
            onPickMode('adults')
          }}
          className="relative mt-2 flex h-16 w-full items-center justify-center gap-3 rounded-full bg-pink-400 text-xl font-extrabold text-white shadow-lg shadow-pink-200 transition hover:bg-pink-500 active:scale-95"
        >
          <span className="text-3xl" aria-hidden>
            🧑‍🚀
          </span>
          <span className="flex flex-col items-start leading-tight">
            <span>{MODES.adults.label}</span>
            <span className="text-[11px] font-bold text-white/90">{MODES.adults.blurb}</span>
          </span>
          {lastMode === 'adults' && (
            <span
              className="absolute -top-2 right-3 rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold text-pink-500 shadow"
              aria-hidden
            >
              ⭐ last time
            </span>
          )}
        </button>

        <button
          onClick={(e) => {
            e.currentTarget.blur()
            onPickMode('endless')
          }}
          className="relative mt-2 flex h-16 w-full items-center justify-center gap-3 rounded-full border-2 border-indigo-200 bg-gradient-to-r from-violet-600 to-indigo-600 text-xl font-extrabold text-white shadow-lg shadow-indigo-300 transition hover:from-violet-500 hover:to-indigo-500 active:scale-95"
        >
          <span className="text-3xl" aria-hidden>
            ⚡
          </span>
          <span className="flex flex-col items-start leading-tight">
            <span className="flex items-center gap-2">
              {MODES.endless.label}
              <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-black tracking-wider text-slate-900">
                NEW
              </span>
            </span>
            <span className="text-[11px] font-bold text-indigo-100">{MODES.endless.blurb}</span>
          </span>
          {lastMode === 'endless' && (
            <span
              className="absolute -top-2 right-3 rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold text-indigo-600 shadow"
              aria-hidden
            >
              ⭐ last time
            </span>
          )}
        </button>

        <button
          onClick={(e) => {
            e.currentTarget.blur()
            onPickMode('boss_rush')
          }}
          className="relative mt-2 flex h-14 w-full items-center justify-center gap-3 rounded-full bg-gradient-to-r from-rose-500 to-amber-500 text-lg font-extrabold text-white shadow-md transition hover:brightness-105 active:scale-95"
        >
          <span className="text-2xl" aria-hidden>
            🏆
          </span>
          <span className="flex flex-col items-start leading-tight">
            <span>{MODES.boss_rush.label}</span>
            <span className="text-[10px] font-bold text-white/90">{MODES.boss_rush.blurb}</span>
          </span>
        </button>

        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            onClick={(e) => {
              e.currentTarget.blur()
              onPickMode('daily')
            }}
            className="flex h-14 items-center justify-center gap-2 rounded-full bg-sky-500 px-3 text-sm font-extrabold text-white shadow-md transition hover:bg-sky-600 active:scale-95"
          >
            <span className="text-xl" aria-hidden>
              📅
            </span>
            <span className="flex flex-col items-start leading-tight">
              <span>{MODES.daily.label}</span>
              <span className="text-[9px] font-bold text-sky-100">Streak {saveData?.dailyStreak || 0}d</span>
            </span>
          </button>
          <button
            onClick={(e) => {
              e.currentTarget.blur()
              onPickMode('zen')
            }}
            className="flex h-14 items-center justify-center gap-2 rounded-full bg-teal-500 px-3 text-sm font-extrabold text-white shadow-md transition hover:bg-teal-600 active:scale-95"
          >
            <span className="text-xl" aria-hidden>
              🪷
            </span>
            <span className="flex flex-col items-start leading-tight">
              <span>{MODES.zen.label}</span>
              <span className="text-[9px] font-bold text-teal-100">No-fail cozy</span>
            </span>
          </button>
        </div>

        <button
          onClick={(e) => {
            e.currentTarget.blur()
            onBack()
          }}
          className="mt-4 w-full rounded-full py-2 text-sm font-bold text-gray-400 underline underline-offset-2 transition hover:text-pink-500"
        >
          go back
        </button>
      </div>
    </div>
  )
}
