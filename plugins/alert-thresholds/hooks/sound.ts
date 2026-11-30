import type { EngineInterface } from 'claude-code'

export type SoundMode = 'all' | 'top' | 'off'

export const SOUNDS = { alert: 'sounds/alert.wav', top: 'sounds/alert-top.wav' } as const

export function parseSoundMode(v: unknown): SoundMode {
  return v === 'top' || v === 'off' ? v : 'all'
}

/** Which sound a set of alerts plays, or none: the top-level chime wins. */
export function soundFor(alerts: { isTop: boolean }[], mode: SoundMode): string | undefined {
  if (mode === 'off' || alerts.length === 0) return undefined
  const isTop = alerts.some(a => a.isTop)
  if (mode === 'top' && !isTop) return undefined
  return isTop ? SOUNDS.top : SOUNDS.alert
}

/**
 * How this machine plays a file:
 * - `wsl`: Windows' own player through powershell.exe (WSL has no Linux player by default)
 * - `argv`: a Linux player that was found (paplay, pw-play or aplay)
 * - `engine`: Claude Code's own player, which plays on macOS
 */
export type Player = { kind: 'wsl' } | { kind: 'argv'; argv: string[] } | { kind: 'engine' }

const LINUX_PLAYERS: string[][] = [['paplay'], ['pw-play'], ['aplay', '-q']]

// Found once per session; a reload finds it again.
let player: Player | undefined

async function exists($: EngineInterface, command: string): Promise<boolean> {
  try {
    const r = await $.process.run(['sh', '-c', `command -v ${command}`], { timeoutMs: 5000 })
    return r.exitCode === 0
  } catch {
    return false
  }
}

export async function findPlayer($: EngineInterface): Promise<Player> {
  let version = ''
  try {
    const text = await $.fs.read('/proc/version')
    version = typeof text === 'string' ? text : ''
  } catch {
    // Not Linux (macOS has no /proc): the engine's player.
    return { kind: 'engine' }
  }
  if (/microsoft/i.test(version) && (await exists($, 'powershell.exe'))) return { kind: 'wsl' }
  for (const argv of LINUX_PLAYERS) {
    if (await exists($, argv[0] ?? '')) return { kind: 'argv', argv }
  }
  return { kind: 'engine' }
}

/** PowerShell single-quoted string: a quote is written twice. */
function psQuote(s: string): string {
  return `'${s.replace(/'/g, "''")}'`
}

/** Plays one of the plugin's sound files. Never throws: a sound is not worth an error. */
export async function playSound($: EngineInterface, asset: string): Promise<void> {
  try {
    player ??= await findPlayer($)
    const path = `${$.plugin.root}/${asset}`
    if (player.kind === 'wsl') {
      const win = (await $.process.run(['wslpath', '-w', path], { timeoutMs: 5000 })).stdout.trim()
      await $.process.run(
        ['powershell.exe', '-NoProfile', '-NonInteractive', '-Command', `(New-Object Media.SoundPlayer ${psQuote(win)}).PlaySync()`],
        { timeoutMs: 15000 },
      )
    } else if (player.kind === 'argv') {
      await $.process.run([...player.argv, path], { timeoutMs: 15000 })
    } else {
      await $.audio.play({ asset })
    }
  } catch {
    // No sound rather than a failed hook.
  }
}

/** For tests: forget the player found, so the next sound looks again. */
export function resetPlayer(): void {
  player = undefined
}
