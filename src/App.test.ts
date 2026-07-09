import { describe, it, expect } from 'vitest'
import App from './App'

// The whole app is one class component. The domain logic (computeVulns, metricsFor,
// normalizeLine, resolveDay, removeLine, …) lives as methods that don't touch the React
// lifecycle, so we exercise them by instantiating the class directly. `flash`/`commit`
// are stubbed where a method would otherwise call setState on an unmounted component.

function makeApp(): any {
  const app: any = new (App as any)({})
  app.flash = () => {}
  return app
}

const H = (app: any, ranges: any) => app.hstate(ranges)

/** A resolved line (shape computeVulns expects: .hours + .tasks + .levels). */
function line(app: any, over: any = {}): any {
  return Object.assign(
    {
      id: 'l', name: 'Linje', group: 'g', opBound: false,
      levels: [{ lvl: 'OL', fag: '' }],
      hours: new Array(24).fill(1),
      tasks: [],
    },
    over,
  )
}

function tasks(defs: Record<string, boolean>): any {
  const m: any = {}
  Object.keys(defs).forEach((id) => (m[id] = { id, label: id, critical: defs[id] }))
  return m
}

describe('hstate', () => {
  it('builds a 24-hour array from ranges', () => {
    const app = makeApp()
    const a = H(app, [[8, 16, 1]])
    expect(a.length).toBe(24)
    expect(a[7]).toBe(0)
    expect(a[8]).toBe(1)
    expect(a[15]).toBe(1)
    expect(a[16]).toBe(0)
  })
  it('wraps ranges across midnight', () => {
    const app = makeApp()
    const a = H(app, [[22, 26, 2]])
    expect(a[22]).toBe(2)
    expect(a[23]).toBe(2)
    expect(a[0]).toBe(2)
    expect(a[1]).toBe(2)
  })
})

describe('labelRanges', () => {
  it('formats contiguous matching hours as ranges', () => {
    const app = makeApp()
    const hours = new Array(24).fill(1)
    hours[0] = 0
    hours[1] = 0
    expect(app.labelRanges(hours, (v: any) => v === 0)).toBe('0–2')
  })
  it('returns empty string when nothing matches', () => {
    const app = makeApp()
    expect(app.labelRanges(new Array(24).fill(1), (v: any) => v === 0)).toBe('')
  })
})

describe('normalizeLine', () => {
  it('maps legacy LiS2/LiS3 to LiS23 and dedups levels', () => {
    const app = makeApp()
    const nl = app.normalizeLine({ name: 'x', levels: [{ lvl: 'LiS2', fag: 'a' }, { lvl: 'LiS2', fag: 'a' }] }, ['Hverdag', 'Helg'])
    expect(nl.levels).toHaveLength(1)
    expect(nl.levels[0].lvl).toBe('LiS23')
  })
  it('creates per-day-type coverage / tasks / inDays', () => {
    const app = makeApp()
    const nl = app.normalizeLine({ name: 'x', levels: [{ lvl: 'OL' }], hours: new Array(24).fill(1), tasks: ['t'] }, ['Hverdag', 'Helg'])
    expect(nl.days.Hverdag).toHaveLength(24)
    expect(nl.days.Helg).toHaveLength(24)
    expect(nl.tasksByDay.Hverdag).toEqual(['t'])
    expect(nl.inDays.Hverdag).toBe(true)
    expect(nl.inDays.Helg).toBe(true)
  })
})

describe('resolveDay', () => {
  it('filters out lines not present on the day when split is on', () => {
    const app = makeApp()
    const lines = [{
      id: 'a', name: 'a', levels: [{ lvl: 'OL' }],
      days: { Hverdag: new Array(24).fill(1), Helg: new Array(24).fill(1) },
      tasksByDay: { Hverdag: ['t'], Helg: [] },
      inDays: { Hverdag: true, Helg: false },
    }]
    expect(app.resolveDay(lines, 'Helg', true)).toHaveLength(0)
    const hv = app.resolveDay(lines, 'Hverdag', true)
    expect(hv).toHaveLength(1)
    expect(hv[0].tasks).toEqual(['t'])
  })
  it('keeps all lines when split is off', () => {
    const app = makeApp()
    const lines = [{ id: 'a', name: 'a', levels: [{ lvl: 'OL' }], days: { Helg: new Array(24).fill(1) }, tasksByDay: { Helg: [] }, inDays: { Helg: false } }]
    expect(app.resolveDay(lines, 'Helg', false)).toHaveLength(1)
  })
})

describe('computeVulns — each rule surfaces the right vulnerability', () => {
  it('BELASTNING when one line carries ≥ max tasks', () => {
    const app = makeApp()
    const rc = app.defaultRuleConfig()
    const ids = ['t1', 't2', 't3', 't4', 't5']
    const v = app.computeVulns([line(app, { tasks: ids })], tasks({ t1: false, t2: false, t3: false, t4: false, t5: false }), {}, rc)
    expect(v.some((x: any) => x.tag === 'BELASTNING')).toBe(true)
  })

  it('KOMPETANSE when only LiS1 covers a critical task', () => {
    const app = makeApp()
    const rc = app.defaultRuleConfig()
    const l = line(app, { levels: [{ lvl: 'LiS1', fag: '' }], tasks: ['c1'] })
    const v = app.computeVulns([l], tasks({ c1: true }), {}, rc)
    expect(v.some((x: any) => x.tag === 'KOMPETANSE' && x.sev === 2)).toBe(true)
  })

  it('DEKNING when a critical task has an uncovered gap', () => {
    const app = makeApp()
    const rc = app.defaultRuleConfig()
    const hours = new Array(24).fill(1)
    hours[3] = 0
    hours[4] = 0
    const l = line(app, { tasks: ['c1'], hours })
    const v = app.computeVulns([l], tasks({ c1: true }), {}, rc)
    expect(v.some((x: any) => x.tag === 'DEKNING' && /uten dekning/.test(x.text))).toBe(true)
  })

  it('DEKNING when a critical task is covered only by home-call', () => {
    const app = makeApp()
    const rc = app.defaultRuleConfig()
    const hours = new Array(24).fill(1)
    hours[2] = 2
    const l = line(app, { tasks: ['c1'], hours })
    const v = app.computeVulns([l], tasks({ c1: true }), {}, rc)
    expect(v.some((x: any) => x.tag === 'DEKNING' && /hjemmevakt/.test(x.text))).toBe(true)
  })

  it('BACKUP when a critical task is held by exactly one line', () => {
    const app = makeApp()
    const rc = app.defaultRuleConfig()
    const l = line(app, { tasks: ['c1'] })
    const v = app.computeVulns([l], tasks({ c1: true }), {}, rc)
    expect(v.some((x: any) => x.tag === 'BACKUP')).toBe(true)
  })

  it('no BACKUP when a critical task has two holders', () => {
    const app = makeApp()
    const rc = app.defaultRuleConfig()
    const a = line(app, { id: 'a', name: 'A', tasks: ['c1'] })
    const b = line(app, { id: 'b', name: 'B', tasks: ['c1'] })
    const v = app.computeVulns([a, b], tasks({ c1: true }), {}, rc)
    expect(v.some((x: any) => x.tag === 'BACKUP')).toBe(false)
  })

  it('BEMANNING when doctors present drop below the minimum', () => {
    const app = makeApp()
    const rc = app.defaultRuleConfig()
    rc.minPresent.on = true
    rc.minPresent.min = 3
    const l = line(app, { tasks: [] }) // 1 doctor present all day < 3
    const v = app.computeVulns([l], {}, {}, rc)
    expect(v.some((x: any) => x.tag === 'BEMANNING')).toBe(true)
  })

  it('KRAV when a per-task "≥N present" requirement is unmet', () => {
    const app = makeApp()
    const rc = app.defaultRuleConfig()
    const l = line(app, { tasks: ['c1'] }) // 1 line covers, requirement is 2
    const v = app.computeVulns([l], tasks({ c1: false }), { c1: { min: 2 } }, rc)
    expect(v.some((x: any) => x.tag === 'KRAV')).toBe(true)
  })

  it('is sorted with high-severity vulnerabilities first', () => {
    const app = makeApp()
    const rc = app.defaultRuleConfig()
    const l = line(app, { levels: [{ lvl: 'LiS1', fag: '' }], tasks: ['c1'] })
    const v = app.computeVulns([l], tasks({ c1: true }), {}, rc)
    for (let i = 1; i < v.length; i++) expect(v[i - 1].sev).toBeGreaterThanOrEqual(v[i].sev)
  })
})

describe('metricsFor', () => {
  it('weights home-call hours 1:4 in the weekday on-call total', () => {
    const app = makeApp()
    app.state.activeDay = 'Hverdag'
    const scn = {
      lines: [{ id: 'x', name: 'Bakvakt', group: 'g', opBound: false, levels: [{ lvl: 'OL', fag: '' }],
        days: { Hverdag: app.hstate([[17, 24, 2], [0, 7, 2]]), Helg: new Array(24).fill(0) },
        tasksByDay: { Hverdag: [], Helg: [] }, inDays: { Hverdag: true, Helg: true } }],
      dayTypes: ['Hverdag', 'Helg'], splitDays: false,
      customTasks: [], taskRules: {}, taskOverrides: {}, ruleConfig: app.defaultRuleConfig(),
    }
    const m = app.metricsFor(scn, {})
    // On-call window 17–07 (14 h), all home-call → 14 * 0.25 = 3.5
    expect(m.vaktHverdag).toBeCloseTo(3.5, 5)
  })

  it('counts a solo critical-task holder as no-backup', () => {
    const app = makeApp()
    app.state.activeDay = 'Hverdag'
    const scn = {
      lines: [{ id: 'x', name: 'L', group: 'g', opBound: false, levels: [{ lvl: 'OL', fag: '' }],
        days: { Hverdag: new Array(24).fill(1) }, tasksByDay: { Hverdag: ['c1'] }, inDays: { Hverdag: true } }],
      dayTypes: ['Hverdag'], splitDays: false,
      customTasks: [{ id: 'c1', label: 'Kritisk', cat: 'Faglig / kritisk', critical: true }],
      taskRules: {}, taskOverrides: {}, ruleConfig: app.defaultRuleConfig(),
    }
    const m = app.metricsFor(scn, {})
    expect(m.noBackup).toBe(1)
  })
})

describe('removeLine — respects "egne vaktlag pr. dag" (regression)', () => {
  it('with split ON, removing on the active day only drops it from that day', () => {
    const app = makeApp()
    app.state.splitDays = true
    app.state.dayTypes = ['Hverdag', 'Helg']
    app.state.activeDay = 'Hverdag'
    app.state.lines = [{ id: 'a', name: 'A', levels: [{ lvl: 'OL' }], days: {}, tasksByDay: {}, inDays: { Hverdag: true, Helg: true } }]
    let captured: any
    app.commit = (p: any) => (captured = p)
    app.removeLine('a')
    const l = captured.lines.find((x: any) => x.id === 'a')
    expect(l).toBeTruthy()
    expect(l.inDays.Hverdag).toBe(false)
    expect(l.inDays.Helg).toBe(true)
  })

  it('with split ON, removing on the last remaining day deletes the whole line', () => {
    const app = makeApp()
    app.state.splitDays = true
    app.state.dayTypes = ['Hverdag']
    app.state.activeDay = 'Hverdag'
    app.state.lines = [{ id: 'a', name: 'A', levels: [{ lvl: 'OL' }], days: {}, tasksByDay: {}, inDays: { Hverdag: true } }]
    let captured: any
    app.commit = (p: any) => (captured = p)
    app.removeLine('a')
    expect(captured.lines.some((x: any) => x.id === 'a')).toBe(false)
  })

  it('with split OFF, removing deletes the whole line', () => {
    const app = makeApp()
    app.state.splitDays = false
    app.state.dayTypes = ['Hverdag', 'Helg']
    app.state.activeDay = 'Hverdag'
    app.state.lines = [{ id: 'a', name: 'A', levels: [{ lvl: 'OL' }], days: {}, tasksByDay: {}, inDays: { Hverdag: true, Helg: true } }, { id: 'b', name: 'B', levels: [{ lvl: 'OL' }], days: {}, tasksByDay: {}, inDays: { Hverdag: true, Helg: true } }]
    let captured: any
    app.commit = (p: any) => (captured = p)
    app.removeLine('a')
    expect(captured.lines.some((x: any) => x.id === 'a')).toBe(false)
    expect(captured.lines.some((x: any) => x.id === 'b')).toBe(true)
  })
})
