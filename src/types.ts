// Core domain interfaces for "Vaktlag på huset".
//
// The main component (App.tsx) is a faithful port that still uses loose `any` types.
// These interfaces document the real data model and are the seed for an incremental
// migration away from `AnyObj`; new code (the printable report, and future extractions)
// should consume them. They are intentionally descriptive rather than exhaustive.

/** A competence/personnel level key, e.g. 'OL', 'LiS23', 'SPL'. */
export type LevelKey = string

/** Coverage state for one hour: 0 = not covered, 1 = present, 2 = home-call. */
export type HourState = 0 | 1 | 2

export interface Level {
  lvl: LevelKey
  fag: string
}

export interface Task {
  id: string
  label: string
  cat: string
  critical: boolean
  desc?: string
  hidden?: boolean
}

/** A shift line (vaktlinje) after normalization: coverage/tasks/existence per day type. */
export interface Line {
  id: string
  name: string
  group: string
  opBound: boolean
  levels: Level[]
  days: Record<string, HourState[]>
  tasksByDay: Record<string, string[]>
  inDays: Record<string, boolean>
}

export interface Vuln {
  line: string
  tag: 'BELASTNING' | 'KOMPETANSE' | 'DEKNING' | 'BACKUP' | 'BEMANNING' | 'KRAV'
  sev: 1 | 2
  text: string
}

// ---- Printable report (consumed by App.reportData / App.renderReport) ----
/** One hour of a line's timeline row: glyph (T/H/blank) + raw state. */
export interface ReportCell {
  g: string
  st: HourState
}

export interface ReportLine {
  name: string
  group: string
  comp: string
  coverage: string
  tasks: string
  cells: ReportCell[]
}

/** One hour of a task-coverage row: count present, and whether it's below the requirement. */
export interface ReportTaskCell {
  c: number
  under: boolean
  label: string
}

export interface ReportTaskRow {
  label: string
  critical: boolean
  min: string
  cells: ReportTaskCell[]
}

export interface ReportVuln {
  line: string
  tag: string
  text: string
  high: boolean
}

export interface ReportDay {
  day: string
  present: string
  night: string
  lineCount: number
  lines: ReportLine[]
  totalsPresent: string[]
  totalsHome: string[]
  taskGrid: ReportTaskRow[]
  vulns: ReportVuln[]
}

export interface ReportLibTask {
  label: string
  critical: boolean
  rule: string
  usage: number
}

export interface ReportLibCat {
  cat: string
  tasks: ReportLibTask[]
}

export interface ReportScenario {
  name: string
  split: boolean
  dayTypes: string[]
  days: ReportDay[]
  library: ReportLibCat[]
}

export interface ReportCompareRow {
  label: string
  values: string[]
}

export interface ReportCompare {
  scenarios: string[]
  rows: ReportCompareRow[]
}

export interface ReportData {
  title: string
  scenarios: ReportScenario[]
  compare: ReportCompare
}
