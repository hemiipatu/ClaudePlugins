import { atom, read, update } from 'claude-code'
import type { Register, SessionUsage } from 'claude-code'

import { asFired, contextAlert, isOn, limitAlerts, limitName, parseLevels, prune, resetIn, windowKey } from './alerts'
import type { Alert, Watch } from './alerts'
import { parseSoundMode, playSound, SOUNDS, soundFor } from './sound'

// The context level already alerted this session; 0 when none.
const contextLevel = atom({ plugin: 'alert-thresholds', key: 'contextLevel' } as const, 0)

// Limit windows outlive a session, so what fired for them is kept across sessions.
const FIRED_KEY = 'fired'

// How long a toast stays: longer at the top level.
const TOAST_MS = 6000
const TOP_TOAST_MS = 12000

function contextPercent(c: SessionUsage['context']): number | undefined {
  if (c.percent !== undefined) return c.percent
  if (c.tokens !== undefined && c.window > 0) return Math.round((c.tokens / c.window) * 100)
  return undefined
}

export const register: Register = (on, options) => {
  const levels = parseLevels(options?.levels)
  const watch: Watch = {
    context: isOn(options?.watchContext),
    fiveHour: isOn(options?.watchFiveHour),
    sevenDay: isOn(options?.watchSevenDay),
  }
  const hint = isOn(options?.compactHint)
  const soundMode = parseSoundMode(options?.sound)

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'alert-thresholds',
      description: 'Show alert levels and what has fired; "sound" plays the alert sounds',
    })
    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    const result = await next(e)
    const now = await $.clock.now()
    const raised: Alert[] = []

    if (watch.context) {
      const firedLevel = await read($, contextLevel)
      const { alert, level } = contextAlert(contextPercent(e.context), firedLevel, levels, hint)
      if (level !== firedLevel) await update($, contextLevel, () => level)
      if (alert) {
        raised.push(alert)
        await $.ui.toast(alert.text, { timeoutMs: alert.isTop ? TOP_TOAST_MS : TOAST_MS })
      }
    }

    if (e.rateLimits.length > 0) {
      const stored = prune(asFired(await $.store.get(FIRED_KEY)), now)
      const { alerts, fired } = limitAlerts(e.rateLimits, stored, levels, watch, now)
      if (alerts.length > 0) await $.store.set(FIRED_KEY, fired)
      for (const a of alerts) await $.ui.toast(a.text, { timeoutMs: a.isTop ? TOP_TOAST_MS : TOAST_MS })
      raised.push(...alerts)
    }

    // One sound for the reading, played after the hook so it never holds it up.
    const clip = soundFor(raised, soundMode)
    if (clip) $.clock.after(0, () => void playSound($, clip))

    return result
  })

  // A compaction empties the context, so every context level can alert again.
  // If resetting fails, the compaction goes on as it would without this plugin.
  on('session.compact', async ($, e, next) => {
    const result = await next(e)
    // Only the main conversation's own compaction, and only one that ran.
    if (e.agentId === undefined && result.skip === undefined) await update($, contextLevel, () => 0)
    return result
  }).catch(($, e, next) => next(e))

  on('command.run', { command: 'alert-thresholds' }, async ($, e, next) => {
    if (e.args.trim() === 'sound') {
      await playSound($, SOUNDS.alert)
      await $.clock.sleep(400)
      await playSound($, SOUNDS.top)
      return { text: `Played the alert sound, then the top-level sound (Alert sound: ${soundMode}).` }
    }
    const now = await $.clock.now()
    const u = await $.session.usage()
    const fired = prune(asFired(await $.store.get(FIRED_KEY)), now)
    const ctxLevel = await read($, contextLevel)

    const watching = [watch.context && 'context', watch.fiveHour && '5h', watch.sevenDay && '7d'].filter(Boolean).join(', ') || 'nothing'
    const lines = [`Alert levels: ${levels.map(l => `${l}%`).join(', ')} · watching ${watching} · sound: ${soundMode}`]

    const ctx = contextPercent(u.context)
    lines.push(`Context: ${ctx === undefined ? 'no reading yet' : `${ctx}%`}${ctxLevel ? ` · alerted at ${ctxLevel}%` : ''}`)
    for (const l of u.rateLimits) {
      const reset = resetIn(l.resetsAt, now)
      const done = fired[windowKey(l)]
      const nextLevel = levels.find(x => x > l.percentUsed && x > (done ?? 0))
      lines.push(
        `${limitName(l.kind)}: ${Math.round(l.percentUsed)}%${reset ? ` · resets in ${reset}` : ''}` +
          (done ? ` · alerted at ${done}%` : '') +
          (nextLevel ? ` · next alert at ${nextLevel}%` : ''),
      )
    }
    return { text: lines.join('\n') }
  })
}
