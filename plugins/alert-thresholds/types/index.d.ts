/** The context level already alerted this session; 0 when none. */
export type ContextLevel = number

declare module 'claude-code' {
  interface PluginState {
    'alert-thresholds': { contextLevel: ContextLevel }
  }
}
