import { Component, Fragment } from 'react'
import { css } from './css'
import type { ReportData } from './types'

/*
 * Vaktlag på huset — faithful port of the Claude Design prototype
 * (project/Vaktlag-oversikt.dc.html) to a real React app.
 *
 * The original DC-runtime component was a React class component under the hood;
 * the pure logic (constants, mutations, computeVulns, metricsFor, renderVals)
 * is ported here essentially verbatim. The `{{ }}` / sc-for / sc-if template is
 * reimplemented as JSX in render(), consuming the same value object that
 * renderVals() returns. Every generated inline-style string is passed through
 * css() so the visual output matches the prototype exactly.
 *
 * Types are intentionally loose (`any`) to keep the port mechanical and
 * low-risk; the data model can be tightened incrementally.
 */

type AnyObj = any

// The three design-time "tweaks" the prototype exposed via dc_set_props.
// Defaults match the declared defaults; kept as an object so they can later be
// surfaced as real view settings without touching the logic.
const TWEAKS = { visKpi: true, kompakteRader: false, visForklaring: true }

export default class App extends Component<Record<string, never>, AnyObj> {
  dragged: AnyObj = null
  _t: ReturnType<typeof setTimeout> | null = null
  _persistWarned = false
  fileInput: AnyObj = null
  past: AnyObj[] = []
  future: AnyObj[] = []
  tweaks = TWEAKS

  LEVELS: AnyObj = {
    OL:    { label: 'OL',     full: 'Overlege', bg: '#14564a', fg: '#ffffff', rank: 8 },
    LiS23: { label: 'LiS2/3', full: 'LiS 2/3',  bg: '#2f8a6b', fg: '#ffffff', rank: 7 },
    LiS1:  { label: 'LiS1',   full: 'LiS 1',    bg: '#c9d8cf', fg: '#1d3a30', rank: 1 },
    SPL:   { label: 'Spl',    full: 'Sykepleier', bg: '#8a5a9c', fg: '#ffffff', rank: 0 },
    AKS:   { label: 'AKS',    full: 'Avansert klinisk sykepleier', bg: '#3b6ea5', fg: '#ffffff', rank: 0 },
    HSEK:  { label: 'Hels.sekr', full: 'Helsesekretær', bg: '#b07a2e', fg: '#ffffff', rank: 0 },
    HFA:   { label: 'Helsefag', full: 'Helsefagarbeider', bg: '#a0466f', fg: '#ffffff', rank: 0 },
    ANNET: { label: 'Annet',  full: 'Egendefinert erfaring', bg: '#6a7883', fg: '#ffffff', rank: 0 },
  }
  LEVEL_ORDER = ['OL', 'LiS23', 'LiS1', 'SPL', 'AKS', 'HSEK', 'HFA', 'ANNET']
  DOCTOR_SET: AnyObj = { OL: 1, LiS23: 1, LiS1: 1 }
  isLege(line: AnyObj) { return line.levels.some((l: AnyObj) => this.DOCTOR_SET[l.lvl]) }
  GROUP_COLORS = ['#2f8a6b', '#3b6ea5', '#8a5a9c', '#b07a2e', '#a0466f', '#4a8a8a', '#6a7b3a', '#9c5a3b']
  CATS = ['Mottak & innkomst', 'Koordinering', 'Rom & enheter', 'Supervisjon & utdanning', 'Faglig / kritisk']

  TASKS: AnyObj[] = [
    { id: 'innkomst', label: 'Innkomstjournal (legedel)', cat: 'Mottak & innkomst', critical: true, desc: 'Opptak av sykehistorie, undersøkelse og journalføring ved innleggelse.' },
    { id: 'sortering', label: 'Initial sortering / omtriagering', cat: 'Mottak & innkomst', critical: true, desc: 'Første vurdering av pasientstrøm og fortløpende re-vurdering av hastegrad.' },
    { id: 'triage', label: 'Hastegradsvurdering / triagestøtte', cat: 'Mottak & innkomst', critical: false, desc: 'Støtte til triagering etter gjeldende verktøy (f.eks. RETTS/SATS).' },
    { id: 'legerespons', label: 'Legerespons front', cat: 'Mottak & innkomst', critical: false, desc: 'Rask legevurdering i front av mottaket for tidlig avklaring.' },
    { id: 'koord', label: 'Ansvarlig / koordinerende lege', cat: 'Koordinering', critical: true, desc: 'Overordnet ansvar for flyt, ressursbruk og prioritering i akuttsenteret.' },
    { id: 'nattleder', label: 'Operativ leder natt (21–08)', cat: 'Koordinering', critical: true, desc: 'Ledelsesfunksjon på natt: fordeler oppgaver og eskalerer ved behov.' },
    { id: 'prioritet', label: 'Prioritering ved høyt trykk', cat: 'Koordinering', critical: false, desc: 'Beslutte rekkefølge og ressursallokering ved samtidighetskonflikter.' },
    { id: 'oppgavefordeling', label: 'Oppgavefordeling', cat: 'Koordinering', critical: false, desc: 'Fordele innkomne pasienter og arbeidsoppgaver på tilgjengelig personell.' },
    { id: 'ft1', label: 'Fast track-rom 1 (10–18)', cat: 'Rom & enheter', critical: false, desc: 'Definerte problemstillinger med raskt forløp; eget rom med dedikert personell.' },
    { id: 'ft2', label: 'Fast track-rom 2 (10–18)', cat: 'Rom & enheter', critical: false, desc: 'Definerte problemstillinger med raskt forløp; eget rom med dedikert personell.' },
    { id: 'skadestue', label: 'Skadestue (11–21)', cat: 'Rom & enheter', critical: false, desc: 'Vurdering og behandling av småskader; sutur, gips, enkel frakturbehandling.' },
    { id: 'akutt24', label: 'Akutt24 visitt / utskrivelse', cat: 'Rom & enheter', critical: false, desc: 'Visittgang og utskrivelser på korttidsposten Akutt24.' },
    { id: 'avklaring', label: 'Avklaringsvisitt', cat: 'Rom & enheter', critical: false, desc: 'Avklaring av innlagte pasienter med uavklart videre forløp.' },
    { id: 'supskade', label: 'Supervisjon skadestue', cat: 'Supervisjon & utdanning', critical: false, desc: 'Veiledning og godkjenning av vurderinger gjort på skadestuen.' },
    { id: 'suplis', label: 'Supervisjon LIS / utdanningsfunksjon', cat: 'Supervisjon & utdanning', critical: false, desc: 'Klinisk veiledning av LiS; strukturert utdanningsansvar på vakt.' },
    { id: 'mmedisin', label: 'Morgenmøte medisin', cat: 'Supervisjon & utdanning', critical: false, desc: 'Rapport og overlevering fra vakt til dagteam, medisin.' },
    { id: 'mkirurgi', label: 'Morgenmøte kirurgi', cat: 'Supervisjon & utdanning', critical: false, desc: 'Rapport og overlevering fra vakt til dagteam, kirurgi.' },
    { id: 'ustabil', label: 'Håndtering ustabile pasienter', cat: 'Faglig / kritisk', critical: true, desc: 'Umiddelbar vurdering og stabilisering av fysiologisk ustabile pasienter.' },
    { id: 'uklar', label: 'Forløp med uklar fagtilhørighet', cat: 'Faglig / kritisk', critical: false, desc: 'Ansvar for pasienter som ikke åpenbart tilhører ett fagområde.' },
    { id: 'slag', label: 'Slagvurdering (slagvakt)', cat: 'Faglig / kritisk', critical: true, desc: 'Akutt vurdering ved mistenkt hjerneslag, inkl. trombolysebeslutning.' },
    { id: 'kirurgvurd', label: 'Kirurgisk vurdering (pre-op)', cat: 'Faglig / kritisk', critical: true, desc: 'Vurdering av akutt operasjonsbehov og preoperativ optimalisering.' },
    { id: 'cbrne', label: 'CBRNE-fagansvar', cat: 'Faglig / kritisk', critical: false, desc: 'Fagansvar ved kjemiske, biologiske, radioaktive og nukleære hendelser.' },
    { id: 'henvisende', label: 'Kontaktpunkt henvisende leger', cat: 'Faglig / kritisk', critical: false, desc: 'Telefonisk konferering med fastleger og legevakt om innleggelser.' },
    { id: 'dvt', label: 'DVT-vurdering', cat: 'Faglig / kritisk', critical: false, desc: 'Utredning av mistenkt dyp venetrombose, ofte egnet for fast track.' },
  ]

  hstate(ranges: AnyObj[]) { const a = new Array(24).fill(0); ranges.forEach(([s, e, st]: AnyObj) => { for (let h = s; h < e; h++) a[((h % 24) + 24) % 24] = st }); return a }
  DEFAULT_GROUPS() { return ['Tverrfaglig / AMM', 'Indremedisin', 'Nevrologi', 'Kirurgi', 'Ortopedi', 'Medisinske bakvakter'] }
  defaultRuleConfig() { return { belastning: { on: true, max: 5 }, minPresent: { on: false, min: 3 }, kompetanse: { on: true }, backup: { on: true }, dekning: { on: true } } }

  defaultLines(): AnyObj[] {
    const H = (r: AnyObj) => this.hstate(r)
    return [
      { id: 'l1', group: 'Tverrfaglig / AMM', name: 'Tverrfaglig – Mottak', opBound: false, levels: [{ lvl: 'LiS1', fag: 'Tverrfaglig' }], hours: H([[0, 24, 1]]), tasks: ['innkomst', 'triage'] },
      { id: 'l10', group: 'Tverrfaglig / AMM', name: 'AMM – Mottak', opBound: false, levels: [{ lvl: 'OL', fag: 'AMM' }, { lvl: 'LiS23', fag: 'AMM' }], hours: H([[8, 20, 1]]), tasks: ['koord', 'sortering', 'ft1'] },
      { id: 'l2', group: 'Indremedisin', name: 'Medisin – Mottak', opBound: false, levels: [{ lvl: 'LiS23', fag: 'Indremedisin' }], hours: H([[0, 24, 1]]), tasks: ['innkomst', 'avklaring'] },
      { id: 'l3', group: 'Indremedisin', name: 'Medisin – Akutt24', opBound: false, levels: [{ lvl: 'OL', fag: 'Indremedisin' }, { lvl: 'LiS23', fag: 'Indremedisin' }], hours: H([[8, 17, 1]]), tasks: ['akutt24'] },
      { id: 'b6', group: 'Indremedisin', name: 'Avklaringen', opBound: false, levels: [{ lvl: 'OL', fag: 'Indremedisin' }], hours: H([[16, 21, 1]]), tasks: ['avklaring'] },
      { id: 'l4', group: 'Nevrologi', name: 'Nevrologi – Mottak suppl.', opBound: false, levels: [{ lvl: 'LiS23', fag: 'Nevrologi' }], hours: H([[10, 17, 1]]), tasks: ['slag'] },
      { id: 'l5', group: 'Kirurgi', name: 'Kirurgi – Mottak', opBound: true, levels: [{ lvl: 'LiS23', fag: 'Gastrokirurgi' }], hours: H([[0, 24, 1]]), tasks: ['kirurgvurd', 'innkomst'] },
      { id: 'l6', group: 'Kirurgi', name: 'Kirurgi – LiS3', opBound: true, levels: [{ lvl: 'LiS23', fag: 'Gastrokirurgi' }], hours: H([[8, 16, 1]]), tasks: [] },
      { id: 'b7', group: 'Kirurgi', name: 'SKB', opBound: false, levels: [{ lvl: 'OL', fag: 'Bløtdelskirurgi' }], hours: H([[16, 23, 2]]), tasks: [] },
      { id: 'l7', group: 'Ortopedi', name: 'Ortopedi – Mottak', opBound: true, levels: [{ lvl: 'LiS23', fag: 'Ortopedi' }], hours: H([[0, 24, 1]]), tasks: ['innkomst'] },
      { id: 'l8', group: 'Ortopedi', name: 'Ortopedi – Skadepoliklinikk', opBound: false, levels: [{ lvl: 'OL', fag: 'Ortopedi' }], hours: H([[16, 21, 1]]), tasks: ['skadestue', 'supskade'] },
      { id: 'l9', group: 'Ortopedi', name: 'Ortopedi – Skade LiS1', opBound: false, levels: [{ lvl: 'LiS1', fag: 'Ortopedi' }], hours: H([[8, 17, 1]]), tasks: ['skadestue'] },
      { id: 'b1', group: 'Medisinske bakvakter', name: 'Hjerte', opBound: false, levels: [{ lvl: 'OL', fag: 'Kardiologi' }], hours: H([[7, 19, 1], [19, 24, 2], [0, 7, 2]]), tasks: [] },
      { id: 'b2', group: 'Medisinske bakvakter', name: 'Nyre', opBound: false, levels: [{ lvl: 'OL', fag: 'Nefrologi' }], hours: H([[8, 19, 1], [19, 24, 2], [0, 8, 2]]), tasks: [] },
      { id: 'b3', group: 'Medisinske bakvakter', name: 'Infeksjon', opBound: false, levels: [{ lvl: 'OL', fag: 'Infeksjon' }], hours: H([[8, 19, 1], [19, 24, 2], [0, 8, 2]]), tasks: [] },
      { id: 'b4', group: 'Medisinske bakvakter', name: 'Lunge', opBound: false, levels: [{ lvl: 'OL', fag: 'Lunge' }], hours: H([[8, 19, 1], [19, 24, 2], [0, 8, 2]]), tasks: [] },
      { id: 'b5', group: 'Medisinske bakvakter', name: 'Gastro', opBound: false, levels: [{ lvl: 'OL', fag: 'Gastromedisin' }], hours: H([[8, 19, 1], [19, 24, 2], [0, 8, 2]]), tasks: [] },
    ]
  }

  normalizeLine(l: AnyObj, dayTypes?: AnyObj) {
    const nl: AnyObj = Object.assign({}, l)
    const dts = dayTypes || (this.state && this.state.dayTypes) || ['Hverdag', 'Helg']
    if (!nl.group) nl.group = nl.grp === 'bakvakt' ? 'Medisinske bakvakter' : 'Akuttsenteret'
    if (Array.isArray(nl.hours) && typeof nl.hours[0] === 'boolean') { const st = nl.kind === 'bakvakt' ? 2 : 1; nl.hours = nl.hours.map((v: AnyObj) => v ? st : 0) }
    const seen: AnyObj = {}; const lv: AnyObj[] = []
    ;(nl.levels || []).forEach((x: AnyObj) => { let k = x.lvl; if (k === 'LiS2' || k === 'LiS3') k = 'LiS23'; if (!this.LEVELS[k]) k = 'LiS1'; const key = k + '|' + (x.fag || ''); if (!seen[key]) { seen[key] = 1; lv.push({ lvl: k, fag: x.fag || '' }) } })
    nl.levels = lv.length ? lv : [{ lvl: 'LiS1', fag: '' }]
    if (!nl.days || typeof nl.days !== 'object') {
      const base = (Array.isArray(nl.hours) && nl.hours.length === 24) ? nl.hours.slice() : new Array(24).fill(0)
      nl.days = {}; dts.forEach((dt: AnyObj) => nl.days[dt] = base.slice())
    } else {
      const fb = nl.days[dts[0]] || nl.days['Hverdag'] || new Array(24).fill(0)
      dts.forEach((dt: AnyObj) => { if (!Array.isArray(nl.days[dt]) || nl.days[dt].length !== 24) nl.days[dt] = fb.slice() })
    }
    if (!nl.tasksByDay || typeof nl.tasksByDay !== 'object') {
      const base = Array.isArray(nl.tasks) ? nl.tasks.slice() : []
      nl.tasksByDay = {}; dts.forEach((dt: AnyObj) => nl.tasksByDay[dt] = base.slice())
    } else {
      const fbT = nl.tasksByDay[dts[0]] || nl.tasksByDay['Hverdag'] || []
      dts.forEach((dt: AnyObj) => { if (!Array.isArray(nl.tasksByDay[dt])) nl.tasksByDay[dt] = fbT.slice() })
    }
    if (!nl.inDays || typeof nl.inDays !== 'object') { nl.inDays = {}; dts.forEach((dt: AnyObj) => nl.inDays[dt] = true) }
    else { dts.forEach((dt: AnyObj) => { if (typeof nl.inDays[dt] !== 'boolean') nl.inDays[dt] = true }) }
    delete nl.hours; delete nl.tasks; delete nl.grp; delete nl.kind
    return nl
  }
  normalizeAll(lines: AnyObj, dayTypes?: AnyObj) { return (lines || []).map((l: AnyObj) => this.normalizeLine(l, dayTypes)) }
  resolveDay(lines: AnyObj, day: AnyObj, split: AnyObj) { const arr = (lines || []).map((l: AnyObj) => Object.assign({}, l, { hours: (l.days && Array.isArray(l.days[day])) ? l.days[day] : new Array(24).fill(0), tasks: (l.tasksByDay && Array.isArray(l.tasksByDay[day])) ? l.tasksByDay[day] : [] })); return split ? arr.filter((l: AnyObj) => !l.inDays || l.inDays[day] !== false) : arr }
  groupsFromLines(lines: AnyObj, base?: AnyObj) { const set = (base || this.DEFAULT_GROUPS()).slice(); lines.forEach((l: AnyObj) => { if (l.group && set.indexOf(l.group) === -1) set.push(l.group) }); return set }

  state: AnyObj = {
    view: 'tavle', groupBy: 'gruppe', compFilter: 'alle', tlMode: 'linjer',
    compactLines: false,
    search: '', nameInput: '', selName: '', libOpen: true, vulnOpen: true,
    dayTypes: ['Hverdag', 'Helg'], activeDay: 'Hverdag', splitDays: false,
    categories: this.CATS.slice(),
    lines: this.normalizeAll(this.defaultLines(), ['Hverdag', 'Helg']), groups: this.DEFAULT_GROUPS(), customTasks: [], taskRules: {}, taskOverrides: {},
    customLabel: '', customCrit: false, customCat: 'Faglig / kritisk',
    cmpA: '', cmpB: '', toast: '', ruleConfig: this.defaultRuleConfig(), scenarios: {},
    modal: null, printing: false,
  }
  KEY = 'vaktlag_scenarios_v3'

  componentDidMount() {
    try {
      const raw = localStorage.getItem(this.KEY)
      if (raw) {
        const d = JSON.parse(raw)
        const next: AnyObj = {}
        if (d.scenarios) next.scenarios = d.scenarios
        if (d.last && d.last.lines) {
          next.dayTypes = (d.last.dayTypes && d.last.dayTypes.length) ? d.last.dayTypes : ['Hverdag', 'Helg']
          next.activeDay = (d.last.activeDay && next.dayTypes.includes(d.last.activeDay)) ? d.last.activeDay : next.dayTypes[0]
          next.splitDays = !!d.last.splitDays
          next.categories = (d.last.categories && d.last.categories.length) ? d.last.categories : this.CATS.slice()
          next.lines = this.normalizeAll(d.last.lines, next.dayTypes)
          next.groups = d.last.groups && d.last.groups.length ? d.last.groups : this.groupsFromLines(next.lines)
          next.customTasks = d.last.customTasks || []
          next.taskRules = d.last.taskRules || {}
          next.taskOverrides = d.last.taskOverrides || {}
          next.ruleConfig = d.last.ruleConfig || this.defaultRuleConfig()
          next.nameInput = d.last.nameInput || ''
        }
        if (Object.keys(next).length) this.setState(next)
      }
    } catch (e) {
      // Don't silently drop the user's work on a corrupt/incompatible blob: keep a
      // timestamped backup they (or we) can recover from, and tell them what happened.
      try { const raw = localStorage.getItem(this.KEY); if (raw) localStorage.setItem('vaktlag_backup_' + Date.now(), raw) } catch (x) { /* ignore */ }
      this.flash('Kunne ikke lese lagret arbeid — en sikkerhetskopi er beholdt. Standardoppsettet er lastet.')
    }
  }
  persist(over?: AnyObj) {
    try {
      const s = Object.assign({}, this.state, over || {})
      localStorage.setItem(this.KEY, JSON.stringify({ scenarios: s.scenarios, last: { lines: s.lines, groups: s.groups, customTasks: s.customTasks, taskRules: s.taskRules, taskOverrides: s.taskOverrides, ruleConfig: s.ruleConfig, dayTypes: s.dayTypes, activeDay: s.activeDay, splitDays: s.splitDays, categories: s.categories, nameInput: s.nameInput } }))
      this._persistWarned = false
    } catch (e) {
      // Surface once (e.g. storage full / disabled) instead of losing writes silently.
      if (!this._persistWarned) { this._persistWarned = true; this.flash('Klarte ikke å lagre lokalt — eksporter arbeidet til fil for å ta vare på det.') }
    }
  }
  set(patch: AnyObj) { this.setState(patch, () => this.persist()) }
  clone(x: AnyObj) { return JSON.parse(JSON.stringify(x)) }
  snapshot() { return { lines: this.clone(this.state.lines), groups: this.clone(this.state.groups), customTasks: this.clone(this.state.customTasks), taskRules: this.clone(this.state.taskRules), taskOverrides: this.clone(this.state.taskOverrides), ruleConfig: this.clone(this.state.ruleConfig), dayTypes: this.clone(this.state.dayTypes), activeDay: this.state.activeDay, splitDays: this.state.splitDays, categories: this.clone(this.state.categories) } }
  commit(patch: AnyObj) { this.past.push(this.snapshot()); if (this.past.length > 60) this.past.shift(); this.future = []; this.setState(patch, () => this.persist()) }
  flash(msg: AnyObj) { this.setState({ toast: msg }); if (this._t) clearTimeout(this._t); this._t = setTimeout(() => this.setState({ toast: '' }), 1800) }
  undo() { if (!this.past.length) { this.flash('Ingenting å angre'); return } this.future.push(this.snapshot()); const s = this.past.pop(); this.setState(s, () => this.persist()); this.flash('Angret') }
  redo() { if (!this.future.length) { this.flash('Ingenting å gjenta'); return } this.past.push(this.snapshot()); const s = this.future.pop(); this.setState(s, () => this.persist()); this.flash('Gjentatt') }

  effectiveTasks(custom: AnyObj, overrides: AnyObj) { const ov = overrides || {}; return this.TASKS.map((t: AnyObj) => Object.assign({}, t, ov[t.id] || {})).concat((custom || []).map((t: AnyObj) => Object.assign({}, t, ov[t.id] || {}))).filter((t: AnyObj) => !t.hidden) }
  taskMapFrom(custom: AnyObj, overrides: AnyObj) { const m: AnyObj = {}; this.effectiveTasks(custom, overrides).forEach((t: AnyObj) => m[t.id] = t); return m }
  taskMap() { return this.taskMapFrom(this.state.customTasks, this.state.taskOverrides) }
  editTask(id: AnyObj, patch: AnyObj, structural?: AnyObj) {
    const isCustom = this.state.customTasks.some((t: AnyObj) => t.id === id)
    let up: AnyObj
    if (isCustom) { const customTasks = this.clone(this.state.customTasks); Object.assign(customTasks.find((t: AnyObj) => t.id === id), patch); up = { customTasks } }
    else { const taskOverrides = this.clone(this.state.taskOverrides); taskOverrides[id] = Object.assign({}, taskOverrides[id] || {}, patch); up = { taskOverrides } }
    if (structural) this.commit(up); else this.set(up)
  }
  deleteTask(id: AnyObj) {
    const lines = this.clone(this.state.lines).map((l: AnyObj) => { if (l.tasksByDay) Object.keys(l.tasksByDay).forEach(dt => { l.tasksByDay[dt] = l.tasksByDay[dt].filter((t: AnyObj) => t !== id) }); if (Array.isArray(l.tasks)) l.tasks = l.tasks.filter((t: AnyObj) => t !== id); return l })
    if (this.state.customTasks.some((t: AnyObj) => t.id === id)) this.commit({ lines, customTasks: this.state.customTasks.filter((t: AnyObj) => t.id !== id) })
    else { const taskOverrides = this.clone(this.state.taskOverrides); taskOverrides[id] = Object.assign({}, taskOverrides[id] || {}, { hidden: true }); this.commit({ lines, taskOverrides }) }
    this.flash('Oppgave fjernet')
  }
  restoreHidden() { const taskOverrides = this.clone(this.state.taskOverrides); Object.keys(taskOverrides).forEach(k => { if (taskOverrides[k].hidden) delete taskOverrides[k].hidden }); this.commit({ taskOverrides }); this.flash('Skjulte oppgaver gjenopprettet') }
  maxLevel(line: AnyObj) { let best: AnyObj = null; line.levels.forEach((l: AnyObj) => { const L = this.LEVELS[l.lvl]; if (L && (!best || L.rank > best.rank)) best = L }); return best || this.LEVELS.LiS1 }
  maxKey(line: AnyObj) { let best = line.levels[0] ? line.levels[0].lvl : 'LiS1', br = -1; line.levels.forEach((l: AnyObj) => { const L = this.LEVELS[l.lvl]; if (L && L.rank > br) { br = L.rank; best = l.lvl } }); return best }
  hasLevel(line: AnyObj, key: AnyObj) { if (key === 'ANDRE') return line.levels.some((l: AnyObj) => !this.DOCTOR_SET[l.lvl]); return line.levels.some((l: AnyObj) => l.lvl === key) }
  groupColor(name: AnyObj) { const i = this.state.groups.indexOf(name); return this.GROUP_COLORS[(i < 0 ? 0 : i) % this.GROUP_COLORS.length] }

  setActiveDay(dt: AnyObj) { this.set({ activeDay: dt }) }
  toggleSplit() {
    const on = !this.state.splitDays
    this.commit({ splitDays: on })
    this.flash(on ? 'Egne vaktlag pr. dagtype: PÅ — velg dager på hvert kort' : 'Felles vaktlag for alle dagtyper')
  }
  toggleLineDay(lineId: AnyObj, dt: AnyObj) {
    const lines = this.clone(this.state.lines)
    const l = lines.find((x: AnyObj) => x.id === lineId)
    if (!l) return
    if (!l.inDays) { l.inDays = {}; this.state.dayTypes.forEach((d: AnyObj) => l.inDays[d] = true) }
    const activeCount = this.state.dayTypes.filter((d: AnyObj) => l.inDays[d] !== false).length
    if (l.inDays[dt] !== false && activeCount <= 1) { this.flash('Linjen må finnes på minst én dagtype'); return }
    l.inDays[dt] = l.inDays[dt] === false
    this.commit({ lines })
  }
  // ---- In-app modal (replaces blocking window.prompt / window.confirm) ----
  openPrompt(opts: AnyObj) { this.setState({ modal: Object.assign({ kind: 'prompt', value: '' }, opts) }) }
  openConfirm(opts: AnyObj) { this.setState({ modal: Object.assign({ kind: 'confirm' }, opts) }) }
  closeModal() { this.setState({ modal: null }) }
  onModalInput(val: AnyObj) { const m = this.state.modal; if (m) this.setState({ modal: Object.assign({}, m, { value: val }) }) }
  submitModal() { const m = this.state.modal; if (!m) return; const cb = m.onOk; const val = m.value; this.setState({ modal: null }, () => { if (cb) cb(val) }) }

  renameDayType(dt: AnyObj) {
    this.openPrompt({ title: 'Endre navn på dagtype', label: 'Nytt navn for «' + dt + '»', value: dt, onOk: (raw: AnyObj) => {
      const name = (raw || '').trim()
      if (!name || name === dt) return
      if (this.state.dayTypes.includes(name)) { this.flash('Dagtypen «' + name + '» finnes allerede'); return }
      const dayTypes = this.state.dayTypes.map((d: AnyObj) => d === dt ? name : d)
      const lines = this.clone(this.state.lines)
      lines.forEach((l: AnyObj) => {
        if (l.days && l.days[dt]) { l.days[name] = l.days[dt]; delete l.days[dt] }
        if (l.tasksByDay && l.tasksByDay[dt]) { l.tasksByDay[name] = l.tasksByDay[dt]; delete l.tasksByDay[dt] }
        if (l.inDays && dt in l.inDays) { l.inDays[name] = l.inDays[dt]; delete l.inDays[dt] }
      })
      const activeDay = this.state.activeDay === dt ? name : this.state.activeDay
      this.commit({ dayTypes, lines, activeDay })
      this.flash('«' + dt + '» heter nå «' + name + '»')
    } })
  }
  addDayType() {
    this.openPrompt({ title: 'Ny dagtype', label: 'Navn (f.eks. «Helligdag», «Sommer»)', value: '', placeholder: 'Navn på dagtype', onOk: (raw: AnyObj) => {
      const name = (raw || '').trim()
      if (!name) return
      if (this.state.dayTypes.includes(name)) { this.flash('Dagtypen finnes allerede'); return }
      const src = this.state.activeDay
      const dayTypes = this.state.dayTypes.concat([name])
      const lines = this.clone(this.state.lines)
      lines.forEach((l: AnyObj) => { if (!l.days) l.days = {}; const base = l.days[src] || l.days[this.state.dayTypes[0]] || new Array(24).fill(0); l.days[name] = base.slice(); if (!l.tasksByDay) l.tasksByDay = {}; const baseT = l.tasksByDay[src] || l.tasksByDay[this.state.dayTypes[0]] || []; l.tasksByDay[name] = baseT.slice(); if (!l.inDays) { l.inDays = {}; this.state.dayTypes.forEach((d: AnyObj) => l.inDays[d] = true) } l.inDays[name] = l.inDays[src] !== false })
      this.commit({ dayTypes, lines, activeDay: name })
      this.flash('La til «' + name + '» (kopiert fra ' + src + ')')
    } })
  }
  removeDayType(dt: AnyObj) {
    if (this.state.dayTypes.length <= 1) return
    this.openConfirm({ title: 'Fjerne dagtype?', message: 'Fjerne dagtypen «' + dt + '»? Bemanningen for denne dagtypen slettes.', okLabel: 'Fjern', danger: true, onOk: () => {
      const dayTypes = this.state.dayTypes.filter((d: AnyObj) => d !== dt)
      const lines = this.clone(this.state.lines)
      lines.forEach((l: AnyObj) => { if (l.days) delete l.days[dt]; if (l.tasksByDay) delete l.tasksByDay[dt]; if (l.inDays) delete l.inDays[dt] })
      const activeDay = this.state.activeDay === dt ? dayTypes[0] : this.state.activeDay
      this.commit({ dayTypes, lines, activeDay })
      this.flash('Fjernet «' + dt + '»')
    } })
  }

  dayTasks(l: AnyObj) { const d = this.state.activeDay; if (!l.tasksByDay) l.tasksByDay = {}; if (!Array.isArray(l.tasksByDay[d])) l.tasksByDay[d] = []; return l.tasksByDay[d] }
  assign(lineId: AnyObj, taskId: AnyObj) { const lines = this.clone(this.state.lines); const l = lines.find((x: AnyObj) => x.id === lineId); if (l) { const t = this.dayTasks(l); if (!t.includes(taskId)) t.push(taskId) } this.commit({ lines }) }
  moveTask(taskId: AnyObj, fromId: AnyObj, toId: AnyObj) { if (fromId === toId) return; const lines = this.clone(this.state.lines); const from = lines.find((x: AnyObj) => x.id === fromId); const to = lines.find((x: AnyObj) => x.id === toId); const d = this.state.activeDay; if (from) { const ft = this.dayTasks(from); from.tasksByDay[d] = ft.filter((t: AnyObj) => t !== taskId) } if (to) { const tt = this.dayTasks(to); if (!tt.includes(taskId)) tt.push(taskId) } this.commit({ lines }) }
  removeTask(lineId: AnyObj, taskId: AnyObj) { const lines = this.clone(this.state.lines); const l = lines.find((x: AnyObj) => x.id === lineId); const d = this.state.activeDay; if (l) { const t = this.dayTasks(l); l.tasksByDay[d] = t.filter((x: AnyObj) => x !== taskId) } this.commit({ lines }) }
  renameLine(lineId: AnyObj, name: AnyObj) { const lines = this.clone(this.state.lines); const l = lines.find((x: AnyObj) => x.id === lineId); if (l) l.name = name; this.commit({ lines }) }
  removeLine(lineId: AnyObj) {
    // With "egne vaktlag pr. dag" (splitDays) OFF, a line lives on every day type,
    // so removing it deletes the whole line. With splitDays ON each day type has its
    // own set of lines, so removing on the active day must only drop it from THAT day
    // (inDays[activeDay] = false) — and only delete the line entirely once it no longer
    // exists on any day type.
    if (!this.state.splitDays) { this.commit({ lines: this.state.lines.filter((x: AnyObj) => x.id !== lineId) }); this.flash('Vaktlinje fjernet'); return }
    const lines = this.clone(this.state.lines)
    const l = lines.find((x: AnyObj) => x.id === lineId)
    if (!l) return
    if (!l.inDays) { l.inDays = {}; this.state.dayTypes.forEach((d: AnyObj) => l.inDays[d] = true) }
    l.inDays[this.state.activeDay] = false
    const remaining = this.state.dayTypes.filter((d: AnyObj) => l.inDays[d] !== false)
    if (remaining.length === 0) { this.commit({ lines: this.state.lines.filter((x: AnyObj) => x.id !== lineId) }); this.flash('Vaktlinje fjernet helt') }
    else { this.commit({ lines }); this.flash('Fjernet fra ' + this.state.activeDay) }
  }
  assignableTasks(l: AnyObj) {
    const have: AnyObj = {}; (l.tasks || []).forEach((id: AnyObj) => have[id] = true)
    return this.effectiveTasks(this.state.customTasks, this.state.taskOverrides)
      .filter((t: AnyObj) => !have[t.id])
      .map((t: AnyObj) => ({ id: t.id, label: t.label, critical: !!t.critical }))
  }
  addLine(group: AnyObj) { const id = 'n' + Date.now(); const lines = this.clone(this.state.lines); const days: AnyObj = {}, tasksByDay: AnyObj = {}, inDays: AnyObj = {}; this.state.dayTypes.forEach((dt: AnyObj) => { days[dt] = this.hstate([[8, 16, 1]]); tasksByDay[dt] = []; inDays[dt] = this.state.splitDays ? (dt === this.state.activeDay) : true }); lines.push({ id, group: group || this.state.groups[0], name: 'Ny vaktlinje', opBound: false, levels: [{ lvl: 'LiS23', fag: '' }], days, tasksByDay, inDays }); this.commit({ lines }) }
  setLineGroup(lineId: AnyObj, group: AnyObj) { const lines = this.clone(this.state.lines); const l = lines.find((x: AnyObj) => x.id === lineId); if (l) l.group = group; this.commit({ lines }) }
  cycleLevel(lineId: AnyObj, idx: AnyObj) { const lines = this.clone(this.state.lines); const l = lines.find((x: AnyObj) => x.id === lineId); if (l && l.levels[idx]) { const cur = l.levels[idx].lvl; l.levels[idx].lvl = this.LEVEL_ORDER[(this.LEVEL_ORDER.indexOf(cur) + 1) % this.LEVEL_ORDER.length] } this.commit({ lines }) }
  setLevel(lineId: AnyObj, idx: AnyObj, val: AnyObj) { if (!this.LEVELS[val]) return; const lines = this.clone(this.state.lines); const l = lines.find((x: AnyObj) => x.id === lineId); if (l && l.levels[idx]) l.levels[idx].lvl = val; this.commit({ lines }) }
  addLevel(lineId: AnyObj) { const lines = this.clone(this.state.lines); const l = lines.find((x: AnyObj) => x.id === lineId); if (l) l.levels.push({ lvl: 'LiS23', fag: '' }); this.commit({ lines }) }
  setFag(lineId: AnyObj, idx: AnyObj, val: AnyObj) { const lines = this.clone(this.state.lines); const l = lines.find((x: AnyObj) => x.id === lineId); if (l && l.levels[idx]) l.levels[idx].fag = val; this.commit({ lines }) }
  removeLevel(lineId: AnyObj, idx: AnyObj) { const lines = this.clone(this.state.lines); const l = lines.find((x: AnyObj) => x.id === lineId); if (l && l.levels.length > 1) l.levels.splice(idx, 1); this.commit({ lines }) }
  cycleHour(lineId: AnyObj, h: AnyObj) { const day = this.state.activeDay; const lines = this.clone(this.state.lines); const l = lines.find((x: AnyObj) => x.id === lineId); if (l) { if (!l.days) l.days = {}; if (!Array.isArray(l.days[day])) l.days[day] = new Array(24).fill(0); l.days[day][h] = (l.days[day][h] + 1) % 3 } this.commit({ lines }) }
  addCustomTask() { const label = (this.state.customLabel || '').trim(); if (!label) return; const id = 'c' + Date.now(); this.commit({ customTasks: this.state.customTasks.concat([{ id, label, cat: this.state.customCat, critical: !!this.state.customCrit }]) }); this.setState({ customLabel: '', customCrit: false }); this.flash('Oppgave lagt til') }
  cycleRule(taskId: AnyObj) { const rules = Object.assign({}, this.state.taskRules); const cur = rules[taskId] ? rules[taskId].min : 0; const nx = (cur + 1) % 3; if (nx === 0) delete rules[taskId]; else rules[taskId] = { min: nx }; this.commit({ taskRules: rules }) }
  toggleRule(key: AnyObj) { const rc = this.clone(this.state.ruleConfig); if (rc[key]) rc[key].on = !rc[key].on; this.commit({ ruleConfig: rc }) }
  setRuleParam(key: AnyObj, val: AnyObj) { const rc = this.clone(this.state.ruleConfig); const n = parseInt(val, 10); const field = key === 'belastning' ? 'max' : 'min'; if (rc[key] && !isNaN(n)) rc[key][field] = Math.max(1, n); this.commit({ ruleConfig: rc }) }
  addGroup() { let n = 1, name = 'Ny gruppe'; const groups = this.state.groups.slice(); while (groups.indexOf(name) !== -1) { n++; name = 'Ny gruppe ' + n } groups.push(name); this.commit({ groups }) }
  effectiveCats() { const c = this.state.categories && this.state.categories.length ? this.state.categories : this.CATS.slice(); const extra: AnyObj[] = []; this.effectiveTasks(this.state.customTasks, this.state.taskOverrides).forEach((t: AnyObj) => { if (c.indexOf(t.cat) < 0 && extra.indexOf(t.cat) < 0) extra.push(t.cat) }); return c.concat(extra) }
  addCategory() { this.openPrompt({ title: 'Ny kategori', label: 'Navn på ny kategori', value: '', placeholder: 'Kategorinavn', onOk: (raw: AnyObj) => { const name = (raw || '').trim(); if (!name) return; if (this.effectiveCats().includes(name)) { this.flash('Kategorien finnes allerede'); return } this.commit({ categories: this.effectiveCats().concat([name]) }); this.flash('La til kategorien «' + name + '»') } }) }
  renameCategory(oldName: AnyObj) {
    this.openPrompt({ title: 'Endre navn på kategori', label: 'Nytt navn for «' + oldName + '»', value: oldName, onOk: (raw: AnyObj) => this.doRenameCategory(oldName, raw) })
  }
  doRenameCategory(oldName: AnyObj, raw: AnyObj) {
    const name = (raw || '').trim()
    if (!name || name === oldName) return
    if (this.effectiveCats().includes(name)) { this.flash('Kategorien «' + name + '» finnes allerede'); return }
    const categories = this.effectiveCats().map((c: AnyObj) => c === oldName ? name : c)
    const customTasks = this.clone(this.state.customTasks).map((t: AnyObj) => { if (t.cat === oldName) t.cat = name; return t })
    const taskOverrides = this.clone(this.state.taskOverrides || {})
    this.TASKS.forEach((t: AnyObj) => { const eff = (taskOverrides[t.id] && taskOverrides[t.id].cat) || t.cat; if (eff === oldName) taskOverrides[t.id] = Object.assign({}, taskOverrides[t.id], { cat: name }) })
    const customCat = this.state.customCat === oldName ? name : this.state.customCat
    this.commit({ categories, customTasks, taskOverrides, customCat })
    this.flash('«' + oldName + '» heter nå «' + name + '»')
  }
  deleteCategory(name: AnyObj) {
    const cats = this.effectiveCats()
    if (cats.length <= 1) return
    const hasTasks = this.effectiveTasks(this.state.customTasks, this.state.taskOverrides).some((t: AnyObj) => t.cat === name)
    if (hasTasks) { this.flash('Kategorien har oppgaver — flytt dem først'); return }
    this.commit({ categories: cats.filter((c: AnyObj) => c !== name) })
    this.flash('Fjernet kategorien «' + name + '»')
  }
  renameGroup(oldName: AnyObj, val: AnyObj) { const groups = this.state.groups.map((g: AnyObj) => g === oldName ? val : g); const lines = this.clone(this.state.lines).map((l: AnyObj) => { if (l.group === oldName) l.group = val; return l }); this.commit({ groups, lines }) }
  deleteGroup(name: AnyObj) { if (this.state.groups.length <= 1) return; const groups = this.state.groups.filter((g: AnyObj) => g !== name); const fb = groups[0]; const lines = this.clone(this.state.lines).map((l: AnyObj) => { if (l.group === name) l.group = fb; return l }); this.commit({ groups, lines }) }

  saveScenario() { const name = (this.state.nameInput || '').trim() || ('Scenario ' + (Object.keys(this.state.scenarios).length + 1)); const scenarios = Object.assign({}, this.state.scenarios); scenarios[name] = { lines: this.clone(this.state.lines), groups: this.clone(this.state.groups), customTasks: this.clone(this.state.customTasks), taskRules: this.clone(this.state.taskRules), taskOverrides: this.clone(this.state.taskOverrides), ruleConfig: this.clone(this.state.ruleConfig), dayTypes: this.clone(this.state.dayTypes), splitDays: this.state.splitDays, categories: this.clone(this.state.categories) }; this.set({ scenarios, nameInput: name, selName: name }); this.flash('Lagret «' + name + '»') }
  loadScenario(name: AnyObj) { const s = this.state.scenarios[name]; if (!s) return; const dayTypes = s.dayTypes && s.dayTypes.length ? this.clone(s.dayTypes) : ['Hverdag', 'Helg']; const lines = this.normalizeAll(s.lines, dayTypes); const activeDay = dayTypes.includes(this.state.activeDay) ? this.state.activeDay : dayTypes[0]; this.commit({ lines, dayTypes, activeDay, splitDays: !!s.splitDays, categories: (s.categories && s.categories.length) ? this.clone(s.categories) : this.CATS.slice(), groups: s.groups && s.groups.length ? this.clone(s.groups) : this.groupsFromLines(lines), customTasks: this.clone(s.customTasks || []), taskRules: this.clone(s.taskRules || {}), taskOverrides: this.clone(s.taskOverrides || {}), ruleConfig: this.clone(s.ruleConfig || this.defaultRuleConfig()), nameInput: name, selName: name }); this.flash('Hentet «' + name + '»') }
  deleteScenario() { const name = this.state.selName; if (!name) return; this.openConfirm({ title: 'Slette scenario?', message: 'Slette det lagrede scenariet «' + name + '»? Dette kan ikke angres.', okLabel: 'Slett', danger: true, onOk: () => { const scenarios = Object.assign({}, this.state.scenarios); delete scenarios[name]; this.set({ scenarios, selName: '' }); this.flash('Slettet scenario') } }) }
  resetDefaults() { this.openConfirm({ title: 'Nullstille til standard?', message: 'Dette erstatter gjeldende oppsett med standardoppsettet. Lagrede scenarier beholdes. Eksporter først hvis du vil ta vare på arbeidet.', okLabel: 'Nullstill', danger: true, onOk: () => this.doResetDefaults() }) }
  doResetDefaults() { this.commit({ lines: this.normalizeAll(this.defaultLines(), ['Hverdag', 'Helg']), dayTypes: ['Hverdag', 'Helg'], activeDay: 'Hverdag', splitDays: false, categories: this.CATS.slice(), groups: this.DEFAULT_GROUPS(), customTasks: [], taskRules: {}, taskOverrides: {}, ruleConfig: this.defaultRuleConfig(), nameInput: '' }); this.flash('Nullstilt til standard') }

  // ---- Export / import the full workspace to a file (backup, sharing, moving machines) ----
  exportWork() {
    const s = this.state
    const payload = { app: 'vaktlag', version: 3, exportedAt: new Date().toISOString(), scenarios: s.scenarios, last: { lines: s.lines, groups: s.groups, customTasks: s.customTasks, taskRules: s.taskRules, taskOverrides: s.taskOverrides, ruleConfig: s.ruleConfig, dayTypes: s.dayTypes, activeDay: s.activeDay, splitDays: s.splitDays, categories: s.categories, nameInput: s.nameInput } }
    try {
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url; a.download = 'vaktlag-' + new Date().toISOString().slice(0, 10) + '.json'
      document.body.appendChild(a); a.click(); document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(url), 0)
      this.flash('Eksportert til fil')
    } catch (e) { this.flash('Kunne ikke eksportere') }
  }
  triggerImport() { const el = this.fileInput; if (el) { el.value = ''; el.click() } }
  onImportFile(e: AnyObj) {
    const file = e.target.files && e.target.files[0]; if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      let data: AnyObj
      try { data = JSON.parse(String(reader.result)) } catch (x) { this.flash('Ugyldig fil — ikke gyldig JSON'); return }
      if (!data || ((!data.last || !data.last.lines) && !data.scenarios)) { this.flash('Filen ser ikke ut som en Vaktlag-eksport'); return }
      this.openConfirm({ title: 'Importere arbeid?', message: 'Dette erstatter gjeldende oppsett og lagrede scenarier med innholdet i filen.', okLabel: 'Importer', danger: true, onOk: () => this.applyImport(data) })
    }
    reader.onerror = () => this.flash('Kunne ikke lese filen')
    reader.readAsText(file)
  }
  applyImport(data: AnyObj) {
    const next: AnyObj = {}
    if (data.scenarios) next.scenarios = data.scenarios
    const last = data.last
    if (last && last.lines) {
      next.dayTypes = (last.dayTypes && last.dayTypes.length) ? last.dayTypes : ['Hverdag', 'Helg']
      next.activeDay = (last.activeDay && next.dayTypes.includes(last.activeDay)) ? last.activeDay : next.dayTypes[0]
      next.splitDays = !!last.splitDays
      next.categories = (last.categories && last.categories.length) ? last.categories : this.CATS.slice()
      next.lines = this.normalizeAll(last.lines, next.dayTypes)
      next.groups = last.groups && last.groups.length ? last.groups : this.groupsFromLines(next.lines)
      next.customTasks = last.customTasks || []
      next.taskRules = last.taskRules || {}
      next.taskOverrides = last.taskOverrides || {}
      next.ruleConfig = last.ruleConfig || this.defaultRuleConfig()
      next.nameInput = last.nameInput || ''
    }
    this.past = []; this.future = []
    this.setState(next, () => this.persist())
    this.flash('Importert fra fil')
  }
  printReport() {
    // The report is expensive to build (every scenario × day type × 24h grids), so it is
    // only rendered while `printing` is true — never during normal editing. Reset once the
    // print dialog closes (afterprint), with a timeout fallback for browsers that don't fire it.
    this.setState({ printing: true }, () => {
      const done = () => { window.removeEventListener('afterprint', done); this.setState({ printing: false }) }
      window.addEventListener('afterprint', done)
      window.print()
      setTimeout(done, 1500)
    })
  }
  coverageOf(l: AnyObj) { const pres = this.labelRanges(l.hours, (v: AnyObj) => v === 1); const home = this.labelRanges(l.hours, (v: AnyObj) => v === 2); const parts: AnyObj[] = []; if (pres) parts.push('Til stede kl. ' + pres); if (home) parts.push('hjemmevakt kl. ' + home); return parts.length ? parts.join(' · ') : 'Ingen dekning' }
  scnCurrent(): AnyObj {
    const S = this.state
    return { lines: S.lines, groups: S.groups, customTasks: S.customTasks, taskRules: S.taskRules, taskOverrides: S.taskOverrides, ruleConfig: S.ruleConfig, dayTypes: S.dayTypes, splitDays: S.splitDays, categories: S.categories }
  }
  reportScenario(name: AnyObj, scn: AnyObj): AnyObj {
    const dts = scn.dayTypes && scn.dayTypes.length ? scn.dayTypes : ['Hverdag', 'Helg']
    const tm = this.taskMapFrom(scn.customTasks, scn.taskOverrides)
    const rc = scn.ruleConfig || this.defaultRuleConfig()
    const rules = scn.taskRules || {}
    const allNorm = this.normalizeAll(scn.lines, dts)
    const days = dts.map((dt: AnyObj) => {
      const lines = this.resolveDay(allNorm, dt, !!scn.splitDays)
      const legeLines = lines.filter((l: AnyObj) => this.isLege(l))
      const pres = this.presentByHour(legeLines)
      const home = this.homeByHour(legeLines)
      const nightSet = [23, 0, 1, 2, 3, 4, 5, 6]
      const vulns = this.computeVulns(lines, tm, rules, rc)
      const rows = lines.map((l: AnyObj) => ({
        name: l.name, group: l.group,
        comp: l.levels.map((x: AnyObj) => (this.LEVELS[x.lvl] ? this.LEVELS[x.lvl].label : x.lvl) + (x.fag ? ' (' + x.fag + ')' : '')).join(', '),
        coverage: this.coverageOf(l),
        tasks: l.tasks.map((id: AnyObj) => tm[id] ? tm[id].label : id).join(', ') || '—',
        // Timeline (Vaktlinjer): per-hour glyph — T = til stede, H = hjemmevakt, blank = ikke dekket.
        cells: l.hours.map((st: AnyObj) => ({ g: st === 1 ? 'T' : (st === 2 ? 'H' : ''), st })),
      }))
      // Timeline (Oppgaver): one row per assigned task, per-hour count of present covering lines.
      const assigned: AnyObj = {}; lines.forEach((l: AnyObj) => l.tasks.forEach((t: AnyObj) => assigned[t] = true))
      const taskGrid = Object.keys(assigned).map((id: AnyObj) => {
        const t = tm[id]; if (!t) return null
        const min = rules[id] ? rules[id].min : 0
        const cells = Array.from({ length: 24 }, (_, h) => {
          const c = lines.filter((l: AnyObj) => l.tasks.includes(id) && l.hours[h] === 1).length
          return { c, under: !!(min && c < min), label: c > 0 ? String(c) : '·' }
        })
        return { label: t.label, critical: !!t.critical, min: min ? '≥' + min : '', cells }
      }).filter(Boolean)
      return {
        day: dt,
        present: (lines.length ? Math.min.apply(null, pres) + '–' + Math.max.apply(null, pres) : '0'),
        night: (lines.length ? String(Math.min.apply(null, nightSet.map(h => pres[h]))) : '0'),
        lineCount: lines.length,
        lines: rows,
        totalsPresent: pres.map((v: AnyObj) => String(v)),
        totalsHome: home.map((v: AnyObj) => (v ? String(v) : '·')),
        taskGrid,
        vulns: vulns.map((v: AnyObj) => ({ line: v.line, tag: v.tag, text: v.text, high: v.sev >= 2 })),
      }
    })
    // Oppgavebibliotek (task register) for this scenario, usage counted on the primary day.
    const cats = (scn.categories && scn.categories.length) ? scn.categories : this.CATS.slice()
    const effTasks = this.effectiveTasks(scn.customTasks, scn.taskOverrides)
    const primaryDay = dts.includes(this.state.activeDay) ? this.state.activeDay : dts[0]
    const primary = this.resolveDay(allNorm, primaryDay, !!scn.splitDays)
    const usage = (id: AnyObj) => primary.filter((l: AnyObj) => l.tasks.includes(id)).length
    const library = cats.map((cn: AnyObj) => ({
      cat: cn,
      tasks: effTasks.filter((t: AnyObj) => t.cat === cn).map((t: AnyObj) => ({ label: t.label, critical: !!t.critical, rule: rules[t.id] ? ('≥' + rules[t.id].min) : '–', usage: usage(t.id) })),
    })).filter((c: AnyObj) => c.tasks.length)
    return { name, split: !!scn.splitDays, dayTypes: dts, days, library }
  }
  reportData(): ReportData {
    const S = this.state
    // All saved scenarios, plus the current (possibly unsaved) working state first.
    const named = [{ name: 'Nåværende (arbeidsområde)', scn: this.scnCurrent() }]
      .concat(Object.keys(S.scenarios).map((k: AnyObj) => ({ name: k, scn: S.scenarios[k] })))
    const scenarios = named.map((x: AnyObj) => this.reportScenario(x.name, x.scn))
    // Cross-scenario comparison table (one column per scenario).
    const metricsList = named.map((x: AnyObj) => ({ name: x.name, m: this.metricsFor(x.scn, {}) }))
    const defs: AnyObj[] = [
      { label: 'Vaktlinjer', get: (m: AnyObj) => m.lines },
      { label: 'Tildelte oppgaver', get: (m: AnyObj) => m.tasks },
      { label: 'Leger til stede (min–maks)', get: (m: AnyObj) => m.min + '–' + m.max },
      { label: 'Natt-bemanning (min kl. 23–06)', get: (m: AnyObj) => m.nightMin },
      { label: 'Lege-timer til stede (sum)', get: (m: AnyObj) => m.manH },
      { label: 'Hjemmevakt-timer (sum)', get: (m: AnyObj) => m.homeH },
      { label: 'Vakttimer hverdag 17–07 (tariff, hj.vakt ÷4)', get: (m: AnyObj) => m.vaktHverdag },
      { label: 'Vakttimer helg pr. døgn (tariff, hj.vakt ÷4)', get: (m: AnyObj) => m.vaktHelg },
      { label: 'Vaktlag med arbeid etter kl. 20', get: (m: AnyObj) => m.after20.length },
      { label: 'Overlege-timer (sum)', get: (m: AnyObj) => m.olSum },
      { label: 'LiS2/3-timer (sum)', get: (m: AnyObj) => m.lisSum },
      { label: 'Kritiske oppgaver uten backup', get: (m: AnyObj) => m.noBackup },
      { label: 'Sårbarheter totalt', get: (m: AnyObj) => m.vulns },
      { label: 'Sårbarheter (høy)', get: (m: AnyObj) => m.vulnHigh },
    ]
    const compare = {
      scenarios: metricsList.map((x: AnyObj) => x.name),
      rows: defs.map((d: AnyObj) => ({ label: d.label, values: metricsList.map((x: AnyObj) => String(d.get(x.m))) })),
    }
    return { title: 'Vaktlag på huset', scenarios, compare }
  }

  // ===== Utgangspunkt (built-in presets to load) =====
  JUSTERT1B_GROUPS() { return ['AMM + generell indremedisin', 'Indremedisin', 'Kirurgi', 'Ortopedi', 'Nevrologi', 'Medisinske bakvakter'] }
  // Utgangspunkt 2: "Justert 1B" fra prosjektrapporten (felles AMM + generell
  // indremedisin-vaktlag), med detaljer fra 1b i løsningsmodell-vedlegget.
  // Døgnkontinuerlige vaktlag er delt i to tilstedeværelses-segmenter
  // (dag 08–20 + natt 19–09), like på hverdag og helg.
  justert1bLines(): AnyObj[] {
    const H = (r: AnyObj) => this.hstate(r)
    const DAG = [[8, 20, 1]]                       // tilstede 08–20
    const NATT = [[19, 24, 1], [0, 9, 1]]          // tilstede 19–09 (neste døgn)
    const HJEMME_NATT = [[21, 24, 2], [0, 8, 2]]   // hjemmevakt 21–08
    return [
      // Felles AMM + generell indremedisin — døgnkontinuerlig, delt i to
      { id: 'j_amm_dag', group: 'AMM + generell indremedisin', name: 'AMM/Genmed – Mottak dag', opBound: false, levels: [{ lvl: 'OL', fag: 'AMM / genmed' }, { lvl: 'LiS23', fag: 'Indremedisin' }], hours: H(DAG), tasks: ['innkomst', 'sortering', 'koord', 'triage', 'ustabil', 'uklar'] },
      { id: 'j_amm_natt', group: 'AMM + generell indremedisin', name: 'AMM/Genmed – Mottak natt', opBound: false, levels: [{ lvl: 'LiS23', fag: 'AMM' }, { lvl: 'LiS23', fag: 'Indremedisin' }], hours: H(NATT), tasks: ['innkomst', 'nattleder', 'ustabil'] },
      { id: 'j_amm_bv', group: 'AMM + generell indremedisin', name: 'AMM – Bakvakt (OL)', opBound: false, levels: [{ lvl: 'OL', fag: 'AMM' }], hours: H(HJEMME_NATT), tasks: ['suplis'] },
      { id: 'j_ft1', group: 'AMM + generell indremedisin', name: 'AMM – Fast track-rom 1', opBound: false, levels: [{ lvl: 'OL', fag: 'AMM' }], hours: H([[10, 18, 1]]), tasks: ['ft1'] },
      { id: 'j_ft2', group: 'AMM + generell indremedisin', name: 'AMM – Fast track-rom 2', opBound: false, levels: [{ lvl: 'LiS23', fag: 'AMM' }], hours: H([[10, 18, 1]]), tasks: ['ft2'] },
      { id: 'j_skade', group: 'AMM + generell indremedisin', name: 'AMM – Skadestue', opBound: false, levels: [{ lvl: 'LiS23', fag: 'Ortopedi (rotasjon)' }], hours: H([[11, 21, 1]]), tasks: ['skadestue', 'supskade'] },
      { id: 'j_avkl', group: 'AMM + generell indremedisin', name: 'AMM – Avklaring / Akutt24', opBound: false, levels: [{ lvl: 'OL', fag: 'AMM' }], hours: H([[10, 21, 1]]), tasks: ['avklaring', 'akutt24'] },
      { id: 'j_aks', group: 'AMM + generell indremedisin', name: 'AKS – definerte forløp', opBound: false, levels: [{ lvl: 'AKS', fag: 'DVT / FCF' }], hours: H([[8, 20, 1]]), tasks: ['dvt'] },
      // Indremedisin
      { id: 'j_med_kveld', group: 'Indremedisin', name: 'Indremedisin – LiS2/3 innkomst kveld', opBound: false, levels: [{ lvl: 'LiS23', fag: 'Indremedisin' }], hours: H([[15, 21, 1]]), tasks: ['innkomst'] },
      { id: 'j_lis1_natt', group: 'Indremedisin', name: 'LiS1 – medisinsk team (natt)', opBound: false, levels: [{ lvl: 'LiS1', fag: 'Indremedisin' }], hours: H(NATT), tasks: ['innkomst'] },
      // Kirurgi — tilgjengelig i huset, ikke bundet i mottak; delt i to
      { id: 'j_kir_dag', group: 'Kirurgi', name: 'Kirurgi – Mottak dag', opBound: true, levels: [{ lvl: 'LiS23', fag: 'Gastrokirurgi' }], hours: H(DAG), tasks: ['kirurgvurd', 'innkomst'] },
      { id: 'j_kir_natt', group: 'Kirurgi', name: 'Kirurgi – Tilgjengelig natt', opBound: true, levels: [{ lvl: 'LiS23', fag: 'Gastrokirurgi' }], hours: H(NATT), tasks: ['kirurgvurd'] },
      { id: 'j_skb', group: 'Kirurgi', name: 'SKB (bakvakt)', opBound: false, levels: [{ lvl: 'OL', fag: 'Bløtdelskirurgi' }], hours: H([[16, 23, 2]]), tasks: [] },
      // Ortopedi — tilgjengelig i huset; delt i to; LiS1 beholder skadestue-rolle
      { id: 'j_ort_dag', group: 'Ortopedi', name: 'Ortopedi – Mottak dag', opBound: true, levels: [{ lvl: 'LiS23', fag: 'Ortopedi' }], hours: H(DAG), tasks: ['innkomst'] },
      { id: 'j_ort_natt', group: 'Ortopedi', name: 'Ortopedi – Tilgjengelig natt', opBound: true, levels: [{ lvl: 'LiS23', fag: 'Ortopedi' }], hours: H(NATT), tasks: [] },
      { id: 'j_ort_lis1', group: 'Ortopedi', name: 'Ortopedi – Skade LiS1 (dag)', opBound: false, levels: [{ lvl: 'LiS1', fag: 'Ortopedi' }], hours: H([[8, 17, 1]]), tasks: ['skadestue'] },
      // Nevrologi — fagspesifikk som i dag (slagforløp utenfor AMM i denne modellen)
      { id: 'j_nev', group: 'Nevrologi', name: 'Nevrologi – Vaktlege', opBound: false, levels: [{ lvl: 'LiS23', fag: 'Nevrologi' }], hours: H([[8, 21, 1], [21, 24, 2], [0, 8, 2]]), tasks: ['slag'] },
      // Medisinske bakvakter — som i dag (tilstede dag, hjemmevakt natt)
      { id: 'j_b1', group: 'Medisinske bakvakter', name: 'Hjerte', opBound: false, levels: [{ lvl: 'OL', fag: 'Kardiologi' }], hours: H([[7, 19, 1], [19, 24, 2], [0, 7, 2]]), tasks: [] },
      { id: 'j_b2', group: 'Medisinske bakvakter', name: 'Nyre', opBound: false, levels: [{ lvl: 'OL', fag: 'Nefrologi' }], hours: H([[8, 19, 1], [19, 24, 2], [0, 8, 2]]), tasks: [] },
      { id: 'j_b3', group: 'Medisinske bakvakter', name: 'Infeksjon', opBound: false, levels: [{ lvl: 'OL', fag: 'Infeksjon' }], hours: H([[8, 19, 1], [19, 24, 2], [0, 8, 2]]), tasks: [] },
      { id: 'j_b4', group: 'Medisinske bakvakter', name: 'Lunge', opBound: false, levels: [{ lvl: 'OL', fag: 'Lunge' }], hours: H([[8, 19, 1], [19, 24, 2], [0, 8, 2]]), tasks: [] },
      { id: 'j_b5', group: 'Medisinske bakvakter', name: 'Gastro', opBound: false, levels: [{ lvl: 'OL', fag: 'Gastromedisin' }], hours: H([[8, 19, 1], [19, 24, 2], [0, 8, 2]]), tasks: [] },
    ]
  }
  presetDefs(): AnyObj[] {
    return [
      { key: 'standard', label: 'Utgangspunkt 1', lines: this.defaultLines(), groups: this.DEFAULT_GROUPS() },
      { key: 'justert1b', label: 'Utgangspunkt 2', lines: this.justert1bLines(), groups: this.JUSTERT1B_GROUPS() },
    ]
  }
  loadPreset(key: AnyObj) {
    const p = this.presetDefs().find(x => x.key === key)
    if (!p) return
    const dayTypes = ['Hverdag', 'Helg']
    this.commit({
      lines: this.normalizeAll(p.lines, dayTypes), groups: p.groups.slice(),
      dayTypes, activeDay: 'Hverdag', splitDays: false, categories: this.CATS.slice(),
      customTasks: [], taskRules: {}, taskOverrides: {}, ruleConfig: this.defaultRuleConfig(),
      compFilter: 'alle', cmpGroup: 'alle', cmpComp: 'alle', nameInput: p.label,
    })
    this.flash('Hentet utgangspunkt: ' + p.label)
  }

  labelRanges(hours: AnyObj, pred: AnyObj) { const out: AnyObj[] = []; let s: AnyObj = null; for (let h = 0; h <= 24; h++) { const on = h < 24 && pred(hours[h]); if (on && s === null) s = h; if (!on && s !== null) { out.push(s + '–' + h); s = null } } return out.length ? out.join(', ') : '' }
  presentByHour(lines: AnyObj) { const a = new Array(24).fill(0); lines.forEach((l: AnyObj) => l.hours.forEach((v: AnyObj, h: AnyObj) => { if (v === 1) a[h]++ })); return a }
  homeByHour(lines: AnyObj) { const a = new Array(24).fill(0); lines.forEach((l: AnyObj) => l.hours.forEach((v: AnyObj, h: AnyObj) => { if (v === 2) a[h]++ })); return a }
  olByHour(lines: AnyObj) { const a = new Array(24).fill(0); lines.forEach((l: AnyObj) => { if (this.maxKey(l) === 'OL') l.hours.forEach((v: AnyObj, h: AnyObj) => { if (v === 1) a[h]++ }) }); return a }

  computeVulns(lines: AnyObj, tm: AnyObj, rules: AnyObj, rc: AnyObj) {
    rc = rc || this.defaultRuleConfig()
    const vulns: AnyObj[] = []
    const holders: AnyObj = {}
    lines.forEach((l: AnyObj) => l.tasks.forEach((tid: AnyObj) => { const t = tm[tid]; if (t && t.critical) (holders[tid] = holders[tid] || []).push(l) }))
    lines.forEach((l: AnyObj) => {
      const crit = l.tasks.map((id: AnyObj) => tm[id]).filter((t: AnyObj) => t && t.critical)
      const maxR = this.maxLevel(l).rank
      if (rc.belastning.on && l.tasks.length >= rc.belastning.max) vulns.push({ line: l.name, tag: 'BELASTNING', sev: crit.length >= 3 ? 2 : 1, text: 'Én vaktlinje bærer ' + l.tasks.length + ' oppgaver' + (crit.length ? ' (' + crit.length + ' kritiske)' : '') + ' – vurder å fordele.' })
      if (rc.kompetanse.on && maxR === 1 && crit.length) vulns.push({ line: l.name, tag: 'KOMPETANSE', sev: 2, text: 'Kun LiS1-kompetanse på kritisk oppgave: ' + crit.map((t: AnyObj) => t.label).join(', ') + '.' })
      if (rc.dekning.on && crit.length) {
        const gap = this.labelRanges(l.hours, (v: AnyObj) => v === 0)
        const home = this.labelRanges(l.hours, (v: AnyObj) => v === 2)
        if (gap) vulns.push({ line: l.name, tag: 'DEKNING', sev: 1, text: 'Kritisk oppgave uten dekning kl. ' + gap + '.' })
        if (home) vulns.push({ line: l.name, tag: 'DEKNING', sev: 1, text: 'Kritisk oppgave dekkes kun av hjemmevakt kl. ' + home + ' – utrykningstid tilkommer.' })
      }
    })
    if (rc.backup.on) Object.keys(holders).forEach(tid => { const arr = holders[tid]; if (arr.length === 1) { const l = arr[0]; const opNote = l.opBound ? ' Linjen kan være bundet i operasjon uten backup.' : ''; vulns.push({ line: l.name, tag: 'BACKUP', sev: l.opBound ? 2 : 1, text: 'Ingen backup for «' + tm[tid].label + '» – bæres av kun én vaktlinje.' + opNote }) } })
    if (rc.minPresent.on) { const viol = new Array(24).fill(false); for (let h = 0; h < 24; h++) { const c = lines.filter((l: AnyObj) => this.isLege(l) && l.hours[h] === 1).length; if (c < rc.minPresent.min) viol[h] = true } const rng = this.labelRanges(viol, (v: AnyObj) => v); if (rng) vulns.push({ line: 'Hele huset', tag: 'BEMANNING', sev: 2, text: 'Under minimumsbemanning (< ' + rc.minPresent.min + ' til stede) kl. ' + rng + '.' }) }
    Object.keys(rules || {}).forEach(tid => {
      const min = rules[tid].min; if (!min) return; const t = tm[tid]; if (!t) return
      const viol = new Array(24).fill(false)
      for (let h = 0; h < 24; h++) { const c = lines.filter((l: AnyObj) => l.tasks.includes(tid) && l.hours[h] === 1).length; if (c < min) viol[h] = true }
      const rng = this.labelRanges(viol, (v: AnyObj) => v)
      if (rng) vulns.push({ line: t.label, tag: 'KRAV', sev: 2, text: 'Krav ≥ ' + min + ' til stede ikke oppfylt kl. ' + rng + '.' })
    })
    vulns.sort((a, b) => b.sev - a.sev)
    return vulns
  }

  metricsFor(scn: AnyObj, flt: AnyObj) {
    flt = flt || {}
    const dts = scn.dayTypes && scn.dayTypes.length ? scn.dayTypes : ['Hverdag', 'Helg']
    const day = dts.includes(this.state.activeDay) ? this.state.activeDay : dts[0]
    const passF = (l: AnyObj) => (!flt.group || flt.group === 'alle' || l.group === flt.group) && (!flt.comp || flt.comp === 'alle' || (flt.comp === 'LEGER' ? this.isLege(l) : this.hasLevel(l, flt.comp)))
    const allNorm = this.normalizeAll(scn.lines, dts).filter(passF)
    const lines = this.resolveDay(allNorm, day, !!scn.splitDays)
    const tm = this.taskMapFrom(scn.customTasks, scn.taskOverrides)
    const rc = scn.ruleConfig || this.defaultRuleConfig()
    const legeLines = lines.filter((l: AnyObj) => this.isLege(l))
    const pres = this.presentByHour(legeLines)
    const homeArr = this.homeByHour(legeLines)
    const r2 = (x: AnyObj) => Math.round(x * 100) / 100
    const hvDay = dts.includes('Hverdag') ? 'Hverdag' : dts[0]
    const heDay = dts.includes('Helg') ? 'Helg' : (dts[1] || dts[0])
    const vaktWin = [17, 18, 19, 20, 21, 22, 23, 0, 1, 2, 3, 4, 5, 6]
    const allWin = Array.from({ length: 24 }, (_, i) => i)
    const wSum = (arr: AnyObj, hs: AnyObj) => hs.reduce((a: AnyObj, h: AnyObj) => a + (arr[h] === 1 ? 1 : (arr[h] === 2 ? 0.25 : 0)), 0)
    let vaktHverdag = 0, vaktHelg = 0
    const inDay = (l: AnyObj, dt: AnyObj) => !scn.splitDays || !l.inDays || l.inDays[dt] !== false
    allNorm.filter((l: AnyObj) => this.isLege(l)).forEach((l: AnyObj) => { if (inDay(l, hvDay)) vaktHverdag += wSum(l.days[hvDay] || [], vaktWin); if (inDay(l, heDay)) vaktHelg += wSum(l.days[heDay] || [], allWin) })
    const after20: AnyObj[] = []
    allNorm.forEach((l: AnyObj) => { const hit = dts.some((dt: AnyObj) => { const arr = l.days[dt] || []; return [20, 21, 22, 23].some(h => arr[h] > 0) }); if (hit) after20.push(l.name) })
    const vulns = this.computeVulns(lines, tm, scn.taskRules || {}, rc)
    const min = Math.min.apply(null, pres), max = Math.max.apply(null, pres)
    const lvlSum = (key: AnyObj) => { let s = 0; lines.forEach((l: AnyObj) => { if (this.hasLevel(l, key)) s += l.hours.filter((v: AnyObj) => v > 0).length }); return s }
    const nightHours = [23, 0, 1, 2, 3, 4, 5, 6]; const nightMin = Math.min.apply(null, nightHours.map(h => pres[h]))
    const manH = pres.reduce((a: AnyObj, b: AnyObj) => a + b, 0); const homeH = homeArr.reduce((a: AnyObj, b: AnyObj) => a + b, 0)
    const holders: AnyObj = {}; lines.forEach((l: AnyObj) => l.tasks.forEach((tid: AnyObj) => { const t = tm[tid]; if (t && t.critical) (holders[tid] = holders[tid] || []).push(l) }))
    const noBackup = Object.keys(holders).filter(k => holders[k].length === 1).length
    const byTag: AnyObj = {}; vulns.forEach((v: AnyObj) => byTag[v.tag] = (byTag[v.tag] || 0) + 1)
    const taskSet: AnyObj = {}; lines.forEach((l: AnyObj) => l.tasks.forEach((t: AnyObj) => taskSet[t] = (tm[t] ? tm[t].label : t)))
    return { lines: lines.length, tasks: lines.reduce((a: AnyObj, l: AnyObj) => a + l.tasks.length, 0), pres, min, max, olSum: lvlSum('OL'), lisSum: lvlSum('LiS23'), aksSum: lvlSum('AKS'), splSum: lvlSum('SPL'), nightMin, manH, homeH, noBackup, vulns: vulns.length, vulnHigh: vulns.filter((v: AnyObj) => v.sev >= 2).length, byTag, taskSet, vaktHverdag: r2(vaktHverdag), vaktHelg: r2(vaktHelg), after20 }
  }

  renderVals() {
    const S = this.state
    const tm = this.taskMap()
    const rc = S.ruleConfig || this.defaultRuleConfig()
    const dayLines = this.resolveDay(S.lines, S.activeDay, S.splitDays)
    const view = S.view
    const tabOn = 'padding:7px 15px; border-radius:7px; border:0; cursor:pointer; font-weight:600; font-size:12.5px; background:#2f8a6b; color:#fff;'
    const tabOff = 'padding:7px 15px; border-radius:7px; border:0; cursor:pointer; font-weight:600; font-size:12.5px; background:transparent; color:#8ba69a;'
    const ghost = (on: AnyObj) => 'padding:6px 11px; border-radius:7px; border:1px solid ' + (on ? '#2f8a6b' : '#2c4239') + '; background:' + (on ? '#183a2e' : 'transparent') + '; color:' + (on ? '#bfe6d5' : '#7f958a') + '; font-size:11.5px; cursor:pointer; white-space:nowrap;'
    const seg = (on: AnyObj) => 'padding:5px 12px; border-radius:6px; border:0; cursor:pointer; font-size:11.5px; font-weight:600; background:' + (on ? '#fff' : 'transparent') + '; color:' + (on ? '#1f6b57' : '#6a7883') + '; box-shadow:' + (on ? '0 1px 2px rgba(0,0,0,.08)' : 'none') + ';'
    const iconBtn = (enabled: AnyObj) => 'width:30px; height:30px; border-radius:7px; border:1px solid #2c4239; background:transparent; color:' + (enabled ? '#bfe6d5' : '#4c5f57') + '; font-size:15px; cursor:' + (enabled ? 'pointer' : 'default') + ';'

    const levelChip = (lvl: AnyObj, extra?: AnyObj) => { const L = this.LEVELS[lvl] || this.LEVELS.LiS1; return 'display:inline-flex; align-items:center; padding:3px 9px; border-radius:20px; font-size:11px; font-weight:600; background:' + L.bg + '; color:' + L.fg + ';' + (extra || '') }
    const levelLabel = (lv: AnyObj) => this.LEVELS[lv.lvl].label + (lv.fag ? ' · ' + lv.fag : '')
    const cellBg = (st: AnyObj, L: AnyObj) => st === 1 ? L.bg : (st === 2 ? 'repeating-linear-gradient(45deg,' + L.bg + ',' + L.bg + ' 3px,#eef4f1 3px,#eef4f1 6px)' : '#e9edeb')
    const stateName = (s: AnyObj) => s === 1 ? 'til stede' : (s === 2 ? 'på hjemmevakt' : 'ikke dekket')

    const q = (S.search || '').toLowerCase()
    const allTasks = this.effectiveTasks(S.customTasks, S.taskOverrides)
    const countFor = (tid: AnyObj) => dayLines.filter((l: AnyObj) => l.tasks.includes(tid)).length
    const CATS = this.effectiveCats()
    const libraryCats = CATS.map((cn: AnyObj) => ({
      name: cn,
      tasks: allTasks.filter((t: AnyObj) => t.cat === cn && (!q || t.label.toLowerCase().includes(q))).map((t: AnyObj) => {
        const cnt = countFor(t.id); const rule = S.taskRules[t.id]
        return {
          id: t.id,
          label: t.label,
          crit: !!t.critical,
          chipStyle: 'display:flex; align-items:center; gap:6px; padding:7px 9px; border-radius:8px; border:1px solid #dde3e6; background:#fff; font-size:12px; color:#2a3742;',
          dotStyle: 'flex:0 0 auto; width:7px; height:7px; border-radius:50%; background:' + (t.critical ? '#b23b3b' : '#c3ccd2') + ';',
          countLabel: cnt ? '×' + cnt : '0',
          countStyle: "flex:0 0 auto; font-size:10px; font-weight:700; font-family:'IBM Plex Mono',monospace; padding:1px 6px; border-radius:10px; background:" + (cnt ? '#e2efe8' : '#f2dede') + '; color:' + (cnt ? '#2f8a6b' : '#b23b3b') + ';',
          ruleLabel: rule ? '≥' + rule.min : 'krav',
          ruleStyle: 'flex:0 0 auto; font-size:10px; font-weight:700; padding:2px 6px; border-radius:6px; cursor:pointer; border:1px solid ' + (rule ? '#e6c07a' : '#d7dde1') + '; background:' + (rule ? '#fbeecd' : '#f4f6f7') + '; color:' + (rule ? '#8a6a2e' : '#9aa6ad') + ';',
          onRule: () => this.cycleRule(t.id),
          onDragStart: (e: AnyObj) => { this.dragged = { type: 'task', taskId: t.id }; try { e.dataTransfer.setData('text/plain', t.id); e.dataTransfer.effectAllowed = 'copy' } catch (x) { /* */ } },
        }
      }),
    })).filter((c: AnyObj) => c.tasks.length)

    const vulnsAll = this.computeVulns(dayLines, tm, S.taskRules, rc)
    const vulnByLine: AnyObj = {}; vulnsAll.forEach((v: AnyObj) => { (vulnByLine[v.line] = vulnByLine[v.line] || []).push(v) })

    const buildLine = (l: AnyObj) => {
      const maxL = this.maxLevel(l)
      const tasks = l.tasks.map((id: AnyObj) => { const t = tm[id]; if (!t) return null; return {
        id,
        label: t.label,
        crit: !!t.critical,
        style: 'display:inline-flex; align-items:center; gap:6px; padding:5px 9px; border-radius:7px; font-size:12px; cursor:grab; background:' + (t.critical ? '#fbeeee' : '#eef2f0') + '; border:1px solid ' + (t.critical ? '#eccac9' : '#dbe3df') + '; color:#2a3742;',
        dotStyle: 'width:6px; height:6px; border-radius:50%; background:' + (t.critical ? '#b23b3b' : '#93a29a') + ';',
        onDragStart: (e: AnyObj) => { this.dragged = { type: 'move', taskId: id, from: l.id }; try { e.dataTransfer.setData('text/plain', id); e.dataTransfer.effectAllowed = 'move' } catch (x) { /* */ } },
        remove: () => this.removeTask(l.id, id),
      } }).filter(Boolean)
      return { maxL, tasks }
    }
    const typeInfo = (l: AnyObj) => { const p = l.hours.filter((v: AnyObj) => v === 1).length, h = l.hours.filter((v: AnyObj) => v === 2).length; let label = 'ikke satt', col = '#9aa6ad'; if (p && h) { label = 'tilstede + hjemmevakt'; col = '#7c8a93' } else if (p) { label = 'tilstedevakt'; col = '#2f8a6b' } else if (h) { label = 'hjemmevakt'; col = '#b07a2e' } if (l.opBound) label += ' · op-bundet'; return { label, col } }
    const coverageText = (l: AnyObj) => { const pres = this.labelRanges(l.hours, (v: AnyObj) => v === 1); const home = this.labelRanges(l.hours, (v: AnyObj) => v === 2); const parts: AnyObj[] = []; if (pres) parts.push('Til stede kl. ' + pres); if (home) parts.push('hjemmevakt kl. ' + home); return parts.length ? parts.join(' · ') : 'Ingen dekning' }

    const boardLine = (l: AnyObj, color: AnyObj) => {
      const b = buildLine(l)
      const ti = typeInfo(l)
      const cells = l.hours.map((st: AnyObj, h: AnyObj) => ({ cycle: () => this.cycleHour(l.id, h), title: 'kl ' + h + ' – ' + stateName(st) + ' (klikk for å endre)', miniStyle: 'flex:1 1 auto; cursor:pointer; background:' + cellBg(st, b.maxL) + ';' }))
      const lv = vulnByLine[l.name] || []
      const badges = lv.length ? [{ label: '▲ ' + lv.length, style: 'display:inline-flex; align-items:center; padding:2px 8px; border-radius:20px; font-size:10px; font-weight:700; background:#f6dede; color:#b23b3b;' }] : []
      const pres = l.hours.filter((v: AnyObj) => v === 1).length, home = l.hours.filter((v: AnyObj) => v === 2).length
      return {
        id: l.id,
        name: l.name, onName: (e: AnyObj) => this.renameLine(l.id, e.target.value), remove: () => this.removeLine(l.id),
        group: l.group, onGroup: (e: AnyObj) => this.setLineGroup(l.id, e.target.value),
        typeLabel: ti.label, typeStyle: "font-size:10px; color:" + ti.col + "; font-family:'IBM Plex Mono',monospace;",
        dayChips: S.splitDays ? this.state.dayTypes.map((dt: AnyObj) => { const src = this.state.lines.find((x: AnyObj) => x.id === l.id); const on = !src.inDays || src.inDays[dt] !== false; return { label: dt, toggle: () => this.toggleLineDay(l.id, dt), title: on ? 'Linjen finnes på ' + dt + ' — klikk for å fjerne' : 'Linjen finnes ikke på ' + dt + ' — klikk for å legge til', style: 'padding:2px 8px; border-radius:10px; font-size:9.5px; font-weight:700; cursor:pointer; border:1px solid ' + (on ? '#2f8a6b' : '#d7dde1') + '; background:' + (on ? '#e6f2ec' : '#f7f9fa') + '; color:' + (on ? '#1f6b57' : '#9aa6ad') + (on ? '' : '; text-decoration:line-through') + ';' } }) : [],
        cardStyle: 'display:flex; align-items:stretch; padding:13px 15px; background:#fff; border:1px solid #dde3e6; border-radius:11px; box-shadow:0 1px 2px rgba(20,40,30,.04); border-left:4px solid ' + (lv.length ? '#d98b4a' : color) + '; position:relative;',
        compactStyle: 'display:flex; align-items:center; gap:11px; padding:7px 12px; background:#fff; border:1px solid #dde3e6; border-radius:9px; box-shadow:0 1px 2px rgba(20,40,30,.04); border-left:4px solid ' + (lv.length ? '#d98b4a' : color) + '; position:relative;',
        dotStyle: 'flex:0 0 auto; width:10px; height:10px; border-radius:3px; background:' + b.maxL.bg + ';',
        levels: l.levels.map((x: AnyObj, i: AnyObj) => { const LV = this.LEVELS[x.lvl] || this.LEVELS.LiS1; return { lvl: x.lvl, lvlLabel: LV.label, fag: x.fag || '', selStyle: 'appearance:none; -webkit-appearance:none; border:0; border-radius:20px; padding:3px 8px; font-size:11px; font-weight:600; cursor:pointer; background:' + LV.bg + '; color:' + LV.fg + ';', onSet: (e: AnyObj) => this.setLevel(l.id, i, e.target.value), onFag: (e: AnyObj) => this.setFag(l.id, i, e.target.value), remove: () => this.removeLevel(l.id, i) } }),
        addLevel: () => this.addLevel(l.id),
        cells, coverageText: coverageText(l),
        hoursTotal: String(Math.round((pres + home * 0.25) * 100) / 100), hoursTitle: pres + ' t til stede + ' + home + ' t hjemmevakt ÷4 (' + (Math.round(home * 25) / 100) + ') = ' + (Math.round((pres + home * 0.25) * 100) / 100) + ' t vektet',
        badges, hasTasks: b.tasks.length > 0, noTasks: b.tasks.length === 0, tasks: b.tasks,
        assignOptions: this.assignableTasks(l), onAssign: (e: AnyObj) => { if (e.target.value) this.assign(l.id, e.target.value) },
        dropStyle: 'min-height:44px; border:1.5px dashed ' + (b.tasks.length ? '#dbe3df' : '#c8d2cd') + '; border-radius:9px; padding:7px; background:' + (b.tasks.length ? '#fbfcfc' : '#f6f8f7') + ';',
        onDrop: (e: AnyObj) => { e.preventDefault(); const d = this.dragged; if (!d) return; if (d.type === 'task') this.assign(l.id, d.taskId); else if (d.type === 'move') this.moveTask(d.taskId, d.from, l.id); this.dragged = null },
      }
    }

    const passFilter = (l: AnyObj) => S.compFilter === 'alle' || this.hasLevel(l, S.compFilter)
    const visibleLines = dayLines.filter(passFilter)

    let boardGroups: AnyObj
    if (S.groupBy === 'kompetanse') {
      boardGroups = this.LEVEL_ORDER.map(key => { const L = this.LEVELS[key]; const gl = visibleLines.filter((l: AnyObj) => this.maxKey(l) === key); return {
        name: L.full, editable: false, readonly: true, sectionStyle: 'margin-bottom:20px; border-left:3px solid ' + L.bg + '; padding-left:12px;', dotStyle: 'width:10px; height:10px; border-radius:2px; background:' + L.bg + ';', countLabel: gl.length + ' linjer', lines: gl.map((l: AnyObj) => boardLine(l, L.bg)),
      } }).filter(g => g.lines.length)
    } else {
      boardGroups = S.groups.map((gname: AnyObj) => { const color = this.groupColor(gname); const gl = visibleLines.filter((l: AnyObj) => l.group === gname); return {
        name: gname, editable: true, readonly: false, sectionStyle: 'margin-bottom:20px; border-left:3px solid ' + color + '; padding-left:12px;', dotStyle: 'width:10px; height:10px; border-radius:2px; background:' + color + ';', countLabel: gl.length + ' linjer',
        onRename: (e: AnyObj) => this.renameGroup(gname, e.target.value), onDelete: () => this.deleteGroup(gname), onAddLine: () => this.addLine(gname),
        lines: gl.map((l: AnyObj) => boardLine(l, color)),
      } })
    }

    const legeDayLines = dayLines.filter((l: AnyObj) => this.isLege(l))
    const pres = this.presentByHour(legeDayLines); const ol = this.olByHour(dayLines)
    const minP = Math.min.apply(null, pres), maxP = Math.max.apply(null, pres)
    const minH = pres.indexOf(minP), maxH = pres.indexOf(maxP)
    const nightSet = [23, 0, 1, 2, 3, 4, 5, 6]; const nightMinP = Math.min.apply(null, nightSet.map(h => pres[h]))
    const kpiBox = 'flex:1 1 150px; min-width:150px; padding:11px 14px; background:#fff; border:1px solid #dde3e6; border-radius:10px;'
    const kpis = [
      { label: 'Leger til stede (' + S.activeDay + ')', value: minP + '–' + maxP, sub: 'min kl. ' + minH + ' · maks kl. ' + maxH, style: kpiBox },
      { label: 'Natt-bemanning', value: String(nightMinP), sub: 'min til stede kl. 23–06', style: kpiBox },
      { label: 'Overlege-dekning', value: ol.filter((x: AnyObj) => x > 0).length + '/24 t', sub: 'timer med ≥1 OL til stede', style: kpiBox },
      { label: 'Sårbarheter', value: String(vulnsAll.length), sub: vulnsAll.filter((v: AnyObj) => v.sev >= 2).length + ' av høy alvorlighet', style: kpiBox + 'border-left:4px solid ' + (vulnsAll.filter((v: AnyObj) => v.sev >= 2).length ? '#b23b3b' : (vulnsAll.length ? '#d98b4a' : '#2f8a6b')) + ';' },
    ]

    const hourHeaders = Array.from({ length: 24 }, (_, h) => ({ label: String(h), style: "text-align:center; padding:8px 0; font-size:10px; font-family:'IBM Plex Mono',monospace; color:" + ((h >= 8 && h < 17) ? '#2a3742' : '#9aa6ad') + '; border-left:1px solid #eef2f4; background:' + ((h >= 8 && h < 17) ? '#eef5f1' : 'transparent') + ';' }))

    const rowH = this.tweaks.kompakteRader ? 26 : 36
    const tlLineObj = (l: AnyObj) => { const b = buildLine(l); const lv = vulnByLine[l.name] || []; const cells = l.hours.map((st: AnyObj, h: AnyObj) => ({ cycle: () => this.cycleHour(l.id, h), title: l.name + ' · kl ' + h + ' – ' + stateName(st) + ' (klikk for å endre)', cellStyle: 'height:100%; min-height:' + rowH + 'px; cursor:pointer; border-left:1px solid #eef2f4; background:' + cellBg(st, b.maxL) + ';' })); const summ = l.tasks.map((id: AnyObj) => tm[id]).filter(Boolean).map((t: AnyObj) => t.label.replace(/\s*\(.*\)/, '')).join(' · '); return {
      id: l.id,
      name: l.name, rowStyle: 'display:grid; grid-template-columns:238px repeat(24, 1fr); border-top:1px solid #edf1f3; min-height:' + rowH + 'px;' + (lv.length ? ' background:#fdf7f2;' : ''),
      levels: l.levels.map((x: AnyObj) => ({ label: levelLabel(x), smallStyle: levelChip(x.lvl, ' padding:1px 7px; font-size:10px;') })),
      hasVuln: lv.length > 0, vulnTitle: lv.map((v: AnyObj) => v.text).join('\n'), hasTasks: l.tasks.length > 0, taskSummary: summ, cells,
      dotStyle: 'flex:0 0 auto; width:9px; height:9px; border-radius:2px; background:' + b.maxL.bg + ';',
      onDrop: (e: AnyObj) => { e.preventDefault(); const d = this.dragged; if (!d) return; if (d.type === 'task') this.assign(l.id, d.taskId); else if (d.type === 'move') this.moveTask(d.taskId, d.from, l.id); this.dragged = null },
    } }

    let tlGroups: AnyObj
    if (S.groupBy === 'kompetanse') {
      tlGroups = this.LEVEL_ORDER.map(key => { const L = this.LEVELS[key]; const gl = visibleLines.filter((l: AnyObj) => this.maxKey(l) === key); return { name: L.full, countLabel: gl.length + ' linjer', headerStyle: 'grid-column:1 / -1; padding:6px 12px; font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:.5px; color:#fff; background:' + L.bg + '; display:flex; align-items:center; gap:8px;', dotStyle: 'width:8px; height:8px; border-radius:2px; background:rgba(255,255,255,.7);', lines: gl.map(tlLineObj) } }).filter(g => g.lines.length)
    } else {
      tlGroups = S.groups.map((gname: AnyObj) => { const color = this.groupColor(gname); const gl = visibleLines.filter((l: AnyObj) => l.group === gname); return { name: gname, countLabel: gl.length + ' linjer', headerStyle: 'grid-column:1 / -1; padding:6px 12px; font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:.5px; color:#fff; background:' + color + '; display:flex; align-items:center; gap:8px;', dotStyle: 'width:8px; height:8px; border-radius:2px; background:rgba(255,255,255,.7);', lines: gl.map(tlLineObj) } })
    }

    const totalsPresent = pres.map((count: AnyObj, h: AnyObj) => { let bg = '#f2f5f6', col = '#3a4a54'; if (count <= 2) { bg = '#f6dede'; col = '#b23b3b' } else if (count <= 4) { bg = '#fbeecd'; col = '#9a6a12' } return { count: String(count), title: count + ' vaktlinjer fysisk til stede kl ' + h, style: "text-align:center; padding:7px 0; font-size:11px; font-weight:600; font-family:'IBM Plex Mono',monospace; border-left:1px solid #e6ebe9; background:" + bg + '; color:' + col + ';' } })
    const homeArr = this.homeByHour(legeDayLines)
    const totalsHome = homeArr.map((count: AnyObj, h: AnyObj) => ({ count: count ? String(count) : '·', title: count + ' vaktlinjer på hjemmevakt kl ' + h, style: "text-align:center; padding:7px 0; font-size:11px; font-weight:500; font-family:'IBM Plex Mono',monospace; border-left:1px solid #eee3d6; color:" + (count ? '#8a6a2e' : '#c9beb0') + ';' }))

    const assignedIds: AnyObj = {}; dayLines.forEach((l: AnyObj) => l.tasks.forEach((t: AnyObj) => assignedIds[t] = true))
    const taskRows = CATS.map((cn: AnyObj) => {
      const rows = allTasks.filter((t: AnyObj) => t.cat === cn && assignedIds[t.id]).map((t: AnyObj) => {
        const rule = S.taskRules[t.id]; const min = rule ? rule.min : 0
        const cells = Array.from({ length: 24 }, (_, h) => {
          const c = dayLines.filter((l: AnyObj) => l.tasks.includes(t.id) && l.hours[h] === 1).length
          const home = dayLines.filter((l: AnyObj) => l.tasks.includes(t.id) && l.hours[h] === 2).length
          let bg = '#fafbfb', col = '#c3ccd2', label = '·'
          if (c > 0) { if (c >= 3) { bg = '#2c5f92'; col = '#fff' } else if (c === 2) { bg = '#8fb4d8'; col = '#12314d' } else { bg = '#dce8f4'; col = '#294a68' } label = String(c) }
          else if (home > 0) { bg = 'repeating-linear-gradient(45deg,#e6c07a,#e6c07a 3px,#faf3e2 3px,#faf3e2 6px)'; col = '#8a6a2e'; label = String(home) }
          if (min && c < min) { bg = '#e5484d'; col = '#fff'; label = String(c) }
          return { label, title: t.label + ' · kl ' + h + ': ' + c + ' til stede' + (home ? (', ' + home + ' hjemmevakt') : '') + (min ? (' (krav ≥' + min + ')') : ''), style: "display:flex; align-items:center; justify-content:center; min-height:32px; font-size:10px; font-weight:600; font-family:'IBM Plex Mono',monospace; border-left:1px solid #eef2f4; background:" + bg + '; color:' + col + ';' }
        })
        return { id: t.id, label: t.label, dotStyle: 'flex:0 0 auto; width:7px; height:7px; border-radius:50%; background:' + (t.critical ? '#b23b3b' : '#c3ccd2') + ';', hasRule: !!min, ruleLabel: '≥' + min, rowStyle: 'display:grid; grid-template-columns:238px repeat(24, 1fr); border-top:1px solid #edf1f3; min-height:32px;', cells }
      })
      return { name: cn, rows, headerStyle: 'grid-column:1 / -1; padding:6px 12px; font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:.5px; color:#6a7883; background:#eef2f4;' }
    }).filter((g: AnyObj) => g.rows.length)

    const CURRENT = '__current__'
    const currentScn = { lines: S.lines, groups: S.groups, customTasks: S.customTasks, taskRules: S.taskRules, taskOverrides: S.taskOverrides, ruleConfig: S.ruleConfig, dayTypes: S.dayTypes, splitDays: S.splitDays }
    const names = Object.keys(S.scenarios)
    const cmpOptions = [{ key: CURRENT, label: 'Nåværende (ikke lagret)' }].concat(names.map(n => ({ key: n, label: n })))
    const getScn = (key: AnyObj) => key === CURRENT ? currentScn : S.scenarios[key]
    const cmpReady = view === 'sammenlign'
    let cmpA = S.cmpA || CURRENT, cmpB = S.cmpB || names[0] || CURRENT
    if (cmpA !== CURRENT && names.indexOf(cmpA) < 0) cmpA = CURRENT
    if (cmpB !== CURRENT && names.indexOf(cmpB) < 0) cmpB = names[0] || CURRENT
    const cmpFlt = { group: S.cmpGroup || 'alle', comp: S.cmpComp || 'alle' }
    const groupUnion = Array.from(new Set(([] as AnyObj[]).concat((getScn(cmpA) || {}).groups || [], (getScn(cmpB) || {}).groups || [])))
    let cmpRows: AnyObj[] = [], cmpBarA: AnyObj[] = [], cmpBarB: AnyObj[] = [], cmpDiff: AnyObj[] = [], cmpTags: AnyObj[] = [], cmpOnlyA = '—', cmpOnlyB = '—', cmpNoTags = true, cmpAfterA = '—', cmpAfterB = '—'
    if (cmpReady) {
      const mA = this.metricsFor(getScn(cmpA), cmpFlt); const mB = this.metricsFor(getScn(cmpB), cmpFlt)
      const delta = (a: AnyObj, b: AnyObj, inv?: AnyObj) => { const d = Math.round((b - a) * 100) / 100; const good = inv ? d < 0 : d > 0; const bad = inv ? d > 0 : d < 0; const col = d === 0 ? '#8a97a0' : (good ? '#1f8a5b' : (bad ? '#b23b3b' : '#5b6b78')); return { txt: (d > 0 ? '+' : '') + d, style: 'padding:9px 14px; font-size:13px; font-weight:700; border-bottom:1px solid #eef2f4; border-left:1px solid #eef2f4; color:' + col + ';' } }
      const dRows = [
        { label: 'Vaktlinjer', a: mA.lines, b: mB.lines, d: delta(mA.lines, mB.lines) },
        { label: 'Tildelte oppgaver', a: mA.tasks, b: mB.tasks, d: delta(mA.tasks, mB.tasks) },
        { label: 'Leger til stede (min)', a: mA.min, b: mB.min, d: delta(mA.min, mB.min) },
        { label: 'Leger til stede (maks)', a: mA.max, b: mB.max, d: delta(mA.max, mB.max) },
        { label: 'Natt-bemanning (min kl. 23–06)', a: mA.nightMin, b: mB.nightMin, d: delta(mA.nightMin, mB.nightMin) },
        { label: 'Lege-timer til stede (sum)', a: mA.manH, b: mB.manH, d: delta(mA.manH, mB.manH) },
        { label: 'Hjemmevakt-timer (sum — ikke justert 1:4, alle timer med hjemmevakt telt)', a: mA.homeH, b: mB.homeH, d: delta(mA.homeH, mB.homeH) },
        { label: 'Vakttimer hverdag kl 17–07 (tariff, hj.vakt ÷4)', a: mA.vaktHverdag, b: mB.vaktHverdag, d: delta(mA.vaktHverdag, mB.vaktHverdag, true) },
        { label: 'Vakttimer helg pr. døgn (tariff, hj.vakt ÷4)', a: mA.vaktHelg, b: mB.vaktHelg, d: delta(mA.vaktHelg, mB.vaktHelg, true) },
        { label: 'Vaktlag med arbeidstid etter kl 20', a: mA.after20.length, b: mB.after20.length, d: delta(mA.after20.length, mB.after20.length, true) },
        { label: 'Overlege-timer på vakt (sum)', a: mA.olSum, b: mB.olSum, d: delta(mA.olSum, mB.olSum) },
        { label: 'LiS2/3-timer på vakt (sum)', a: mA.lisSum, b: mB.lisSum, d: delta(mA.lisSum, mB.lisSum) },
        { label: 'AKS-timer på vakt (sum)', a: mA.aksSum, b: mB.aksSum, d: delta(mA.aksSum, mB.aksSum) },
        { label: 'Sykepleier-timer på vakt (sum)', a: mA.splSum, b: mB.splSum, d: delta(mA.splSum, mB.splSum) },
        { label: 'Kritiske oppgaver uten backup', a: mA.noBackup, b: mB.noBackup, d: delta(mA.noBackup, mB.noBackup, true) },
        { label: 'Sårbarheter totalt', a: mA.vulns, b: mB.vulns, d: delta(mA.vulns, mB.vulns, true) },
        { label: 'Sårbarheter (høy)', a: mA.vulnHigh, b: mB.vulnHigh, d: delta(mA.vulnHigh, mB.vulnHigh, true) },
      ]
      cmpRows = dRows.map(r => ({ label: r.label, a: String(r.a), b: String(r.b), delta: r.d.txt, deltaStyle: r.d.style }))
      const tagList = ['KRAV', 'BEMANNING', 'KOMPETANSE', 'BACKUP', 'DEKNING', 'BELASTNING']
      const usedTags = tagList.filter(t => (mA.byTag[t] || 0) || (mB.byTag[t] || 0))
      cmpNoTags = usedTags.length === 0
      cmpTags = usedTags.map(t => { const a = mA.byTag[t] || 0, b = mB.byTag[t] || 0; const d = b - a; const col = d === 0 ? '#8a97a0' : (d < 0 ? '#1f8a5b' : '#b23b3b'); return { tag: t, a: String(a), b: String(b), delta: (d > 0 ? '+' : '') + d, tagStyle: 'display:inline-block; padding:2px 7px; border-radius:5px; font-size:9px; font-weight:700; letter-spacing:.4px; background:#59636b; color:#fff;', deltaStyle: "min-width:26px; text-align:right; font-family:'IBM Plex Mono',monospace; font-weight:700; color:" + col + ';' } })
      const onlyA = Object.keys(mA.taskSet).filter(k => !mB.taskSet[k]).map(k => mA.taskSet[k])
      const onlyB = Object.keys(mB.taskSet).filter(k => !mA.taskSet[k]).map(k => mB.taskSet[k])
      cmpOnlyA = onlyA.length ? onlyA.join(', ') : '—'
      cmpOnlyB = onlyB.length ? onlyB.join(', ') : '—'
      cmpAfterA = mA.after20.length ? mA.after20.join(', ') : '—'
      cmpAfterB = mB.after20.length ? mB.after20.join(', ') : '—'
      const barCell = (v: AnyObj) => { let bg = '#f2f5f6', col = '#3a4a54'; if (v <= 2) { bg = '#f6dede'; col = '#b23b3b' } else if (v <= 4) { bg = '#fbeecd'; col = '#9a6a12' } return "text-align:center; padding:8px 0; font-size:11px; font-weight:600; font-family:'IBM Plex Mono',monospace; border-left:1px solid #eef2f4; background:" + bg + '; color:' + col + ';' }
      cmpBarA = mA.pres.map((v: AnyObj, h: AnyObj) => ({ count: String(v), title: 'A kl ' + h + ': ' + v + ' til stede', style: barCell(v) }))
      cmpBarB = mB.pres.map((v: AnyObj, h: AnyObj) => ({ count: String(v), title: 'B kl ' + h + ': ' + v + ' til stede', style: barCell(v) }))
      cmpDiff = mA.pres.map((v: AnyObj, h: AnyObj) => { const d = mB.pres[h] - v; const bg = d > 0 ? '#e2efe8' : (d < 0 ? '#f6dede' : 'transparent'); const col = d > 0 ? '#1f8a5b' : (d < 0 ? '#b23b3b' : '#b9c2c8'); return { label: d === 0 ? '·' : ((d > 0 ? '+' : '') + d), title: 'kl ' + h + ': B−A = ' + d, style: "text-align:center; padding:8px 0; font-size:11px; font-weight:700; font-family:'IBM Plex Mono',monospace; border-left:1px solid #eef2f4; background:" + bg + '; color:' + col + ';' } })
    }

    const sevTag = (sev: AnyObj) => sev >= 2 ? 'display:inline-block; padding:2px 7px; border-radius:5px; font-size:9px; font-weight:700; letter-spacing:.4px; background:#b23b3b; color:#fff;' : 'display:inline-block; padding:2px 7px; border-radius:5px; font-size:9px; font-weight:700; letter-spacing:.4px; background:#e6c07a; color:#5c4310;'
    const vulnerabilities = vulnsAll.map((v: AnyObj) => ({ line: v.line, tag: v.tag, text: v.text, tagStyle: sevTag(v.sev), cardStyle: 'padding:10px 11px; margin-bottom:8px; background:#fff; border:1px solid #ecdfd7; border-left:3px solid ' + (v.sev >= 2 ? '#b23b3b' : '#d98b4a') + '; border-radius:9px; animation:vk-pop .18s ease;' }))
    const ruleControls = [
      { key: 'belastning', label: 'Belastning: flagg ved ≥ N oppgaver på én linje', on: rc.belastning.on, hasNum: true, num: String(rc.belastning.max) },
      { key: 'minPresent', label: 'Minimumsbemanning: under N leger til stede pr. time', on: rc.minPresent.on, hasNum: true, num: String(rc.minPresent.min) },
      { key: 'kompetanse', label: 'LiS1 alene om kritisk oppgave', on: rc.kompetanse.on, hasNum: false, num: '' },
      { key: 'backup', label: 'Kritisk oppgave uten backup (kun én linje)', on: rc.backup.on, hasNum: false, num: '' },
      { key: 'dekning', label: 'Kritisk oppgave uten dekning / kun hjemmevakt', on: rc.dekning.on, hasNum: false, num: '' },
    ].map(r => ({ label: r.label, on: r.on, hasNum: r.hasNum, num: r.num, onToggle: () => this.toggleRule(r.key), onNum: (e: AnyObj) => this.setRuleParam(r.key, e.target.value) }))

    const hiddenCount = Object.keys(S.taskOverrides || {}).filter(k => S.taskOverrides[k].hidden).length
    const editorCats = CATS.map((cn: AnyObj) => ({
      name: cn,
      onRenameCat: () => this.renameCategory(cn),
      onDeleteCat: () => this.deleteCategory(cn),
      rows: allTasks.filter((t: AnyObj) => t.cat === cn).map((t: AnyObj) => {
        const cnt = countFor(t.id); const rule = S.taskRules[t.id]
        return {
          id: t.id,
          label: t.label, desc: t.desc || '',
          onLabel: (e: AnyObj) => this.editTask(t.id, { label: e.target.value }),
          onDesc: (e: AnyObj) => this.editTask(t.id, { desc: e.target.value }),
          cat: t.cat, onCat: (e: AnyObj) => this.editTask(t.id, { cat: e.target.value }, true),
          critical: !!t.critical, onCrit: (e: AnyObj) => this.editTask(t.id, { critical: e.target.checked }, true),
          ruleLabel: rule ? '≥' + rule.min : 'krav', onRule: () => this.cycleRule(t.id),
          ruleStyle: 'font-size:10px; font-weight:700; padding:3px 8px; border-radius:6px; cursor:pointer; border:1px solid ' + (rule ? '#e6c07a' : '#d7dde1') + '; background:' + (rule ? '#fbeecd' : '#f4f6f7') + '; color:' + (rule ? '#8a6a2e' : '#9aa6ad') + ';',
          countLabel: cnt ? '×' + cnt : '0',
          countStyle: "font-size:10px; font-weight:700; font-family:'IBM Plex Mono',monospace; padding:2px 7px; border-radius:10px; text-align:center; background:" + (cnt ? '#e2efe8' : '#f2dede') + '; color:' + (cnt ? '#2f8a6b' : '#b23b3b') + ';',
          onDelete: () => this.deleteTask(t.id),
        }
      }),
    })).filter((c: AnyObj) => c.rows.length)

    const showLib = S.libOpen && view !== 'sammenlign' && view !== 'oppgliste'
    const showVuln = S.vulnOpen && view !== 'sammenlign' && view !== 'oppgliste'
    let cols = 'minmax(0,1fr)'
    if (showLib && showVuln) cols = '280px minmax(0,1fr) 320px'; else if (showLib) cols = '280px minmax(0,1fr)'; else if (showVuln) cols = 'minmax(0,1fr) 320px'
    const bodyGridStyle = 'flex:1 1 auto; display:grid; grid-template-columns:' + cols + '; min-height:0;'

    return {
      setTavle: () => this.set({ view: 'tavle' }), setTid: () => this.set({ view: 'tidslinje' }), setCmp: () => this.set({ view: 'sammenlign' }), setOpgL: () => this.set({ view: 'oppgliste' }),
      tabTavleStyle: view === 'tavle' ? tabOn : tabOff, tabTidStyle: view === 'tidslinje' ? tabOn : tabOff, tabCmpStyle: view === 'sammenlign' ? tabOn : tabOff, tabOpgLStyle: view === 'oppgliste' ? tabOn : tabOff,
      isTavle: view === 'tavle', isTid: view === 'tidslinje', isCmp: view === 'sammenlign', isOpgL: view === 'oppgliste',
      editorCats, hasHidden: hiddenCount > 0, hiddenLabel: hiddenCount + ' skjulte standardoppgaver', restoreHidden: () => this.restoreHidden(),
      levelOpts: this.LEVEL_ORDER.map(k => ({ key: k, label: this.LEVELS[k].label })),
      cmpAfterA, cmpAfterB,

      dayTabs: S.dayTypes.map((dt: AnyObj) => ({ name: dt, onClick: () => this.setActiveDay(dt), onRename: () => this.renameDayType(dt), tabTitle: dt === S.activeDay ? 'Aktiv dagtype — dobbeltklikk for å endre navn' : 'Vis ' + dt, showEdit: dt === S.activeDay, showRemove: dt === S.activeDay && S.dayTypes.length > 1, onRemove: () => this.removeDayType(dt), style: 'padding:4px 11px; border-radius:6px; border:0; cursor:pointer; font-weight:600; font-size:12px; background:' + (dt === S.activeDay ? '#2f8a6b' : 'transparent') + '; color:' + (dt === S.activeDay ? '#fff' : '#8ba69a') + ';' })),
      addDayType: () => this.addDayType(),
      splitOn: S.splitDays, toggleSplit: () => this.toggleSplit(),
      activeDayLabel: S.activeDay,
      cmpDayLabel: 'Dagtype: ' + S.activeDay + ' (bytt øverst i verktøylinjen)',
      isTlOppgaverLegend: S.tlMode === 'oppgaver' && this.tweaks.visForklaring, isTlLinjerLegend: S.tlMode === 'linjer' && this.tweaks.visForklaring,
      showKpi: this.tweaks.visKpi,
      showLegend: this.tweaks.visForklaring,

      undo: () => this.undo(), redo: () => this.redo(), undoStyle: iconBtn(this.past.length > 0), redoStyle: iconBtn(this.future.length > 0),
      toggleLib: () => this.set({ libOpen: !S.libOpen }), toggleVuln: () => this.set({ vulnOpen: !S.vulnOpen }),
      libBtnStyle: ghost(S.libOpen), vulnBtnStyle: ghost(S.vulnOpen), bodyGridStyle, showLib, showVuln,

      nameInput: S.nameInput, onNameInput: (e: AnyObj) => this.setState({ nameInput: e.target.value }), saveScenario: () => this.saveScenario(),
      scenarioNames: names, selName: S.selName, onSelScenario: (e: AnyObj) => { const v = e.target.value; this.setState({ selName: v }); if (v) this.loadScenario(v) },
      deleteScenario: () => this.deleteScenario(), resetDefaults: () => this.resetDefaults(),
      presetOptions: this.presetDefs().map((p: AnyObj) => ({ key: p.key, label: p.label })),
      onLoadPreset: (e: AnyObj) => { const v = e.target.value; if (v) { this.loadPreset(v); e.target.value = '' } },

      search: S.search, onSearch: (e: AnyObj) => this.setState({ search: e.target.value }), libraryCats,
      customLabel: S.customLabel, onCustomLabel: (e: AnyObj) => this.setState({ customLabel: e.target.value }),
      customCrit: S.customCrit, onCustomCrit: (e: AnyObj) => this.setState({ customCrit: e.target.checked }),
      customCat: S.customCat, onCustomCat: (e: AnyObj) => this.setState({ customCat: e.target.value }), catNames: CATS,
      addCategory: () => this.addCategory(),
      addCustomTask: () => this.addCustomTask(),

      groupByGruppe: () => this.set({ groupBy: 'gruppe' }), groupByKomp: () => this.set({ groupBy: 'kompetanse' }),
      gbGruppeStyle: seg(S.groupBy === 'gruppe'), gbKompStyle: seg(S.groupBy === 'kompetanse'),
      compactOn: S.compactLines, toggleCompact: () => this.set({ compactLines: !S.compactLines }),
      compactFullStyle: seg(!S.compactLines), compactSlimStyle: seg(S.compactLines),
      compFilter: S.compFilter, onCompFilter: (e: AnyObj) => this.set({ compFilter: e.target.value }),
      showGroupAdd: S.groupBy === 'gruppe',
      kpis, boardGroups, groupOptions: S.groups, addGroup: () => this.addGroup(), dragOver: (e: AnyObj) => e.preventDefault(),

      tlLinjer: () => this.set({ tlMode: 'linjer' }), tlOppgaver: () => this.set({ tlMode: 'oppgaver' }),
      tlLinjerStyle: seg(S.tlMode === 'linjer'), tlOppgaverStyle: seg(S.tlMode === 'oppgaver'),
      isTlLinjer: S.tlMode === 'linjer', isTlOppgaver: S.tlMode === 'oppgaver',
      tlHint: S.tlMode === 'linjer' ? 'Klikk i rutenettet: ikke dekket → til stede → hjemmevakt. Dra oppgaver på navnet.' : 'Tall = antall til stede som dekker oppgaven. Rødt = under krav.',
      tlCorner: S.tlMode === 'linjer' ? 'Vaktlinje / time' : 'Oppgave / time',
      hourHeaders, tlGroups, totalsPresent, totalsHome, taskRows, noTaskRows: taskRows.length === 0,
      tlSum: S.tlSum || 'ANDRE', onTlSum: (e: AnyObj) => this.set({ tlSum: e.target.value }),
      tlSumOptions: [{ key: 'ANDRE', label: 'Annet helsepersonell' }, { key: 'AKS', label: 'AKS' }, { key: 'SPL', label: 'Sykepleiere' }, { key: 'HSEK', label: 'Helsesekretærer' }, { key: 'HFA', label: 'Helsefagarbeidere' }, { key: 'ALLE', label: 'Alle yrkesgrupper' }, { key: 'OL', label: 'Overleger' }, { key: 'LiS23', label: 'LiS2/3' }, { key: 'LiS1', label: 'LiS1' }],
      totalsExtra: (() => { const key = S.tlSum || 'ANDRE'; const f = key === 'ALLE' ? (() => true) : (key === 'ANDRE' ? ((l: AnyObj) => !this.isLege(l)) : ((l: AnyObj) => this.hasLevel(l, key))); const arr = this.presentByHour(dayLines.filter(f)); return arr.map((count: AnyObj, h: AnyObj) => ({ count: count ? String(count) : '·', title: count + ' til stede kl ' + h + ' (valgt sum)', style: "text-align:center; padding:7px 0; font-size:11px; font-weight:600; font-family:'IBM Plex Mono',monospace; border-left:1px solid #dde6ef; color:" + (count ? '#2c5f92' : '#b9c6d2') + '; background:#f4f8fb;' })) })(),

      cmpReady, cmpNotReady: !cmpReady, cmpA, cmpB, onCmpA: (e: AnyObj) => this.set({ cmpA: e.target.value }), onCmpB: (e: AnyObj) => this.set({ cmpB: e.target.value }),
      cmpOptions,
      cmpALabel: cmpA === CURRENT ? 'Nåværende' : cmpA, cmpBLabel: cmpB === CURRENT ? 'Nåværende' : cmpB,
      cmpGroup: S.cmpGroup || 'alle', onCmpGroup: (e: AnyObj) => this.set({ cmpGroup: e.target.value }),
      cmpGroupOptions: ['alle'].concat(groupUnion),
      cmpComp: S.cmpComp || 'alle', onCmpComp: (e: AnyObj) => this.set({ cmpComp: e.target.value }),
      cmpCompOptions: [{ key: 'alle', label: 'All kompetanse' }, { key: 'LEGER', label: 'Alle leger' }, { key: 'OL', label: 'Overleger' }, { key: 'LiS23', label: 'LiS2/3' }, { key: 'LiS1', label: 'LiS1' }, { key: 'AKS', label: 'AKS' }, { key: 'SPL', label: 'Sykepleiere' }, { key: 'HSEK', label: 'Helsesekretærer' }, { key: 'HFA', label: 'Helsefagarbeidere' }],
      cmpRows, cmpBarA, cmpBarB, cmpDiff, cmpTags, cmpNoTags, cmpOnlyA, cmpOnlyB, scenarioCountLabel: names.length + ' stk',

      vulnerabilities, noVuln: vulnerabilities.length === 0, vulnCount: String(vulnsAll.length),
      vulnCountStyle: 'margin-left:auto; padding:2px 9px; border-radius:20px; font-size:11px; font-weight:700; background:' + (vulnsAll.length ? '#f6dede' : '#e2efe8') + '; color:' + (vulnsAll.length ? '#b23b3b' : '#2f8a6b') + ';',
      vulnDotColor: vulnsAll.filter((v: AnyObj) => v.sev >= 2).length ? '#b23b3b' : (vulnsAll.length ? '#d98b4a' : '#2f8a6b'), ruleControls,

      hasToast: !!S.toast, toast: S.toast,
    }
  }

  renderModal() {
    const m = this.state.modal
    if (!m) return null
    const isPrompt = m.kind === 'prompt'
    return (
      <div role="dialog" aria-modal="true" aria-label={m.title} onClick={() => this.closeModal()} style={css('position:fixed; inset:0; background:rgba(10,20,15,.45); display:flex; align-items:center; justify-content:center; z-index:100;')}>
        <div onClick={(e: AnyObj) => e.stopPropagation()} style={css('width:min(420px, 92vw); background:#fff; border-radius:14px; padding:20px 22px; box-shadow:0 18px 50px rgba(10,24,18,.35);')}>
          <div style={css('font-size:15px; font-weight:700; color:#16202b; margin-bottom:8px;')}>{m.title}</div>
          {m.message && (<div style={css('font-size:13px; color:#4a5a64; line-height:1.5; margin-bottom:14px;')}>{m.message}</div>)}
          {isPrompt && (
            <Fragment>
              {m.label && (<label htmlFor="vk-modal-input" style={css('display:block; font-size:11.5px; color:#6a7883; margin-bottom:5px;')}>{m.label}</label>)}
              <input id="vk-modal-input" autoFocus value={m.value || ''} placeholder={m.placeholder || ''}
                onChange={(e: AnyObj) => this.onModalInput(e.target.value)}
                onKeyDown={(e: AnyObj) => { if (e.key === 'Enter') this.submitModal(); else if (e.key === 'Escape') this.closeModal() }}
                style={css('width:100%; padding:9px 11px; border-radius:8px; border:1px solid #cfd7dc; font-size:13px; color:#16202b; margin-bottom:16px;')} />
            </Fragment>
          )}
          <div style={css('display:flex; justify-content:flex-end; gap:9px;')}>
            <button onClick={() => this.closeModal()} style={css('padding:8px 15px; border-radius:8px; border:1px solid #cfd7dc; background:#fff; color:#4a5a64; font-size:12.5px; font-weight:600; cursor:pointer;')}>Avbryt</button>
            <button autoFocus={!isPrompt} onClick={() => this.submitModal()} style={css('padding:8px 15px; border-radius:8px; border:0; background:' + (m.danger ? '#b23b3b' : '#2f8a6b') + '; color:#fff; font-size:12.5px; font-weight:700; cursor:pointer;')}>{m.okLabel || 'OK'}</button>
          </div>
        </div>
      </div>
    )
  }

  renderReport() {
    const R: ReportData = this.reportData()
    const genDate = new Date().toLocaleDateString('nb-NO', { year: 'numeric', month: 'long', day: 'numeric' })
    const hours = Array.from({ length: 24 }, (_, h) => h)
    return (
      <div className="print-report" aria-hidden="true">
        <div className="pr-head">
          <h1>{R.title}</h1>
          <div className="pr-meta">Generert {genDate} · {R.scenarios.length} scenario(er): {R.scenarios.map((s: AnyObj) => s.name).join(' · ')}</div>
        </div>

        {R.scenarios.map((s: AnyObj, si: number) => (
          <section className={'pr-scenario' + (si > 0 ? ' pr-break' : '')} key={s.name + si}>
            <h2 className="pr-scn-title">{si + 1}. {s.name}</h2>
            <div className="pr-meta">{s.split ? 'Egne vaktlag pr. dagtype' : 'Felles vaktlag for alle dagtyper'} · Dagtyper: {s.dayTypes.join(', ')}</div>

            {s.days.map((d: AnyObj) => (
              <div className="pr-day" key={d.day}>
                <h3>{d.day}</h3>
                <div className="pr-kpi">Vaktlinjer: {d.lineCount} · Leger til stede: {d.present} · Natt-bemanning (min kl. 23–06): {d.night}</div>

                <h4>Oversikt</h4>
                <table className="pr-table">
                  <thead><tr><th>Vaktlinje</th><th>Gruppe</th><th>Kompetanse</th><th>Dekning</th><th>Oppgaver</th></tr></thead>
                  <tbody>
                    {d.lines.map((l: AnyObj, li: number) => (
                      <tr key={li}><td>{l.name}</td><td>{l.group}</td><td>{l.comp}</td><td>{l.coverage}</td><td>{l.tasks}</td></tr>
                    ))}
                  </tbody>
                </table>

                <h4>Tidslinje — vaktlinjer <span className="pr-legend">(T = til stede · H = hjemmevakt · tom = ikke dekket)</span></h4>
                <table className="pr-grid">
                  <thead><tr><th className="pr-grid-name">Vaktlinje / time</th>{hours.map((h) => (<th key={h}>{h}</th>))}</tr></thead>
                  <tbody>
                    {d.lines.map((l: AnyObj, li: number) => (
                      <tr key={li}><td className="pr-grid-name">{l.name}</td>{l.cells.map((c: AnyObj, ci: number) => (<td key={ci} className={'pr-c' + c.st}>{c.g}</td>))}</tr>
                    ))}
                    <tr className="pr-grid-tot"><td className="pr-grid-name">Leger til stede</td>{d.totalsPresent.map((v: AnyObj, ci: number) => (<td key={ci}>{v}</td>))}</tr>
                    <tr className="pr-grid-tot"><td className="pr-grid-name">På hjemmevakt</td>{d.totalsHome.map((v: AnyObj, ci: number) => (<td key={ci}>{v}</td>))}</tr>
                  </tbody>
                </table>

                <h4>Tidslinje — oppgavedekning <span className="pr-legend">(tall = antall til stede · ! = under krav)</span></h4>
                {d.taskGrid.length === 0 ? (<div className="pr-none">Ingen oppgaver tildelt på {d.day}.</div>) : (
                  <table className="pr-grid">
                    <thead><tr><th className="pr-grid-name">Oppgave / time</th>{hours.map((h) => (<th key={h}>{h}</th>))}</tr></thead>
                    <tbody>
                      {d.taskGrid.map((t: AnyObj, ti: number) => (
                        <tr key={ti}><td className="pr-grid-name">{t.critical ? '● ' : ''}{t.label}{t.min ? ' (' + t.min + ')' : ''}</td>{t.cells.map((c: AnyObj, ci: number) => (<td key={ci} className={c.under ? 'pr-under' : ''}>{c.label}{c.under ? '!' : ''}</td>))}</tr>
                      ))}
                    </tbody>
                  </table>
                )}

                <h4>Sårbarheter ({d.vulns.length})</h4>
                {d.vulns.length === 0 ? (<div className="pr-none">Ingen sårbarheter flagget.</div>) : (
                  <ul className="pr-vulns">
                    {d.vulns.map((v: AnyObj, vi: number) => (
                      <li key={vi} className={v.high ? 'pr-high' : ''}><strong>{v.tag}</strong> · {v.line}: {v.text}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}

            <div className="pr-day">
              <h3>Oppgavebibliotek</h3>
              {s.library.length === 0 ? (<div className="pr-none">Ingen oppgaver i registeret.</div>) : s.library.map((cat: AnyObj, ci: number) => (
                <div key={ci}>
                  <h4>{cat.cat}</h4>
                  <table className="pr-table">
                    <thead><tr><th>Oppgave</th><th>Kritisk</th><th>Krav</th><th>Bruk</th></tr></thead>
                    <tbody>
                      {cat.tasks.map((t: AnyObj, ti: number) => (
                        <tr key={ti}><td>{t.critical ? '● ' : ''}{t.label}</td><td>{t.critical ? 'Ja' : 'Nei'}</td><td>{t.rule}</td><td>{t.usage ? '×' + t.usage : '0'}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          </section>
        ))}

        <section className="pr-day pr-break">
          <h2 className="pr-scn-title">Sammenligning av scenarier</h2>
          <div className="pr-meta">Nøkkeltall for gjeldende dagtype, én kolonne per scenario. Tariff-vakttimer teller hjemmevakt 1:4.</div>
          <table className="pr-table pr-compare">
            <thead><tr><th>Nøkkeltall</th>{R.compare.scenarios.map((n: AnyObj, ci: number) => (<th key={ci}>{n}</th>))}</tr></thead>
            <tbody>
              {R.compare.rows.map((row: AnyObj, ri: number) => (
                <tr key={ri}><td>{row.label}</td>{row.values.map((v: AnyObj, ci: number) => (<td key={ci}>{v}</td>))}</tr>
              ))}
            </tbody>
          </table>
        </section>

        <div className="pr-foot">Vaktlag på huset — planleggings- og diskusjonsverktøy. Ikke pasientdata.</div>
      </div>
    )
  }

  render() {
    const V: AnyObj = this.renderVals()
    return (
      <Fragment>
      <div className="app-screen" style={css('display:flex; flex-direction:column; height:100vh; min-height:100vh; background:#e7eaec;')}>

        {/* ===== HEADER ===== */}
        <header style={css('flex:0 0 auto; display:flex; align-items:center; gap:14px; padding:11px 18px; background:#122019; color:#f3f7f5; border-bottom:3px solid #2f8a6b;')}>
          <div style={css('display:flex; align-items:baseline; gap:11px; min-width:0;')}>
            <div style={css('width:12px; height:12px; border-radius:3px; background:#2f8a6b; flex:0 0 auto;')} />
            <div style={css('min-width:0;')}>
              <div style={css('font-size:15px; font-weight:700; letter-spacing:.2px; white-space:nowrap;')}>Vaktlag på huset</div>
              <div style={css("font-size:10.5px; color:#9bb3a8; font-family:'IBM Plex Mono',monospace; white-space:nowrap;")}>kompetanse · oppgaver · sårbarhet</div>
            </div>
          </div>

          <div style={css('display:flex; gap:2px; background:#0b1712; padding:3px; border-radius:9px;')}>
            <button onClick={V.setTavle} style={css(V.tabTavleStyle)}>Tavle</button>
            <button onClick={V.setTid} style={css(V.tabTidStyle)}>Tidslinje</button>
            <button onClick={V.setCmp} style={css(V.tabCmpStyle)}>Sammenlign</button>
            <button onClick={V.setOpgL} style={css(V.tabOpgLStyle)}>Oppgavebibliotek</button>
          </div>

          <div style={css('display:flex; flex-direction:column; gap:2px; border:1px solid #2f8a6b; border-radius:10px; padding:4px 6px 5px; background:#0b1712;')}>
            <div style={css('font-size:8.5px; font-weight:700; letter-spacing:.8px; color:#7fa593; text-align:center;')}>DAG</div>
            <div style={css('display:flex; align-items:center; gap:3px;')}>
              {V.dayTabs.map((d: AnyObj, i: number) => (
                <span key={i} style={css('display:flex; align-items:center;')}>
                  <button onClick={d.onClick} onDoubleClick={d.onRename} title={d.tabTitle} style={css(d.style)}>{d.name}</button>
                  {d.showEdit && (
                    <button onClick={d.onRename} title="Endre navn på dagtypen" style={css('border:0; background:transparent; color:#bfe6d5; cursor:pointer; font-size:11px; padding:0 2px;')}>✎</button>
                  )}
                  {d.showRemove && (
                    <button onClick={d.onRemove} title="Fjern dagtype" style={css('border:0; background:transparent; color:#e2a3a1; cursor:pointer; font-size:12px; padding:0 2px;')}>×</button>
                  )}
                </span>
              ))}
              <button onClick={V.addDayType} title="Legg til dagtype (kopierer aktiv dag)" style={css('width:22px; height:22px; border-radius:6px; border:1px dashed #2c4239; background:transparent; color:#8ba69a; font-size:13px; cursor:pointer;')}>+</button>
            </div>
            <label title="PÅ: hver dagtype har sine egne vaktlag (velg dager på hvert kort). AV: alle vaktlag finnes på alle dagtyper." style={css('display:flex; align-items:center; justify-content:center; gap:4px; font-size:9px; color:#8ba69a; cursor:pointer; padding-top:1px;')}>
              <input type="checkbox" checked={V.splitOn} onChange={V.toggleSplit} style={css('width:11px; height:11px; margin:0;')} /> egne vaktlag pr. dag
            </label>
          </div>

          <div style={css('display:flex; gap:5px;')}>
            <button onClick={V.undo} title="Angre" aria-label="Angre" style={css(V.undoStyle)}>↶</button>
            <button onClick={V.redo} title="Gjenta" aria-label="Gjenta" style={css(V.redoStyle)}>↷</button>
          </div>
          <div style={css('display:flex; gap:6px;')}>
            <button onClick={V.toggleLib} title="Vis/skjul oppgavebibliotek" style={css(V.libBtnStyle)}>☰ Oppgaver</button>
            <button onClick={V.toggleVuln} title="Vis/skjul sårbarhet" style={css(V.vulnBtnStyle)}>⚠ Sårbarhet</button>
          </div>

          <div style={css('flex:1 1 auto;')} />

          <div style={css('display:flex; align-items:center; gap:7px;')}>
            <span style={css("font-size:10.5px; color:#9bb3a8; font-family:'IBM Plex Mono',monospace;")}>UTGANGSPUNKT</span>
            <select value="" onChange={V.onLoadPreset} title="Hent et innebygd utgangspunkt (erstatter gjeldende oppsett — kan angres)" style={css('padding:7px 8px; border-radius:7px; border:1px solid #2c4239; background:#0b1712; color:#f3f7f5; font-size:12px; max-width:180px;')}>
              <option value="">Hent utgangspunkt…</option>
              {V.presetOptions.map((p: AnyObj) => (<option key={p.key} value={p.key}>{p.label}</option>))}
            </select>
          </div>

          <div style={css('display:flex; align-items:center; gap:7px;')}>
            <span style={css("font-size:10.5px; color:#9bb3a8; font-family:'IBM Plex Mono',monospace;")}>SCENARIO</span>
            <input value={V.nameInput} onChange={V.onNameInput} placeholder="Navngi…" style={css("width:130px; padding:7px 10px; border-radius:7px; border:1px solid #2c4239; background:#0b1712; color:#f3f7f5; font-family:'IBM Plex Sans',sans-serif; font-size:12px;")} />
            <button onClick={V.saveScenario} style={css('padding:7px 12px; border-radius:7px; border:0; background:#2f8a6b; color:#fff; font-weight:600; font-size:12px; cursor:pointer;')}>Lagre</button>
            <select value={V.selName} onChange={V.onSelScenario} style={css('padding:7px 8px; border-radius:7px; border:1px solid #2c4239; background:#0b1712; color:#f3f7f5; font-size:12px; max-width:120px;')}>
              <option value="">Hent…</option>
              {V.scenarioNames.map((sn: AnyObj) => (<option key={sn} value={sn}>{sn}</option>))}
            </select>
            <button onClick={V.deleteScenario} title="Slett valgt" style={css('padding:7px 9px; border-radius:7px; border:1px solid #57302f; background:transparent; color:#e2a3a1; font-size:12px; cursor:pointer;')}>Slett</button>
            <button onClick={V.resetDefaults} title="Nullstill til standard" style={css('padding:7px 9px; border-radius:7px; border:1px solid #2c4239; background:transparent; color:#9bb3a8; font-size:12px; cursor:pointer;')}>Nullstill</button>
          </div>

          <div style={css('display:flex; align-items:center; gap:6px; padding-left:8px; border-left:1px solid #24382f;')}>
            <button onClick={() => this.exportWork()} title="Last ned alt arbeid som fil (backup / deling / flytt mellom maskiner)" aria-label="Eksporter arbeid til fil" style={css('padding:7px 10px; border-radius:7px; border:1px solid #2c4239; background:transparent; color:#bfe6d5; font-size:12px; cursor:pointer;')}>⤓ Eksporter</button>
            <button onClick={() => this.triggerImport()} title="Hent arbeid fra en tidligere eksportert fil" aria-label="Importer arbeid fra fil" style={css('padding:7px 10px; border-radius:7px; border:1px solid #2c4239; background:transparent; color:#bfe6d5; font-size:12px; cursor:pointer;')}>⤒ Importer</button>
            <button onClick={() => this.printReport()} title="Skriv ut / lagre som PDF (samlet rapport)" aria-label="Skriv ut rapport som PDF" style={css('padding:7px 10px; border-radius:7px; border:0; background:#2f8a6b; color:#fff; font-weight:600; font-size:12px; cursor:pointer;')}>🖨 Rapport</button>
          </div>
        </header>

        {/* ===== BODY ===== */}
        <div style={css(V.bodyGridStyle)}>

          {/* LEFT: task library */}
          {V.showLib && (
            <aside style={css('border-right:1px solid #d3dade; background:#f3f5f6; display:flex; flex-direction:column; min-height:0;')}>
              <div style={css('padding:14px 16px 10px; border-bottom:1px solid #e0e5e8;')}>
                <div style={css('font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:.6px; color:#4a5b66;')}>Oppgavebibliotek</div>
                <div style={css('font-size:11px; color:#7c8a93; margin-top:3px; line-height:1.4;')}>Dra en oppgave inn på en vaktlinje. <span style={css('color:#b23b3b; font-weight:600;')}>●</span> kritisk · <span style={css('color:#8a6a2e; font-weight:600;')}>≥1</span> regel/krav.</div>
                <input value={V.search} onChange={V.onSearch} placeholder="Søk oppgave…" style={css("margin-top:9px; width:100%; padding:7px 10px; border-radius:7px; border:1px solid #ccd4d8; background:#fff; font-family:'IBM Plex Sans',sans-serif; font-size:12px;")} />
              </div>
              <div style={css('flex:1 1 auto; overflow-y:auto; padding:8px 12px 16px;')}>
                {V.libraryCats.map((cat: AnyObj) => (
                  <div key={cat.name} style={css('margin-top:12px;')}>
                    <div style={css('font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:.7px; color:#8a97a0; padding:0 2px 6px;')}>{cat.name}</div>
                    <div style={css('display:flex; flex-direction:column; gap:6px;')}>
                      {cat.tasks.map((task: AnyObj) => (
                        <div key={task.id} style={css(task.chipStyle)}>
                          <span draggable onDragStart={task.onDragStart} title="Dra til en vaktlinje" style={css('display:flex; align-items:center; gap:8px; flex:1 1 auto; cursor:grab; min-width:0;')}>
                            <span title={task.crit ? 'Kritisk oppgave' : 'Oppgave'} style={css(task.dotStyle)} />
                            <span style={css('flex:1 1 auto; min-width:0;')}>{task.label}</span>
                            {task.crit && (<span aria-label="kritisk oppgave" title="Kritisk oppgave" style={css('flex:0 0 auto; font-weight:800; color:#b23b3b; font-size:12px; line-height:1;')}>!</span>)}
                          </span>
                          <span style={css(task.countStyle)} title="Antall vaktlinjer med oppgaven">{task.countLabel}</span>
                          <button onClick={task.onRule} title="Krav: minst N til stede hver time (klikk for å endre)" style={css(task.ruleStyle)}>{task.ruleLabel}</button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
                <div style={css('margin-top:18px; padding-top:14px; border-top:1px dashed #ccd4d8;')}>
                  <div style={css('font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:.7px; color:#8a97a0; padding-bottom:7px;')}>Egen oppgave</div>
                  <input value={V.customLabel} onChange={V.onCustomLabel} placeholder="Beskriv oppgave…" style={css('width:100%; padding:7px 10px; border-radius:7px; border:1px solid #ccd4d8; background:#fff; font-size:12px;')} />
                  <div style={css('display:flex; align-items:center; gap:8px; margin:8px 0;')}>
                    <span style={css('font-size:11px; color:#7c8a93;')}>Kategori</span>
                    <select value={V.customCat} onChange={V.onCustomCat} style={css('flex:1 1 auto; font-size:11.5px; padding:5px 7px; border-radius:6px; border:1px solid #ccd4d8; background:#fff;')}>
                      {V.catNames.map((cn: AnyObj) => (<option key={cn} value={cn}>{cn}</option>))}
                    </select>
                  </div>
                  <label style={css('display:flex; align-items:center; gap:7px; margin:0 2px 8px; font-size:12px; color:#4a5b66; cursor:pointer;')}>
                    <input type="checkbox" checked={V.customCrit} onChange={V.onCustomCrit} /> Kritisk oppgave
                  </label>
                  <button onClick={V.addCustomTask} style={css('width:100%; padding:8px; border-radius:7px; border:1px dashed #9fb0b8; background:#fff; color:#3a4a54; font-weight:600; font-size:12px; cursor:pointer;')}>+ Legg til i bibliotek</button>
                </div>
              </div>
            </aside>
          )}

          {/* CENTER */}
          <main style={css('min-height:0; overflow:auto; position:relative;')}>

            {/* ===== TAVLE ===== */}
            {V.isTavle && (
              <div style={css('padding:14px 18px 40px;')}>
                <div style={css('display:flex; align-items:center; gap:14px; margin-bottom:12px; flex-wrap:wrap;')}>
                  <div style={css('display:flex; align-items:center; gap:7px;')}>
                    <span style={css('font-size:11px; color:#7c8a93; font-weight:600;')}>Grupper etter</span>
                    <div style={css('display:flex; gap:2px; background:#dde3e6; padding:2px; border-radius:7px;')}>
                      <button onClick={V.groupByGruppe} style={css(V.gbGruppeStyle)}>Gruppe</button>
                      <button onClick={V.groupByKomp} style={css(V.gbKompStyle)}>Kompetanse</button>
                    </div>
                  </div>
                  <div style={css('display:flex; align-items:center; gap:7px;')}>
                    <span style={css('font-size:11px; color:#7c8a93; font-weight:600;')}>Vis</span>
                    <select value={V.compFilter} onChange={V.onCompFilter} style={css('font-size:12px; padding:6px 8px; border-radius:7px; border:1px solid #cdd6db; background:#fff;')}>
                      <option value="alle">Alle</option>
                      <option value="OL">Kun overleger</option>
                      <option value="LiS23">Kun LiS2/3</option>
                      <option value="LiS1">Kun LiS1</option>
                      <option value="AKS">Kun AKS</option>
                      <option value="SPL">Kun sykepleiere</option>
                      <option value="HSEK">Kun helsesekretærer</option>
                      <option value="HFA">Kun helsefagarbeidere</option>
                      <option value="ANDRE">Annet helsepersonell (alle)</option>
                    </select>
                  </div>
                  <div style={css('display:flex; align-items:center; gap:7px;')}>
                    <span style={css('font-size:11px; color:#7c8a93; font-weight:600;')}>Visning</span>
                    <div style={css('display:flex; gap:2px; background:#dde3e6; padding:2px; border-radius:7px;')}>
                      <button onClick={V.compactOn ? V.toggleCompact : undefined} title="Full visning — vis kompetanse, oppgaver og dekning" style={css(V.compactFullStyle)}>Full</button>
                      <button onClick={V.compactOn ? undefined : V.toggleCompact} title="Kompakt — vis bare navn og farge pr. vaktlinje" style={css(V.compactSlimStyle)}>Kompakt</button>
                    </div>
                  </div>
                  <div style={css('flex:1 1 auto;')} />
                  {V.showGroupAdd && (
                    <button onClick={V.addGroup} style={css('padding:8px 13px; border-radius:8px; border:1px solid #b7c0c6; background:#fff; color:#4a5b66; font-weight:600; font-size:12px; cursor:pointer;')}>+ Ny gruppe</button>
                  )}
                </div>

                {V.showKpi && (
                  <div style={css('display:flex; gap:10px; flex-wrap:wrap; margin-bottom:14px;')}>
                    {V.kpis.map((k: AnyObj, i: number) => (
                      <div key={i} style={css(k.style)}>
                        <div style={css('font-size:10px; text-transform:uppercase; letter-spacing:.5px; color:#8a97a0; font-weight:700;')}>{k.label}</div>
                        <div style={css('font-size:19px; font-weight:700; color:#1c2b23; margin-top:2px;')}>{k.value}</div>
                        <div style={css('font-size:10.5px; color:#7c8a93; margin-top:1px;')}>{k.sub}</div>
                      </div>
                    ))}
                  </div>
                )}

                {V.showLegend && (
                  <div style={css('display:flex; align-items:center; gap:14px; margin-bottom:14px; font-size:11px; color:#6a7883; flex-wrap:wrap;')}>
                    <span style={css('display:flex; align-items:center; gap:6px;')}><span style={css('width:20px; height:11px; border-radius:2px; background:#2f8a6b;')} /> til stede</span>
                    <span style={css('display:flex; align-items:center; gap:6px;')}><span style={css('width:20px; height:11px; border-radius:2px; background:repeating-linear-gradient(45deg,#2f8a6b,#2f8a6b 3px,#dfeee7 3px,#dfeee7 6px);')} /> hjemmevakt</span>
                    <span style={css('display:flex; align-items:center; gap:6px;')}><span style={css('width:20px; height:11px; border-radius:2px; background:#e6ebe9;')} /> ikke dekket</span>
                    <span style={css('color:#9aa6ad;')}>— klikk i dekningsbåndet for å veksle</span>
                  </div>
                )}

                {V.boardGroups.map((grp: AnyObj, gi: number) => (
                  <div key={gi} style={css(grp.sectionStyle)}>
                    <div style={css('display:flex; align-items:center; gap:9px; margin:0 2px 9px;')}>
                      <span style={css(grp.dotStyle)} />
                      {grp.editable && (
                        <input value={grp.name} onChange={grp.onRename} style={css('font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:.6px; color:#3a4a54; border:0; background:transparent; padding:2px 0; width:220px;')} />
                      )}
                      {grp.readonly && (
                        <span style={css('font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:.6px; color:#3a4a54;')}>{grp.name}</span>
                      )}
                      <span style={css("font-size:11px; color:#9aa6ad; font-family:'IBM Plex Mono',monospace;")}>{grp.countLabel}</span>
                      <div style={css('flex:1 1 auto;')} />
                      {grp.editable && (<>
                        <button onClick={grp.onAddLine} style={css('padding:4px 10px; border-radius:6px; border:1px solid #cdd6db; background:#fff; color:#5b6b78; font-size:11px; cursor:pointer;')}>+ linje</button>
                        <button onClick={grp.onDelete} title={'Slett gruppen «' + grp.name + '» (vaktlinjene flyttes til første gruppe)'} style={css('padding:4px 9px; border-radius:6px; border:1px solid #e2c4c3; background:#fff; color:#b23b3b; font-size:10.5px; font-weight:600; cursor:pointer;')}>× gruppe</button>
                      </>)}
                    </div>

                    <div style={css('display:flex; flex-direction:column; gap:10px;')}>
                      {grp.lines.map((line: AnyObj) => V.compactOn ? (
                        <div key={line.id} onDrop={line.onDrop} onDragOver={V.dragOver} style={css(line.compactStyle)} title={line.coverageText}>
                          <span style={css(line.dotStyle)} />
                          <input value={line.name} onChange={line.onName} style={css('flex:1 1 auto; min-width:0; font-weight:700; font-size:13px; color:#16202b; border:0; background:transparent; padding:2px 0;')} />
                          {line.badges.map((b: AnyObj, bi: number) => (<span key={bi} style={css(b.style)}>{b.label}</span>))}
                          <div style={css('flex:0 0 168px; display:flex; gap:1px; height:13px; border-radius:3px; overflow:hidden;')}>
                            {line.cells.map((c: AnyObj, ci: number) => (
                              <div key={ci} onClick={c.cycle} title={c.title} style={css(c.miniStyle)} />
                            ))}
                          </div>
                          <div title={line.hoursTitle} style={css('flex:0 0 auto; display:flex; align-items:baseline; gap:3px; padding:2px 7px; border-radius:6px; background:#eef4f1; border:1px solid #d8e6df;')}>
                            <span style={css("font-size:11px; font-weight:700; color:#1f6b57; line-height:1; font-family:'IBM Plex Mono',monospace;")}>{line.hoursTotal}</span>
                            <span style={css('font-size:8px; color:#7c8a93;')}>t</span>
                          </div>
                          <button onClick={line.remove} title={'Fjern vaktlinjen «' + line.name + '»'} style={css('flex:0 0 auto; border:0; background:transparent; color:#c1a3a1; cursor:pointer; font-size:14px; line-height:1; padding:0 2px;')}>×</button>
                        </div>
                      ) : (
                        <div key={line.id} onDrop={line.onDrop} onDragOver={V.dragOver} style={css(line.cardStyle)}>
                          <div style={css('flex:0 0 264px; padding-right:14px; border-right:1px solid #e6eaed;')}>
                            <button onClick={line.remove} title={'Fjern vaktlinjen «' + line.name + '»'} style={css('position:absolute; top:8px; right:8px; display:flex; align-items:center; gap:4px; padding:3px 8px; border-radius:6px; border:1px solid #e2c4c3; background:#fbeeee; color:#b23b3b; font-size:10.5px; font-weight:600; line-height:1; cursor:pointer;')}>× vaktlinje</button>
                            <div style={css('display:flex; align-items:center; gap:8px;')}>
                              <input value={line.name} onChange={line.onName} style={css('flex:1 1 auto; min-width:0; font-weight:700; font-size:14px; color:#16202b; border:0; background:transparent; padding:2px 0;')} />
                            </div>
                            <div style={css('display:flex; align-items:center; gap:6px; margin-top:5px;')}>
                              <select value={line.group} onChange={line.onGroup} style={css('font-size:10.5px; color:#5b6b78; border:1px solid #dbe1e5; border-radius:5px; padding:2px 4px; background:#f7f9fa; max-width:160px;')}>
                                {V.groupOptions.map((go: AnyObj) => (<option key={go} value={go}>{go}</option>))}
                              </select>
                              <span style={css(line.typeStyle)}>{line.typeLabel}</span>
                            </div>
                            {V.splitOn && (
                              <div style={css('display:flex; gap:4px; margin-top:6px; align-items:center;')}>
                                <span style={css('font-size:9px; font-weight:700; letter-spacing:.4px; color:#8a97a0;')}>DAGER</span>
                                {line.dayChips.map((dch: AnyObj, di: number) => (
                                  <button key={di} onClick={dch.toggle} title={dch.title} style={css(dch.style)}>{dch.label}</button>
                                ))}
                              </div>
                            )}

                            <div style={css('display:flex; flex-wrap:wrap; gap:5px; margin-top:9px;')}>
                              {line.levels.map((lv: AnyObj, li: number) => (
                                <span key={li} style={css('display:inline-flex; align-items:center; gap:5px; padding:2px 5px 2px 2px; border-radius:20px; border:1px solid #dbe1e5; background:#fff;')}>
                                  <select className="vk-chip" value={lv.lvl} onChange={lv.onSet} title="Velg personellkategori / nivå" style={css(lv.selStyle)}>
                                    {V.levelOpts.map((lo: AnyObj) => (<option key={lo.key} value={lo.key}>{lo.label}</option>))}
                                  </select>
                                  <input value={lv.fag} onChange={lv.onFag} placeholder="fagområde / erfaring" style={css('border:0; background:transparent; font-size:11px; color:#3a4a54; width:112px; padding:0;')} />
                                  <button onClick={lv.remove} title="Fjern" style={css('border:0; background:transparent; color:#9aa6ad; opacity:.85; cursor:pointer; font-size:12px; padding:0 1px;')}>×</button>
                                </span>
                              ))}
                              <button onClick={line.addLevel} title="Legg til kompetanse" style={css('border:1px dashed #b4c0c7; background:transparent; color:#6a7883; border-radius:20px; padding:3px 9px; font-size:11px; cursor:pointer;')}>+ kompetanse</button>
                            </div>

                            <div style={css('margin-top:11px;')}>
                              <div style={css('display:flex; gap:1px; height:15px; border-radius:3px; overflow:hidden;')}>
                                {line.cells.map((c: AnyObj, ci: number) => (
                                  <div key={ci} onClick={c.cycle} title={c.title} style={css(c.miniStyle)} />
                                ))}
                              </div>
                              <div style={css('display:flex; align-items:flex-start; gap:8px; margin-top:5px;')}>
                                <div style={css("flex:1 1 auto; font-size:10px; color:#8a97a0; font-family:'IBM Plex Mono',monospace; line-height:1.4;")}>{line.coverageText}</div>
                                <div title={line.hoursTitle} style={css('flex:0 0 auto; display:flex; align-items:baseline; gap:3px; padding:2px 7px; border-radius:6px; background:#eef4f1; border:1px solid #d8e6df;')}>
                                  <span style={css("font-size:11.5px; font-weight:700; color:#1f6b57; line-height:1; font-family:'IBM Plex Mono',monospace;")}>{line.hoursTotal}</span>
                                  <span style={css('font-size:8px; color:#7c8a93;')}>t</span>
                                </div>
                              </div>
                            </div>
                          </div>

                          <div style={css('flex:1 1 auto; min-width:0; padding-left:14px; display:flex; flex-direction:column;')}>
                            <div style={css('display:flex; align-items:center; gap:8px; margin-bottom:7px;')}>
                              <span style={css('font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:.6px; color:#8a97a0;')}>Oppgaver · {V.activeDayLabel}</span>
                              {line.badges.map((b: AnyObj, bi: number) => (<span key={bi} style={css(b.style)}>{b.label}</span>))}
                            </div>
                            <div style={css(line.dropStyle)}>
                              {line.hasTasks && (
                                <div style={css('display:flex; flex-wrap:wrap; gap:6px;')}>
                                  {line.tasks.map((t: AnyObj) => (
                                    <span key={t.id} draggable onDragStart={t.onDragStart} style={css(t.style)}>
                                      <span title={t.crit ? 'Kritisk oppgave' : 'Oppgave'} style={css(t.dotStyle)} />{t.label}{t.crit && (<span aria-label="kritisk oppgave" title="Kritisk oppgave" style={css('font-weight:800; color:#b23b3b; margin-left:1px;')}>!</span>)}
                                      <button onClick={t.remove} aria-label={'Fjern oppgave ' + t.label} style={css('margin-left:2px; border:0; background:transparent; color:inherit; opacity:.55; cursor:pointer; font-size:12px; padding:0;')}>×</button>
                                    </span>
                                  ))}
                                </div>
                              )}
                              {line.noTasks && (
                                <div style={css('color:#a4b0b7; font-size:12px; font-style:italic; padding:6px 2px;')}>Slipp oppgaver her, eller bruk nedtrekksmenyen under ({V.activeDayLabel})…</div>
                              )}
                            </div>
                            <select value="" onChange={line.onAssign} aria-label={'Legg til oppgave på ' + line.name} title="Legg til oppgave uten dra-og-slipp (tastaturvennlig)" style={css('margin-top:7px; width:100%; padding:6px 8px; border-radius:7px; border:1px solid #dbe1e5; background:#fff; font-size:11.5px; color:#3a4a54;')}>
                              <option value="">+ Legg til oppgave…</option>
                              {line.assignOptions.map((o: AnyObj) => (<option key={o.id} value={o.id}>{(o.critical ? '● ' : '') + o.label}</option>))}
                            </select>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* ===== TIDSLINJE ===== */}
            {V.isTid && (
              <div style={css('padding:14px 18px 40px; min-width:1020px;')}>
                <div style={css('display:flex; align-items:center; gap:14px; margin-bottom:12px; flex-wrap:wrap;')}>
                  <div style={css('display:flex; align-items:center; gap:7px;')}>
                    <span style={css('font-size:11px; color:#7c8a93; font-weight:600;')}>Visning</span>
                    <div style={css('display:flex; gap:2px; background:#dde3e6; padding:2px; border-radius:7px;')}>
                      <button onClick={V.tlLinjer} style={css(V.tlLinjerStyle)}>Vaktlinjer</button>
                      <button onClick={V.tlOppgaver} style={css(V.tlOppgaverStyle)}>Oppgaver</button>
                    </div>
                  </div>
                  {V.isTlLinjer && (
                    <div style={css('display:flex; align-items:center; gap:7px;')}>
                      <span style={css('font-size:11px; color:#7c8a93; font-weight:600;')}>Grupper</span>
                      <div style={css('display:flex; gap:2px; background:#dde3e6; padding:2px; border-radius:7px;')}>
                        <button onClick={V.groupByGruppe} style={css(V.gbGruppeStyle)}>Gruppe</button>
                        <button onClick={V.groupByKomp} style={css(V.gbKompStyle)}>Kompetanse</button>
                      </div>
                    </div>
                  )}
                  {V.isTlLinjer && (
                    <div style={css('display:flex; align-items:center; gap:7px;')}>
                      <span style={css('font-size:11px; color:#7c8a93; font-weight:600;')}>Rader</span>
                      <div style={css('display:flex; gap:2px; background:#dde3e6; padding:2px; border-radius:7px;')}>
                        <button onClick={V.compactOn ? V.toggleCompact : undefined} title="Full visning — vis kompetanse og oppgaver pr. rad" style={css(V.compactFullStyle)}>Full</button>
                        <button onClick={V.compactOn ? undefined : V.toggleCompact} title="Kompakt — vis bare navn og farge pr. vaktlinje" style={css(V.compactSlimStyle)}>Kompakt</button>
                      </div>
                    </div>
                  )}
                  <div style={css('flex:1 1 auto;')} />
                  <div style={css('font-size:12px; color:#8a97a0;')}>{V.tlHint}</div>
                </div>

                <div style={css('background:#fff; border:1px solid #d8dee2; border-radius:12px; overflow:hidden;')}>
                  <div style={css('display:grid; grid-template-columns:238px repeat(24, 1fr); border-bottom:2px solid #e2e7ea; background:#f7f9fa;')}>
                    <div style={css('padding:8px 12px; font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:.6px; color:#8a97a0;')}>{V.tlCorner}</div>
                    {V.hourHeaders.map((h: AnyObj, i: number) => (<div key={i} style={css(h.style)}>{h.label}</div>))}
                  </div>

                  {/* Vaktlinjer mode */}
                  {V.isTlLinjer && (<>
                    {V.tlGroups.map((grp: AnyObj, gi: number) => (
                      <Fragment key={gi}>
                        <div style={css(grp.headerStyle)}>
                          <span style={css(grp.dotStyle)} />{grp.name} <span style={css('opacity:.6; font-weight:500;')}>· {grp.countLabel}</span>
                        </div>
                        {grp.lines.map((line: AnyObj) => (
                          <div key={line.id} style={css(line.rowStyle)}>
                            <div onDrop={line.onDrop} onDragOver={V.dragOver} style={css('padding:6px 10px; border-right:1px solid #e6eaed; min-width:0;')}>
                              <div style={css('display:flex; align-items:center; gap:6px;')}>
                                {V.compactOn && (<span style={css(line.dotStyle)} />)}
                                <span style={css('font-weight:600; font-size:12.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;')}>{line.name}</span>
                                {line.hasVuln && (
                                  <span title={line.vulnTitle} style={css('flex:0 0 auto; color:#b23b3b; font-size:12px;')}>▲</span>
                                )}
                              </div>
                              {!V.compactOn && (
                                <div style={css('display:flex; flex-wrap:wrap; gap:3px; margin-top:4px;')}>
                                  {line.levels.map((lv: AnyObj, li: number) => (<span key={li} style={css(lv.smallStyle)}>{lv.label}</span>))}
                                </div>
                              )}
                              {!V.compactOn && line.hasTasks && (
                                <div style={css("font-size:10px; color:#7c8a93; margin-top:4px; line-height:1.4; font-family:'IBM Plex Mono',monospace;")}>{line.taskSummary}</div>
                              )}
                            </div>
                            {line.cells.map((c: AnyObj, ci: number) => (
                              <div key={ci} onClick={c.cycle} title={c.title} style={css(c.cellStyle)} />
                            ))}
                          </div>
                        ))}
                      </Fragment>
                    ))}

                    <div style={css('display:grid; grid-template-columns:238px repeat(24, 1fr); border-top:2px solid #e2e7ea; background:#f2f5f6;')}>
                      <div style={css('padding:7px 12px; font-size:11px; font-weight:700; color:#3a4a54;')}>Leger til stede</div>
                      {V.totalsPresent.map((t: AnyObj, i: number) => (<div key={i} title={t.title} style={css(t.style)}>{t.count}</div>))}
                    </div>
                    <div style={css('display:grid; grid-template-columns:238px repeat(24, 1fr); border-top:1px solid #e2e7ea; background:#faf6f0;')}>
                      <div style={css('padding:7px 12px; font-size:11px; font-weight:600; color:#8a6a2e;')}>På hjemmevakt</div>
                      {V.totalsHome.map((t: AnyObj, i: number) => (<div key={i} title={t.title} style={css(t.style)}>{t.count}</div>))}
                    </div>
                    <div style={css('display:grid; grid-template-columns:238px repeat(24, 1fr); border-top:1px solid #e2e7ea; background:#f4f8fb;')}>
                      <div style={css('padding:4px 8px; display:flex; align-items:center;')}>
                        <select value={V.tlSum} onChange={V.onTlSum} title="Velg hvilken yrkesgruppe som summeres i denne raden" style={css('width:100%; font-size:11px; font-weight:600; color:#2c5f92; border:1px solid #cfdde9; border-radius:6px; padding:3px 5px; background:#fff;')}>
                          {V.tlSumOptions.map((so: AnyObj) => (<option key={so.key} value={so.key}>{so.label}</option>))}
                        </select>
                      </div>
                      {V.totalsExtra.map((t: AnyObj, i: number) => (<div key={i} title={t.title} style={css(t.style)}>{t.count}</div>))}
                    </div>
                  </>)}

                  {/* Oppgaver mode */}
                  {V.isTlOppgaver && (<>
                    {V.taskRows.map((grp: AnyObj, gi: number) => (
                      <Fragment key={gi}>
                        <div style={css(grp.headerStyle)}>{grp.name}</div>
                        {grp.rows.map((row: AnyObj) => (
                          <div key={row.id} style={css(row.rowStyle)}>
                            <div style={css('padding:6px 10px; border-right:1px solid #e6eaed; min-width:0; display:flex; align-items:center; gap:6px;')}>
                              <span style={css(row.dotStyle)} />
                              <span style={css('font-size:12px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;')}>{row.label}</span>
                              {row.hasRule && (
                                <span title="Krav" style={css('flex:0 0 auto; font-size:9px; font-weight:700; color:#8a6a2e; background:#fbeecd; border-radius:4px; padding:1px 5px;')}>{row.ruleLabel}</span>
                              )}
                            </div>
                            {row.cells.map((c: AnyObj, ci: number) => (
                              <div key={ci} title={c.title} style={css(c.style)}>{c.label}</div>
                            ))}
                          </div>
                        ))}
                      </Fragment>
                    ))}
                    {V.noTaskRows && (
                      <div style={css('padding:26px; text-align:center; color:#9aa6ad; font-size:13px;')}>Ingen oppgaver er tildelt ennå. Dra oppgaver på vaktlinjer i Tavle- eller Vaktlinjer-visning.</div>
                    )}
                  </>)}
                </div>

                {V.isTlLinjerLegend && (
                  <div style={css('display:flex; gap:18px; flex-wrap:wrap; margin-top:14px; font-size:11px; color:#5b6b78;')}>
                    <span style={css('font-weight:600; color:#8a97a0;')}>Farge = kompetanse:</span>
                    <div style={css('display:flex; align-items:center; gap:6px;')}><span style={css('width:14px; height:14px; border-radius:3px; background:#14564a;')} /> OL</div>
                    <div style={css('display:flex; align-items:center; gap:6px;')}><span style={css('width:14px; height:14px; border-radius:3px; background:#2f8a6b;')} /> LiS2/3</div>
                    <div style={css('display:flex; align-items:center; gap:6px;')}><span style={css('width:14px; height:14px; border-radius:3px; background:#c9d8cf;')} /> LiS1</div>
                    <div style={css('display:flex; align-items:center; gap:6px;')}><span style={css('width:14px; height:14px; border-radius:3px; background:#3b6ea5;')} /> AKS</div>
                    <div style={css('display:flex; align-items:center; gap:6px;')}><span style={css('width:14px; height:14px; border-radius:3px; background:#8a5a9c;')} /> Spl</div>
                    <div style={css('display:flex; align-items:center; gap:6px;')}><span style={css('width:14px; height:14px; border-radius:3px; background:#b07a2e;')} /> Hels.sekr</div>
                    <div style={css('display:flex; align-items:center; gap:6px;')}><span style={css('width:14px; height:14px; border-radius:3px; background:#a0466f;')} /> Helsefag</div>
                    <div style={css('display:flex; align-items:center; gap:6px;')}><span style={css('width:14px; height:14px; border-radius:3px; background:repeating-linear-gradient(45deg,#2f8a6b,#2f8a6b 3px,#eef4f1 3px,#eef4f1 6px);')} /> hjemmevakt (skravert)</div>
                  </div>
                )}
                {V.isTlOppgaverLegend && (
                  <div style={css('display:flex; gap:18px; flex-wrap:wrap; margin-top:14px; font-size:11px; color:#5b6b78; align-items:center;')}>
                    <span style={css('font-weight:600; color:#8a97a0;')}>Farge = antall til stede:</span>
                    <div style={css('display:flex; align-items:center; gap:6px;')}><span style={css('width:16px; height:14px; border-radius:3px; background:#dce8f4;')} /> 1</div>
                    <div style={css('display:flex; align-items:center; gap:6px;')}><span style={css('width:16px; height:14px; border-radius:3px; background:#8fb4d8;')} /> 2</div>
                    <div style={css('display:flex; align-items:center; gap:6px;')}><span style={css('width:16px; height:14px; border-radius:3px; background:#2c5f92;')} /> 3+</div>
                    <div style={css('display:flex; align-items:center; gap:6px;')}><span style={css('width:16px; height:14px; border-radius:3px; background:#e5484d;')} /> under krav</div>
                    <div style={css('display:flex; align-items:center; gap:6px;')}><span style={css('width:16px; height:14px; border-radius:3px; background:repeating-linear-gradient(45deg,#e6c07a,#e6c07a 3px,#faf3e2 3px,#faf3e2 6px);')} /> kun hjemmevakt</div>
                  </div>
                )}
              </div>
            )}

            {/* ===== SAMMENLIGN ===== */}
            {V.isCmp && (
              <div style={css('padding:16px 20px 40px; min-width:1020px;')}>
                {V.cmpReady && (<>
                  <div style={css('display:flex; align-items:center; gap:16px; margin-bottom:16px; flex-wrap:wrap;')}>
                    <div style={css('display:flex; align-items:center; gap:8px;')}>
                      <span style={css('width:11px; height:11px; border-radius:3px; background:#2f8a6b;')} />
                      <span style={css('font-size:11px; color:#7c8a93; font-weight:600;')}>Scenario A</span>
                      <select value={V.cmpA} onChange={V.onCmpA} style={css('font-size:12.5px; padding:7px 9px; border-radius:7px; border:1px solid #cdd6db; background:#fff;')}>
                        {V.cmpOptions.map((co: AnyObj) => (<option key={co.key} value={co.key}>{co.label}</option>))}
                      </select>
                    </div>
                    <div style={css('display:flex; align-items:center; gap:8px;')}>
                      <span style={css('width:11px; height:11px; border-radius:3px; background:#3b6ea5;')} />
                      <span style={css('font-size:11px; color:#7c8a93; font-weight:600;')}>Scenario B</span>
                      <select value={V.cmpB} onChange={V.onCmpB} style={css('font-size:12.5px; padding:7px 9px; border-radius:7px; border:1px solid #cdd6db; background:#fff;')}>
                        {V.cmpOptions.map((co: AnyObj) => (<option key={co.key} value={co.key}>{co.label}</option>))}
                      </select>
                    </div>
                    <div style={css('display:flex; align-items:center; gap:8px;')}>
                      <span style={css('font-size:11px; color:#7c8a93; font-weight:600;')}>Gruppe</span>
                      <select value={V.cmpGroup} onChange={V.onCmpGroup} style={css('font-size:12px; padding:7px 8px; border-radius:7px; border:1px solid #cdd6db; background:#fff; max-width:170px;')}>
                        {V.cmpGroupOptions.map((cg: AnyObj) => (<option key={cg} value={cg}>{cg}</option>))}
                      </select>
                    </div>
                    <div style={css('display:flex; align-items:center; gap:8px;')}>
                      <span style={css('font-size:11px; color:#7c8a93; font-weight:600;')}>Kompetanse</span>
                      <select value={V.cmpComp} onChange={V.onCmpComp} style={css('font-size:12px; padding:7px 8px; border-radius:7px; border:1px solid #cdd6db; background:#fff;')}>
                        {V.cmpCompOptions.map((cc: AnyObj) => (<option key={cc.key} value={cc.key}>{cc.label}</option>))}
                      </select>
                    </div>
                    <div style={css('flex:1 1 auto;')} />
                    <div style={css('font-size:11px; color:#8a6a2e; font-weight:600; background:#fbeecd; border:1px solid #ecd9a8; border-radius:7px; padding:6px 11px;')}>{V.cmpDayLabel}</div>
                  </div>

                  {/* KPI comparison */}
                  <div style={css('display:grid; grid-template-columns:200px 1fr 1fr 1fr; gap:0; background:#fff; border:1px solid #d8dee2; border-radius:12px; overflow:hidden; margin-bottom:20px;')}>
                    <div style={css('padding:10px 14px; font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:.5px; color:#8a97a0; background:#f7f9fa; border-bottom:1px solid #e6ebe9;')}>Nøkkeltall</div>
                    <div style={css('padding:10px 14px; font-size:12px; font-weight:700; color:#1f6b57; background:#f7f9fa; border-bottom:1px solid #e6ebe9; border-left:1px solid #eef2f4;')}>A · {V.cmpALabel}</div>
                    <div style={css('padding:10px 14px; font-size:12px; font-weight:700; color:#3b6ea5; background:#f7f9fa; border-bottom:1px solid #e6ebe9; border-left:1px solid #eef2f4;')}>B · {V.cmpBLabel}</div>
                    <div style={css('padding:10px 14px; font-size:12px; font-weight:700; color:#5b6b78; background:#f7f9fa; border-bottom:1px solid #e6ebe9; border-left:1px solid #eef2f4;')}>Differanse (B−A)</div>
                    {V.cmpRows.map((r: AnyObj, i: number) => (
                      <Fragment key={i}>
                        <div style={css('padding:9px 14px; font-size:12px; color:#4a5560; border-bottom:1px solid #eef2f4;')}>{r.label}</div>
                        <div style={css('padding:9px 14px; font-size:13px; font-weight:600; color:#1c2b23; border-bottom:1px solid #eef2f4; border-left:1px solid #eef2f4;')}>{r.a}</div>
                        <div style={css('padding:9px 14px; font-size:13px; font-weight:600; color:#1c2b23; border-bottom:1px solid #eef2f4; border-left:1px solid #eef2f4;')}>{r.b}</div>
                        <div style={css(r.deltaStyle)}>{r.delta}</div>
                      </Fragment>
                    ))}
                  </div>

                  {/* Present-per-hour comparison */}
                  <div style={css('background:#fff; border:1px solid #d8dee2; border-radius:12px; overflow:hidden;')}>
                    <div style={css('display:grid; grid-template-columns:160px repeat(24, 1fr); border-bottom:2px solid #e2e7ea; background:#f7f9fa;')}>
                      <div style={css('padding:8px 12px; font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:.5px; color:#8a97a0;')}>Leger til stede</div>
                      {V.hourHeaders.map((h: AnyObj, i: number) => (<div key={i} style={css(h.style)}>{h.label}</div>))}
                    </div>
                    <div style={css('display:grid; grid-template-columns:160px repeat(24, 1fr); border-top:1px solid #edf1f3;')}>
                      <div style={css('padding:8px 12px; font-size:12px; font-weight:600; color:#1f6b57;')}>A · {V.cmpALabel}</div>
                      {V.cmpBarA.map((c: AnyObj, i: number) => (<div key={i} title={c.title} style={css(c.style)}>{c.count}</div>))}
                    </div>
                    <div style={css('display:grid; grid-template-columns:160px repeat(24, 1fr); border-top:1px solid #edf1f3;')}>
                      <div style={css('padding:8px 12px; font-size:12px; font-weight:600; color:#3b6ea5;')}>B · {V.cmpBLabel}</div>
                      {V.cmpBarB.map((c: AnyObj, i: number) => (<div key={i} title={c.title} style={css(c.style)}>{c.count}</div>))}
                    </div>
                    <div style={css('display:grid; grid-template-columns:160px repeat(24, 1fr); border-top:2px solid #e2e7ea; background:#fafbfb;')}>
                      <div style={css('padding:8px 12px; font-size:12px; font-weight:700; color:#5b6b78;')}>Differanse</div>
                      {V.cmpDiff.map((c: AnyObj, i: number) => (<div key={i} title={c.title} style={css(c.style)}>{c.label}</div>))}
                    </div>
                  </div>

                  <div style={css('display:grid; grid-template-columns:1fr 1fr 1fr; gap:16px; margin-top:20px;')}>
                    <div style={css('background:#fff; border:1px solid #d8dee2; border-radius:12px; padding:14px 16px;')}>
                      <div style={css('font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:.5px; color:#8a97a0; margin-bottom:10px;')}>Sårbarhet per kategori</div>
                      {V.cmpTags.map((r: AnyObj) => (
                        <div key={r.tag} style={css('display:flex; align-items:center; gap:10px; margin-bottom:8px; font-size:12px;')}>
                          <span style={css(r.tagStyle)}>{r.tag}</span>
                          <div style={css('flex:1 1 auto;')} />
                          <span style={css("font-family:'IBM Plex Mono',monospace; color:#1f6b57; font-weight:600;")}>A {r.a}</span>
                          <span style={css("font-family:'IBM Plex Mono',monospace; color:#3b6ea5; font-weight:600;")}>B {r.b}</span>
                          <span style={css(r.deltaStyle)}>{r.delta}</span>
                        </div>
                      ))}
                      {V.cmpNoTags && (<div style={css('font-size:12px; color:#7fa593;')}>Ingen sårbarheter i noen av scenariene.</div>)}
                    </div>
                    <div style={css('background:#fff; border:1px solid #d8dee2; border-radius:12px; padding:14px 16px;')}>
                      <div style={css('font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:.5px; color:#8a97a0; margin-bottom:10px;')}>Oppgavedekning (forskjeller)</div>
                      <div style={css('font-size:12px; color:#4a5560; line-height:1.5; margin-bottom:9px;')}><span style={css('font-weight:700; color:#1f6b57;')}>Kun i A:</span> {V.cmpOnlyA}</div>
                      <div style={css('font-size:12px; color:#4a5560; line-height:1.5;')}><span style={css('font-weight:700; color:#3b6ea5;')}>Kun i B:</span> {V.cmpOnlyB}</div>
                    </div>
                    <div style={css('background:#fff; border:1px solid #d8dee2; border-radius:12px; padding:14px 16px;')}>
                      <div style={css('font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:.5px; color:#8a97a0; margin-bottom:10px;')}>Vaktlag med arbeidstid etter kl 20</div>
                      <div style={css('font-size:12px; color:#4a5560; line-height:1.5; margin-bottom:9px;')}><span style={css('font-weight:700; color:#1f6b57;')}>A:</span> {V.cmpAfterA}</div>
                      <div style={css('font-size:12px; color:#4a5560; line-height:1.5;')}><span style={css('font-weight:700; color:#3b6ea5;')}>B:</span> {V.cmpAfterB}</div>
                      <div style={css('font-size:10.5px; color:#8a97a0; margin-top:8px; line-height:1.4;')}>Aktiv eller hvilende vakt kl 20–24, uansett dagtype.</div>
                    </div>
                  </div>
                </>)}
                {V.cmpNotReady && (
                  <div style={css('max-width:520px; margin:60px auto; text-align:center; color:#5b6b78;')}>
                    <div style={css('font-size:34px; margin-bottom:10px;')}>⧉</div>
                    <div style={css('font-size:16px; font-weight:700; color:#3a4a54; margin-bottom:8px;')}>Sammenlign to scenarier</div>
                    <div style={css('font-size:13px; line-height:1.6;')}>Lagre minst to scenarier først (bygg et oppsett i Tavle, gi det et navn og trykk Lagre). Kom så hit for å se dem side ved side med differanse i bemanning og sårbarhet.</div>
                    <div style={css('font-size:12px; color:#8a97a0; margin-top:10px;')}>Lagrede scenarier: {V.scenarioCountLabel}</div>
                  </div>
                )}
              </div>
            )}

            {/* ===== OPPGAVELISTE ===== */}
            {V.isOpgL && (
              <div style={css('padding:16px 22px 40px; max-width:1160px;')}>
                <div style={css('display:flex; align-items:flex-start; gap:16px; margin-bottom:16px; flex-wrap:wrap;')}>
                  <div style={css('min-width:0;')}>
                    <div style={css('font-size:16px; font-weight:700; color:#1c2b23;')}>Oppgavebibliotek</div>
                    <div style={css('font-size:12px; color:#7c8a93; margin-top:3px; line-height:1.5; max-width:640px;')}>Rediger navn, beskrivelse og egenskaper for alle oppgaver. Endringene gjelder i hele verktøyet og lagres med scenariet. Registeret er forberedt for fremtidig synkronisering mot en nasjonal oppgavemodell.</div>
                  </div>
                  <div style={css('flex:1 1 auto;')} />
                  <button onClick={V.addCategory} style={css('padding:7px 13px; border-radius:7px; border:1px solid #2f8a6b; background:#e6f2ec; color:#1f6b57; font-weight:600; font-size:12px; cursor:pointer;')}>+ Ny kategori</button>
                  {V.hasHidden && (
                    <button onClick={V.restoreHidden} style={css('padding:7px 12px; border-radius:7px; border:1px solid #cdd6db; background:#fff; color:#5b6b78; font-size:12px; cursor:pointer;')}>Gjenopprett {V.hiddenLabel}</button>
                  )}
                </div>

                {V.editorCats.map((cat: AnyObj) => (
                  <div key={cat.name} style={css('margin-bottom:22px;')}>
                    <div style={css('display:flex; align-items:center; gap:7px; margin-bottom:7px;')}>
                      <span style={css('font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:.6px; color:#6a7883;')}>{cat.name}</span>
                      <button onClick={cat.onRenameCat} title="Endre navn på kategorien" style={css('border:0; background:transparent; color:#8a97a0; cursor:pointer; font-size:12px; padding:0 2px;')}>✎</button>
                      <button onClick={cat.onDeleteCat} title="Fjern kategorien (må være tom)" style={css('border:0; background:transparent; color:#c9a3a1; cursor:pointer; font-size:12px; padding:0 2px;')}>×</button>
                    </div>
                    <div style={css('background:#fff; border:1px solid #d8dee2; border-radius:11px; overflow:hidden;')}>
                      <div style={css('display:grid; grid-template-columns:250px 1fr 175px 55px 60px 55px 38px; gap:0; padding:7px 12px; background:#f7f9fa; border-bottom:1px solid #e6ebe9; font-size:9.5px; font-weight:700; text-transform:uppercase; letter-spacing:.5px; color:#8a97a0;')}>
                        <div>Oppgave</div><div>Beskrivelse</div><div>Kategori</div><div>Kritisk</div><div>Krav</div><div>Brukt</div><div />
                      </div>
                      {cat.rows.map((r: AnyObj) => (
                        <div key={r.id} style={css('display:grid; grid-template-columns:250px 1fr 175px 55px 60px 55px 38px; gap:0; align-items:center; padding:6px 12px; border-bottom:1px solid #eef2f4;')}>
                          <input value={r.label} onChange={r.onLabel} style={css('font-size:12.5px; font-weight:600; color:#16202b; border:0; background:transparent; padding:3px 6px 3px 0; min-width:0;')} />
                          <input value={r.desc} onChange={r.onDesc} placeholder="Beskriv hva oppgaven innebærer…" style={css('font-size:12px; color:#4a5560; border:0; background:transparent; padding:3px 8px 3px 0; min-width:0;')} />
                          <select value={r.cat} onChange={r.onCat} style={css('font-size:11px; color:#5b6b78; border:1px solid #dbe1e5; border-radius:5px; padding:3px 5px; background:#f7f9fa; max-width:165px;')}>
                            {V.catNames.map((cn2: AnyObj) => (<option key={cn2} value={cn2}>{cn2}</option>))}
                          </select>
                          <div style={css('text-align:center;')}><input type="checkbox" checked={r.critical} onChange={r.onCrit} title="Kritisk oppgave" style={css('width:14px; height:14px;')} /></div>
                          <div style={css('text-align:center;')}><button onClick={r.onRule} title="Krav: minst N til stede hver time" style={css(r.ruleStyle)}>{r.ruleLabel}</button></div>
                          <div style={css('text-align:center;')}><span style={css(r.countStyle)} title="Antall vaktlinjer med oppgaven (aktiv dagtype)">{r.countLabel}</span></div>
                          <div style={css('text-align:center;')}><button onClick={r.onDelete} title="Fjern oppgave fra registeret" style={css('width:22px; height:22px; border-radius:6px; border:1px solid #e2c4c3; background:#fbeeee; color:#b23b3b; font-size:12px; line-height:1; cursor:pointer;')}>×</button></div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                <div style={css('background:#fff; border:1px dashed #b7c0c6; border-radius:11px; padding:14px 16px; max-width:640px;')}>
                  <div style={css('font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:.6px; color:#6a7883; margin-bottom:9px;')}>Legg til ny oppgave</div>
                  <div style={css('display:flex; gap:8px; align-items:center; flex-wrap:wrap;')}>
                    <input value={V.customLabel} onChange={V.onCustomLabel} placeholder="Oppgavenavn…" style={css('flex:1 1 200px; padding:7px 10px; border-radius:7px; border:1px solid #ccd4d8; background:#fff; font-size:12px;')} />
                    <select value={V.customCat} onChange={V.onCustomCat} style={css('font-size:11.5px; padding:6px 7px; border-radius:6px; border:1px solid #ccd4d8; background:#fff;')}>
                      {V.catNames.map((cn3: AnyObj) => (<option key={cn3} value={cn3}>{cn3}</option>))}
                    </select>
                    <label style={css('display:flex; align-items:center; gap:6px; font-size:12px; color:#4a5b66; cursor:pointer;')}>
                      <input type="checkbox" checked={V.customCrit} onChange={V.onCustomCrit} /> Kritisk
                    </label>
                    <button onClick={V.addCustomTask} style={css('padding:7px 14px; border-radius:7px; border:0; background:#2f8a6b; color:#fff; font-weight:600; font-size:12px; cursor:pointer;')}>+ Legg til</button>
                  </div>
                </div>
              </div>
            )}
          </main>

          {/* RIGHT: vulnerability */}
          {V.showVuln && (
            <aside style={css('border-left:1px solid #d3dade; background:#f7f4f2; display:flex; flex-direction:column; min-height:0;')}>
              <div style={css('padding:14px 16px 12px; border-bottom:1px solid #ece3df;')}>
                <div style={css('display:flex; align-items:center; gap:8px;')}>
                  <span style={css('width:9px; height:9px; border-radius:50%; background:' + V.vulnDotColor + ';')} />
                  <div style={css('font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:.6px; color:#4a5b66;')}>Sårbarhet</div>
                  <span style={css(V.vulnCountStyle)}>{V.vulnCount}</span>
                </div>
                <div style={css('font-size:11px; color:#7c8a93; margin-top:4px; line-height:1.4;')}>Oppdateres når du flytter oppgaver, endrer kompetanse, tidsdekning eller krav.</div>
              </div>
              <div style={css('flex:1 1 auto; overflow-y:auto; padding:10px 12px 20px;')}>
                {V.noVuln && (
                  <div style={css('text-align:center; color:#7fa593; font-size:13px; padding:30px 10px;')}>Ingen sårbarheter oppdaget i dette oppsettet.</div>
                )}
                {V.vulnerabilities.map((v: AnyObj) => (
                  <div key={v.tag + '|' + v.line + '|' + v.text} style={css(v.cardStyle)}>
                    <div style={css('display:flex; align-items:center; gap:7px; margin-bottom:3px;')}>
                      <span style={css(v.tagStyle)}>{v.tag}</span>
                      <span style={css('font-weight:700; font-size:12px; color:#2a3742;')}>{v.line}</span>
                    </div>
                    <div style={css('font-size:12px; color:#4a5560; line-height:1.45;')}>{v.text}</div>
                  </div>
                ))}
                <div style={css('margin-top:16px; padding-top:12px; border-top:1px dashed #dfd4cd;')}>
                  <div style={css('font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:.6px; color:#a08c80; margin-bottom:8px;')}>Sårbarhetsregler — skru av/på og juster</div>
                  {V.ruleControls.map((r: AnyObj, i: number) => (
                    <div key={i} style={css('display:flex; align-items:center; gap:8px; margin-bottom:9px; font-size:11px; color:#5b6b78;')}>
                      <input type="checkbox" checked={r.on} onChange={r.onToggle} style={css('flex:0 0 auto; width:14px; height:14px;')} />
                      <span style={css('flex:1 1 auto; line-height:1.35;')}>{r.label}</span>
                      {r.hasNum && (
                        <input value={r.num} onChange={r.onNum} title="Terskel" style={css('flex:0 0 auto; width:40px; padding:3px 5px; border-radius:5px; border:1px solid #cdd6db; background:#fff; font-size:11px; text-align:center;')} />
                      )}
                    </div>
                  ))}
                  <div style={css('font-size:10.5px; color:#a08c80; line-height:1.4; margin-top:2px;')}>Per-oppgave krav (≥N) settes i oppgavebiblioteket. Reglene lagres med scenariet.</div>
                </div>
              </div>
            </aside>
          )}
        </div>

        {V.hasToast && (
          <div style={css('position:fixed; bottom:26px; left:50%; transform:translateX(-50%); background:#122019; color:#eaf3ef; padding:10px 20px; border-radius:10px; font-size:13px; font-weight:600; box-shadow:0 8px 26px rgba(10,24,18,.32); border:1px solid #2f8a6b; z-index:50; animation:vk-toast .18s ease;')}>{V.toast}</div>
        )}

        <input ref={(el: AnyObj) => { this.fileInput = el }} type="file" accept="application/json,.json" onChange={(e: AnyObj) => this.onImportFile(e)} style={css('display:none;')} />
      </div>

      {this.state.printing && this.renderReport()}
      {this.renderModal()}
      </Fragment>
    )
  }
}
