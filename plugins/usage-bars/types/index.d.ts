export type Meter = { label: string; short?: string; percent?: number; resetsAt?: string }
export type Usage = {
  meters: Meter[]
  usd?: number
  /** Part of the cost was priced at another model's rates (Claude Code's hasUnknownPrice). */
  hasUnknownPrice?: boolean
  /** A 5-hour or 7-day limit has been reported, so the session runs on a subscription. */
  isSubscription?: boolean
}

declare module 'claude-code' {
  interface PluginState {
    'usage-bars': { usage: Usage | null; isHidden: boolean; resetKey: string }
  }
}
