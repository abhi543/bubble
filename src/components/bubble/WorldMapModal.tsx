'use client'

import { Play } from 'lucide-react'
import { Mode, MODES } from '@/lib/bubble/constants'
import { WORLDS } from '@/lib/levels'
import { loadLocalSave, SavedGameData } from '@/lib/storage'

interface WorldMapModalProps {
  mode: Mode
  level: number
  score: number
  selectedWorld: number
  saveData: SavedGameData | null
  mounted: boolean
  onSelectWorld: (fn: (prev: number) => number) => void
  onStartLevel: (levelIndex: number) => void
  onToMenu: () => void
  onShowModes: () => void
  onOpenRecover: () => void
}

export function WorldMapModal({
  mode,
  level,
  score,
  selectedWorld,
  saveData,
  mounted,
  onSelectWorld,
  onStartLevel,
  onToMenu,
  onShowModes,
  onOpenRecover,
}: WorldMapModalProps) {
  const wId = selectedWorld as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12
  const wCfg = WORLDS[wId] || WORLDS[1]
  const curSave = saveData || (mounted ? loadLocalSave() : null)
  const highestLevel = curSave ? (mode === 'kids' ? curSave.kidsHighestLevel : curSave.adultsHighestLevel) : 0
  const recordMap = curSave ? (mode === 'kids' ? curSave.kidsLevelsRecord : curSave.adultsLevelsRecord) : {}

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="World Map and Level Select"
      className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-white/60 p-3 backdrop-blur-[2px]"
    >
      <div className="pop-in my-auto flex max-h-[95vh] w-full max-w-lg flex-col rounded-3xl border-4 border-amber-200 bg-white p-4 shadow-2xl sm:p-6">
        <div className="flex items-center justify-between border-b border-amber-100 pb-3">
          <button
            onClick={onToMenu}
            className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-200 active:scale-95"
          >
            ← Menu
          </button>
          <div className="text-center">
            <h2 className="text-xl font-extrabold text-pink-500 sm:text-2xl">World Map</h2>
            <div className="text-xs font-bold text-gray-400">
              Mode:{' '}
              <span className="font-extrabold text-amber-600">
                {MODES[mode]?.emoji} {MODES[mode]?.label}
              </span>{' '}
              · ⭐ {score} stars
            </div>
          </div>
          <button
            onClick={onShowModes}
            className="rounded-full bg-pink-100 px-3 py-1.5 text-xs font-extrabold text-pink-700 transition hover:bg-pink-200 active:scale-95"
          >
            Change Mode
          </button>
        </div>

        <div className="flex flex-1 flex-col overflow-y-auto pt-3">
          <div
            className="relative flex items-center justify-between rounded-2xl p-3.5 shadow-sm"
            style={{
              background: `linear-gradient(135deg, ${wCfg.skyTop}, ${wCfg.skyBottom})`,
            }}
          >
            <button
              onClick={() => onSelectWorld((prev) => (prev > 1 ? prev - 1 : 12))}
              aria-label="Previous World"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/80 text-xl font-black text-slate-700 shadow transition hover:bg-white active:scale-90"
            >
              ‹
            </button>

            <div className="flex flex-col items-center text-center">
              <span className="floaty text-3xl" aria-hidden>
                {wCfg.emoji}
              </span>
              <span className="text-xs font-black uppercase tracking-wider text-slate-600">
                World {wCfg.id} of 12
              </span>
              <h3 className="text-lg font-black text-slate-800 sm:text-xl">{wCfg.name}</h3>
              <span className="text-[11px] font-bold text-slate-600">{wCfg.subtitle}</span>
              <span className="mt-1 inline-flex items-center rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-extrabold text-slate-700 shadow-sm">
                ✨ {wCfg.gimmickName}
              </span>
            </div>

            <button
              onClick={() => onSelectWorld((prev) => (prev < 12 ? prev + 1 : 1))}
              aria-label="Next World"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/80 text-xl font-black text-slate-700 shadow transition hover:bg-white active:scale-90"
            >
              ›
            </button>
          </div>

          <div className="mt-4 grid grid-cols-5 gap-2.5 sm:gap-3">
            {Array.from({ length: 10 }, (_, i) => {
              const levelIndex = (wId - 1) * 10 + i
              const levelNumber = levelIndex + 1
              const isUnlocked = levelIndex <= highestLevel
              const isCurrent = levelIndex === level
              const isBoss = i === 9
              const rec = recordMap[levelIndex]
              const earnedStars = rec?.stars || 0

              return (
                <button
                  key={levelIndex}
                  disabled={!isUnlocked}
                  onClick={() => {
                    if (isUnlocked) onStartLevel(levelIndex)
                  }}
                  className={`relative flex flex-col items-center justify-center rounded-2xl p-2 transition ${
                    isUnlocked
                      ? isCurrent
                        ? 'border-3 border-emerald-400 bg-emerald-50 shadow-md ring-2 ring-emerald-300 active:scale-95'
                        : 'border-2 border-amber-200 bg-amber-50/70 shadow-sm hover:border-amber-400 hover:bg-amber-100/60 active:scale-95'
                      : 'cursor-not-allowed border-2 border-gray-200 bg-gray-100 opacity-50'
                  }`}
                >
                  <span className="text-base font-black text-slate-700">
                    {isUnlocked ? levelNumber : '🔒'}
                  </span>

                  {isBoss ? (
                    <span className="text-xs" title="Boss Level">
                      👑
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold text-slate-400">
                      {isUnlocked ? (isCurrent ? 'Play' : 'Go') : 'Lock'}
                    </span>
                  )}

                  {isUnlocked && (
                    <div className="mt-1 flex items-center gap-0.5">
                      {[1, 2, 3].map((s) => (
                        <span
                          key={s}
                          className={`text-[9px] ${s <= earnedStars ? 'text-amber-400' : 'text-gray-300'}`}
                        >
                          ★
                        </span>
                      ))}
                    </div>
                  )}

                  {isCurrent && (
                    <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[8px] font-bold text-white shadow">
                      ✓
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          <div className="mt-5 flex flex-col gap-2">
            <button
              onClick={() => onStartLevel(highestLevel)}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-emerald-500 text-base font-black text-white shadow-md shadow-emerald-200 transition hover:bg-emerald-600 active:scale-95"
            >
              <Play size={20} aria-hidden /> JUMP TO LEVEL {highestLevel + 1}
            </button>

            <div className="flex items-center justify-between px-1 text-xs font-bold text-gray-400">
              <span>Recovery Code:</span>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-amber-100 px-2 py-0.5 font-mono text-amber-700">
                  {mounted && curSave ? curSave.profile.recoveryCode : 'LOADING...'}
                </span>
                <button
                  onClick={onOpenRecover}
                  className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-extrabold text-sky-700 hover:bg-sky-200"
                >
                  Restore
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
