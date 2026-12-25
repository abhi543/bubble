/**
 * Bubble Pop Adventure - Privacy-Safe Bounded Telemetry Engine
 * Records funnel metrics locally in localStorage and optionally dispatches
 * non-blocking anonymous events to /api/telemetry when online.
 */

export type TelemetryEventName =
  | 'level_start'
  | 'level_win'
  | 'level_fail'
  | 'boss_attempt'
  | 'mode_select'
  | 'achievement_unlock'
  | 'shop_purchase'
  | (string & {})

export type TelemetryProps = Record<string, string | number | boolean>

export interface TelemetryEvent {
  name: string
  ts: number
  props?: TelemetryProps
}

export interface TelemetrySummary {
  counts: Record<string, number>
  recent: TelemetryEvent[]
  lastUpdatedAt: number
}

const TELEMETRY_STORAGE_KEY = 'bubble_pop_telemetry_v1'
const MAX_RECENT_EVENTS = 50
const REMOTE_TELEMETRY_ORIGIN = 'https://bubble-amber-zeta.vercel.app'

function getTelemetryEndpoint(): string {
  if (typeof window === 'undefined') return '/api/telemetry'
  const cap = (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
  if (cap?.isNativePlatform?.()) {
    return `${REMOTE_TELEMETRY_ORIGIN}/api/telemetry`
  }
  const loc = window.location
  if (
    loc?.protocol === 'capacitor:' ||
    loc?.protocol === 'file:' ||
    loc?.origin === 'http://localhost'
  ) {
    return `${REMOTE_TELEMETRY_ORIGIN}/api/telemetry`
  }
  return '/api/telemetry'
}

function emptySummary(): TelemetrySummary {
  return { counts: {}, recent: [], lastUpdatedAt: 0 }
}

export function getTelemetrySummary(): TelemetrySummary {
  if (typeof window === 'undefined') return emptySummary()
  try {
    const raw = localStorage.getItem(TELEMETRY_STORAGE_KEY)
    if (!raw) return emptySummary()
    const parsed = JSON.parse(raw) as Partial<TelemetrySummary>
    return {
      counts: parsed.counts && typeof parsed.counts === 'object' ? parsed.counts : {},
      recent: Array.isArray(parsed.recent) ? parsed.recent.slice(-MAX_RECENT_EVENTS) : [],
      lastUpdatedAt: typeof parsed.lastUpdatedAt === 'number' ? parsed.lastUpdatedAt : 0,
    }
  } catch {
    return emptySummary()
  }
}

export function clearTelemetry(): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.removeItem(TELEMETRY_STORAGE_KEY)
  } catch {}
}

export function trackEvent(name: TelemetryEventName, props?: TelemetryProps): void {
  const cleanName = String(name || '').trim().slice(0, 64)
  if (!cleanName) return

  const ts = Date.now()
  const sanitizedProps: TelemetryProps | undefined = props
    ? Object.fromEntries(
        Object.entries(props)
          .slice(0, 12)
          .map(([k, v]) => [
            k.slice(0, 32),
            typeof v === 'string' ? v.slice(0, 64) : v,
          ])
      )
    : undefined

  if (typeof window === 'undefined') return

  try {
    const summary = getTelemetrySummary()
    summary.counts[cleanName] = (summary.counts[cleanName] || 0) + 1
    summary.recent.push(
      sanitizedProps ? { name: cleanName, ts, props: sanitizedProps } : { name: cleanName, ts }
    )
    if (summary.recent.length > MAX_RECENT_EVENTS) {
      summary.recent = summary.recent.slice(-MAX_RECENT_EVENTS)
    }
    summary.lastUpdatedAt = ts
    localStorage.setItem(TELEMETRY_STORAGE_KEY, JSON.stringify(summary))
  } catch {
    /* ignore storage quota errors */
  }

  try {
    if (typeof navigator !== 'undefined' && navigator.onLine && typeof fetch === 'function') {
      const body = JSON.stringify({ name: cleanName, ts, props: sanitizedProps })
      fetch(getTelemetryEndpoint(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: body.length <= 16 * 1024,
      }).catch(() => {})
    }
  } catch {
    /* non-blocking */
  }
}
