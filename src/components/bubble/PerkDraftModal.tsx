'use client'

import { PerkCard } from '@/lib/bubble/constants'

interface PerkDraftModalProps {
  endlessWave: number
  draftChoices: PerkCard[]
  onSelectPerk: (perkId: string) => void
}

export function PerkDraftModal({ endlessWave, draftChoices, onSelectPerk }: PerkDraftModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Choose an Overdrive Perk"
      className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-slate-950/80 p-4 backdrop-blur-md"
    >
      <div className="pop-in my-auto w-full max-w-2xl rounded-3xl border-4 border-indigo-400/60 bg-gradient-to-b from-slate-900 to-indigo-950 p-6 text-center shadow-2xl sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-full bg-indigo-500/20 px-4 py-1.5 text-xs font-black uppercase tracking-widest text-indigo-300 ring-1 ring-indigo-400/40">
          ⚡ Wave {endlessWave} Cleared ⚡
        </div>
        <h2 className="mt-3 text-3xl font-black tracking-tight text-white sm:text-4xl">
          CHOOSE AN OVERDRIVE PERK
        </h2>
        <p className="mt-1.5 text-sm font-bold text-indigo-200">
          Enhance your pal with stackable rogue-lite powers for the next wave!
        </p>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {draftChoices.map((perk) => {
            const isLegendary = perk.rarity === 'Legendary'
            const isRare = perk.rarity === 'Rare'
            return (
              <button
                key={perk.id}
                onClick={(e) => {
                  e.currentTarget.blur()
                  onSelectPerk(perk.id)
                }}
                className={`group relative flex flex-col items-center justify-between rounded-2xl border-2 p-5 text-center transition hover:-translate-y-1.5 hover:shadow-2xl active:scale-95 ${
                  isLegendary
                    ? 'border-amber-400/80 bg-gradient-to-b from-amber-950/40 to-slate-900 hover:border-amber-300 hover:shadow-amber-500/30'
                    : isRare
                    ? 'border-indigo-400/80 bg-gradient-to-b from-indigo-950/40 to-slate-900 hover:border-indigo-300 hover:shadow-indigo-500/30'
                    : 'border-emerald-400/80 bg-gradient-to-b from-emerald-950/40 to-slate-900 hover:border-emerald-300 hover:shadow-emerald-500/30'
                }`}
              >
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider ${
                    isLegendary
                      ? 'bg-amber-400 text-slate-950'
                      : isRare
                      ? 'bg-indigo-400 text-slate-950'
                      : 'bg-emerald-400 text-slate-950'
                  }`}
                >
                  {perk.rarity}
                </span>

                <div className="my-3 text-5xl drop-shadow transition group-hover:scale-110">{perk.emoji}</div>

                <div className="w-full">
                  <div className="text-lg font-black text-white">{perk.name}</div>
                  <div className="mt-1 rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-black text-indigo-300">
                    {perk.badge}
                  </div>
                  <p className="mt-2 text-xs font-semibold leading-relaxed text-slate-300">{perk.desc}</p>
                </div>

                <div className="mt-4 w-full rounded-xl bg-white/10 py-2 text-xs font-black tracking-wider text-white transition group-hover:bg-white group-hover:text-slate-950">
                  SELECT PERK
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
