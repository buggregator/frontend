import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'
import type { XdebugSession, XdebugVar } from '../types'
import { useXdebugDebugger } from './use-xdebug-debugger'
import { XdebugApiError } from './use-xdebug-requests'

const v = (name: string, value: string, over: Partial<XdebugVar> = {}): XdebugVar =>
  ({ name, fullname: name, type: 'int', value, ...over })

const frames = [
  { level: 0, where: 'CartService->applyDiscount', file: 'file:///app/Cart.php', line: 43, vendor: false },
  { level: 1, where: 'CartService->total', file: 'file:///app/Cart.php', line: 34, vendor: false }
]

const makeApi = () => {
  let locals: XdebugVar[] = [v('$a', '1'), v('$b', '2')]
  return {
    setLocals: (list: XdebugVar[]) => { locals = list },
    getStack: vi.fn(async () => frames),
    getContexts: vi.fn(async () => [{ id: 0, name: 'Locals' }]),
    // A fresh list for every read, as from the server: the debugger adds children to it.
    getVariables: vi.fn(async (_id: string, { frame }: { frame: number }) => (frame === 0 ? structuredClone(locals) : [v('$cart', 'x')])),
    getProperty: vi.fn(async (_id: string, name: string, _f: unknown, page = 0) => ({
      ...v(name, ''), type: 'array', numchildren: 3, pagesize: 2,
      children: page === 0 ? [v(`${name}[0]`, '0'), v(`${name}[1]`, '1')] : [v(`${name}[2]`, '2')]
    })),
    getSource: vi.fn(async (_id: string, file: string, begin: number) => ({ file, begin, lines: [{ line: begin, text: '<?php' }] })),
    getBreakpoints: vi.fn(async () => [{ id: '1', type: 'line', state: 'enabled', file: 'file:///app/Cart.php', line: 43 }]),
    getAgentLog: vi.fn(async () => []),
    evaluate: vi.fn(async (_id: string, expression: string) => v(expression, '42'))
  }
}

const setup = (state: XdebugSession['state'] = 'break', allowEval = false) => {
  const api = makeApi()
  const session = ref<XdebugSession | null>({ id: '1', state, ide_connected: true, agent_calls: 0 })
  const scope = effectScope()
  const dbg = scope.run(() => useXdebugDebugger(api, session, ref(allowEval)))!
  return { api, session, dbg }
}

describe('useXdebugDebugger', () => {
  it('loads stack, frame 0 variables and source around the paused line', async () => {
    const { api, dbg } = setup()
    await flushPromises()

    expect(dbg.stack.value).toHaveLength(2)
    expect(dbg.variables.value.map((x) => x.name)).toEqual(['$a', '$b'])
    expect(api.getSource).toHaveBeenCalledWith('1', 'file:///app/Cart.php', 1, 103)
    expect(dbg.breakpoints.value).toHaveLength(1)
    expect(dbg.stale.value).toBe(false)
  })

  it('reads nothing while the script runs', async () => {
    const { api, dbg } = setup('running')
    await flushPromises()

    expect(api.getStack).not.toHaveBeenCalled()
    expect(dbg.stackState.value).toBe('idle')
    expect(api.getAgentLog).toHaveBeenCalledWith('1')
  })

  it('marks values stale on running and reloads with «changed» tags on the next pause', async () => {
    const { api, session, dbg } = setup()
    await flushPromises()

    session.value = { ...session.value!, state: 'running' }
    dbg.apply({ event: 'session.status', data: { id: '1', state: 'running' } })
    expect(dbg.stale.value).toBe(true)

    api.setLocals([v('$a', '5'), v('$b', '2')])
    session.value = { ...session.value!, state: 'break' }
    dbg.apply({ event: 'session.status', data: { id: '1', state: 'break', line: 44 } })
    await flushPromises()

    expect(dbg.stale.value).toBe(false)
    expect([...dbg.changed.value]).toEqual(['$a'])
  })

  it('does not mark «changed» when the pause moves into another function', async () => {
    const { api, session, dbg } = setup()
    await flushPromises()

    // Step into: a new frame on top, other locals under the same names.
    const inner = { level: 0, where: 'Discount->rate', file: 'file:///app/Discount.php', line: 12, vendor: false }
    api.getStack.mockResolvedValueOnce([inner, ...frames.map((f) => ({ ...f, level: f.level + 1 }))])
    api.setLocals([v('$a', '9'), v('$b', '2')])
    session.value = { ...session.value!, state: 'running' }
    dbg.apply({ event: 'session.status', data: { id: '1', state: 'running' } })
    session.value = { ...session.value!, state: 'break' }
    dbg.apply({ event: 'session.status', data: { id: '1', state: 'break', line: 12 } })
    await flushPromises()
    expect(dbg.changed.value.size).toBe(0)

    // Step out: back in the first function, compared with its own last values.
    api.setLocals([v('$a', '1'), v('$b', '3')])
    session.value = { ...session.value!, state: 'running' }
    dbg.apply({ event: 'session.status', data: { id: '1', state: 'running' } })
    session.value = { ...session.value!, state: 'break' }
    dbg.apply({ event: 'session.status', data: { id: '1', state: 'break', line: 44 } })
    await flushPromises()
    expect([...dbg.changed.value]).toEqual(['$b'])
  })

  // The server repeats `break` for every plain Xdebug reply (eval, a cold
  // read, the target lookup); re-reading on each one looped with watches.
  it('reloads only on a new pause, not on a repeated break at the same place', async () => {
    const { api, dbg } = setup('break', true)
    dbg.addWatch('$a')
    await flushPromises()
    const stackCalls = api.getStack.mock.calls.length
    const evalCalls = api.evaluate.mock.calls.length

    dbg.apply({ event: 'session.status', data: { id: '1', state: 'break', file: 'file:///app/Cart.php', line: 43 } })
    dbg.apply({ event: 'session.status', data: { id: '1', state: 'break', file: 'file:///app/Cart.php', line: 43, kind: 'http', target: 'GET /' } })
    await flushPromises()
    expect(api.getStack.mock.calls.length).toBe(stackCalls)
    expect(api.evaluate.mock.calls.length).toBe(evalCalls)
    expect(dbg.watches.value[0].state).toBe('ready')

    // A break somewhere else is a new pause even if `running` was missed.
    dbg.apply({ event: 'session.status', data: { id: '1', state: 'break', file: 'file:///app/Cart.php', line: 44 } })
    await flushPromises()
    expect(api.getStack.mock.calls.length).toBe(stackCalls + 1)
  })

  it('follows pause_seq when the server sends it', async () => {
    const { api, dbg } = setup()
    await flushPromises()
    const at = { id: '1', state: 'break' as const, file: 'file:///app/Cart.php', line: 43 }

    dbg.apply({ event: 'session.status', data: { ...at, pause_seq: 1 } })
    await flushPromises()
    const calls = api.getStack.mock.calls.length
    dbg.apply({ event: 'session.status', data: { ...at, pause_seq: 1, target: 'GET /' } })
    await flushPromises()
    expect(api.getStack.mock.calls.length).toBe(calls)

    // Same line, new pause (a breakpoint inside a loop).
    dbg.apply({ event: 'session.status', data: { ...at, pause_seq: 2 } })
    await flushPromises()
    expect(api.getStack.mock.calls.length).toBe(calls + 1)
  })

  // Eval runs code in the debugged process: never twice on one pause.
  it('evaluates watches once per session and pause when switching A → B → A', async () => {
    const { api, session, dbg } = setup('break', true)
    const a = { ...session.value!, paused_at: 't1' }
    const b: XdebugSession = { id: '2', state: 'break', ide_connected: true, agent_calls: 0, paused_at: 't2' }
    session.value = a
    dbg.addWatch('$a')
    await flushPromises()

    session.value = b
    await flushPromises()
    session.value = a
    await flushPromises()

    expect(api.evaluate.mock.calls.map(([sid]) => sid)).toEqual(['1', '2'])
    expect(dbg.watches.value[0]).toMatchObject({ state: 'ready', result: { value: '42' } })
  })

  it('does not evaluate again when another session changes state', async () => {
    const { api, dbg } = setup('break', true)
    dbg.addWatch('$a')
    await flushPromises()
    dbg.apply({ event: 'session.status', data: { id: '1', state: 'break', file: 'file:///app/Cart.php', line: 43, pause_seq: 4 } })
    dbg.apply({ event: 'session.status', data: { id: '2', state: 'running' } })
    dbg.apply({ event: 'session.status', data: { id: '2', state: 'break', file: 'file:///b.php', line: 1, pause_seq: 1 } })
    await flushPromises()

    expect(api.evaluate).toHaveBeenCalledTimes(1)
  })

  it('a frame click does not drop watch replies or the next frame source', async () => {
    const { api, dbg } = setup('break', true)
    let release: (v: XdebugVar) => void = () => {}
    api.evaluate.mockImplementationOnce(() => new Promise((r) => { release = r }))
    dbg.addWatch('$a')
    await flushPromises()

    const click = dbg.selectFrame(1)
    const ctx = dbg.selectContext(1)
    release(v('$a', '7'))
    await Promise.all([click, ctx])
    await flushPromises()

    expect(dbg.watches.value[0]).toMatchObject({ state: 'ready', result: { value: '7' } })
    expect(dbg.sourceState.value).toBe('ready')
    expect(dbg.source.value?.begin).toBe(1)
  })

  it('keeps «changed» tags when coming back to frame 0 in the same pause', async () => {
    const { api, session, dbg } = setup()
    await flushPromises()
    session.value = { ...session.value!, state: 'running' }
    dbg.apply({ event: 'session.status', data: { id: '1', state: 'running' } })
    api.setLocals([v('$a', '5'), v('$b', '2')])
    session.value = { ...session.value!, state: 'break' }
    dbg.apply({ event: 'session.status', data: { id: '1', state: 'break', line: 44 } })
    await flushPromises()

    await dbg.selectFrame(1)
    await dbg.selectFrame(0)

    expect([...dbg.changed.value]).toEqual(['$a'])
  })

  it('pages children once even on a double click', async () => {
    const { api, dbg } = setup()
    api.setLocals([v('$items', '', { type: 'array', numchildren: 3 })])
    await flushPromises()
    await dbg.expand('$items')

    await Promise.all([dbg.expand('$items', 1), dbg.expand('$items', 1)])

    expect(dbg.variables.value[0].children?.map((x) => x.name)).toEqual(['$items[0]', '$items[1]', '$items[2]'])
  })

  it('ignores frame and scope picks while the script runs', async () => {
    const { api, dbg } = setup('running')
    await flushPromises()
    await dbg.selectFrame(2)
    await dbg.selectContext(1)

    expect(api.getVariables).not.toHaveBeenCalled()
    expect(dbg.frame.value).toBe(0)
  })

  it('selecting another frame reloads its variables and source', async () => {
    const { api, dbg } = setup()
    await flushPromises()

    await dbg.selectFrame(1)

    expect(api.getVariables).toHaveBeenLastCalledWith('1', { frame: 1, context: 0 })
    expect(api.getSource).toHaveBeenLastCalledWith('1', 'file:///app/Cart.php', 1, 94)
    expect(dbg.variables.value.map((x) => x.name)).toEqual(['$cart'])
    expect(dbg.changed.value.size).toBe(0)
  })

  it('says when the source of a frame is not available', async () => {
    const { api, dbg } = setup()
    api.getSource.mockRejectedValueOnce(new XdebugApiError('no source', 422, 'xdebug_error'))
    await flushPromises()

    expect(dbg.sourceState.value).toBe('error')
    expect(dbg.sourceError.value).toMatch(/Source not available/)
  })

  it('expands a node and pages its children', async () => {
    const { api, dbg } = setup()
    api.setLocals([v('$items', '', { type: 'array', numchildren: 3 })])
    await flushPromises()

    await dbg.expand('$items')
    await dbg.expand('$items', 1)

    expect(dbg.variables.value[0].children?.map((x) => x.name)).toEqual(['$items[0]', '$items[1]', '$items[2]'])
  })

  it('keeps the agent log live and clears the «reading» row', async () => {
    const { dbg } = setup()
    await flushPromises()

    dbg.apply({ event: 'agent.call.started', data: { session_id: '1', tool: 'xdebug_stack', args: '', at: 'now' } })
    expect(dbg.inflight.value?.tool).toBe('xdebug_stack')

    const call = { seq: 1, session_id: '1', at: 'now', tool: 'xdebug_stack', args: '', ok: true, result_summary: '2 frames', duration_ms: 3 }
    dbg.apply({ event: 'agent.call', data: call })
    dbg.apply({ event: 'agent.call', data: call })

    expect(dbg.agentLog.value).toHaveLength(1)
    expect(dbg.inflight.value).toBeNull()
  })

  it('evaluates watches on each pause only when eval is on', async () => {
    const off = setup('break', false)
    off.dbg.addWatch('count($items)')
    await flushPromises()
    expect(off.api.evaluate).not.toHaveBeenCalled()

    const on = setup('break', true)
    on.dbg.addWatch('count($items)')
    await flushPromises()
    expect(on.dbg.watches.value[0]).toMatchObject({ state: 'ready', result: { value: '42' } })
  })
  it('re-reads the session breakpoints while paused and keeps the line Xdebug resolved', async () => {
    const { api, dbg } = setup()
    await flushPromises()
    api.getBreakpoints.mockResolvedValueOnce([{ id: 4 as unknown as string, type: 'line', state: 'unresolved', file: 'file:///app/Cart.php', line: 22 }])
    await dbg.reloadBreakpoints()
    expect(dbg.breakpoints.value[0]).toMatchObject({ id: 4, state: 'unresolved' })

    dbg.apply({ event: 'breakpoint.resolved', data: { session_id: '1', breakpoint_id: 4, line: 24 } })
    expect(dbg.breakpoints.value[0]).toMatchObject({ state: 'resolved', resolved_line: 24 })
    dbg.apply({ event: 'breakpoint.resolved', data: { session_id: '2', breakpoint_id: 4, line: 30 } })
    expect(dbg.breakpoints.value[0].resolved_line).toBe(24)
  })

  it('does not re-read breakpoints while the script runs', async () => {
    const { api, dbg } = setup('running')
    await flushPromises()
    await dbg.reloadBreakpoints()
    expect(api.getBreakpoints).not.toHaveBeenCalled()
  })
  it('re-reads the states of a running session driven here, last call wins', async () => {
    const { api, session, dbg } = setup('running')
    session.value = { ...session.value!, driver: 'here' }
    await flushPromises()
    let first!: (v: unknown) => void
    api.getBreakpoints
      .mockImplementationOnce(() => new Promise((res) => { first = res }) as never)
      .mockResolvedValueOnce([{ id: 2 as unknown as string, type: 'line', state: 'pending', file: 'file:///app/Cart.php', line: 22 }])
    const a = dbg.reloadBreakpoints()
    await dbg.reloadBreakpoints()
    first([{ id: 2, type: 'line', state: 'resolved' }])
    await a
    expect(dbg.breakpoints.value[0].state).toBe('pending')
  })

  describe('open rows', () => {
    const arr = (name: string, numchildren: number, children?: XdebugVar[]) =>
      v(name, '', { type: 'array', value: undefined, numchildren, pagesize: 2, children })

    // The server gives a variable with one level of children, as Xdebug does.
    const nested = async (qty = '1') => {
      const ctx = setup()
      const item = (value: string) => ({ ...arr('$items[0]', 1), numchildren: 1, pagesize: 2, children: [v('$items[0][qty]', value)] })
      const answer = (value: string) => {
        ctx.api.setLocals([v('$a', '1'), arr('$items', 1, [arr('$items[0]', 1)])])
        ctx.api.getProperty.mockImplementation(async () => item(value))
      }
      const step = async (line: number) => {
        ctx.session.value = { ...ctx.session.value!, state: 'running' }
        ctx.dbg.apply({ event: 'session.status', data: { id: '1', state: 'running' } })
        ctx.session.value = { ...ctx.session.value!, state: 'break' }
        ctx.dbg.apply({ event: 'session.status', data: { id: '1', state: 'break', line } })
        await flushPromises()
      }
      answer(qty)
      await flushPromises()
      ctx.dbg.toggleRow('$items')
      ctx.dbg.toggleRow('$items[0]')
      await flushPromises()
      const leaf = () => ctx.dbg.variables.value.find((x) => x.name === '$items')?.children?.[0].children?.[0]
      return { ...ctx, answer, step, leaf }
    }

    it('a nested open row stays open after a step, with its new values marked', async () => {
      const { answer, step, leaf, dbg } = await nested()
      expect(leaf()?.value).toBe('1')

      answer('2')
      await step(44)

      expect(dbg.openRows.value.has('$items[0]')).toBe(true)
      expect(leaf()?.value).toBe('2')
      expect([...dbg.changed.value]).toEqual(['$items[0][qty]'])
    })

    it('marks nothing inside a row opened a moment ago when nothing changed', async () => {
      const { step, leaf, dbg } = await nested()
      await step(44)

      expect(leaf()?.value).toBe('1')
      expect(dbg.changed.value.size).toBe(0)
    })

    it('swaps the variables only when the open rows are loaded, so no row blinks', async () => {
      const { api, answer, step, leaf } = await nested()
      answer('2')
      let release = () => {}
      api.getProperty.mockImplementationOnce(() => new Promise((r) => {
        release = () => r({ ...arr('$items[0]', 1), children: [v('$items[0][qty]', '2')] } as never)
      }))
      await step(44)
      expect(leaf()?.value).toBe('1')

      release()
      await flushPromises()
      expect(leaf()?.value).toBe('2')
    })

    it('opens the row again when the script comes back from another function', async () => {
      const { api, answer, step, leaf } = await nested()
      const inner = { level: 0, where: 'Discount->rate', file: 'file:///app/Discount.php', line: 12, vendor: false }
      api.getStack.mockResolvedValueOnce([inner, ...frames.map((f) => ({ ...f, level: f.level + 1 }))])
      api.setLocals([v('$rate', '9')])
      await step(12)
      expect(leaf()).toBeUndefined()

      answer('1')
      await step(44)
      expect(leaf()?.value).toBe('1')
    })

    it('shows the variables even when an open row cannot be read', async () => {
      const { api, step, dbg } = await nested()
      api.setLocals([v('$a', '7'), arr('$items', 1, [arr('$items[0]', 1)])])
      api.getProperty.mockRejectedValue(new XdebugApiError('gone', 404, 'not_found'))
      await step(44)

      expect(dbg.varsState.value).toBe('ready')
      expect(dbg.variables.value[0].value).toBe('7')
    })

    it('loads again the pages that were on screen', async () => {
      const { api, session, dbg } = setup()
      api.setLocals([arr('$items', 3)])
      await flushPromises()
      dbg.toggleRow('$items')
      await flushPromises()
      await dbg.expand('$items', 1)

      session.value = { ...session.value!, state: 'running' }
      dbg.apply({ event: 'session.status', data: { id: '1', state: 'running' } })
      session.value = { ...session.value!, state: 'break' }
      api.setLocals([arr('$items', 3)])
      dbg.apply({ event: 'session.status', data: { id: '1', state: 'break', line: 44 } })
      await flushPromises()

      expect(dbg.variables.value[0].children).toHaveLength(3)
      expect(dbg.changed.value.size).toBe(0)
    })

    // The script goes on while the open rows are read: the rest answers `not_paused`.
    const stepTooSoon = async ({ api, session, step, dbg }: Awaited<ReturnType<typeof nested>>) => {
      let fail = () => {}
      api.getProperty.mockImplementationOnce(() => new Promise((_, reject) => {
        fail = () => reject(new XdebugApiError('running', 409, 'not_paused'))
      }))
      await step(44)
      session.value = { ...session.value!, state: 'running' }
      dbg.apply({ event: 'session.status', data: { id: '1', state: 'running' } })
      fail()
      await flushPromises()
    }

    it('a step taken while the open rows load keeps the old rows, not half of the new ones', async () => {
      const ctx = await nested()
      ctx.answer('2')
      await stepTooSoon(ctx)

      expect(ctx.leaf()?.value).toBe('1')
    })

    it('marks the nested change at the pause after such a step', async () => {
      const ctx = await nested()
      await ctx.step(43)
      await stepTooSoon(ctx)
      ctx.answer('2')
      await ctx.step(45)

      expect(ctx.leaf()?.value).toBe('2')
      expect([...ctx.dbg.changed.value]).toEqual(['$items[0][qty]'])
    })

    it('marks the change in a row that was opened while another frame was shown', async () => {
      const { api, answer, step, leaf, dbg } = await nested()
      dbg.toggleRow('$items[0]')
      await step(44)
      api.getVariables.mockResolvedValueOnce([arr('$items', 1, [arr('$items[0]', 1)])])
      await dbg.selectFrame(1)
      dbg.toggleRow('$items[0]')
      await flushPromises()
      await dbg.selectFrame(0)
      expect(leaf()?.value).toBe('1')

      answer('2')
      await step(45)
      expect([...dbg.changed.value]).toEqual(['$items[0][qty]'])
    })

    it('a closed row stays closed and is not read', async () => {
      const { api, step, dbg } = await nested()
      dbg.toggleRow('$items[0]')
      api.getProperty.mockClear()
      await step(44)

      expect(dbg.openRows.value.has('$items[0]')).toBe(false)
      expect(api.getProperty).not.toHaveBeenCalled()
    })

    it('another session starts with every row closed', async () => {
      const { session, dbg } = await nested()
      session.value = { ...session.value!, id: '2' }
      await flushPromises()

      expect(dbg.openRows.value.size).toBe(0)
    })
  })
})
