/**
 * Reads the Excel workbook in the repo root and writes public/data.json
 * (compact, pre-aggregated) plus a copy of the workbook for download.
 * Runs before every dev/build, so pushing a new workbook updates the site.
 */
import * as XLSX from 'xlsx'
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const config = JSON.parse(fs.readFileSync(path.join(root, 'dashboard.config.json'), 'utf8'))
const file = path.join(root, config.excelFile)
const wb = XLSX.read(fs.readFileSync(file), { cellDates: true })

type Cell = string | number | boolean | Date | null | undefined
const rows = (name: string): Cell[][] => {
  const ws = wb.Sheets[name]
  if (!ws) throw new Error(`Sheet "${name}" not found in ${config.excelFile}`)
  return XLSX.utils.sheet_to_json<Cell[]>(ws, { header: 1, raw: true, defval: null })
}
const num = (v: Cell) => (typeof v === 'number' && isFinite(v) ? v : null)
const str = (v: Cell) => (v == null ? '' : String(v).trim())
const asDate = (v: Cell): Date | null => {
  if (v instanceof Date) return v
  if (typeof v === 'number') return new Date(Math.round((v - 25569) * 86400000))
  return null
}
// SheetJS dates are local-midnight; shift by 12h so the calendar day survives any timezone.
const ymd = (d: Date) => new Date(d.getTime() + 12 * 3600e3).toISOString().slice(0, 10)

// ---------- Program register ----------
const PILLARS = ['Physical', 'Mental', 'Financial', 'Social']
const cats: string[] = []
const trigs: string[] = []
const idx = (list: string[], v: string) => {
  let i = list.indexOf(v)
  if (i < 0) { list.push(v); i = list.length - 1 }
  return i
}
const ALIAS: Record<string, string> = {
  'Funeral Incentives': 'Funeral Incentive',
  'Christman Carols at George Steuart Health': 'Christmas Carols at George Steuart Health',
  'Grade 5 Scholorships Incentive': 'Grade 5 Scholarship Incentive',
  'Cardio vascular Checkups': 'Cardiovascular Check-up',
  'Jojo Musical Night': 'Musical Evening',
}
const category = (name: string) => {
  const c = name.split(' - ')[0].replace(/\s+(19|20)\d\d$/, '').replace(/\s*\(.*\)$/, '').trim()
  return ALIAS[c] ?? c
}
// rows recorded per employee end with "(Initials, 0xxxxx)"
const perPerson = (name: string) => /\([^()]*,\s*\d{6}\)\s*$/.test(name)

const years: number[] = config.years
const programmes: (number | string | null)[][] = []
let skipped = 0
for (const r of rows('Program Register').slice(1)) {
  const name = str(r[1])
  const d = asDate(r[3])
  if (!name || !d) continue
  const year = Number(ymd(d).slice(0, 4))
  if (!years.includes(year)) { skipped++; continue }
  const pillar = PILLARS.indexOf(str(r[2]))
  programmes.push([
    idx(cats, category(name)), pillar, ymd(d),
    num(r[8]), num(r[9]), num(r[10]), num(r[11]), num(r[14]),
    idx(trigs, str(r[15]) || 'Other'),
    /\[MOCK\]|\[TEST/.test(str(r[18])) ? 1 : 0,
    str(r[18]).includes('VALUE TO BE INSERTED') ? 1 : 0,
    // 0 = programme/event, 1 = benefit paid to one employee, 2 = company-wide cover (insurance, welfare)
    perPerson(name) ? 1 : /^(Group Medical Insurance|Staff Welfare)/.test(name) ? 2 : 0,
  ])
}

// ---------- Pulse surveys ----------
const qRows = rows('Pulse Questions').slice(1).filter(r => str(r[0]) && str(r[1]))
const items = qRows.filter(r => !['eNPS', 'PART', 'COMMENT'].includes(str(r[0])))
const dims = [...new Set(items.map(r => str(r[1])))]
const pulseSheets = wb.SheetNames.filter(n => /^Pulse Q[1-4] \d{4}$/.test(n))
  .sort((a, b) => a.slice(-4).localeCompare(b.slice(-4)) || a.localeCompare(b))
const groupsSet = new Set<string>()
const pulse = pulseSheets.map(sheet => {
  const data = rows(sheet)
  const head = data[0].map(str)
  const body = data.slice(1).filter(r => str(r[0]))
  const col = (code: string) => head.indexOf(code)
  const enpsCol = head.findIndex(h => h.startsWith('eNPS'))
  const partCol = head.findIndex(h => h.startsWith('Activities'))
  const scoreFor = (rs: Cell[][], dim: string) => {
    const codes = items.filter(i => str(i[1]) === dim).map(i => col(str(i[0])))
    const vals = rs.flatMap(r => codes.map(c => num(r[c]))).filter((v): v is number => v != null)
    return {
      avg: vals.reduce((a, b) => a + b, 0) / (vals.length || 1),
      fav: vals.filter(v => v >= 4).length / (vals.length || 1),
    }
  }
  const enps = (rs: Cell[][]) => {
    const v = rs.map(r => num(r[enpsCol])).filter((x): x is number => x != null)
    return ((v.filter(x => x >= 9).length - v.filter(x => x <= 6).length) / (v.length || 1)) * 100
  }
  const byGroup: Record<string, { n: number; scores: Record<string, number>; enps: number }> = {}
  for (const g of new Set(body.map(r => str(r[2])))) {
    groupsSet.add(g)
    const rs = body.filter(r => str(r[2]) === g)
    byGroup[g] = {
      n: rs.length,
      scores: Object.fromEntries(dims.map(d => [d, rs.length >= 5 ? scoreFor(rs, d).avg : NaN])),
      enps: rs.length >= 5 ? enps(rs) : NaN,
    }
  }
  const parts = body.map(r => num(r[partCol])).filter((x): x is number => x != null)
  return {
    quarter: sheet.replace('Pulse ', ''),
    responses: body.length,
    scores: Object.fromEntries(dims.map(d => [d, scoreFor(body, d)])),
    enps: enps(body),
    activities: parts.reduce((a, b) => a + b, 0) / (parts.length || 1),
    byGroup,
  }
})
// eligible headcount comes from the summary sheet when present
const ps = rows('Pulse Summary')
for (const p of pulse) {
  const hit = ps.find(r => str(r[0]) === p.quarter)
  ;(p as Record<string, unknown>).eligible = hit ? num(hit[1]) : null
}
const comments = pulseSheets.slice(-2).flatMap(s => rows(s).slice(1).map(r => str(r[r.length - 1])).filter(Boolean))
const topComments = Object.entries(comments.reduce<Record<string, number>>((a, c) => ((a[c] = (a[c] || 0) + 1), a), {}))
  .sort((a, b) => b[1] - a[1]).slice(0, 6).map(([text, count]) => ({ text, count }))

const actions = rows('Pulse Action Log').slice(1).filter(r => /^Q[1-4] \d{4}$/.test(str(r[0]))).map(r => ({
  quarter: str(r[0]), signal: str(r[1]), group: str(r[2]), action: str(r[3]), owner: str(r[4]),
  done: asDate(r[5]) ? ymd(asDate(r[5])!) : null, status: str(r[7]),
}))

// ---------- Attendance ----------
const att = rows('Attendance Records')
const ah = att[0].map(str)
const A = (n: string) => ah.indexOf(n)
const months: Record<string, { hc: number; wd: number; present: number; sick: number; unauth: number; late: number }> = {}
const grpYear: Record<string, { wd: number; unplanned: number }> = {}
for (const r of att.slice(1)) {
  const d = asDate(r[A('Month')]); if (!d) continue
  const m = ymd(d).slice(0, 7)
  const o = (months[m] ??= { hc: 0, wd: 0, present: 0, sick: 0, unauth: 0, late: 0 })
  const wd = num(r[A('Working days')]) ?? 0
  const sick = num(r[A('Sick leave')]) ?? 0
  const un = num(r[A('Unauthorised absence')]) ?? 0
  o.hc++; o.wd += wd; o.present += num(r[A('Days present')]) ?? 0; o.sick += sick; o.unauth += un
  o.late += num(r[A('Late arrivals')]) ?? 0
  const gk = `${str(r[A('Group')])}|${m.slice(0, 4)}`
  const g = (grpYear[gk] ??= { wd: 0, unplanned: 0 }); g.wd += wd; g.unplanned += sick + un
}

const out = {
  generated: new Date().toISOString(),
  config,
  pillars: PILLARS,
  categories: cats,
  triggers: trigs,
  programmes,
  skippedOutsideYears: skipped,
  pulse: { dims, quarters: pulse, groups: [...groupsSet].sort(), comments: topComments, actions },
  attendance: { months, groupYear: grpYear },
}
fs.mkdirSync(path.join(root, 'public'), { recursive: true })
fs.writeFileSync(path.join(root, 'public', 'data.json'), JSON.stringify(out))
fs.copyFileSync(file, path.join(root, 'public', config.excelFile))
console.log(`data.json: ${programmes.length} programme rows, ${cats.length} categories, ${pulse.length} pulse surveys, ${Object.keys(months).length} attendance months (skipped ${skipped} rows outside ${years.join('/')})`)
