import { expect, test } from 'claude-code/testing'

const PANE = {
  plugin: 'mission-control', component: 'Pane', requestId: 'mission-control',
  props: { title: 'Mission control', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 30 }, view: {} },
} as const

test('muestra agentes en curso, terminados y con error', async ($, on) => {
  on('command.register', () => ({ value: { command: 'mission-control' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('agent.list', () => ({ value: [] }))
  let t = 1_000_000
  on('clock.now', () => ({ value: (t += 5000) }))
  on('clock.every', () => ({ value: { cancel() {} } }) as never)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  let n = 0
  on('agent.spawn', () => ({ model: 'claude-sonnet-5-5', agentId: `a${++n}` }))
  on('agent.report', (_, e) => ({ text: e.text }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const spawn = (description: string) => $.agent.spawn({ tool_use_id: 't', prompt: 'p', description, subagentType: 'Explore', provider: { plugin: 'engine', tier: 'core' }, parentModel: 'opus' } as never)
  await spawn('Buscar rutas de la API')
  await spawn('Revisar tests')
  await spawn('Compilar nodo ROS')
  const report = (agentId: string, status: 'completed' | 'failed') => $.agent.report({ agentId, subagentType: 'Explore', provider: { plugin: 'engine', tier: 'core' }, status, text: status === 'failed' ? 'colcon build falló' : 'ok' } as never)
  await report('a2', 'completed')
  await report('a3', 'failed')

  for (const surface of ['terminal', 'desktop', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /en curso ·/ }))?.text).toBe('1 en curso · 1 terminados · 1 con error')
    expect(await ui.find({ type: 'Text', text: /Buscar rutas de la API/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /TERMINADO · Explore · Sonnet/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /ERROR/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /colcon build falló/ })).toBeDefined()
    await ui.unmount()
  }
})
