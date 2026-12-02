import { atom, read, update } from 'claude-code'
import type { AgentInfo, EngineInterface, Register } from 'claude-code'

import type { MissionAgent } from '../types'

const PANE = 'mission-control'
const TITLE = 'Mission control'
const agents = atom({ plugin: 'mission-control', key: 'agents' } as const, [], { shape: 'agents-1' })

const ICON: Record<MissionAgent['state'], string> = {
  'en curso': '●',
  'en espera': '◐',
  terminado: '✔',
  error: '✖',
}

function stateOf(info: AgentInfo): MissionAgent['state'] {
  switch (info.status) {
    case 'completed': return 'terminado'
    case 'failed':
    case 'killed': return 'error'
    case 'idle': return 'en espera'
    default: return 'en curso'
  }
}

const shortModel = (m: string) => (/opus/i.test(m) ? 'Opus' : /sonnet/i.test(m) ? 'Sonnet' : /haiku/i.test(m) ? 'Haiku' : m)

function upsert(list: MissionAgent[], row: Partial<MissionAgent> & { id: string }): MissionAgent[] {
  const old = list.find(a => a.id === row.id)
  if (!old) {
    const fresh: MissionAgent = { task: '', type: '', model: '', state: 'en curso', detail: '', startedAt: 0, endedAt: 0, ...row }
    return [...list, fresh].slice(-100)
  }
  // Un estado final no vuelve a "en curso".
  const isFinal = old.state === 'terminado' || old.state === 'error'
  const next = { ...old, ...row, state: isFinal && row.state && row.state !== old.state && row.state !== 'error' && row.state !== 'terminado' ? old.state : (row.state ?? old.state) }
  return list.map(a => (a.id === row.id ? next : a))
}

function ago(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000))
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m${String(s % 60).padStart(2, '0')}s`
}

async function sync($: EngineInterface) {
  const live = await $.agent.list()
  const now = await $.clock.now()
  await update($, agents, list => {
    let out = list
    for (const info of live) {
      const state = stateOf(info)
      const prev = out.find(a => a.id === info.id)
      out = upsert(out, {
        id: info.id,
        task: info.description || info.label,
        type: info.type,
        model: info.model ? shortModel(info.model) : prev?.model ?? '',
        state,
        detail: info.label && info.label !== info.description ? info.label.split('\n')[0]!.slice(0, 120) : prev?.detail ?? '',
        startedAt: info.startTime,
        endedAt: state === 'terminado' || state === 'error' ? prev?.endedAt || now : 0,
      })
    }
    return JSON.stringify(out) === JSON.stringify(list) ? list : out
  })
}

export const register: Register = on => {
  let timer: { cancel: () => void } | undefined

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'mission-control',
      description: 'Abre el panel de agentes en paralelo (o "limpiar" para vaciarlo)',
      argumentHint: '[limpiar]',
      immediate: true,
    })
    void $.ui.open({ id: PANE, title: TITLE })
    timer?.cancel()
    timer = $.clock.every(1500, () => void sync($).catch(() => {}))
    return next(e)
  })

  on('command.run', { command: 'mission-control' }, async ($, e) => {
    if (e.args.trim() === 'limpiar') {
      await update($, agents, list => list.filter(a => a.state === 'en curso' || a.state === 'en espera'))
      return { text: 'Mission control: agentes terminados retirados del panel.' }
    }
    const { isPlaced } = await $.ui.open({ id: PANE, title: TITLE })
    return { text: isPlaced ? 'Mission control abierto.' : 'Mission control registrado (esta superficie no muestra paneles ahora).' }
  })

  on('agent.spawn', async ($, e, next) => {
    const res = await next(e)
    if (res.agentId) {
      const now = await $.clock.now()
      await update($, agents, list => upsert(list, {
        id: res.agentId!, task: e.description, type: e.subagentType, model: shortModel(res.model), state: 'en curso', startedAt: now,
      }))
    }
    return res
  })

  on('agent.report', async ($, e, next) => {
    const now = await $.clock.now()
    const state = e.status === 'completed' ? 'terminado' : 'error'
    const detail = e.status === 'stopped' ? 'detenido' : e.status === 'failed' ? (e.text.split('\n')[0] ?? '').slice(0, 120) : ''
    await update($, agents, list => upsert(list, { id: e.agentId, state, detail, endedAt: now }))
    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const list = await read($, agents)
    const now = await $.clock.now()
    const running = list.filter(a => a.state === 'en curso' || a.state === 'en espera').length
    const done = list.filter(a => a.state === 'terminado').length
    const failed = list.filter(a => a.state === 'error').length

    return (
      <Box flexDirection="column">
        <Text bold>{`${running} en curso · ${done} terminados · ${failed} con error`}</Text>
        {list.length === 0 && <Text dimColor>Ningún agente lanzado todavía.</Text>}
        {[...list].reverse().map(a => (
          <Box key={a.id} flexDirection="column" marginTop={1}>
            <Text color={a.state === 'error' ? 'red' : a.state === 'terminado' ? 'green' : 'yellow'}>
              {`${ICON[a.state]} ${a.state.toUpperCase()} · ${a.type}${a.model ? ` · ${a.model}` : ''} · ${ago((a.endedAt || now) - a.startedAt)}`}
            </Text>
            <Text>{a.task || '(sin descripción)'}</Text>
            {a.detail ? <Text dimColor>{a.detail}</Text> : null}
          </Box>
        ))}
      </Box>
    )
  })
}
