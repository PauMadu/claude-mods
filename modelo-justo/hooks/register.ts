import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { JustoDecision, JustoMode, JustoModel } from '../types'
import { decide, RULE_TEXT } from './rule'

const mode = atom({ plugin: 'modelo-justo', key: 'mode' } as const, 'auto' as JustoMode)
const current = atom({ plugin: 'modelo-justo', key: 'current' } as const, null as JustoDecision | null)
const pending = atom({ plugin: 'modelo-justo', key: 'pending' } as const, null as JustoDecision | null)

const NAME: Record<JustoModel, string> = { haiku: 'Haiku', sonnet: 'Sonnet', opus: 'Opus' }
const USER_ORIGINS = new Set(['composer', 'bridge', 'sdk', 'unclassified'])
const MODELS = new Set(['haiku', 'sonnet', 'opus'])

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'modelo-justo',
      description: 'Modelo justo: regla | auto | off | haiku | sonnet | opus | probar <texto>',
      argumentHint: '[regla|auto|off|haiku|sonnet|opus|probar <texto>]',
      immediate: true,
    })
    const m = await read($, mode)
    const c = await read($, current)
    $.ui.status(m === 'off' ? undefined : `Modelo justo: ${c ? NAME[c.model] : 'auto'}`)
    return next(e)
  })

  on('command.run', { command: 'modelo-justo' }, async ($, e) => {
    const [head = '', ...rest] = e.args.trim().split(/\s+/)
    const arg = head.toLowerCase()
    if (arg === 'probar') {
      const d = decide(rest.join(' '))
      return { text: `→ ${NAME[d.model]} (puntuación ${d.score})\n${d.reasons.join(' · ') || 'sin señales'}` }
    }
    if (arg === 'auto' || arg === 'off' || MODELS.has(arg)) {
      await update($, mode, () => arg as JustoMode)
      await update($, current, () => null)
      $.ui.status(arg === 'off' ? undefined : `Modelo justo: ${arg === 'auto' ? 'auto' : NAME[arg as JustoModel] + ' (fijado)'}`)
      return { text: arg === 'off' ? 'Modelo justo desactivado: se usa el modelo de la sesión.' : arg === 'auto' ? 'Modelo justo en automático.' : `Modelo fijado a ${NAME[arg as JustoModel]} hasta que escribas /modelo-justo auto.` }
    }
    const m = await read($, mode)
    const c = await read($, current)
    return { text: `${RULE_TEXT}\n\nModo: ${m}. Último modelo elegido: ${c ? `${NAME[c.model]} (puntuación ${c.score})` : 'ninguno aún'}.` }
  })

  // Puntúa cada mensaje tuyo y prepara el modelo para su turno.
  on('prompt.submit', async ($, e, next) => {
    const m = await read($, mode)
    if (m === 'off' || e.command || e.isMeta || e.turnId || !USER_ORIGINS.has(e.origin.kind)) return next(e)
    const d: JustoDecision = m === 'auto' ? decide(e.text) : { model: m, score: 0, reasons: ['fijado a mano'] }
    const prev = await read($, current)
    await update($, pending, () => d)
    await update($, current, () => d)
    $.ui.status(`Modelo justo: ${NAME[d.model]} (${d.score})`)
    if (prev?.model === d.model) return next(e)
    const why = d.reasons.join(' · ') || 'sin señales'
    $.ui.toast(`Modelo justo: ${prev ? NAME[prev.model] + ' → ' : ''}${NAME[d.model]} · puntuación ${d.score} (${why})`)
    const note = `[Modelo justo] Este turno usa ${NAME[d.model]} (puntuación ${d.score}: ${why}). Empieza tu respuesta con una sola línea: "🔀 Modelo justo: ${prev ? NAME[prev.model] + ' → ' : ''}${NAME[d.model]} (puntuación ${d.score})".`
    return next({ ...e, context: [...(e.context ?? []), note] })
  })

  // Aplica el modelo elegido a cada paso de la conversación principal.
  on('turn.step', async function* ($, e, next) {
    const m = await read($, mode)
    const d = await read($, current)
    if (m === 'off' || e.agentId || !d) return yield* next(e)
    return yield* next({ ...e, model: d.model })
  })
}
