export type MissionAgent = {
  id: string
  task: string
  type: string
  model: string
  state: 'en curso' | 'en espera' | 'terminado' | 'error'
  detail: string
  startedAt: number
  endedAt: number
}

declare module 'claude-code' {
  interface PluginState {
    'mission-control': { agents: Shaped<MissionAgent[]> }
  }
}
