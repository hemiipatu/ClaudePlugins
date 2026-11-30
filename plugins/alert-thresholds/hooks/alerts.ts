// Pure alert logic: no `$`, so it is tested without an engine.

export type Watch = { context: boolean; fiveHour: boolean; sevenDay: boolean }

export type Limit = { kind: string; percentUsed: number; resetsAt?: string }

/** Highest level fired per limit window, keyed by `kind@resetsAt`. */
export type Fired = Record<string, number>

export type Alert = { key: string; level: number; text: string; isTop: boolean }

const NAMES: Record<string, string> = {
  five_hour: '5-hour limit',
  seven_day: '7-day limit',
  spend_limit: 'Spend limit',
}

export const DEFAULT_LEVELS = [70, 90]

export function limitName(kind: string): string {
  return NAMES[kind] ?? kind
}

/** Reads the Alert levels setting ("70,90"), falling back to the default. */
export function parseLevels(v: unknown): number[] {
  const levels = String(v ?? '')
    .split(',')
    .map(s => Number.parseFloat(s))
    .filter(n => Number.isFinite(n) && n > 0 && n <= 100)
  return levels.length > 0 ? [...new Set(levels)].sort((a, b) => a - b) : DEFAULT_LEVELS
}

/** Shown unless set to false (or "false", as a hand-edited settings file may hold). */
export function isOn(v: unknown): boolean {
  return v !== false && v !== 'false'
}

/** The highest level `percent` has reached, or 0 below the lowest. */
export function levelFor(percent: number, levels: number[]): number {
  let hit = 0
  for (const l of levels) if (percent >= l) hit = l
  return hit
}

export function resetIn(iso: string | undefined, now: number): string | undefined {
  if (!iso) return undefined
  const ms = Date.parse(iso) - now
  if (!Number.isFinite(ms) || ms <= 0) return undefined
  const mins = Math.round(ms / 60000)
  if (mins < 60) return `${mins}m`
  const hours = Math.floor(mins / 60)
  if (hours < 48) return mins % 60 === 0 ? `${hours}h` : `${hours}h ${mins % 60}m`
  return `${Math.round(hours / 24)}d`
}

export function windowKey(l: Limit): string {
  return `${l.kind}@${l.resetsAt ?? 'none'}`
}

function watched(kind: string, w: Watch): boolean {
  if (kind === 'five_hour') return w.fiveHour
  if (kind === 'seven_day') return w.sevenDay
  return true
}

/**
 * The alerts a set of limit readings raises: one per window whose level rose
 * past what already fired, at the highest level reached (never one per level
 * skipped). Returns the alerts and the record with them added.
 */
export function limitAlerts(limits: Limit[], fired: Fired, levels: number[], w: Watch, now: number) {
  const alerts: Alert[] = []
  const next: Fired = { ...fired }
  const top = levels[levels.length - 1] ?? 100
  for (const l of limits) {
    if (!watched(l.kind, w)) continue
    const key = windowKey(l)
    const level = levelFor(l.percentUsed, levels)
    if (level === 0 || level <= (fired[key] ?? 0)) continue
    next[key] = level
    const name = limitName(l.kind)
    const reset = resetIn(l.resetsAt, now)
    alerts.push({
      key,
      level,
      isTop: level >= top,
      text: `${name} at ${Math.round(l.percentUsed)}%${reset ? ` · resets in ${reset}` : ''}`,
    })
  }
  return { alerts, fired: next }
}

/**
 * The context alert for a fill, given the level already fired this session.
 * A fill back under the lowest level (after a compaction) re-arms every level.
 */
export function contextAlert(percent: number | undefined, firedLevel: number, levels: number[], hint: boolean) {
  if (percent === undefined) return { alert: undefined, level: firedLevel }
  const level = levelFor(percent, levels)
  if (level === 0) return { alert: undefined, level: 0 }
  if (level <= firedLevel) return { alert: undefined, level: firedLevel }
  const top = levels[levels.length - 1] ?? 100
  const isTop = level >= top
  const alert: Alert = {
    key: 'context',
    level,
    isTop,
    text: `Context window at ${Math.round(percent)}%${isTop && hint ? ' · consider /compact' : ''}`,
  }
  return { alert, level }
}

/** Keeps only records for windows that have not reset yet, so the store stays small. */
export function prune(fired: Fired, now: number): Fired {
  const kept: Fired = {}
  for (const [key, level] of Object.entries(fired)) {
    // A window reported without a reset time is kept, or it would alert again.
    const at = Date.parse(key.slice(key.indexOf('@') + 1))
    if (!Number.isFinite(at) || at > now) kept[key] = level
  }
  return kept
}

/** Reads what the store holds, dropping anything that is not a level record. */
export function asFired(v: unknown): Fired {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return {}
  const out: Fired = {}
  for (const [k, n] of Object.entries(v)) if (typeof n === 'number' && Number.isFinite(n)) out[k] = n
  return out
}
