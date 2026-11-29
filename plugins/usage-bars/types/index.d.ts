export type Meter = { label: string; short?: string; percent?: number; note?: string; resetsAt?: string }
export type Usage = { meters: Meter[]; usd?: number }

declare module 'claude-code' {
  interface PluginState {
    'usage-bars': { usage: Usage | null; isHidden: boolean }
  }
}
