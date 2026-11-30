import { expect, mock, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import type { Usage } from '../types'
import { formatCost, isCostShown, layout, parseCurrency, resetLabels, ROW_SHARE, toUsage } from './register'

const NOW = Date.parse('2026-11-29T12:00:00Z')
const at = (hours: number) => new Date(NOW + hours * 3600_000).toISOString()

// The widest reading: three-digit percentages, two-digit resets, a large cost.
const WIDEST: Usage = {
  meters: [
    { label: 'Context window', short: 'context', percent: 100 },
    { label: '5-hour limit', short: '5h', percent: 100, resetsAt: at(4.9) },
    { label: '7-day limit', short: '7d', percent: 100, resetsAt: at(47) },
  ],
  usd: 1234.56,
}

const lineWidth = (u: Usage, cols: number) => {
  const row = layout(u, cols, 'line', NOW)
  const text = row.cells.reduce((s, c) => s + c.filled + c.empty + c.pct.length + c.label.length, 0) + (row.cost?.length ?? 0)
  const items = row.cells.length
  return { row, width: text + (items - 1) * row.gap }
}

test('every meter fits on one line from 60 columns up, and the count is exact', () => {
  for (let cols = 60; cols <= 240; cols++) {
    const { row, width } = lineWidth(WIDEST, cols)
    expect(row.fits).toBe(true)
    expect(width).toBe(row.width)
    expect(width).toBeLessThanOrEqual(cols - 1)
    expect(row.cells.map(c => c.label.trim().split(' ')[0])).toEqual(['context', '5h', '7d'])
  }
})

test('detail goes in order as the terminal narrows', () => {
  expect(layout(WIDEST, 160, 'line', NOW).cells[1]?.label).toBe(' 5h · resets 5h')
  expect(layout(WIDEST, 160, 'line', NOW).cost).toBe(' · ~$1234.56')
  // 80-column terminal: the band gets 75.
  const narrow = layout(WIDEST, 75, 'line', NOW)
  expect(narrow.fits).toBe(true)
  expect(narrow.cells).toHaveLength(3)
  expect(narrow.cells[0]?.label).toBe(' context')
})

test('a terminal too narrow for any layout flags it, so the row wraps instead of clipping', () => {
  expect(layout(WIDEST, 30, 'line', NOW).fits).toBe(false)
})

const BAND = {
  plugin: 'usage-bars',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    scroll: { offset: 0, bodyRows: 10 },
    view: {},
  },
} as const

function seed(on: Parameters<TestBody>[1]) {
  on('clock.now', () => ({ value: NOW }))
  on('state.get', (_, e) => ({ value: { value: e.key === 'usage' ? WIDEST : false, version: 1 } }))
}

test('the drawn row keeps the context bar and cost at 75 and 155 columns', async ($, on) => {
  seed(on)
  for (const bodyColumns of [75, 115, 155]) {
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, bodyColumns } })
    expect(await ui.find({ type: 'Text', text: / context/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: / 7d/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /\$1234\.56/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /━/ })).toBeDefined()
    await ui.unmount()
  }
})

test('the ascii style draws no box-drawing characters', { options: { barStyle: 'ascii' } }, async ($, on) => {
  seed(on)
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, bodyColumns: 115 } })
  expect(await ui.find({ type: 'Text', text: /[━─·$£€]/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /=/ })).toBeDefined()
  await ui.unmount()
})

const LIMITS = [
  { kind: 'five_hour', percentUsed: 24, resetsAt: at(2) },
  { kind: 'seven_day', percentUsed: 35, resetsAt: at(16) },
]

test('a reading with rate limits but no context fill still has a context bar', () => {
  // What a background request reports before the first reply: limits, no fill.
  const u = toUsage({ context: { window: 1_000_000 }, rateLimits: LIMITS, cost: { usd: 0 } } as any, null)
  expect(u.meters.map(m => m.short)).toEqual(['context', '5h', '7d'])
  expect(u.meters[0]?.percent).toBeUndefined()
  expect(layout(u, 160, 'line', NOW).cells[0]?.pct).toBe(' --%')
})

test('the context fill falls back to tokens over window, then to the last reading', () => {
  const fromTokens = toUsage({ context: { tokens: 25_814, window: 1_000_000 }, rateLimits: [] } as any, null)
  expect(fromTokens.meters[0]?.percent).toBe(3)
  const reported = toUsage({ context: { tokens: 420_000, window: 1_000_000, percent: 42 }, rateLimits: LIMITS } as any, null)
  const later = toUsage({ context: { window: 1_000_000 }, rateLimits: LIMITS } as any, reported)
  expect(later.meters[0]?.percent).toBe(42)
})

test('the band draws an empty context bar before the first reply', async ($, on) => {
  const early = toUsage({ context: { window: 1_000_000 }, rateLimits: LIMITS, cost: { usd: 0 } } as any, null)
  on('clock.now', () => ({ value: NOW }))
  on('state.get', (_, e) => ({ value: { value: e.key === 'usage' ? early : false, version: 1 } }))
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, bodyColumns: 155 } })
  expect(await ui.find({ type: 'Text', text: / context/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: / --%/ })).toBeDefined()
  await ui.unmount()
})

test('the cost trails the last bar after a dot, in both styles', async () => {
  const early = toUsage({ context: { window: 1_000_000 }, rateLimits: LIMITS, cost: { usd: 0 } } as any, null)
  expect(layout(early, 155, 'line', NOW).cost).toBe(' · ~$0.00')
  expect(layout(early, 155, 'ascii', NOW).cost).toBe(' | ~USD 0.00')
  expect(layout({ meters: [], usd: 1 }, 155, 'line', NOW).cost).toBe('~$1.00')
})

test('the row keeps the same share of the width as the terminal resizes', () => {
  let lastBar = 0
  // From where the widest text fits in the share.
  for (let cols = 125; cols <= 300; cols++) {
    const row = layout(WIDEST, cols, 'line', NOW)
    const bar = (row.cells[0]?.filled ?? 0) + (row.cells[0]?.empty ?? 0)
    // Within a few columns of the share: floor rounding leaves at most one per bar and gap.
    expect(row.width).toBeLessThanOrEqual(Math.floor(cols * ROW_SHARE))
    expect(row.width).toBeGreaterThanOrEqual(Math.floor(cols * ROW_SHARE) - 5)
    expect(row.gap).toBe(bar)
    // Bars only grow as the terminal widens.
    expect(bar).toBeGreaterThanOrEqual(lastBar)
    lastBar = bar
  }
})

test('the Row width option sets the share', { options: { rowWidth: '50' } }, async ($, on) => {
  seed(on)
  expect(layout(WIDEST, 200, 'line', NOW, 0.5).width).toBeLessThanOrEqual(100)
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, bodyColumns: 200 } })
  const bar = await ui.find({ type: 'Text', text: /^━+$/ })
  // At 50% of 200 the bars get (100 - 65 text) / 5 = 7 columns; at 65%, 13.
  expect(bar?.text.length).toBeLessThanOrEqual(7)
  await ui.unmount()
})

test('hiding resets and cost removes them and their dots', () => {
  const u = toUsage({ context: { window: 1_000_000 }, rateLimits: LIMITS, cost: { usd: 0 } } as any, null)
  const labels = (show: { resets: boolean; cost: boolean }) => {
    const row = layout(u, 200, 'line', NOW, ROW_SHARE, show)
    return row.cells.map(c => c.label).join('|') + (row.cost ?? '')
  }
  expect(labels({ resets: true, cost: true })).toBe(' context| 5h · resets 2h| 7d · resets 16h · ~$0.00')
  expect(labels({ resets: false, cost: true })).toBe(' context| 5h| 7d · ~$0.00')
  expect(labels({ resets: true, cost: false })).toBe(' context| 5h · resets 2h| 7d · resets 16h')
  expect(labels({ resets: false, cost: false })).toBe(' context| 5h| 7d')
})

test('the Show resets and Show cost options reach the drawing', { options: { showResets: false, showCost: false } }, async ($, on) => {
  seed(on)
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, bodyColumns: 200 } })
  expect(await ui.find({ type: 'Text', text: / 7d/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /resets|\$|·/ })).toBeUndefined()
  await ui.unmount()
})

test('the cost converts to the chosen currency', () => {
  expect(formatCost(2, 'USD', 'line')).toBe('~$2.00')
  expect(formatCost(2, 'GBP', 'line')).toBe('~£1.58')
  expect(formatCost(2, 'EUR', 'line')).toBe('~€1.84')
  expect(formatCost(2, 'EUR', 'ascii')).toBe('~EUR 1.84')
  expect(parseCurrency('gbp')).toBe('GBP')
  expect(parseCurrency('JPY')).toBe('USD')
  expect(parseCurrency(undefined)).toBe('USD')
})

test('the Currency option reaches the drawing', { options: { currency: 'EUR' } }, async ($, on) => {
  seed(on)
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, bodyColumns: 200 } })
  expect(await ui.find({ type: 'Text', text: /~€1135\.80/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /\$/ })).toBeUndefined()
  await ui.unmount()
})

test('USD is the default currency', async ($, on) => {
  seed(on)
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, bodyColumns: 200 } })
  expect(await ui.find({ type: 'Text', text: /~\$1234\.56/ })).toBeDefined()
  await ui.unmount()
})

test('a cost under a cent reads <$0.01, not ~$0.00', () => {
  expect(formatCost(0.00026, 'USD', 'line')).toBe('<$0.01')
  expect(formatCost(0.00026, 'GBP', 'ascii')).toBe('<GBP 0.01')
  expect(formatCost(0.006, 'USD', 'line')).toBe('~$0.01')
  expect(formatCost(0, 'USD', 'line')).toBe('~$0.00')
})

test('a cost with an unpriced model is marked with ?', () => {
  expect(formatCost(1.84, 'USD', 'line', true)).toBe('~$1.84?')
  expect(formatCost(0.001, 'USD', 'line', true)).toBe('<$0.01?')
  const u = toUsage({ context: { window: 1_000_000 }, rateLimits: [], cost: { usd: 1.84, hasUnknownPrice: true } } as any, null)
  expect(layout(u, 160, 'line', NOW).cost).toBe(' · ~$1.84?')
})

test('the cost hides on a subscription unless asked for, and shows on API billing', () => {
  const sub = toUsage({ context: { window: 1_000_000 }, rateLimits: LIMITS, cost: { usd: 1.5 } } as any, null)
  const api = toUsage({ context: { window: 1_000_000 }, rateLimits: [], cost: { usd: 1.5 } } as any, null)
  const fresh = toUsage({ context: { window: 1_000_000 }, rateLimits: [], cost: { usd: 0 } } as any, null)
  expect(sub.isSubscription).toBe(true)
  expect(isCostShown(sub, true, false)).toBe(false)
  expect(isCostShown(sub, true, true)).toBe(true)
  expect(isCostShown(api, true, false)).toBe(true)
  expect(isCostShown(api, false, true)).toBe(false)
  // Before the first reading, nothing is shown rather than a $0.00 that vanishes.
  expect(isCostShown(fresh, true, false)).toBe(false)
  // A later reading without limits keeps the session a subscription.
  expect(toUsage({ context: { window: 1_000_000 }, rateLimits: [], cost: { usd: 2 } } as any, sub).isSubscription).toBe(true)
})

function seedWith(on: Parameters<TestBody>[1], usage: unknown) {
  on('clock.now', () => ({ value: NOW }))
  on('state.get', (_, e) => ({ value: { value: e.key === 'usage' ? usage : false, version: 1 } }))
}

const SUB = { meters: WIDEST.meters, usd: 1.5, isSubscription: true }

test('on a subscription the band draws no cost and no trailing dot by default', async ($, on) => {
  seedWith(on, SUB)
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, bodyColumns: 200 } })
  expect(await ui.find({ type: 'Text', text: / 7d/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /\$/ })).toBeUndefined()
  await ui.unmount()
})

test('Show cost on subscriptions brings it back', { options: { showCostOnSubscription: true } }, async ($, on) => {
  seedWith(on, SUB)
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, bodyColumns: 200 } })
  expect(await ui.find({ type: 'Text', text: /~\$1\.50/ })).toBeDefined()
  await ui.unmount()
})

test('reset labels change only when the drawn countdown would', () => {
  const u = toUsage({ context: { window: 1_000_000 }, rateLimits: LIMITS, cost: { usd: 0 } } as any, null)
  expect(resetLabels(u, NOW)).toBe('|2h|16h')
  expect(resetLabels(u, NOW + 60_000)).toBe('|2h|16h')
  expect(resetLabels(u, NOW + 95 * 60_000)).toBe('|25m|14h')
  expect(resetLabels(null, NOW)).toBe('')
})

// A session started through the engine, its usage answered by the test.
function session(on: Parameters<TestBody>[1], reading: unknown) {
  const clock = mock.clock(on, { now: NOW })
  const writes: string[] = []
  on('command.register', () => ({ value: { command: 'usage-bars' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({ value: reading as any }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('state.set', (_, e, next) => {
    writes.push(String((e as any).key ?? (e as any).ref?.key))
    return next(e)
  })
  return { clock, writes }
}

const READING = { startedAt: NOW, context: { window: 1_000_000, tokens: 30_000, percent: 3 }, rateLimits: LIMITS, cost: { usd: 0.5 } }

test('the reset countdown moves on while idle', async ($, on) => {
  const { clock } = session(on, READING)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, bodyColumns: 200 } })
  expect(await ui.find({ type: 'Text', text: / 5h · resets 2h/ })).toBeDefined()
  await clock.advance(95 * 60_000)
  expect(await ui.find({ type: 'Text', text: / 5h · resets 25m/ })).toBeDefined()
  await ui.unmount()
})

test('a reading that changes nothing drawn is not written again', async ($, on) => {
  const { writes } = session(on, READING)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const before = writes.filter(k => k === 'usage').length
  await $.session.measure({ ...READING, changed: ['cost'] } as any)
  expect(writes.filter(k => k === 'usage').length).toBe(before)
  await $.session.measure({ ...READING, cost: { usd: 0.9 }, changed: ['cost'] } as any)
  expect(writes.filter(k => k === 'usage').length).toBe(before + 1)
})
