import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionUsage } from 'claude-code'

import type { Meter, Usage } from '../types'

const usage = atom({ plugin: 'usage-bars', key: 'usage' } as const, null)
const isHidden = atom({ plugin: 'usage-bars', key: 'isHidden' } as const, false)
// The reset labels as last drawn; a change redraws the band, so the countdown
// moves on while you are idle without redrawing every minute.
const resetKey = atom({ plugin: 'usage-bars', key: 'resetKey' } as const, '')

// How often the reset countdown is checked.
const COUNTDOWN_MS = 60_000

const LIMIT_SHORT: Record<string, string> = {
  five_hour: '5h',
  seven_day: '7d',
  spend_limit: 'spend',
}

const LIMIT_LABELS: Record<string, string> = {
  five_hour: '5-hour limit',
  seven_day: '7-day limit',
  spend_limit: 'Spend limit',
}

export type Currency = 'USD' | 'GBP' | 'EUR'

// Claude Code reports cost in US dollars. The other currencies use these
// fixed rates per dollar; edit them to update.
export const RATES: Record<Currency, number> = { USD: 1, GBP: 0.79, EUR: 0.92 }
const SYMBOLS: Record<Currency, string> = { USD: '$', GBP: '£', EUR: '€' }

export function parseCurrency(v: unknown): Currency {
  const c = String(v ?? '').toUpperCase()
  return c === 'GBP' || c === 'EUR' ? c : 'USD'
}

/**
 * The cost as shown: `~$1.84`, or `~USD 1.84` in the ascii style. Under a cent
 * (but above nothing) it is `<$0.01`, not a misleading `~$0.00`. A `?` marks a
 * cost that includes a model priced at another model's rates.
 */
export function formatCost(usd: number, currency: Currency, style: Style, hasUnknownPrice = false): string {
  const value = usd * RATES[currency]
  const unit = style === 'ascii' ? `${currency} ` : SYMBOLS[currency]
  const text = value > 0 && value < 0.005 ? `<${unit}0.01` : `~${unit}${value.toFixed(2)}`
  return hasUnknownPrice ? `${text}?` : text
}

// Subscriptions report these windows; API billing reports none.
const PLAN_LIMITS = new Set(['five_hour', 'seven_day'])

/**
 * Whether the cost is drawn. On a subscription the figure is no charge at all,
 * so it is hidden unless asked for; before the billing kind is known, a cost
 * of nothing is hidden too, so it does not show and then vanish.
 */
export function isCostShown(u: Usage, showCost: boolean, onSubscription: boolean): boolean {
  if (!showCost || u.usd === undefined) return false
  if (u.isSubscription) return onSubscription
  return u.usd > 0
}

// Default share of the width the row takes, so it scales with the terminal.
// The Row width option overrides it.
export const ROW_SHARE = 0.65

// Bar and gap limits, in terminal columns. Between them, bars and gaps take
// equal shares of what the text leaves, growing and shrinking together.
const BAR_MIN = 3
const BAR_MAX = 40
const GAP_MIN = 2
const GAP_MAX = 40

export type Style = 'line' | 'ascii'

// Every glyph used here is one terminal column wide. `line` uses box-drawing
// characters; `ascii` is for terminals or fonts that draw them wide or not at all.
const GLYPHS: Record<Style, { full: string; empty: string; sep: string }> = {
  line: { full: '━', empty: '─', sep: ' · ' },
  ascii: { full: '=', empty: '-', sep: ' | ' },
}

function resetIn(iso: string | undefined, now: number): string | undefined {
  if (!iso) return undefined
  const ms = Date.parse(iso) - now
  if (!Number.isFinite(ms) || ms <= 0) return undefined
  const mins = Math.round(ms / 60000)
  if (mins < 60) return `${mins}m`
  const hours = Math.round(mins / 60)
  return hours < 48 ? `${hours}h` : `${Math.round(hours / 24)}d`
}

function contextPercent(c: SessionUsage['context']): number | undefined {
  if (c.percent !== undefined) return c.percent
  if (c.tokens !== undefined && c.window > 0) return Math.round((c.tokens / c.window) * 100)
  return undefined
}

// The context bar is always drawn. A reading without a fill (session start, or
// a background request that reports rate limits only) keeps the last known one,
// or shows an empty bar, so bars never appear or vanish with request timing.
export function toUsage(u: Pick<SessionUsage, 'context' | 'rateLimits' | 'cost'>, prev: Usage | null): Usage {
  const meters: Meter[] = []
  const lastContext = prev?.meters.find(m => m.short === 'context')
  meters.push({ label: 'Context window', short: 'context', percent: contextPercent(u.context) ?? lastContext?.percent })
  for (const r of u.rateLimits) {
    meters.push({ label: LIMIT_LABELS[r.kind] ?? r.kind, short: LIMIT_SHORT[r.kind] ?? r.kind, percent: r.percentUsed, resetsAt: r.resetsAt })
  }
  return {
    meters,
    usd: u.cost?.usd,
    hasUnknownPrice: u.cost?.hasUnknownPrice === true,
    // Once a plan limit is seen the session is on a subscription for good.
    isSubscription: prev?.isSubscription === true || u.rateLimits.some(r => PLAN_LIMITS.has(r.kind)),
  }
}

/** Stores a reading, skipping the write (and the redraw) when nothing drawn changed. */
async function record($: EngineInterface, u: Pick<SessionUsage, 'context' | 'rateLimits' | 'cost'>) {
  const prev = await read($, usage)
  if (prev !== null && JSON.stringify(toUsage(u, prev)) === JSON.stringify(prev)) return
  await update($, usage, p => toUsage(u, p))
}

/** The reset labels as they read at `now`, joined: what the countdown would redraw. */
export function resetLabels(u: Usage | null, now: number): string {
  return u?.meters.map(m => resetIn(m.resetsAt, now) ?? '').join('|') ?? ''
}

function tone(p: number | undefined) {
  if (p === undefined) return undefined
  return p >= 90 ? 'error' : p >= 70 ? 'warning' : 'success'
}

// How much detail a layout keeps, most first. The first that fits is used.
type Detail = { reset: 'long' | 'short' | 'none'; cost: boolean }
const DETAILS: Detail[] = [
  { reset: 'long', cost: true },
  { reset: 'short', cost: true },
  { reset: 'none', cost: true },
  { reset: 'none', cost: false },
]

// Which optional parts the person chose to show. A hidden part takes its
// separator dot with it.
export type Show = { resets: boolean; cost: boolean }
const SHOW_ALL: Show = { resets: true, cost: true }

export type Cell = { key: string; percent?: number; filled: number; empty: number; pct: string; label: string }
export type Layout = { cells: Cell[]; cost?: string; gap: number; width: number; fits: boolean }

/**
 * Lays the row out at `share` of `cols` (ROW_SHARE by default), counting every character: bars and
 * gaps scale with the width. Where the text leaves too little room, it uses the
 * whole width, then drops detail (reset words, then reset times, then cost).
 * Pure, so it is tested without a terminal.
 */
export function layout(
  u: Usage,
  cols: number,
  style: Style,
  now: number,
  share = ROW_SHARE,
  show: Show = SHOW_ALL,
  currency: Currency = 'USD',
): Layout {
  const g = GLYPHS[style]
  // One spare column: some terminals (Windows conhost, older WSL consoles)
  // wrap when a line reaches the last column.
  const room = Math.max(0, cols - 1)
  const target = Math.min(room, Math.floor(cols * share))
  const n = u.meters.length

  const gaps = Math.max(0, n - 1)
  // Computed once per render: reset times, percentages and the cost text.
  const resets = u.meters.map(m => resetIn(m.resetsAt, now))
  const pcts = u.meters.map(m => (m.percent === undefined ? ' --%' : ` ${Math.round(m.percent)}%`))
  const amount = u.usd === undefined ? undefined : formatCost(u.usd, currency, style, u.hasUnknownPrice)

  // The text for one level of detail, measured once and tried at each space.
  const texts = (d: Detail) => {
    const parts = u.meters.map((m, i) => {
      const name = m.short ?? m.label
      const r = d.reset === 'none' ? undefined : resets[i]
      const label = !r ? ` ${name}` : d.reset === 'long' ? ` ${name}${g.sep}resets ${r}` : ` ${name} ${r}`
      return { m, label, pct: pcts[i] ?? '' }
    })
    // The cost trails the last bar after a separator dot; alone, it stands bare.
    const cost = d.cost && amount !== undefined ? (n > 0 ? `${g.sep}${amount}` : amount) : undefined
    const text = parts.reduce((s, p) => s + p.label.length + p.pct.length, 0) + (cost?.length ?? 0)
    return { parts, cost, text }
  }

  const fit = ({ parts, cost, text }: ReturnType<typeof texts>, space: number): Layout => {
    // One unit per bar and per gap, from what the text leaves of the space.
    const unit = n === 0 ? 0 : Math.floor((space - text) / (n + gaps))
    const w = n === 0 ? 0 : Math.max(BAR_MIN, Math.min(BAR_MAX, unit))
    const gap = gaps === 0 ? 0 : Math.max(GAP_MIN, Math.min(GAP_MAX, unit))
    const width = text + n * w + gaps * gap

    const cells = parts.map(({ m, label, pct }) => {
      const filled = Math.round((Math.max(0, Math.min(100, m.percent ?? 0)) / 100) * w)
      return { key: m.label, percent: m.percent, filled, empty: w - filled, pct, label }
    })
    return { cells, cost, gap, width, fits: width <= space }
  }

  // Hidden parts are never shown, at any width.
  const details = DETAILS.map(d => ({
    reset: show.resets ? d.reset : 'none',
    cost: show.cost && d.cost,
  }) as Detail)

  let row: Layout | undefined
  for (const d of details) {
    const t = texts(d)
    for (const space of [target, room]) {
      row = fit(t, space)
      if (row.fits) return row
    }
  }
  // Nothing fits even bare: the barest row, flagged so it wraps.
  return { ...(row ?? fit(texts({ reset: 'none', cost: false }), room)), fits: false }
}

export const register: Register = (on, options) => {
  const style: Style = options?.barStyle === 'ascii' ? 'ascii' : 'line'
  const pct = Number.parseInt(String(options?.rowWidth ?? ''), 10)
  const share = Number.isFinite(pct) && pct >= 10 && pct <= 100 ? pct / 100 : ROW_SHARE
  // Shown unless set to false (or "false", as a hand-edited settings file may hold).
  const isOn = (v: unknown) => v !== false && v !== 'false'
  const show: Show = { resets: isOn(options?.showResets), cost: isOn(options?.showCost) }
  // Off unless set to true: on a subscription the cost is not a charge.
  const costOnSubscription = options?.showCostOnSubscription === true || options?.showCostOnSubscription === 'true'
  const currency = parseCurrency(options?.currency)

  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'usage-bars', description: 'Show or hide the usage bars' })
    const result = await next(e)
    await record($, await $.session.usage())

    // Moves the reset countdown on while idle: redraws only when a label changes.
    $.clock.every(COUNTDOWN_MS, async () => {
      const labels = resetLabels(await read($, usage), await $.clock.now())
      if (labels !== (await read($, resetKey))) await update($, resetKey, () => labels)
    })
    return result
  })

  on('session.measure', async ($, e, next) => {
    await record($, e)
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const u = await read($, usage)
    // Read so the countdown's label changes redraw the band.
    await read($, resetKey)
    if (e.props.hasSurvey || u === null || (await read($, isHidden))) return next(e)
    const shown: Show = { ...show, cost: isCostShown(u, show.cost, costOnSubscription) }
    if (u.meters.length === 0 && !shown.cost) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    const g = GLYPHS[style]
    const cols = e.props.bodyColumns
    const row = layout(u, cols, style, await $.clock.now(), share, shown, currency)

    // Items never shrink: a row too wide for even the barest layout wraps onto
    // a second line instead of being squeezed or clipped at both ends.
    return (
      <Box
        flexDirection="row"
        flexWrap="wrap"
        justifyContent={row.fits ? 'center' : 'flex-start'}
        columnGap={row.gap}
        width={cols}
      >
        {row.cells.map((c, i) => (
          <Box key={c.key} flexDirection="row" flexShrink={0}>
            {c.filled > 0 ? <Text color={tone(c.percent)}>{g.full.repeat(c.filled)}</Text> : null}
            {c.empty > 0 ? <Text dimColor>{g.empty.repeat(c.empty)}</Text> : null}
            <Text>{c.pct}</Text>
            <Text dimColor>{c.label}</Text>
            {row.cost && i === row.cells.length - 1 ? <Text dimColor>{row.cost}</Text> : null}
          </Box>
        ))}
        {row.cost && row.cells.length === 0 ? <Text dimColor>{row.cost}</Text> : null}
      </Box>
    )
  })

  on('command.run', { command: 'usage-bars' }, async ($, e, next) => {
    const hidden = await update($, isHidden, v => !v)
    return { text: hidden ? 'Usage bars hidden.' : 'Usage bars shown.' }
  })
}
