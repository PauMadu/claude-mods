import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

// Conceptos ya explicados en esta sesión (sobrevive a recargas del mod).
const explained = atom({ plugin: 'modo-aprendiz', key: 'explained' } as const, [] as string[])
const isOn = atom({ plugin: 'modo-aprendiz', key: 'isOn' } as const, true)

// Formato que el modelo debe usar, y que el mod lee para no repetir.
const MARK = /💡\s*\*\*([^*\n]{1,80})\*\*\s*:/g

const norm = (s: string) => s.trim().toLowerCase()

function instructions(already: string[]): string {
  const list = already.length ? already.map(c => `- ${c}`).join('\n') : '(ninguno todavía)'
  return [
    '# Modo aprendiz (mod activo)',
    'El usuario es estudiante de Ingeniería en Robótica con base en desarrollo web (React, TypeScript, Tailwind, Firebase, ROS 2, C++, Python).',
    'Cada vez que en tu respuesta apliques una técnica, herramienta, comando o concepto que probablemente sea nuevo para él, añade justo después UNA línea con este formato exacto:',
    '💡 **<Nombre del concepto>**: <una sola frase sencilla en español que explique qué es o para qué sirve>.',
    'Reglas: una única frase por concepto, lenguaje llano, sin jerga nueva dentro de la explicación. No expliques lo básico que ya domina (git, React, Python...).',
    'NO vuelvas a explicar ninguno de estos conceptos, que ya le explicaste en esta sesión:',
    list,
  ].join('\n')
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'aprendiz',
      description: 'Modo aprendiz: on | off | lista | olvidar',
      argumentHint: '[on|off|lista|olvidar]',
    })
    return next(e)
  })

  on('command.run', { command: 'aprendiz' }, async ($, e) => {
    const arg = norm(e.args)
    if (arg === 'off') {
      await update($, isOn, () => false)
      return { text: 'Modo aprendiz desactivado.' }
    }
    if (arg === 'on') {
      await update($, isOn, () => true)
      return { text: 'Modo aprendiz activado.' }
    }
    if (arg === 'olvidar') {
      await update($, explained, () => [])
      return { text: 'Lista de conceptos explicados vaciada.' }
    }
    const list = await read($, explained)
    const state = (await read($, isOn)) ? 'activo' : 'desactivado'
    return {
      text: `Modo aprendiz ${state}. Conceptos ya explicados (${list.length}):\n` +
        (list.length ? list.map(c => `• ${c}`).join('\n') : '(ninguno)'),
    }
  })

  // Añade las instrucciones al system prompt de la conversación principal.
  on('prompt.compose', async ($, e, next) => {
    const res = await next(e)
    if (!(await read($, isOn))) return res
    const text = instructions(await read($, explained))
    return { sections: [...res.sections, { id: 'modo-aprendiz:reglas', text, scope: 'session' as const }] }
  })

  // Lee cada respuesta y apunta los conceptos explicados para no repetirlos.
  on('turn.step', async function* ($, e, next) {
    const res = yield* next(e)
    if (e.agentId) return res
    const found = [...res.answer.matchAll(MARK)].map(m => (m[1] ?? "").trim()).filter(Boolean)
    if (found.length) {
      await update($, explained, list => {
        const seen = new Set(list.map(norm))
        const add = found.filter(c => !seen.has(norm(c)) && (seen.add(norm(c)), true))
        return [...list, ...add].slice(-300)
      })
    }
    return res
  })
}
