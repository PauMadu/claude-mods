import type { JustoDecision, JustoModel } from '../types'

// ======================= LA REGLA (edítala aquí) =======================
// Se suma una puntuación a tu mensaje:
//   puntuación >= OPUS_FROM   -> Opus   (razonamiento complejo)
//   puntuación <= HAIKU_UPTO  -> Haiku  (tareas simples)
//   en medio                  -> Sonnet (trabajo normal)
export const OPUS_FROM = 3
export const HAIKU_UPTO = -1

// Palabras (sin tildes, en minúscula) y lo que suma cada una. Cada grupo cuenta una sola vez.
export const SIGNALS: { label: string; points: number; words: string[] }[] = [
  { label: 'razonamiento complejo', points: 3, words: ['arquitectura', 'architecture', 'disena el sistema', 'diseno del sistema', 'system design', 'demuestra', 'demostracion', 'prove', 'trade-off', 'tradeoff', 'race condition', 'condicion de carrera', 'deadlock', 'concurrencia', 'vulnerabilidad', 'auditoria de seguridad', 'estrategia', 'planifica', 'plan de migracion', 'migracion completa', 'por que falla', 'causa raiz', 'root cause'] },
  { label: 'algoritmos / robótica', points: 2, words: ['algoritmo', 'optimiza', 'complejidad', 'slam', 'cinematica', 'kinematics', 'kalman', 'ekf', 'mpc', 'pid', 'path planning', 'planificacion de trayectorias', 'nav2', 'odometria', 'control'] },
  { label: 'análisis amplio', points: 1, words: ['refactoriza', 'refactor', 'analiza', 'investiga', 'compara', 'depura', 'debug', 'rendimiento', 'performance', 'todo el proyecto', 'todo el repo'] },
  { label: 'tarea simple', points: -2, words: ['renombra', 'rename', 'typo', 'errata', 'ortografia', 'formatea', 'traduce', 'translate', 'resume', 'resumen', 'summarize', 'que es', 'what is', 'cambia el color', 'cambia el texto', 'anade un comentario', 'haz commit', 'git status', 'lista los', 'hola', 'gracias'] },
]
// Longitud y código:
export const SHORT_CHARS = 40 //   < 40 caracteres          -> -1
export const LONG_CHARS = 400 //   > 400 caracteres         -> +1
export const VERY_LONG_CHARS = 1200 // > 1200 caracteres    -> +2 (en lugar de +1)
//   bloque de código ``` o traza de error (traceback, exception, stack) -> +1
// =======================================================================

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function decide(text: string): JustoDecision {
  const t = norm(text)
  let score = 0
  const reasons: string[] = []
  for (const s of SIGNALS) {
    const hit = s.words.find(w => new RegExp(`(^|[^a-z])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(t))
    if (hit) {
      score += s.points
      reasons.push(`${s.label} "${hit}" ${s.points > 0 ? '+' : ''}${s.points}`)
    }
  }
  const len = text.trim().length
  if (len > VERY_LONG_CHARS) { score += 2; reasons.push(`muy largo (${len} car.) +2`) }
  else if (len > LONG_CHARS) { score += 1; reasons.push(`largo (${len} car.) +1`) }
  else if (len < SHORT_CHARS) { score -= 1; reasons.push(`corto (${len} car.) -1`) }
  if (/```|traceback|exception|stack trace|segmentation fault/.test(t)) { score += 1; reasons.push('código o traza de error +1') }
  const model: JustoModel = score >= OPUS_FROM ? 'opus' : score <= HAIKU_UPTO ? 'haiku' : 'sonnet'
  return { model, score, reasons }
}

export const RULE_TEXT = [
  'Regla de Modelo justo (se puntúa cada mensaje tuyo):',
  ...SIGNALS.map(s => `  ${s.points > 0 ? '+' : ''}${s.points}  ${s.label}: ${s.words.slice(0, 8).join(', ')}${s.words.length > 8 ? '…' : ''}`),
  `  -1  mensaje corto (< ${SHORT_CHARS} caracteres)`,
  `  +1  mensaje largo (> ${LONG_CHARS}) · +2 si > ${VERY_LONG_CHARS}`,
  '  +1  contiene bloque de código o traza de error',
  `Resultado: puntuación >= ${OPUS_FROM} → Opus · <= ${HAIKU_UPTO} → Haiku · en medio → Sonnet.`,
  'Cada grupo de palabras cuenta una sola vez. Se edita en hooks/rule.ts del mod.',
].join('\n')
