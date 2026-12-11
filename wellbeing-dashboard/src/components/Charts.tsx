import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { type DashboardData, fmtAxis, fmtInt, fmtLKR, fmtPct, monthLabel, type categoryTable } from '../lib/data'
import { Legend, SERIES, Tip } from './ui'

const axis = { tickLine: false, axisLine: false } as const

export function PillarBars({ data }: { data: { pillar: string; idx: number; spend: number; participations: number; events: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} layout="vertical" margin={{ left: 8, right: 70, top: 4, bottom: 4 }} barCategoryGap={14}>
        <CartesianGrid horizontal={false} />
        <XAxis type="number" {...axis} tickFormatter={fmtAxis} />
        <YAxis type="category" dataKey="pillar" {...axis} width={80} />
        <Tooltip cursor={{ fill: 'var(--surface-2)' }} content={(p) => (
          <Tip {...(p as object)} format={v => fmtLKR(v)} title={(l, pl) => {
            const r = pl?.[0]?.payload as { events: number; participations: number } | undefined
            return `${l} · ${r?.events ?? 0} programmes · ${fmtInt(r?.participations ?? 0)} participations`
          }} />
        )} />
        <Bar dataKey="spend" name="Actual spend" radius={[0, 4, 4, 0]} animationDuration={900}>
          {data.map(d => <Cell key={d.pillar} fill={SERIES[d.idx]} />)}
          <LabelList dataKey="spend" position="right" formatter={(v: unknown) => fmtLKR(Number(v))} style={{ fill: 'var(--text-primary)', fontSize: 12 }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

export function MonthlyStack({ data, pillars, active }: { data: Record<string, number | string>[]; pillars: string[]; active: Set<number> }) {
  const shown = pillars.map((p, i) => ({ p, i })).filter(x => active.has(x.i))
  return (
    <>
      <Legend items={shown.map(s => ({ label: s.p, color: SERIES[s.i] }))} />
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data} margin={{ left: 0, right: 8, top: 4, bottom: 0 }} barCategoryGap="22%">
          <CartesianGrid vertical={false} />
          <XAxis dataKey="month" {...axis} tickFormatter={monthLabel} interval="preserveStartEnd" minTickGap={18} />
          <YAxis {...axis} tickFormatter={fmtAxis} width={44} />
          <Tooltip cursor={{ fill: 'var(--surface-2)' }} content={(p) => (
            <Tip {...(p as object)} format={v => fmtLKR(v)} title={l => monthLabel(String(l))} />
          )} />
          {shown.map((s, k) => (
            <Bar key={s.p} dataKey={s.p} stackId="a" fill={SERIES[s.i]} stroke="var(--surface-1)" strokeWidth={1}
              radius={k === shown.length - 1 ? [4, 4, 0, 0] : 0} animationDuration={900} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </>
  )
}

type Cat = ReturnType<typeof categoryTable>[number]
export function CategoryTable({ rows, pillars }: { rows: Cat[]; pillars: string[] }) {
  const [sort, setSort] = useState<{ k: keyof Cat; dir: 1 | -1 }>({ k: 'spend', dir: -1 })
  const sorted = useMemo(() => [...rows].sort((a, b) => {
    const av = a[sort.k] ?? -Infinity, bv = b[sort.k] ?? -Infinity
    return (av > bv ? 1 : av < bv ? -1 : 0) * sort.dir
  }), [rows, sort])
  const max = Math.max(1, ...rows.map(r => r.spend))
  const th = (k: keyof Cat, label: string, num = true) => (
    <th className={num ? 'num' : ''} onClick={() => setSort(s => ({ k, dir: s.k === k ? (s.dir === 1 ? -1 : 1) : -1 }))}>
      {label}{sort.k === k ? (sort.dir === -1 ? ' ↓' : ' ↑') : ''}
    </th>
  )
  return (
    <div className="table-wrap">
      <table>
        <thead><tr>
          {th('name', 'Programme', false)}{th('pillar', 'Pillar', false)}{th('occasions', 'Times run')}
          {th('reach', 'Participations')}{th('spend', 'Actual spend')}{th('costPer', 'Cost / participant')}{th('feedback', 'Feedback')}
        </tr></thead>
        <tbody>
          {sorted.map((r, i) => (
            <motion.tr key={r.name} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: Math.min(i, 20) * 0.02 }}>
              <td>{r.name}{r.pending && <span className="pending">value pending</span>}</td>
              <td><i className="dot" style={{ background: SERIES[r.pillar] }} /> <span className="muted">{pillars[r.pillar]}</span></td>
              <td className="num">{r.cover ? <span className="muted">monthly</span> : <>{fmtInt(r.occasions)}{r.perPerson && <span className="muted"> dates</span>}</>}</td>
              <td className="num">{fmtInt(r.reach)}{r.cover && <span className="muted"> covered</span>}</td>
              <td className="num bar-cell"><span className="b" style={{ width: `${(r.spend / max) * 100}%` }} /><span style={{ position: 'relative' }}>{fmtLKR(r.spend)}</span></td>
              <td className="num">{r.costPer != null ? fmtLKR(r.costPer) : '–'}</td>
              <td className="num">{r.feedback != null ? r.feedback.toFixed(1) : '–'}</td>
            </motion.tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function AbsenceYears({ data }: { data: { year: string; absence: number; sickPerEmp: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 24, right: 8, left: 0, bottom: 0 }} barCategoryGap="35%">
        <CartesianGrid vertical={false} />
        <XAxis dataKey="year" {...axis} />
        <YAxis {...axis} tickFormatter={v => fmtPct(v, 0)} width={44} />
        <Tooltip cursor={{ fill: 'var(--surface-2)' }} content={(p) => (
          <Tip {...(p as object)} format={v => fmtPct(v, 2)} title={(l, pl) => {
            const r = pl?.[0]?.payload as { sickPerEmp: number } | undefined
            return `${l} · ${r?.sickPerEmp.toFixed(1)} sick days / employee`
          }} />
        )} />
        <Bar dataKey="absence" name="Unplanned absence" fill="var(--s1)" radius={[4, 4, 0, 0]} animationDuration={900}>
          <LabelList dataKey="absence" position="top" formatter={(v: unknown) => fmtPct(Number(v), 2)} style={{ fill: 'var(--text-primary)', fontSize: 12, fontWeight: 600 }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

export function AbsenceTrend({ data }: { data: { month: string; absence: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="month" {...axis} tickFormatter={monthLabel} interval="preserveStartEnd" minTickGap={24} />
        <YAxis {...axis} tickFormatter={v => fmtPct(v, 1)} width={48} domain={['auto', 'auto']} />
        <Tooltip content={(p) => <Tip {...(p as object)} format={v => fmtPct(v, 2)} title={l => monthLabel(String(l))} />} />
        <Line dataKey="absence" name="Unplanned absence" stroke="var(--s1)" strokeWidth={2} dot={false} activeDot={{ r: 5 }} animationDuration={1400} />
      </LineChart>
    </ResponsiveContainer>
  )
}

export function PulseLines({ d, dims }: { d: DashboardData; dims: string[] }) {
  const data = d.pulse.quarters.map(q => ({ quarter: q.quarter, ...Object.fromEntries(dims.map(k => [k, +q.scores[k].avg.toFixed(2)])) }))
  return (
    <>
      <Legend items={dims.map((k, i) => ({ label: k, color: SERIES[i] }))} />
      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="quarter" {...axis} />
          <YAxis {...axis} domain={[2.5, 4.5]} ticks={[2.5, 3, 3.5, 4, 4.5]} width={36} />
          <Tooltip content={(p) => <Tip {...(p as object)} format={v => v.toFixed(2)} />} />
          {dims.map((k, i) => (
            <Line key={k} dataKey={k} name={k} stroke={SERIES[i]} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, fill: 'var(--surface-1)' }}
              activeDot={{ r: 6 }} animationDuration={1200} animationBegin={i * 150} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </>
  )
}

export function EnpsLine({ d }: { d: DashboardData }) {
  const data = d.pulse.quarters.map(q => ({ quarter: q.quarter, enps: Math.round(q.enps), rate: q.eligible ? q.responses / q.eligible : null }))
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} margin={{ top: 20, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="quarter" {...axis} />
        <YAxis {...axis} width={36} />
        <Tooltip cursor={{ fill: 'var(--surface-2)' }} content={(p) => (
          <Tip {...(p as object)} format={v => (v > 0 ? `+${v}` : String(v))} title={(l, pl) => {
            const r = pl?.[0]?.payload as { rate: number | null } | undefined
            return `${l} · response rate ${r?.rate != null ? fmtPct(r.rate, 0) : '–'}`
          }} />
        )} />
        <Bar dataKey="enps" name="eNPS" radius={[4, 4, 0, 0]} animationDuration={900}>
          {data.map(r => <Cell key={r.quarter} fill={r.enps >= 0 ? 'var(--div-pos)' : 'var(--div-neg)'} />)}
          <LabelList dataKey="enps" position="top" formatter={(v: unknown) => (Number(v) > 0 ? `+${v}` : String(v))} style={{ fill: 'var(--text-primary)', fontSize: 12 }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

// Diverging: red (2.8) -> grey (3.5) -> blue (4.2)
function heatColor(v: number) {
  const t = Math.max(-1, Math.min(1, (v - 3.5) / 0.7))
  const pct = Math.round(Math.abs(t) * 100)
  return `color-mix(in srgb, ${t < 0 ? 'var(--div-neg)' : 'var(--div-pos)'} ${pct}%, var(--div-mid))`
}
export function Heatmap({ d }: { d: DashboardData }) {
  const [qi, setQi] = useState(d.pulse.quarters.length - 1)
  const q = d.pulse.quarters[qi]
  const dims = d.pulse.dims
  return (
    <>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 10, flexWrap: 'wrap' }}>
        <label className="muted" htmlFor="hq">Quarter</label>
        <select id="hq" className="icon-btn" value={qi} onChange={e => setQi(Number(e.target.value))}>
          {d.pulse.quarters.map((x, i) => <option key={x.quarter} value={i}>{x.quarter}</option>)}
        </select>
        <span className="muted" style={{ fontSize: 12 }}>Groups with fewer than 5 responses are hidden. Scale 1–5, grey = 3.5.</span>
      </div>
      <div className="table-wrap">
        <table className="heat">
          <thead><tr><th>Group</th><th className="num">n</th>{dims.map(k => <th key={k}>{k}</th>)}<th>eNPS</th></tr></thead>
          <tbody>
            {d.pulse.groups.map(g => {
              const r = q.byGroup[g]
              return (
                <tr key={g}>
                  <td>{g}</td>
                  <td className="num muted" style={{ fontWeight: 400 }}>{r?.n ?? 0}</td>
                  {dims.map(k => {
                    const v = r?.scores[k]
                    const ok = v != null && isFinite(v)
                    return (
                      <motion.td key={k + qi} initial={{ opacity: 0, scale: .9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: .35 }}
                        style={{ background: ok ? heatColor(v) : 'transparent', color: ok && Math.abs(v - 3.5) > 0.45 ? '#fff' : 'var(--text-primary)' }}>
                        {ok ? v.toFixed(2) : 'n<5'}
                      </motion.td>
                    )
                  })}
                  <td>{r?.enps != null && isFinite(r.enps) ? `${r.enps > 0 ? '+' : ''}${Math.round(r.enps)}` : 'n<5'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}
