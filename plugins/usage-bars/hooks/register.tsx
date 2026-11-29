import { atom, read, update } from 'claude-code'
import type { Register, SessionUsage } from 'claude-code'

import type { Meter, Usage } from '../types'

const usage = atom({ plugin: 'usage-bars', key: 'usage' } as const, null)
const isHidden = atom({ plugin: 'usage-bars', key: 'isHidden' } as const, false)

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

function resetNote(iso?: string): string | undefined {
  if (!iso) return undefined
  const ms = Date.parse(iso) - Date.now()
  if (!Number.isFinite(ms) || ms <= 0) return undefined
  const mins = Math.round(ms / 60000)
  if (mins < 60) return `resets ${mins}m`
  const hours = Math.round(mins / 60)
  return hours < 48 ? `resets ${hours}h` : `resets ${Math.round(hours / 24)}d`
}

function toUsage(u: Pick<SessionUsage, 'context' | 'rateLimits' | 'cost'>): Usage {
  const meters: Meter[] = []
  if (u.context.percent !== undefined) {
    const k = u.context.tokens ? `${Math.round(u.context.tokens / 1000)}k/${Math.round(u.context.window / 1000)}k` : undefined
    meters.push({ label: 'Context window', short: 'context', percent: u.context.percent, note: k })
  }
  for (const r of u.rateLimits) {
    meters.push({ label: LIMIT_LABELS[r.kind] ?? r.kind, short: LIMIT_SHORT[r.kind] ?? r.kind, percent: r.percentUsed, resetsAt: r.resetsAt })
  }
  return { meters, usd: u.cost?.usd }
}

// Fixed exchange rate for showing the cost in pounds; edit to update.
const USD_TO_GBP = 0.79

function tone(p: number) {
  return p >= 90 ? 'error' : p >= 70 ? 'warning' : 'success'
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'usage-bars', description: 'Show or hide the usage bars' })
    const result = await next(e)
    const u = await $.session.usage()
    await update($, usage, () => toUsage(u))
    return result
  })

  on('session.measure', async ($, e, next) => {
    await update($, usage, () => toUsage(e))
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const u = await read($, usage)
    if (e.props.hasSurvey || u === null || (await read($, isHidden))) return next(e)
    if (u.meters.length === 0 && u.usd === undefined) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    const n = Math.max(1, u.meters.length)
    const costW = u.usd !== undefined ? 10 : 0
    const barW = Math.max(5, Math.min(10, Math.floor((e.props.bodyColumns - costW) / n) - 26))

    const used = n * (barW + 26) + costW
    const gap = Math.max(3, Math.min(18, Math.floor((e.props.bodyColumns - used) / n)))

    return (
      <Box flexDirection="row" justifyContent="center" alignItems="center" width={e.props.bodyColumns}>
        {u.meters.map((m, i) => {
          const p = Math.max(0, Math.min(100, m.percent))
          const filled = Math.round((p / 100) * barW)
          return (
            <Box key={m.label} flexDirection="row" alignItems="center">
              {i > 0 ? <Text dimColor>{' '.repeat(gap)}</Text> : null}
              <Text color={tone(m.percent)}>{'━'.repeat(filled)}</Text>
              <Text dimColor>{'─'.repeat(barW - filled)}</Text>
              <Text> {Math.round(m.percent)}%</Text>
              <Text dimColor> {m.short ?? m.label}{m.resetsAt && resetNote(m.resetsAt) ? ` · ${resetNote(m.resetsAt)}` : ''}</Text>
            </Box>
          )
        })}
        {u.usd !== undefined ? <Text dimColor> · ~£{(u.usd * USD_TO_GBP).toFixed(2)}</Text> : null}
      </Box>
    )
  })

  on('command.run', { command: 'usage-bars' }, async ($, e, next) => {
    const hidden = await update($, isHidden, v => !v)
    return { text: hidden ? 'Usage bars hidden.' : 'Usage bars shown.' }
  })
}
