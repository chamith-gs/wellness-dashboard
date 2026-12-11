import { animate, motion, useInView, useMotionValue, useTransform } from 'framer-motion'
import { useEffect, useRef, type ReactNode } from 'react'

export const SERIES = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)']

export function Reveal({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
      style={{ minWidth: 0 }}
    >
      {children}
    </motion.div>
  )
}

export function Section({ tag, title, sub, children }: { tag: string; title: string; sub?: string; children: ReactNode }) {
  return (
    <section>
      <Reveal>
        <div className="section-title">
          <span className="tag">{tag}</span>
          <h2>{title}</h2>
          {sub && <span>{sub}</span>}
        </div>
      </Reveal>
      {children}
    </section>
  )
}

export function Card({ title, sub, children, delay }: { title?: string; sub?: string; children: ReactNode; delay?: number }) {
  return (
    <Reveal delay={delay}>
      <div className="card" style={{ height: '100%' }}>
        {title && <h3>{title}</h3>}
        {sub && <p className="sub">{sub}</p>}
        {children}
      </div>
    </Reveal>
  )
}

export function CountUp({ value, format }: { value: number; format: (v: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: false })
  const mv = useMotionValue(0)
  const text = useTransform(mv, v => format(v))
  useEffect(() => {
    if (!inView) return
    const c = animate(mv, value, { duration: 1.1, ease: [0.22, 1, 0.36, 1] })
    return () => c.stop()
  }, [value, inView, mv])
  return <motion.span ref={ref}>{text}</motion.span>
}

export function Kpi({ label, value, format, foot, delay }: {
  label: string; value: number; format: (v: number) => string; foot?: ReactNode; delay?: number
}) {
  return (
    <Card delay={delay}>
      <div className="kpi">
        <div className="label">{label}</div>
        <div className="value"><CountUp value={value} format={format} /></div>
        {foot && <div className="foot">{foot}</div>}
      </div>
    </Card>
  )
}

export function Delta({ value, goodWhenDown = false, format }: { value: number | null; goodWhenDown?: boolean; format: (v: number) => string }) {
  if (value == null || !isFinite(value)) return null
  const good = goodWhenDown ? value < 0 : value > 0
  return <span className={`delta ${good ? 'good' : 'bad'}`}>{value > 0 ? '▲' : '▼'} {format(Math.abs(value))}</span>
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="legend">
      {items.map(i => (
        <span key={i.label}><i className="dot" style={{ background: i.color }} />{i.label}</span>
      ))}
    </div>
  )
}

type TipPayload = { name?: string; value?: number | string; color?: string; dataKey?: string | number; payload?: Record<string, unknown> }
export function Tip({ active, payload, label, format, title }: {
  active?: boolean; payload?: TipPayload[]; label?: string | number
  format: (v: number, key?: string) => string; title?: (label: string | number | undefined, p?: TipPayload[]) => string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="tt">
      <b>{title ? title(label, payload) : label}</b>
      {payload.filter(p => p.value != null).map(p => (
        <div className="row" key={String(p.dataKey)}>
          <span><i className="dot" style={{ background: p.color }} />{p.name}</span>
          <span>{format(Number(p.value), String(p.dataKey))}</span>
        </div>
      ))}
    </div>
  )
}
