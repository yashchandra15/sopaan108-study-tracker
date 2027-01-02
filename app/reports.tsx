'use client'
import { useState } from 'react'
import { activity, intensity, readiness, weekly } from './reporting'
import { fmt, monday, shift, duration, selectedGoal } from './model'
import { percentage, quantity, daysBetween, trailingYear } from './metrics'
import { details, Grid, type ReportProps } from './focus/stats'

const pct = (n: number | null) => (n === null ? 'No attempts' : percentage(n) + '%')
export function Reports(props: ReportProps & { page: number }) {
  const { plan, today, page } = props
  const [date, set] = useState(monday(today))
  if (page === 22) return <Heatmap {...props} />
  if (page === 21) {
    const { metrics, weight, score, level } = readiness(plan, today)
    return (
      <section className="panel companion">
        <h2>
          {score === null ? '' : score + '/100 · '}
          {level}
        </h2>
        <p>
          Preparation indicator only. It does not predict an exam result. Scores use the available metrics for
          this goal, with weights redistributed proportionally.
        </p>
        {weight < 100 && (
          <strong>
            Limited evidence · {weight}% of the original weighting is available. Missing results are excluded.
          </strong>
        )}
        {metrics.map((m) => (
          <div key={m.name}>
            <div className="flexline">
              <b>{m.name}</b>
              <span>
                {m.value === null
                  ? 'Unavailable'
                  : pct(m.value) + ' · ' + percentage(m.weight, weight) + '% weight'}
              </span>
            </div>
            {m.value !== null && <progress aria-label={m.name} value={m.value} max={100} />}
            <p>{m.tip}</p>
          </div>
        ))}
      </section>
    )
  }
  const r = weekly(plan, props.focus.data.rows, today, date)
  return (
    <section className="panel companion printable">
      <div className="flexline">
        <h2>
          {selectedGoal(plan).name} · {fmt(date)} –{' '}
          {fmt(r.days.at(-1)?.d || date, { day: 'numeric', month: 'short', year: 'numeric' })}
        </h2>
        <button className="btn" onClick={() => set(shift(date, -7))}>
          Previous week
        </button>
        <button className="btn" disabled={date >= monday(today)} onClick={() => set(shift(date, 7))}>
          Next week
        </button>
        <button className="btn primary" onClick={() => window.print()}>
          Print / Save as PDF
        </button>
      </div>
      <Grid
        values={{
          'Study time': duration(r.n),
          'Daily average': duration(r.average),
          'Previous week · same days': duration(r.previous),
          'Completed tasks': r.tasks,
          Pomodoros: r.cycles,
          'Topics completed': r.topics,
          'Due revisions completed': r.revisions + ' / ' + r.due,
          'Mock average': pct(r.mock),
          'PYQ accuracy': pct(r.pyq.attempted ? r.pyq.accuracy : null),
          'Most productive day': r.productive ? fmt(r.productive) : '—',
          'Best subject': r.best || 'No scored work',
          'Weakest subject': r.weak || 'Need two scored subjects',
        }}
      />
      <p>Subject comparison uses recorded mock scores and past question accuracy.</p>
      {r.days.map((x) => (
        <div key={x.d}>
          <div className="flexline">
            <b>{fmt(x.d, { weekday: 'long' })}</b>
            {duration(x.minutes)}
          </div>
          <progress aria-label={x.d} value={x.minutes} max={Math.max(1, ...r.days.map((x) => x.minutes))} />
        </div>
      ))}
      <h2>Next week</h2>
      <p>
        {r.revisions < r.due ? 'Reschedule unfinished reviews. ' : ''}
        {r.weak
          ? 'Practice ' + r.weak + ' first.'
          : 'Record scored practice by subject for a comparison.'}{' '}
        {r.n < r.previous
          ? 'Try a shorter daily block to rebuild consistency.'
          : 'Leave time for breaks and review.'}
      </p>
    </section>
  )
}
export function Heatmap(props: ReportProps & { filter?: (d: string) => void }) {
  const { today, plan } = props,
    { stats } = details(props)
  const [year, choose] = useState(''),
    [day, pick] = useState(today)
  const map = activity(plan, props.focus.data.rows, today)
  // Include a leap day when it falls inside the trailing twelve months.
  const start = year ? year + '-01-01' : trailingYear(today),
    end = year ? year + '-12-31' : today
  const dates = Array.from({ length: 1 + daysBetween(end, start) }, (_, i) => shift(start, i))
  const active = map.get(day)
  return (
    <section className="panel companion">
      <div className="flexline">
        <h2>Study calendar</h2>
        <select
          aria-label="Calendar year"
          value={year}
          onChange={(e) => {
            choose(e.target.value)
            pick(e.target.value && e.target.value < today.slice(0, 4) ? e.target.value + '-12-31' : today)
          }}
        >
          <option value="">Last 12 months</option>
          {[...new Set([today, ...map.keys()].map((d) => d.slice(0, 4)))].sort().map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
      </div>
      <p>
        {quantity(dates.filter((d) => map.get(d)?.minutes).length, 'active day')} · Current streak{' '}
        {stats.current} · Longest {stats.best}
      </p>
      <div className="scroll-list" role="region" aria-label="Daily activity">
        <div
          className="activity-calendar"
          onKeyDown={(e) => {
            const steps: Record<string, number> = { ArrowRight: 7, ArrowLeft: -7, ArrowDown: 1, ArrowUp: -1 }
            const step = steps[e.key]
            if (!step) return
            e.preventDefault()
            const next = shift(day, step)
            if (next < start || next > end || next > today) return
            pick(next)
            e.currentTarget.querySelector<HTMLButtonElement>('button[data-day="' + next + '"]')?.focus()
          }}
        >
          {dates.map((d, i) => {
            const x = map.get(d),
              n = x?.minutes || 0,
              label =
                d +
                ' · ' +
                duration(n) +
                ' · ' +
                quantity(x?.tasks || 0, 'task') +
                ' · ' +
                quantity(x?.cycles || 0, 'Pomodoro')
            return (
              <button
                key={d}
                data-day={d}
                tabIndex={day === d ? 0 : -1}
                title={label}
                aria-label={label}
                className={'heat' + intensity(n)}
                aria-pressed={day === d}
                disabled={d > today}
                style={{ gridRow: i ? undefined : ((new Date(start).getUTCDay() + 6) % 7) + 1 }}
                onClick={() => {
                  pick(d)
                  props.filter?.(d)
                }}
              />
            )
          })}
        </div>
      </div>
      <small>
        Use the arrow keys to explore each day. Monday to Sunday · No time / under 1h / 1–3h / 3–5h / over 5h
      </small>
      <b>
        {day} · {duration(active?.minutes || 0)} · {quantity(active?.tasks || 0, 'task')} ·{' '}
        {quantity(active?.cycles || 0, 'Pomodoro')}
      </b>
      {active &&
        [...active.subjects].map(([name, n]) => (
          <span key={name}>
            {name} · {duration(n)}
          </span>
        ))}
    </section>
  )
}
