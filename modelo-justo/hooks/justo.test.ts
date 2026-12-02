import { expect, test } from 'claude-code/testing'
import { decide } from './rule'

async function drain(s: AsyncIterable<unknown>): Promise<void> {
  for await (const _ of s) { /* consume */ }
}

test('la regla clasifica', async () => {
  expect(decide('renombra la variable x a total').model).toBe('haiku')
  expect(decide('añade un botón de logout al navbar y conéctalo con Firebase Auth').model).toBe('sonnet')
  expect(decide('Diseña la arquitectura del stack de navegación con Nav2 y un EKF para fusionar odometría e IMU').model).toBe('opus')
})

test('cambia el modelo de cada paso y avisa solo cuando cambia', async ($, on) => {
  const toasts: string[] = []
  const stepModels: string[] = []
  const contexts: (readonly string[] | undefined)[] = []
  on('command.register', () => ({ value: { command: 'modelo-justo' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.toast', (_, e) => { toasts.push(String(e.text)); return { value: undefined } })
  on('prompt.submit', (_, e) => { contexts.push(e.context); return { text: e.text } })
  on('turn.step', async function* (_, e) { stepModels.push(e.model); return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'end_turn', usage: null } as never })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const send = async (text: string) => {
    await $.prompt.submit({ text, wait: false, origin: { kind: 'composer' } })
    await drain($.turn.step({ turnId: 't', index: 0, model: 'claude-opus-5-5', messageCount: 1 }) as never)
  }
  await send('renombra la variable x a total')
  await send('corrige la errata del titulo')
  await send('Diseña la arquitectura del sistema de control con un MPC y compara alternativas')
  await drain($.turn.step({ turnId: 'sub', index: 0, model: 'claude-sonnet-5-5', messageCount: 1, agentId: 'a1' }) as never)

  expect(stepModels).toEqual(['haiku', 'haiku', 'opus', 'claude-sonnet-5-5'])
  expect(toasts.length).toBe(2)
  expect(toasts[1]).toContain('Haiku → Opus')
  expect(contexts[1]).toBeUndefined()
  expect(contexts[2]?.[0]).toContain('🔀 Modelo justo: Haiku → Opus')

  await $.command.run({ command: 'modelo-justo', args: 'off', origin: { kind: 'composer' }, presentation: {} as never })
  await send('renombra y')
  expect(stepModels.at(-1)).toBe('claude-opus-5-5')
})
