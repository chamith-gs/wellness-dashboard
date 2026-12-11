export type ProgrammeRow = [
  cat: number, pillar: number, date: string,
  budget: number | null, actual: number | null, eligible: number | null, participants: number | null,
  feedback: number | null, trigger: number, mock: 0 | 1, pending: 0 | 1, kind: 0 | 1 | 2,
]

export interface PulseQuarter {
  quarter: string
  responses: number
  eligible: number | null
  scores: Record<string, { avg: number; fav: number }>
  enps: number
  activities: number
  byGroup: Record<string, { n: number; scores: Record<string, number | null>; enps: number | null }>
}

export interface AttMonth { hc: number; wd: number; present: number; sick: number; unauth: number; late: number }

export interface DashboardData {
  generated: string
  config: {
    company: string
    programme: string
    excelFile: string
    years: number[]
    financials: Record<string, { profit: number | null; turnover: number | null }>
  }
  pillars: string[]
  categories: string[]
  triggers: string[]
  programmes: ProgrammeRow[]
  pulse: {
    dims: string[]
    quarters: PulseQuarter[]
    groups: string[]
    comments: { text: string; count: number }[]
    actions: { quarter: string; signal: string; group: string; action: string; owner: string; done: string | null; status: string }[]
  }
  attendance: { months: Record<string, AttMonth>; groupYear: Record<string, { wd: number; unplanned: number }> }
}

export type YearFilter = 'all' | number

export const VOICE = ['Stay interview', 'Pulse survey', 'Townhall']

export function filterRows(d: DashboardData, year: YearFilter, pillars: Set<number>, includeEstimated: boolean) {
  return d.programmes.filter(r =>
    (year === 'all' || Number(r[2].slice(0, 4)) === year) && pillars.has(r[1]) && (includeEstimated || !r[9]))
}

export function kpis(d: DashboardData, rows: ProgrammeRow[]) {
  const spend = rows.reduce((a, r) => a + (r[4] ?? 0), 0)
  const budget = rows.reduce((a, r) => a + (r[3] ?? 0), 0)
  const events = rows.filter(r => r[11] === 0)
  const participations = rows.filter(r => r[11] !== 2).reduce((a, r) => a + (r[6] ?? 0), 0)
  const rates = events.filter(r => r[5] && r[6] != null && r[5] > 1).map(r => Math.min(1.2, (r[6] as number) / (r[5] as number)))
  const fb = rows.filter(r => r[7] != null).map(r => r[7] as number)
  const voice = events.filter(r => VOICE.includes(d.triggers[r[8]])).length
  const pending = rows.filter(r => r[10]).length
  return {
    spend, budget, events: events.length, participations,
    beneficiaries: rows.filter(r => r[11] === 1).length,
    covered: Math.max(0, ...rows.filter(r => r[11] === 2).map(r => r[5] ?? 0)),
    rate: rates.length ? rates.reduce((a, b) => a + b, 0) / rates.length : 0,
    feedback: fb.length ? fb.reduce((a, b) => a + b, 0) / fb.length : 0,
    voiceShare: events.length ? voice / events.length : 0,
    pending,
  }
}

export function byPillar(d: DashboardData, rows: ProgrammeRow[]) {
  return d.pillars.map((p, i) => {
    const rs = rows.filter(r => r[1] === i)
    return {
      pillar: p, idx: i,
      spend: rs.reduce((a, r) => a + (r[4] ?? 0), 0),
      budget: rs.reduce((a, r) => a + (r[3] ?? 0), 0),
      participations: rs.filter(r => r[11] !== 2).reduce((a, r) => a + (r[6] ?? 0), 0),
      events: rs.filter(r => r[11] === 0).length,
    }
  })
}

export function monthly(d: DashboardData, rows: ProgrammeRow[]) {
  const map = new Map<string, Record<string, number | string>>()
  for (const r of rows) {
    const m = r[2].slice(0, 7)
    const o = map.get(m) ?? { month: m, ...Object.fromEntries(d.pillars.map(p => [p, 0])) }
    o[d.pillars[r[1]]] = (o[d.pillars[r[1]]] as number) + (r[4] ?? 0)
    map.set(m, o)
  }
  return [...map.values()].sort((a, b) => String(a.month).localeCompare(String(b.month)))
}

export function categoryTable(d: DashboardData, rows: ProgrammeRow[]) {
  const map = new Map<number, ProgrammeRow[]>()
  for (const r of rows) map.set(r[0], [...(map.get(r[0]) ?? []), r])
  return [...map.entries()].map(([c, rs]) => {
    const spend = rs.reduce((a, r) => a + (r[4] ?? 0), 0)
    const cover = rs.some(r => r[11] === 2)
    const reach = cover ? Math.max(0, ...rs.map(r => r[5] ?? 0)) : rs.reduce((a, r) => a + (r[6] ?? 0), 0)
    const fb = rs.filter(r => r[7] != null).map(r => r[7] as number)
    const per = rs.some(r => r[11] === 1)
    const dates = new Set(rs.map(r => r[2]))
    return {
      name: d.categories[c], pillar: rs[0][1],
      occasions: per ? dates.size : rs.length,
      reach, spend, perPerson: per, cover,
      costPer: reach && !cover ? spend / reach : null,
      feedback: fb.length ? fb.reduce((a, b) => a + b, 0) / fb.length : null,
      pending: rs.some(r => r[10]),
    }
  })
}

export function attendanceYears(d: DashboardData) {
  const ys: Record<string, { wd: number; present: number; unplanned: number; sick: number; late: number; hcMonths: number; months: number }> = {}
  for (const [m, o] of Object.entries(d.attendance.months)) {
    const y = m.slice(0, 4)
    const t = (ys[y] ??= { wd: 0, present: 0, unplanned: 0, sick: 0, late: 0, hcMonths: 0, months: 0 })
    t.wd += o.wd; t.present += o.present; t.unplanned += o.sick + o.unauth; t.sick += o.sick; t.late += o.late
    t.hcMonths += o.hc; t.months++
  }
  return Object.entries(ys).sort().map(([year, t]) => ({
    year,
    absence: t.unplanned / t.wd,
    attendance: t.present / t.wd,
    sickPerEmp: (t.sick / t.hcMonths) * 12,
    latePerEmpMonth: t.late / t.hcMonths,
    headcount: t.hcMonths / t.months,
    months: t.months,
  }))
}

export const fmtAxis = (v: number) =>
  v === 0 ? '0' : v >= 1e9 ? `${v / 1e9}bn` : v >= 1e6 ? `${+(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${+(v / 1e3).toFixed(0)}k` : String(v)
export const fmtLKR = (v: number) =>
  v >= 1e9 ? `Rs. ${(v / 1e9).toFixed(2)}bn` : v >= 1e6 ? `Rs. ${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `Rs. ${(v / 1e3).toFixed(0)}k` : `Rs. ${Math.round(v)}`
export const fmtInt = (v: number) => Math.round(v).toLocaleString('en-LK')
export const fmtPct = (v: number, dp = 1) => `${(v * 100).toFixed(dp)}%`
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const monthLabel = (m: string) => `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(2, 4)}`
