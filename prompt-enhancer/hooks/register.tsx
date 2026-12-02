import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { EnhancerStatus } from '../types'

const status = atom({ plugin: 'prompt-enhancer', key: 'status' } as const, 'idle' as EnhancerStatus)
const isBandHidden = atom({ plugin: 'prompt-enhancer', key: 'isBandHidden' } as const, false)

// Modelo que redacta el prompt: barato y suficiente para reescribir texto.
const MODEL = 'sonnet'

const SYSTEM = `Eres un editor de prompts. Recibes una idea suelta (en español o inglés) y la conviertes en un prompt claro para un asistente de programación (Claude Code).
Devuelve SOLO el prompt final, en español, sin preámbulo ni comentarios, con exactamente estas secciones en Markdown:

## Objetivo
(una o dos frases: qué se quiere conseguir y cómo se sabrá que está hecho)

## Contexto
(lo que se deduce de la idea: proyecto, tecnologías, archivos o situación; si falta algo importante, escríbelo como [completar: ...])

## Restricciones
(lista de viñetas: lo que no se debe hacer, límites de alcance, estilo, dependencias, tiempo)

## Formato de salida
(qué debe entregar el asistente y cómo: código, pasos, tabla, explicación breve...)

No inventes datos concretos (nombres de archivos, versiones) que la idea no menciona: usa [completar: ...].`

async function enhance($: EngineInterface, idea: string): Promise<string | undefined> {
  await update($, status, () => 'working')
  const r = await $.model.complete({ model: MODEL, system: SYSTEM, prompt: `Idea:\n${idea}`, maxTokens: 1500 })
  if (!r.isAnswered || !r.text.trim()) {
    await update($, status, () => 'error')
    return undefined
  }
  const text = r.text.trim()
  // Lo deja en la caja de texto: nada se envía hasta que pulses Enter.
  const filled = await $.prompt.fill({ text, mode: 'replace' })
  await update($, status, () => 'idle')
  return filled.isFilled ? text : `${text}\n\n(No pude escribir en la caja de texto: cópialo desde aquí.)`
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'mejorar',
      description: 'Convierte una idea suelta en un prompt estructurado y te lo deja para editar',
      argumentHint: '<idea>',
      aliases: ['enhance'],
    })
    return next(e)
  })

  on('command.run', { command: 'mejorar' }, async ($, e) => {
    const args = e.args.trim()
    if (args === 'ocultar' || args === 'mostrar') {
      await update($, isBandHidden, () => args === 'ocultar')
      return { text: `Botón de Prompt Enhancer ${args === 'ocultar' ? 'oculto' : 'visible'}.` }
    }
    const idea = args || (await $.prompt.read()).text.trim()
    if (!idea) return { text: 'Uso: /mejorar <tu idea suelta>' }
    const text = await enhance($, idea)
    if (!text) return { text: 'Prompt Enhancer: el modelo no respondió; inténtalo de nuevo.' }
    return { text: `Prompt estructurado listo en la caja de texto. Edítalo y pulsa Enter para enviarlo:\n\n${text}` }
  })

  // Botón encima de la caja de texto: estructura lo que tengas escrito.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || (await read($, isBandHidden))) return next(e)
    const { Box, Button, Text } = $.ui.resolve(e)
    const now = await read($, status)
    return (
      <Box>
        <Button
          key="mejorar"
          label={now === 'working' ? '✨ Estructurando…' : '✨ Estructurar mi borrador'}
          onPress={async () => {
            if ((await read($, status)) === 'working') return
            const draft = (await $.prompt.read()).text.trim()
            if (!draft) {
              $.ui.toast('Escribe primero tu idea en la caja de texto')
              return
            }
            const out = await enhance($, draft)
            $.ui.toast(out ? 'Prompt estructurado: revísalo y pulsa Enter' : 'No se pudo estructurar el prompt')
          }}
        />
        {now === 'error' ? <Text color="red"> último intento falló</Text> : null}
      </Box>
    )
  })
}
