export type JustoModel = 'haiku' | 'sonnet' | 'opus'
export type JustoMode = 'auto' | 'off' | JustoModel
export type JustoDecision = { model: JustoModel; score: number; reasons: string[] }

declare module 'claude-code' {
  interface PluginState {
    'modelo-justo': { mode: JustoMode; current: JustoDecision | null; pending: JustoDecision | null }
  }
}
