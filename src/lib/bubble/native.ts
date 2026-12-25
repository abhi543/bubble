import { Capacitor } from '@capacitor/core'
import { App } from '@capacitor/app'
import { Haptics, ImpactStyle } from '@capacitor/haptics'
import { StatusBar } from '@capacitor/status-bar'

type WakeLockSentinelLike = {
  release: () => Promise<void>
}

let activeWakeLock: WakeLockSentinelLike | null = null

function isNative(): boolean {
  try {
    return typeof window !== 'undefined' && Capacitor.isNativePlatform()
  } catch {
    return false
  }
}

/**
 * Trigger tactile haptic feedback via Capacitor Haptics on native platforms,
 * falling back to navigator.vibrate on mobile web.
 */
export async function nativeHaptic(style: 'light' | 'medium' | 'heavy'): Promise<void> {
  if (typeof window === 'undefined') return
  if (isNative()) {
    try {
      const impactStyle =
        style === 'heavy'
          ? ImpactStyle.Heavy
          : style === 'medium'
            ? ImpactStyle.Medium
            : ImpactStyle.Light
      await Haptics.impact({ style: impactStyle })
      return
    } catch {
      /* ignore native plugin errors */
    }
  }
  try {
    if ('navigator' in window && 'vibrate' in navigator) {
      const ms = style === 'heavy' ? 40 : style === 'medium' ? 22 : 10
      navigator.vibrate(ms)
    }
  } catch {
    /* ignore web vibration blocks */
  }
}

/**
 * Register an Android hardware back-button handler.
 * If handler() returns true, back navigation is consumed; otherwise exits app.
 */
export function setupAndroidBackButton(handler: () => boolean): () => void {
  if (!isNative()) return () => {}
  let removed = false
  let handleRef: { remove: () => Promise<void> } | null = null

  void App.addListener('backButton', () => {
    const consumed = handler()
    if (!consumed) {
      void App.exitApp()
    }
  })
    .then((handle) => {
      if (removed) {
        void handle.remove()
      } else {
        handleRef = handle
      }
    })
    .catch(() => {})

  return () => {
    removed = true
    if (handleRef) {
      void handleRef.remove().catch(() => {})
      handleRef = null
    }
  }
}

/**
 * Toggle immersive status bar mode on native Capacitor platforms.
 */
export async function setImmersiveMode(enabled: boolean): Promise<void> {
  if (!isNative()) return
  try {
    await StatusBar.setOverlaysWebView({ overlay: enabled })
    if (enabled) {
      await StatusBar.hide()
    } else {
      await StatusBar.show()
    }
  } catch {
    /* ignore status bar errors on unsupported devices */
  }
}

/**
 * Request a screen wake lock during active gameplay when supported.
 */
export async function requestWakeLock(): Promise<void> {
  if (typeof window === 'undefined') return
  try {
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> }
    }
    if (nav.wakeLock && !activeWakeLock) {
      activeWakeLock = await nav.wakeLock.request('screen')
    }
  } catch {
    /* ignore wakeLock permission or visibility errors */
  }
}

/**
 * Release any active screen wake lock.
 */
export async function releaseWakeLock(): Promise<void> {
  if (!activeWakeLock) return
  try {
    await activeWakeLock.release()
  } catch {
    /* ignore release errors */
  } finally {
    activeWakeLock = null
  }
}
