import { expect, test } from 'claude-code/testing'

const OUT = '## Objetivo\nX\n\n## Contexto\nY\n\n## Restricciones\n- Z\n\n## Formato de salida\nW'

test('/mejorar y el botón dejan el prompt estructurado en la caja sin enviarlo', async ($, on) => {
  const filled: string[] = []
  const sent: string[] = []
  let asked = ''
  on('command.register', () => ({ value: { command: 'mejorar' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('model.complete', (_, e) => { asked = e.prompt; return { value: { isAnswered: true, text: OUT, usage: { input_tokens: 1, output_tokens: 1 } } } as never })
  on('prompt.fill', (_, e) => { filled.push(e.text); return { isFilled: true, text: e.text, cursor: e.text.length } })
  on('prompt.read', () => ({ value: { text: 'una app para mis alumnos de mates', cursor: 0 } }))
  on('prompt.submit', (_, e) => { sent.push(e.text); return { text: e.text } })
  on('ui.toast', () => ({ value: undefined }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const r = await $.command.run({ command: 'mejorar', args: 'login con firebase', origin: { kind: 'composer' }, presentation: {} as never })
  expect(asked).toContain('login con firebase')
  expect(filled[0]).toBe(OUT)
  expect(r.text).toContain('## Restricciones')

  const ui = await $.ui.mount({ plugin: 'prompt-enhancer', surface: 'desktop', component: 'AbovePrompt', props: { hasSurvey: false } as never })
  await ui.press({ key: 'mejorar' })
  expect(asked).toContain('alumnos de mates')
  expect(filled.length).toBe(2)
  expect(sent.length).toBe(0)
  await ui.unmount()
})
