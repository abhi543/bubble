'use client'

import { Check, Play } from 'lucide-react'
import { CHARACTER_LIST, CHARACTERS, CharacterId, Mode, SECRET_PALS } from '@/lib/bubble/constants'
import { SavedGameData } from '@/lib/storage'
import { CharacterPortrait } from './CharacterPortrait'

interface CharSelectModalProps {
  mode: Mode
  level: number
  score: number
  pal: CharacterId
  saveData: SavedGameData | null
  mounted: boolean
  onSelectCharacter: (id: CharacterId) => void
  onStartGame: () => void
  onOpenLevelSelect: () => void
  onBackToModes: () => void
}

export function CharSelectModal({
  mode,
  level,
  score,
  pal,
  saveData,
  mounted,
  onSelectCharacter,
  onStartGame,
  onOpenLevelSelect,
  onBackToModes,
}: CharSelectModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pick Your Pal"
      className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-white/55 p-4 backdrop-blur-[2px]"
    >
      <div className="pop-in my-auto w-full max-w-md rounded-3xl border-4 border-amber-200 bg-white p-5 text-center shadow-2xl sm:p-6">
        <h2 className="text-2xl font-extrabold text-pink-500 sm:text-3xl">Pick your pal! 🎉</h2>
        <p className="mt-1 text-sm font-bold text-gray-500">
          {mode === 'endless'
            ? `⚡ Endless Overdrive · Wave 1 · Best Wave: ${saveData?.endlessMaxWave || 1} · High Score: ${saveData?.endlessHighScore || 0} ⭐`
            : `Level ${level + 1} of 120 · ⭐ ${score} stars collected!`}
        </p>
        <div className="mx-auto mt-2 flex items-center justify-center gap-1.5 rounded-full bg-amber-100/80 px-3 py-1 text-xs font-extrabold text-amber-800">
          <span>Passcode:</span>
          <span className="font-mono tracking-wider">
            {mounted && saveData ? saveData.profile.recoveryCode : 'LOADING...'}
          </span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          {CHARACTER_LIST.map((id) => {
            const c = CHARACTERS[id]
            const secretDef = SECRET_PALS.find((sp) => sp.id === id)
            const isUnlocked = !secretDef || (saveData?.unlockedCharacters || []).includes(id)
            const sel = pal === id && isUnlocked
            return (
              <button
                key={id}
                disabled={!isUnlocked}
                onClick={(e) => {
                  e.currentTarget.blur()
                  if (isUnlocked) onSelectCharacter(id)
                }}
                aria-pressed={sel}
                className={`relative flex flex-col items-center rounded-3xl border-4 px-2 pb-3 pt-2 transition ${
                  !isUnlocked
                    ? 'cursor-not-allowed border-dashed border-slate-200 bg-slate-100/70 opacity-65'
                    : sel
                    ? 'scale-[1.03] border-amber-300 bg-amber-50 shadow-xl shadow-amber-100 active:scale-95'
                    : 'border-amber-100 bg-white shadow-md hover:border-amber-200 active:scale-95'
                }`}
              >
                <div className={sel ? 'wiggle' : isUnlocked ? 'floaty' : 'grayscale'}>
                  <CharacterPortrait id={id} size={86} hatId={sel ? saveData?.activeCosmetic : undefined} />
                </div>
                <span className="mt-1 text-sm font-extrabold leading-tight text-gray-700">{c.name}</span>
                <span className="mt-0.5 text-[11px] font-bold text-gray-400">{c.tagline}</span>
                {isUnlocked ? (
                  <span className="mt-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[9px] font-black text-indigo-600 ring-1 ring-indigo-200">
                    ⚡ {c.ultName}
                  </span>
                ) : (
                  <span className="mt-1 rounded-full bg-slate-200 px-2 py-0.5 text-[9px] font-black text-slate-600">
                    🔒 Lvl {secretDef.reqLevel} · {secretDef.cost} ⭐ in Bazaar
                  </span>
                )}
                {sel && (
                  <span
                    className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border-2 border-amber-300 bg-white shadow"
                    aria-hidden
                  >
                    <Check size={15} strokeWidth={3.5} className="text-amber-500" />
                  </span>
                )}
              </button>
            )
          })}
        </div>
        <button
          onClick={(e) => {
            e.currentTarget.blur()
            onStartGame()
          }}
          className="mt-4 flex h-16 w-full items-center justify-center gap-3 rounded-full bg-amber-400 text-2xl font-extrabold text-white shadow-lg shadow-amber-200 transition hover:bg-amber-500 active:scale-95"
        >
          <Play size={30} aria-hidden /> LET&rsquo;S GO!
        </button>
        <div className="mt-2 flex items-center justify-center gap-4">
          {mode !== 'endless' && (
            <>
              <button
                onClick={(e) => {
                  e.currentTarget.blur()
                  onOpenLevelSelect()
                }}
                className="rounded-full py-2 text-sm font-extrabold text-amber-700 underline underline-offset-2 transition hover:text-amber-800"
              >
                🗺️ Choose Level
              </button>
              <span className="text-gray-300">·</span>
            </>
          )}
          <button
            onClick={(e) => {
              e.currentTarget.blur()
              onBackToModes()
            }}
            className="rounded-full py-2 text-sm font-bold text-gray-400 underline underline-offset-2 transition hover:text-pink-500"
          >
            go back
          </button>
        </div>
      </div>
    </div>
  )
}
