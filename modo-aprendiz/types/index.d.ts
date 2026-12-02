export type AprendizConcepts = string[]

declare module 'claude-code' {
  interface PluginState {
    'modo-aprendiz': { explained: AprendizConcepts; isOn: boolean }
  }
}
