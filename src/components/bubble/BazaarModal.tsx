'use client'

import { Star } from 'lucide-react'
import { loadLocalSave, SavedGameData } from '@/lib/storage'
import {
  ACHIEVEMENTS,
  BOOSTERS,
  BUBBLE_VFX,
  CharacterId,
  COSMETICS,
  SECRET_PALS,
  STICKERS,
} from '@/lib/bubble/constants'

interface BazaarModalProps {
  saveData: SavedGameData | null
  hudScore: number
  hudCharacter: CharacterId
  onBuyBooster: (id: string, cost: number) => void
  onToggleCosmetic: (id: string, cost: number) => void
  onPullGachapon: () => void
  onToggleVFX: (id: string, cost: number) => void
  onBuySecretPal: (id: CharacterId, cost: number) => void
  onClose: () => void
}

export function BazaarModal({
  saveData,
  hudScore,
  hudCharacter,
  onBuyBooster,
  onToggleCosmetic,
  onPullGachapon,
  onToggleVFX,
  onBuySecretPal,
  onClose,
}: BazaarModalProps) {
  const s = saveData || loadLocalSave()
  const curMode = s.mode || 'kids'
  const highestLvl = curMode === 'kids' ? s.kidsHighestLevel : s.adultsHighestLevel
  const currentStars = s.totalStars || 0

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Star Bazaar and Toy Shop"
      className="absolute inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-sm"
    >
      <div className="pop-in my-auto max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border-4 border-amber-300 bg-gradient-to-b from-amber-50 to-white p-5 shadow-2xl sm:p-7">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-amber-200 pb-3">
          <div className="flex items-center gap-2">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-400 text-2xl shadow-sm">
              ⭐
            </div>
            <div>
              <h2 className="text-xl font-black text-amber-700 sm:text-2xl">Star Bazaar &amp; Toy Shop</h2>
              <p className="text-xs font-bold text-amber-600/80">Spend your stars on boosters &amp; cute hats!</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 rounded-full bg-amber-400 px-3.5 py-1.5 font-black text-white shadow-md">
            <Star size={18} className="fill-white" />
            <span className="text-base">{saveData?.totalStars ?? hudScore}</span>
          </div>
        </div>

        <div className="mt-4 space-y-5">
          {/* ── SECTION 1: PRE-LEVEL BOOSTERS (Unlocks Level 10) ── */}
          <div className="rounded-2xl border-2 border-sky-100 bg-sky-50/70 p-3.5 sm:p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xl">🚀</span>
                <h3 className="text-sm font-black text-sky-900 sm:text-base">Pre-Level Boosters</h3>
              </div>
              {highestLvl < 9 ? (
                <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-black text-slate-600">
                  🔒 Clears at Level 10
                </span>
              ) : (
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-700">
                  ✓ UNLOCKED
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-sky-700">Equip one booster before starting your next level!</p>

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {BOOSTERS.map((b) => {
                const isLocked = highestLvl < b.reqLevel - 1
                const isActive = s.activeBooster === b.id
                const canAfford = currentStars >= b.cost

                return (
                  <button
                    key={b.id}
                    disabled={isLocked || (!isActive && !canAfford)}
                    onClick={() => onBuyBooster(b.id, b.cost)}
                    className={`flex flex-col items-center justify-between rounded-xl border-2 p-2.5 text-center transition ${
                      isLocked
                        ? 'border-dashed border-slate-300 bg-slate-100/60 opacity-60 cursor-not-allowed'
                        : isActive
                        ? 'border-emerald-500 bg-emerald-50 shadow-md ring-2 ring-emerald-300'
                        : canAfford
                        ? 'border-sky-200 bg-white hover:border-sky-400 active:scale-95'
                        : 'border-slate-200 bg-white/70 opacity-60'
                    }`}
                  >
                    <span className="text-2xl">{b.emoji}</span>
                    <span className="mt-1 text-xs font-black text-slate-800">{b.name}</span>
                    <span className="mt-0.5 line-clamp-2 text-[10px] text-slate-500">{b.desc}</span>
                    <div className="mt-2 w-full">
                      {isLocked ? (
                        <span className="text-[10px] font-bold text-slate-400">Lvl 10</span>
                      ) : isActive ? (
                        <span className="block w-full rounded-full bg-emerald-500 py-1 text-[11px] font-black text-white">
                          READY! ✓
                        </span>
                      ) : (
                        <span className="flex items-center justify-center gap-1 rounded-full bg-amber-400 py-0.5 text-xs font-black text-white shadow-sm">
                          <Star size={12} className="fill-white" /> {b.cost} ⭐
                        </span>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* ── SECTION 2: PAL DRESSING ROOM / HATS (Unlocks Level 20) ── */}
          <div className="rounded-2xl border-2 border-purple-100 bg-purple-50/70 p-3.5 sm:p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xl">🎩</span>
                <h3 className="text-sm font-black text-purple-900 sm:text-base">Pal Dressing Room (Hats)</h3>
              </div>
              {highestLvl < 19 ? (
                <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-black text-slate-600">
                  🔒 Clears at Level 20
                </span>
              ) : (
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-700">
                  ✓ UNLOCKED
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-purple-700">Give your pal stylish headwear to wear in every level!</p>

            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {COSMETICS.map((c) => {
                const isLocked = highestLvl < c.reqLevel - 1
                const isOwned = (s.unlockedCosmetics || []).includes(c.id)
                const isEquipped = s.activeCosmetic === c.id
                const canAfford = currentStars >= c.cost

                return (
                  <button
                    key={c.id}
                    disabled={isLocked || (!isOwned && !canAfford)}
                    onClick={() => onToggleCosmetic(c.id, c.cost)}
                    className={`flex flex-col items-center justify-between rounded-xl border-2 p-2.5 text-center transition ${
                      isLocked
                        ? 'border-dashed border-slate-300 bg-slate-100/60 opacity-60 cursor-not-allowed'
                        : isEquipped
                        ? 'border-purple-500 bg-purple-100 shadow-md ring-2 ring-purple-300'
                        : isOwned
                        ? 'border-emerald-300 bg-white hover:border-emerald-500'
                        : canAfford
                        ? 'border-purple-200 bg-white hover:border-purple-400 active:scale-95'
                        : 'border-slate-200 bg-white/70 opacity-60'
                    }`}
                  >
                    <span className="text-3xl">{c.emoji}</span>
                    <span className="mt-1 text-xs font-black text-slate-800">{c.name}</span>
                    <span className="mt-0.5 text-[10px] text-slate-500">{c.desc}</span>
                    <div className="mt-2 w-full">
                      {isLocked ? (
                        <span className="text-[10px] font-bold text-slate-400">Lvl 20</span>
                      ) : isEquipped ? (
                        <span className="block w-full rounded-full bg-purple-600 py-1 text-[11px] font-black text-white">
                          EQUIPPED 👑
                        </span>
                      ) : isOwned ? (
                        <span className="block w-full rounded-full border border-purple-300 bg-purple-50 py-1 text-[11px] font-bold text-purple-700">
                          WEAR HAT
                        </span>
                      ) : (
                        <span className="flex items-center justify-center gap-1 rounded-full bg-amber-400 py-0.5 text-xs font-black text-white shadow-sm">
                          <Star size={12} className="fill-white" /> {c.cost} ⭐
                        </span>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* ── SECTION 3: MYSTERY MONSTER CLAW MACHINE & STICKERS (Unlocks Level 30) ── */}
          <div className="rounded-2xl border-2 border-pink-100 bg-pink-50/70 p-3.5 sm:p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xl">🎰</span>
                <h3 className="text-sm font-black text-pink-900 sm:text-base">Monster Claw Machine &amp; Stickers</h3>
              </div>
              {highestLvl < 29 ? (
                <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-black text-slate-600">
                  🔒 Clears at Level 30
                </span>
              ) : (
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-700">
                  ✓ UNLOCKED
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-pink-700">
              Pull the claw for 20 ⭐ to win collectible stickers with fun monster lore!
            </p>

            <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 rounded-xl bg-white p-2.5 shadow-sm">
                <span className="text-3xl">🪀</span>
                <div className="text-xs">
                  <span className="font-bold text-slate-700">Album Collection: </span>
                  <span className="font-black text-pink-600">
                    {(s.unlockedStickers || []).length} / {STICKERS.length} Stickers
                  </span>
                </div>
              </div>

              <button
                disabled={highestLvl < 29 || currentStars < 20}
                onClick={onPullGachapon}
                className={`flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-black shadow-md transition ${
                  highestLvl < 29
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    : currentStars >= 20
                    ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white hover:from-pink-600 hover:to-rose-600 active:scale-95'
                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                <span>PULL CLAW</span>
                <span className="flex items-center gap-0.5 rounded-full bg-white/20 px-2 py-0.5 text-[11px]">
                  <Star size={11} className="fill-white" /> 20 ⭐
                </span>
              </button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {STICKERS.map((st) => {
                const hasIt = (s.unlockedStickers || []).includes(st.id)
                return (
                  <div
                    key={st.id}
                    className={`flex flex-col items-center rounded-xl border p-2 text-center transition ${
                      hasIt
                        ? 'border-pink-200 bg-white shadow-sm'
                        : 'border-dashed border-slate-200 bg-slate-100/50 opacity-40'
                    }`}
                  >
                    <span className="text-2xl">{hasIt ? st.emoji : '❓'}</span>
                    <span className="mt-1 text-[11px] font-black text-slate-800">{hasIt ? st.name : 'Unknown'}</span>
                    <span className="mt-0.5 text-[9px] font-bold text-pink-500">{hasIt ? st.rarity : '???'}</span>
                    {hasIt && <p className="mt-1 line-clamp-2 text-[9px] text-slate-500">{st.fact}</p>}
                  </div>
                )
              })}
            </div>
          </div>

          {/* ── SECTION 4: BUBBLE VFX & POP EFFECTS (Unlocks Level 5+) ── */}
          <div className="rounded-2xl border-2 border-amber-100 bg-amber-50/70 p-3.5 sm:p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xl">✨</span>
                <h3 className="text-sm font-black text-amber-900 sm:text-base">Bubble VFX &amp; Pop Effects</h3>
              </div>
              {highestLvl < 4 ? (
                <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-black text-slate-600">
                  🔒 Starts at Level 5
                </span>
              ) : (
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-700">
                  ✓ UNLOCKED
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-amber-700">Equip custom bubble trails and confetti explosions!</p>

            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {BUBBLE_VFX.map((v) => {
                const isLocked = v.reqLevel > 0 && highestLvl < v.reqLevel - 1
                const isOwned = (s.unlockedVFX || ['classic']).includes(v.id)
                const isEquipped = (s.activeVFX || 'classic') === v.id
                const canAfford = currentStars >= v.cost

                return (
                  <button
                    key={v.id}
                    disabled={isLocked || (!isOwned && !canAfford)}
                    onClick={() => onToggleVFX(v.id, v.cost)}
                    className={`flex flex-col items-center justify-between rounded-xl border-2 p-2.5 text-center transition ${
                      isLocked
                        ? 'border-dashed border-slate-300 bg-slate-100/60 opacity-60 cursor-not-allowed'
                        : isEquipped
                        ? 'border-amber-500 bg-amber-100 shadow-md ring-2 ring-amber-300'
                        : isOwned
                        ? 'border-emerald-300 bg-white hover:border-emerald-500'
                        : canAfford
                        ? 'border-amber-200 bg-white hover:border-amber-400 active:scale-95'
                        : 'border-slate-200 bg-white/70 opacity-60'
                    }`}
                  >
                    <span className="text-2xl">{v.emoji}</span>
                    <span className="mt-1 text-xs font-black text-slate-800">{v.name}</span>
                    <span className="mt-0.5 line-clamp-2 text-[10px] text-slate-500">{v.desc}</span>
                    <div className="mt-2 w-full">
                      {isLocked ? (
                        <span className="text-[10px] font-bold text-slate-400">Lvl {v.reqLevel}</span>
                      ) : isEquipped ? (
                        <span className="block w-full rounded-full bg-amber-600 py-0.5 text-[10px] font-black text-white">
                          ACTIVE ✨
                        </span>
                      ) : isOwned ? (
                        <span className="block w-full rounded-full border border-amber-300 bg-amber-50 py-0.5 text-[10px] font-bold text-amber-700">
                          SELECT
                        </span>
                      ) : (
                        <span className="flex items-center justify-center gap-1 rounded-full bg-amber-400 py-0.5 text-xs font-black text-white shadow-sm">
                          <Star size={11} className="fill-white" /> {v.cost} ⭐
                        </span>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* ── SECTION 5: SECRET HERO PALS (Unlocks Level 70) ── */}
          <div className="rounded-2xl border-2 border-indigo-100 bg-indigo-50/70 p-3.5 sm:p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xl">🐾</span>
                <h3 className="text-sm font-black text-indigo-900 sm:text-base">Secret Hero Pals</h3>
              </div>
              {highestLvl < 69 ? (
                <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-black text-slate-600">
                  🔒 Clears at Level 70
                </span>
              ) : (
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-700">
                  ✓ UNLOCKED
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-indigo-700">Adopt brand-new playable pals with their own cheerful bubbles!</p>

            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {SECRET_PALS.map((p) => {
                const isLocked = highestLvl < p.reqLevel - 1
                const isUnlocked = (s.unlockedCharacters || []).includes(p.id)
                const isSelected = hudCharacter === p.id
                const canAfford = currentStars >= p.cost

                return (
                  <button
                    key={p.id}
                    disabled={isLocked || (!isUnlocked && !canAfford)}
                    onClick={() => onBuySecretPal(p.id, p.cost)}
                    className={`flex items-center justify-between rounded-xl border-2 p-3 text-left transition ${
                      isLocked
                        ? 'border-dashed border-slate-300 bg-slate-100/60 opacity-60 cursor-not-allowed'
                        : isSelected
                        ? 'border-indigo-500 bg-indigo-100 shadow-md ring-2 ring-indigo-300'
                        : isUnlocked
                        ? 'border-emerald-300 bg-white hover:border-emerald-500'
                        : canAfford
                        ? 'border-indigo-200 bg-white hover:border-indigo-400 active:scale-95'
                        : 'border-slate-200 bg-white/70 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-4xl">{p.emoji}</span>
                      <div>
                        <div className="text-sm font-black text-slate-800">{p.name}</div>
                        <div className="text-xs text-slate-500">{p.desc}</div>
                      </div>
                    </div>
                    <div>
                      {isLocked ? (
                        <span className="rounded-full bg-slate-200 px-2.5 py-1 text-[10px] font-bold text-slate-500">
                          Lvl 70
                        </span>
                      ) : isSelected ? (
                        <span className="rounded-full bg-indigo-600 px-3 py-1 text-xs font-black text-white">
                          PLAYING
                        </span>
                      ) : isUnlocked ? (
                        <span className="rounded-full bg-emerald-500 px-3 py-1 text-xs font-black text-white">
                          CHOOSE
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-1 text-xs font-black text-white shadow-sm">
                          <Star size={12} className="fill-white" /> {p.cost} ⭐
                        </span>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* ── SECTION 6: TROPHY CASE & ACHIEVEMENTS ── */}
          <div className="rounded-2xl border-2 border-amber-200 bg-gradient-to-b from-amber-50/80 to-yellow-50/60 p-3.5 sm:p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xl">🏆</span>
                <h3 className="text-sm font-black text-amber-900 sm:text-base">Trophy Case &amp; Achievements</h3>
              </div>
              <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-black text-white">
                {(s.achievements || []).length} / {ACHIEVEMENTS.length} UNLOCKED
              </span>
            </div>
            <p className="mt-1 text-xs text-amber-700">Earn shiny trophies by mastering bosses, combos, and daily runs!</p>

            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {ACHIEVEMENTS.map((ach) => {
                const earned = (s.achievements || []).includes(ach.id)
                return (
                  <div
                    key={ach.id}
                    className={`flex flex-col items-center rounded-xl border p-2 text-center transition ${
                      earned
                        ? 'border-amber-300 bg-white shadow-sm'
                        : 'border-dashed border-slate-200 bg-slate-100/60 opacity-50'
                    }`}
                  >
                    <span className={`text-2xl ${earned ? '' : 'grayscale'}`}>{ach.emoji}</span>
                    <span className="mt-1 text-[11px] font-black text-slate-800">{ach.name}</span>
                    <span className="mt-0.5 line-clamp-2 text-[9px] text-slate-500">{ach.desc}</span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        <button
          onClick={(e) => {
            e.currentTarget.blur()
            onClose()
          }}
          className="mt-6 flex h-13 w-full items-center justify-center gap-2 rounded-full bg-amber-400 py-3 text-base font-black text-white shadow-lg shadow-amber-200 transition hover:bg-amber-500 active:scale-95"
        >
          <span>BACK TO MENU</span>
        </button>
      </div>
    </div>
  )
}
