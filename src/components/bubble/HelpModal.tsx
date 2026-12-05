'use client'

import { Mail, X } from 'lucide-react'

interface HelpModalProps {
  open: boolean
  onClose: () => void
}

export function HelpModal({ open, onClose }: HelpModalProps) {
  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Help and Contact Support"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <div className="pop-in relative w-full max-w-md rounded-3xl border-4 border-amber-300 bg-amber-50 p-6 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-amber-200 text-amber-800 transition hover:bg-amber-300"
          aria-label="Close help modal"
        >
          <X size={20} />
        </button>

        <div className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-amber-500 text-3xl shadow-md">
            💬
          </div>
          <h2 className="text-2xl font-black text-amber-950">Need Help or Found a Bug?</h2>
          <p className="mt-1 text-sm font-semibold text-amber-800">
            We are here to help! If a level is stuck, stars did not save, or you have a suggestion:
          </p>
        </div>

        <div className="mt-5 flex flex-col gap-3">
          <a
            href="mailto:ak0787777@gmail.com?subject=Bubble%20Pop%20Adventure%20Feedback%20%2F%20Issue&body=Hi%20Abhi%2C%0A%0AI%20noticed%20an%20issue%20while%20playing%20Bubble%20Pop%20Adventure%3A%0A%0ADetails%3A%20%0A%0AThank%20you!"
            className="flex items-center gap-3.5 rounded-2xl border-2 border-amber-200 bg-white p-3.5 shadow-sm transition hover:border-amber-400 hover:shadow-md"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <Mail size={22} />
            </div>
            <div className="text-left">
              <div className="text-sm font-extrabold text-amber-950">Email Developer</div>
              <div className="text-xs font-semibold text-amber-700">ak0787777@gmail.com</div>
            </div>
          </a>
        </div>

        <div className="mt-4 rounded-xl bg-amber-100/80 p-3 text-center text-xs font-bold text-amber-900">
          💡 Quick tip: Press <kbd className="rounded bg-white px-1.5 py-0.5 shadow-sm">Esc</kbd> or{' '}
          <kbd className="rounded bg-white px-1.5 py-0.5 shadow-sm">P</kbd> anytime to pause or resume your game!
        </div>

        <button
          onClick={onClose}
          className="mt-5 w-full rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 py-3 text-base font-black text-white shadow-md transition active:scale-95 hover:from-amber-600 hover:to-amber-700"
        >
          Back to Game
        </button>
      </div>
    </div>
  )
}
