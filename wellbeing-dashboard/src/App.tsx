import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import {
  attendanceYears, byPillar, categoryTable, type DashboardData, filterRows, fmtInt, fmtLKR, fmtPct, kpis, monthly,
  type YearFilter,
} from './lib/data'
import { Card, Delta, Kpi, Reveal, Section, SERIES } from './components/ui'
import {
  AbsenceTrend, AbsenceYears, CategoryTable, EnpsLine, Heatmap, MonthlyStack, PillarBars, PulseLines,
} from './components/Charts'

const BASE = import.meta.env.BASE_URL
const CORE_DIMS = ['Workload', 'Manager support', 'Psychological safety', 'Wellbeing']

export default function App() {
  const [d, setD] = useState<DashboardData | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [year, setYear] = useState<YearFilter>('all')
  const [pillars, setPillars] = useState<Set<number>>(new Set([0, 1, 2, 3]))
  const [est, setEst] = useState(true)
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    (localStorage.getItem('theme') as 'light' | 'dark') ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'))

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem('theme', theme) } catch { /* ignore */ }
  }, [theme])

  useEffect(() => {
    fetch(`${BASE}data.json`).then(r => r.json()).then(setD).catch(e => setErr(String(e)))
  }, [])

  const view = useMemo(() => {
    if (!d) return null
    const rows = filterRows(d, year, pillars, est)
    const att = attendanceYears(d)
    return { rows, k: kpis(d, rows), pil: byPillar(d, rows), mon: monthly(d, rows), cats: categoryTable(d, rows), att }
  }, [d, year, pillars, est])

  if (err) return <div className="loading">Could not load data: {err}</div>
  if (!d || !view) return <div className="loading">Loading dashboard…</div>

  const { k, att } = view
  const yrs = d.config.years
  const fin = (key: 'profit' | 'turnover') => {
    const list = (year === 'all' ? yrs : [year]).map(y => d.config.financials[String(y)]?.[key])
    return list.every(v => typeof v === 'number') ? (list as number[]).reduce((a, b) => a + b, 0) : null
  }
  const profit = fin('profit'), turnover = fin('turnover')

  const attYear = year === 'all' ? att[att.length - 1] : att.find(a => a.year === String(year)) ?? att[att.length - 1]
  const attPrev = att[att.indexOf(attYear) - 1]
  const qs = d.pulse.quarters.filter(q => year === 'all' || q.quarter.endsWith(String(year)))
  const qLast = qs[qs.length - 1], qFirst = d.pulse.quarters[0]
  const monthsAtt = Object.entries(d.attendance.months).sort().map(([m, o]) => ({ month: m, absence: (o.sick + o.unauth) / o.wd }))

  const togglePillar = (i: number) => setPillars(s => {
    const n = new Set(s)
    if (n.has(i)) { if (n.size > 1) n.delete(i) } else n.add(i)
    return n
  })

  return (
    <>
      <header className="hero">
        <div className="hero-inner">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .6 }}>
            <div className="eyebrow">{d.config.company} · Employee Well-being</div>
            <div className="hero-row">
              <div>
                <h1>{d.config.programme}</h1>
                <p>Outputs show what we deliver across the four Live Well pillars. Outcomes show what changes: well-being,
                  engagement, retention and absence. Quarterly pulse surveys explain why, and where leaders should act.</p>
              </div>
              <div className="hero-actions">
                <a className="btn" href={`${BASE}${d.config.excelFile}`} download>⬇ Download Excel</a>
              </div>
            </div>
          </motion.div>
        </div>
      </header>

      <div className="app">
        <div className="filters" role="toolbar" aria-label="Filters">
          <div className="seg" role="group" aria-label="Year">
            {(['all', ...yrs] as YearFilter[]).map(y => (
              <button key={String(y)} aria-pressed={year === y} onClick={() => setYear(y)}>
                {year === y && <motion.span layoutId="pill" className="pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                {y === 'all' ? `${yrs[0]}–${yrs[yrs.length - 1]}` : y}
              </button>
            ))}
          </div>
          {d.pillars.map((p, i) => (
            <button key={p} className="chip" aria-pressed={pillars.has(i)} onClick={() => togglePillar(i)}>
              <i className="dot" style={{ background: SERIES[i] }} />{p}
            </button>
          ))}
          <label className="toggle"><input type="checkbox" checked={est} onChange={e => setEst(e.target.checked)} />Include estimated rows</label>
          <span className="spacer" />
          <button className="icon-btn" onClick={() => setTheme(t => (t === 'dark' ? 'light' : 'dark'))} aria-label="Toggle theme">
            {theme === 'dark' ? '☀︎ Light' : '☾ Dark'}
          </button>
        </div>

        <Section tag="Outputs" title="What we deliver" sub="Programme reach, participation and investment">
          <div className="grid kpis">
            <Kpi label="Invested in well-being" value={k.spend} format={fmtLKR} delay={0}
              foot={profit ? <>{fmtPct(k.spend / profit, 2)} of profit{turnover ? ` · ${fmtPct(k.spend / turnover, 2)} of turnover` : ''}</> : 'Actual spend'} />
            <Kpi label="Programmes delivered" value={k.events} format={fmtInt} delay={.05}
              foot={<>{fmtPct(k.voiceShare, 0)} came from employee voice</>} />
            <Kpi label="Participations" value={k.participations} format={fmtInt} delay={.1}
              foot={<>+ {fmtInt(k.beneficiaries)} individual benefits{k.covered ? ` · ${fmtInt(k.covered)} insured` : ''}</>} />
            <Kpi label="Average participation rate" value={k.rate} format={v => fmtPct(v, 0)} delay={.15} foot="Of eligible employees, per programme" />
            <Kpi label="Average feedback" value={k.feedback} format={v => `${v.toFixed(1)} / 5`} delay={.2} foot="Post-programme rating" />
          </div>
          <div className="grid two" style={{ marginTop: 16 }}>
            <Card title="Investment by month" sub="Actual spend, stacked by pillar" delay={.05}>
              <MonthlyStack data={view.mon} pillars={d.pillars} active={pillars} />
            </Card>
            <Card title="Investment by pillar" sub="Hover for programmes and participations" delay={.1}>
              <PillarBars data={view.pil.filter(p => pillars.has(p.idx))} />
            </Card>
          </div>
          <div style={{ marginTop: 16 }}>
            <Card title="Programmes" sub={`${view.cats.length} programme types · click a column to sort`}>
              <CategoryTable rows={view.cats} pillars={d.pillars} />
            </Card>
          </div>
        </Section>

        <Section tag="Outcomes" title="What changed" sub="Absence, engagement and well-being">
          <div className="grid kpis">
            <Kpi label={`Unplanned absence ${attYear.year}${attYear.months < 12 ? ` (Jan–${['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'][attYear.months]})` : ''}`}
              value={attYear.absence} format={v => fmtPct(v, 2)}
              foot={attPrev ? <><Delta value={attYear.absence - attPrev.absence} goodWhenDown format={v => `${(v * 100).toFixed(2)} pts`} /> vs {attPrev.year}</> : undefined} />
            <Kpi label="Sick days per employee" value={attYear.sickPerEmp} format={v => v.toFixed(1)}
              foot={attPrev ? <><Delta value={attYear.sickPerEmp - attPrev.sickPerEmp} goodWhenDown format={v => v.toFixed(1)} /> vs {attPrev.year}</> : undefined} />
            <Kpi label={`eNPS (${qLast.quarter})`} value={qLast.enps} format={v => `${v >= 0 ? '+' : ''}${Math.round(v)}`}
              foot={<><Delta value={qLast.enps - qFirst.enps} format={v => `${Math.round(v)}`} /> since {qFirst.quarter}</>} />
            <Kpi label={`Well-being favourable (${qLast.quarter})`} value={qLast.scores['Wellbeing'].fav} format={v => fmtPct(v, 0)}
              foot={<><Delta value={qLast.scores['Wellbeing'].fav - qFirst.scores['Wellbeing'].fav} format={v => `${(v * 100).toFixed(0)} pts`} /> since {qFirst.quarter}</>} />
            <Kpi label={`Intend to stay 12+ months`} value={qLast.scores['Retention intent'].fav} format={v => fmtPct(v, 0)}
              foot={<><Delta value={qLast.scores['Retention intent'].fav - qFirst.scores['Retention intent'].fav} format={v => `${(v * 100).toFixed(0)} pts`} /> since {qFirst.quarter}</>} />
          </div>
          <div className="grid half" style={{ marginTop: 16 }}>
            <Card title="Unplanned absence by year" sub="Sick leave + unauthorised absence ÷ working days">
              <AbsenceYears data={att} />
            </Card>
            <Card title="Monthly absence trend" sub={`${att[0].year} – ${att[att.length - 1].year}`}>
              <AbsenceTrend data={monthsAtt} />
            </Card>
          </div>
          <div className="grid two" style={{ marginTop: 16 }}>
            <Card title="Pulse survey drivers" sub="Average score (1–5) each quarter">
              <PulseLines d={d} dims={CORE_DIMS} />
            </Card>
            <Card title="Employee Net Promoter Score" sub="Promoters (9–10) minus detractors (0–6)">
              <EnpsLine d={d} />
            </Card>
          </div>
        </Section>

        <Section tag="Why" title="Where leaders should act" sub="Reported only in aggregate, followed by visible action">
          <Card title="Driver heatmap by group">
            <Heatmap d={d} />
          </Card>
          <div className="grid two" style={{ marginTop: 16 }}>
            <Card title="You said, we did" sub="Actions taken after each pulse survey">
              <div className="timeline">
                {d.pulse.actions.map((a, i) => (
                  <Reveal key={a.quarter + i} delay={i * 0.05}>
                    <div className="action">
                      <div className="q">{a.quarter}</div>
                      <div><div>{a.action}</div><div className="sig">{a.signal} · {a.group}</div></div>
                      <span className={`status ${a.status.split(' ')[0]}`}>{a.status}</span>
                    </div>
                  </Reveal>
                ))}
              </div>
            </Card>
            <Card title="What employees told us" sub="Most frequent comments, last two surveys">
              {d.pulse.comments.map(c => <blockquote className="quote" key={c.text}>“{c.text}” <span className="muted">×{c.count}</span></blockquote>)}
            </Card>
          </div>
        </Section>

        <div className="footer">
          <span>Source: {d.config.excelFile} · updated {new Date(d.generated).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
          {k.pending > 0 && <span>{k.pending} item(s) awaiting values (e.g. Staff Welfare)</span>}
        </div>
      </div>
    </>
  )
}
