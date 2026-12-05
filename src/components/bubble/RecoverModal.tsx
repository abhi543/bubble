'use client'

import { FormEvent } from 'react'
import { X } from 'lucide-react'

interface RecoverModalProps {
  open: boolean
  recoverCode: string
  recoverBusy: boolean
  recoverMsg: { ok: boolean; text: string } | null
  onCodeChange: (code: string) => void
  onSubmit: (e: FormEvent<HTMLFormElement>) => void
  onClose: () => void
}

export function RecoverModal({
  open,
  recoverCode,
  recoverBusy,
  recoverMsg,
  onCodeChange,
  onSubmit,
  onClose,
}: RecoverModalProps) {
  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="recover-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <div className="pop-in relative w-full max-w-md rounded-3xl border-4 border-sky-300 bg-white p-6 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200"
          aria-label="Close recovery modal"
        >
          <X size={20} />
        </button>

        <div className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-indigo-500 text-3xl shadow-md">
            🔑
          </div>
          <h2 id="recover-modal-title" className="text-2xl font-black text-slate-800">
            Restore Your Save
          </h2>
          <p className="mt-1 text-xs font-semibold text-slate-500">
            Enter your Animal Passcode (like{' '}
            <span className="font-mono text-amber-700">HAPPY-DOLPHIN-STAR-77</span>) or Player ID to restore your stars and levels.
          </p>
        </div>

        <form className="mt-4 flex flex-col gap-3" onSubmit={onSubmit}>
          <input
            type="text"
            value={recoverCode}
            onChange={(e) => onCodeChange(e.target.value)}
            placeholder="HAPPY-DOLPHIN-STAR-77"
            aria-label="Animal Passcode or Player ID"
            className="w-full rounded-2xl border-2 border-sky-200 bg-sky-50/50 px-4 py-3 text-center font-mono text-sm font-bold uppercase text-slate-800 outline-none focus:border-sky-400"
          />
          {recoverMsg && (
            <div
              className={`rounded-xl px-3 py-2 text-center text-xs font-bold ${
                recoverMsg.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
              }`}
            >
              {recoverMsg.text}
            </div>
          )}
          <button
            type="submit"
            disabled={recoverBusy || !recoverCode.trim()}
            className="w-full rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-500 py-3 text-base font-black text-white shadow-md transition hover:from-sky-600 hover:to-indigo-600 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {recoverBusy ? 'Restoring...' : 'Restore Progress'}
          </button>
        </form>
      </div>
    </div>
  )
}
