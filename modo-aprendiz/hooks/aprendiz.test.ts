import { expect, test } from 'claude-code/testing'

async function drain<T>(s: AsyncIterable<unknown> & { [Symbol.asyncIterator](): AsyncIterator<unknown, T> }): Promise<T> {
  const it = s[Symbol.asyncIterator]()
  for (;;) {
    const r = await it.next()
    if (r.done) return r.value
  }
}

const COMPOSE = { model: 'x', promptModel: 'x', surfaces: [], tools: [], outputStyle: null, traits: [] } as const

test('añade reglas, recuerda lo explicado y no lo repite', async ($, on) => {
  on('command.register', () => ({ value: { command: 'aprendiz' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.compose', () => ({ sections: [{ id: 'intro', text: 'base', scope: 'shared' as const }] }))
  on('turn.step', async function* (_, e) {
    return { turnId: e.turnId, index: e.index, toolUses: [], stopReason: 'end_turn' as const,
      answer: 'Uso un debounce.\n💡 **Debounce**: espera a que pares de escribir antes de ejecutar algo.\n💡 **debounce**: duplicado.', usage: null } as never
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const first = await $.prompt.compose(COMPOSE)
  const rules = first.sections.find(s => s.id === 'modo-aprendiz:reglas')
  expect(rules?.text).toContain('(ninguno todavía)')

  await drain($.turn.step({ turnId: 't1', index: 0, model: 'x', messageCount: 1 }) as never)

  const second = await $.prompt.compose(COMPOSE)
  const text = second.sections.find(s => s.id === 'modo-aprendiz:reglas')?.text ?? ''
  expect(text).toContain('- Debounce')
  expect(text.match(/- debounce/gi)?.length).toBe(1)

  const lista = await $.command.run({ command: 'aprendiz', args: 'lista', origin: { kind: 'composer' }, presentation: {} as never })
  expect(lista.text).toContain('Debounce')

  await $.command.run({ command: 'aprendiz', args: 'off', origin: { kind: 'composer' }, presentation: {} as never })
  const off = await $.prompt.compose(COMPOSE)
  expect(off.sections.some(s => s.id === 'modo-aprendiz:reglas')).toBe(false)
})
