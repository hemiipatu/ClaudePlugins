import { expect, mock, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'
import type { SessionMessage } from 'claude-code'

import { asFired, contextAlert, limitAlerts, parseLevels, prune } from './alerts'
import { soundFor } from './sound'

const NOW = Date.parse('2026-11-30T12:00:00Z')
const at = (hours: number) => new Date(NOW + hours * 3600_000).toISOString()
const ALL = { context: true, fiveHour: true, sevenDay: true }

test('levels read from the setting, sorted, with a default', () => {
  expect(parseLevels('70,90')).toEqual([70, 90])
  expect(parseLevels('90,50,75')).toEqual([50, 75, 90])
  expect(parseLevels('nonsense')).toEqual([70, 90])
  expect(parseLevels(undefined)).toEqual([70, 90])
})

test('a limit alerts once per level, at the highest level reached', () => {
  const five = (p: number) => [{ kind: 'five_hour', percentUsed: p, resetsAt: at(2) }]
  let fired = {}
  const step = (p: number) => {
    const r = limitAlerts(five(p), fired, [70, 90], ALL, NOW)
    fired = r.fired
    return r.alerts.map(a => a.text)
  }
  expect(step(50)).toEqual([])
  expect(step(71)).toEqual(['5-hour limit at 71% · resets in 2h'])
  expect(step(75)).toEqual([])
  // Jumping past 90 from below 70 raises one alert, not two.
  fired = {}
  expect(step(95)).toEqual(['5-hour limit at 95% · resets in 2h'])
  expect(step(99)).toEqual([])
})

test('a new window (new reset time) alerts again', () => {
  const first = limitAlerts([{ kind: 'seven_day', percentUsed: 92, resetsAt: at(10) }], {}, [70, 90], ALL, NOW)
  const again = limitAlerts([{ kind: 'seven_day', percentUsed: 92, resetsAt: at(10) }], first.fired, [70, 90], ALL, NOW)
  const next = limitAlerts([{ kind: 'seven_day', percentUsed: 92, resetsAt: at(178) }], first.fired, [70, 90], ALL, NOW)
  expect(first.alerts).toHaveLength(1)
  expect(again.alerts).toHaveLength(0)
  expect(next.alerts).toHaveLength(1)
})

test('an unwatched limit never alerts', () => {
  const r = limitAlerts([{ kind: 'five_hour', percentUsed: 99, resetsAt: at(1) }], {}, [70, 90], { ...ALL, fiveHour: false }, NOW)
  expect(r.alerts).toHaveLength(0)
})

test('context alerts once per level, re-arms below the lowest, and hints at the top', () => {
  expect(contextAlert(75, 0, [70, 90], true).alert?.text).toBe('Context window at 75%')
  expect(contextAlert(80, 70, [70, 90], true).alert).toBeUndefined()
  expect(contextAlert(91, 70, [70, 90], true).alert?.text).toBe('Context window at 91% · consider /compact')
  expect(contextAlert(91, 70, [70, 90], false).alert?.text).toBe('Context window at 91%')
  expect(contextAlert(20, 90, [70, 90], true).level).toBe(0)
  expect(contextAlert(undefined, 70, [70, 90], true).level).toBe(70)
})

test('records for windows that have reset are pruned; junk in the store is ignored', () => {
  const fired = { [`five_hour@${at(-1)}`]: 90, [`five_hour@${at(1)}`]: 70, 'spend_limit@none': 70 }
  expect(Object.keys(prune(fired, NOW)).sort()).toEqual([`five_hour@${at(1)}`, 'spend_limit@none'])
  expect(asFired('junk')).toEqual({})
  expect(asFired({ a: 70, b: 'x' })).toEqual({ a: 70 })
})

// The engine side: toasts recorded, the clock and store mocked.
function world(on: Parameters<TestBody>[1], stored?: Record<string, unknown>) {
  const toasts: string[] = []
  on('ui.toast', (_, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  const clock = mock.clock(on, { now: NOW })
  mock.store(on, stored)
  on('session.measure', (_, e) => ({ changed: e.changed }))
  return Object.assign(toasts, { clock })
}

const reading = (context: number | undefined, five: number, seven: number) => ({
  context: { window: 1_000_000, ...(context === undefined ? {} : { percent: context }) },
  rateLimits: [
    { kind: 'five_hour', percentUsed: five, resetsAt: at(2) },
    { kind: 'seven_day', percentUsed: seven, resetsAt: at(30) },
  ],
  changed: ['context', 'rateLimits'],
})

test('readings raise toasts once each through the engine', async ($, on) => {
  const toasts = world(on)
  await $.session.measure(reading(40, 50, 20) as any)
  await $.session.measure(reading(72, 91, 20) as any)
  await $.session.measure(reading(74, 93, 20) as any)
  expect(toasts).toEqual(['Context window at 72%', '5-hour limit at 91% · resets in 2h'])
})

test('a limit alerted in an earlier session stays quiet', async ($, on) => {
  const toasts = world(on, { fired: { [`five_hour@${at(2)}`]: 90 } })
  await $.session.measure(reading(10, 95, 20) as any)
  expect(toasts).toEqual([])
})

test('settings turn watching off and change the levels', { options: { levels: '50,75,90', watchContext: false, watchSevenDay: false } }, async ($, on) => {
  const toasts = world(on)
  await $.session.measure(reading(99, 55, 99) as any)
  expect(toasts).toEqual(['5-hour limit at 55% · resets in 2h'])
})

const MESSAGES: SessionMessage[] = [{ role: 'user', text: 'Summary of the conversation so far', toolUses: [] }]

test('a compaction re-arms the context alerts; a skipped one does not', async ($, on) => {
  const toasts = world(on)
  let skip: string | undefined
  on('session.compact', () => (skip ? { skip } : { messages: MESSAGES }))

  await $.session.measure(reading(91, 10, 10) as any)
  skip = 'nothing to compact'
  await $.session.compact({ trigger: 'manual', messages: MESSAGES } as any)
  await $.session.measure(reading(92, 10, 10) as any)
  skip = undefined
  await $.session.compact({ trigger: 'manual', messages: MESSAGES } as any)
  await $.session.measure(reading(91, 10, 10) as any)

  expect(toasts).toEqual(['Context window at 91% · consider /compact', 'Context window at 91% · consider /compact'])
})

test('which sound plays for which alerts', () => {
  const low = { isTop: false }
  const top = { isTop: true }
  expect(soundFor([low], 'all')).toBe('sounds/alert.wav')
  expect(soundFor([low, top], 'all')).toBe('sounds/alert-top.wav')
  expect(soundFor([low], 'top')).toBeUndefined()
  expect(soundFor([top], 'top')).toBe('sounds/alert-top.wav')
  expect(soundFor([top], 'off')).toBeUndefined()
  expect(soundFor([], 'all')).toBeUndefined()
})

// The machine beneath the plugin: what /proc/version says, which commands
// exist, and every command and clip played.
function machine(on: Parameters<TestBody>[1], kind: 'wsl' | 'linux' | 'mac') {
  const runs: string[][] = []
  const clips: string[] = []
  on('fs.read', (_, e) => {
    if (kind === 'mac') throw new Error('ENOENT')
    return { value: kind === 'wsl' ? 'Linux version 6.18 microsoft-standard-WSL2' : 'Linux version 6.8 generic' }
  })
  on('process.run', (_, e) => {
    const argv = [...e.argv]
    runs.push(argv)
    const found = argv[0] === 'sh' && (kind === 'wsl' ? /powershell\.exe/.test(argv[2] ?? '') : /paplay/.test(argv[2] ?? ''))
    const stdout = argv[0] === 'wslpath' ? 'E:\\plugin\\sound.wav\n' : ''
    return { value: { exitCode: argv[0] === 'sh' ? (found ? 0 : 1) : 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  on('audio.play', (_, e) => {
    clips.push(String((e.clip as { asset?: string }).asset))
    return { value: undefined }
  })
  return { runs, clips, played: () => runs.filter(r => r[0] !== 'sh' && r[0] !== 'wslpath') }
}

async function crossTop($: Parameters<TestBody>[0]) {
  await $.session.measure(reading(10, 95, 10) as any)
}

test('on WSL the chime plays through Windows', async ($, on) => {
  const { clock } = world(on)
  const m = machine(on, 'wsl')
  await crossTop($)
  await clock.advance(1)
  const played = m.played()
  expect(played).toHaveLength(1)
  expect(played[0]?.[0]).toBe('powershell.exe')
  expect(played[0]?.at(-1)).toBe("(New-Object Media.SoundPlayer 'E:\\plugin\\sound.wav').PlaySync()")
  expect(m.runs.some(r => r[0] === 'wslpath' && /sounds\/alert-top\.wav$/.test(r.at(-1) ?? ''))).toBe(true)
})

test('on Linux the first player found plays it', async ($, on) => {
  const { clock } = world(on)
  const m = machine(on, 'linux')
  await crossTop($)
  await clock.advance(1)
  expect(m.played()).toHaveLength(1)
  expect(m.played()[0]?.[0]).toBe('paplay')
  expect(m.played()[0]?.[1]).toMatch(/sounds\/alert-top\.wav$/)
})

test('on macOS Claude Code plays the clip', async ($, on) => {
  const { clock } = world(on)
  const m = machine(on, 'mac')
  await crossTop($)
  await clock.advance(1)
  expect(m.played()).toHaveLength(0)
  expect(m.clips).toEqual(['sounds/alert-top.wav'])
})

test('Alert sound off plays nothing; top plays only at the highest level', { options: { sound: 'top' } }, async ($, on) => {
  const { clock } = world(on)
  const m = machine(on, 'mac')
  await $.session.measure(reading(10, 72, 10) as any)
  await clock.advance(1)
  expect(m.clips).toEqual([])
  await crossTop($)
  await clock.advance(1)
  expect(m.clips).toEqual(['sounds/alert-top.wav'])
})

test('no sound when it is off', { options: { sound: 'off' } }, async ($, on) => {
  const { clock } = world(on)
  const m = machine(on, 'wsl')
  await crossTop($)
  await clock.advance(1)
  expect(m.played()).toEqual([])
  expect(m.clips).toEqual([])
})

test('/alert-thresholds sound plays both chimes', async ($, on) => {
  const { clock } = world(on)
  const m = machine(on, 'mac')
  const done = $.command.run({ command: 'alert-thresholds', args: 'sound' } as any)
  await clock.advance(1000)
  const result = (await done) as { text?: string }
  expect(m.clips).toEqual(['sounds/alert.wav', 'sounds/alert-top.wav'])
  expect(result.text).toMatch(/Played the alert sound/)
})
