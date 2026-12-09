"use client"

import { useMemo } from "react"
import { motion, useReducedMotion } from "framer-motion"
import { BarChart3, Cloud, Clock3, Film, PieChart as PieIcon } from "lucide-react"
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { formatRecordingDuration, getRecordingAnalytics, type Recording } from "@/lib/recordings"

const tooltipStyle = {
  backgroundColor: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: "0.625rem",
  color: "var(--card-foreground)",
  fontSize: "12px",
}

export function DashboardAnalytics({ recordings }: { recordings: Recording[] }) {
  const reduceMotion = useReducedMotion()
  const { days, storage, saved, duration } = useMemo(() => getRecordingAnalytics(recordings), [recordings])
  const thisWeek = days.reduce((sum, day) => sum + day.count, 0)
  const statuses = storage.filter((status) => status.count > 0)
  const totals = [
    { label: "Recordings", value: recordings.length, icon: Film },
    { label: "Saved to Cloudinary", value: saved, icon: Cloud },
    { label: "Recorded time", value: formatRecordingDuration(duration), icon: Clock3 },
  ]

  return (
    <motion.section
      aria-labelledby="analytics-heading"
      className="space-y-4"
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.3 }}
    >
      <h2 id="analytics-heading" className="text-2xl font-semibold tracking-tight">Analytics</h2>
      <dl className="grid gap-3 sm:grid-cols-3" aria-label="Recording totals">
        {totals.map(({ label, value, icon: Icon }) => (
          <div key={label} className="flex items-center gap-3 rounded-xl border bg-card p-4 shadow-sm">
            <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
              <Icon className="size-4" aria-hidden="true" />
            </div>
            <div>
              <dt className="text-xs text-muted-foreground sm:text-sm">{label}</dt>
              <dd className="mt-0.5 text-2xl leading-tight font-semibold tracking-tight tabular-nums">{value}</dd>
            </div>
          </div>
        ))}
      </dl>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="min-w-0 gap-3">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><BarChart3 aria-hidden="true" className="size-4 text-muted-foreground" /> Recording activity</CardTitle>
            <CardDescription>Last 7 days</CardDescription>
          </CardHeader>
          <CardContent>
            {thisWeek ? (
              <div className="h-44" role="group" aria-label="Daily recording counts for the last seven days">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart data={days} margin={{ top: 8, right: 4, left: -10, bottom: 0 }} accessibilityLayer>
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
                    <YAxis allowDecimals={false} domain={[0, "dataMax"]} width={30} tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
                    <Tooltip cursor={{ fill: "var(--muted)" }} contentStyle={tooltipStyle} itemStyle={{ color: "var(--card-foreground)" }} />
                    <Bar dataKey="count" name="Recordings" fill="var(--chart-2)" radius={[5, 5, 0, 0]} maxBarSize={36} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : <p className="grid h-44 place-items-center text-center text-sm text-muted-foreground">No recordings in the last 7 days.</p>}
          </CardContent>
        </Card>

        <Card className="min-w-0 gap-3">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><PieIcon aria-hidden="true" className="size-4 text-muted-foreground" /> Storage status</CardTitle>
            <CardDescription>All recordings</CardDescription>
          </CardHeader>
          <CardContent>
            {statuses.length ? (
              <div className="flex min-h-44 flex-wrap items-center gap-3 sm:gap-4">
                <div className="relative size-32 shrink-0" aria-hidden="true">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={statuses} dataKey="count" innerRadius="69%" outerRadius="96%" paddingAngle={statuses.length > 1 ? 4 : 0} stroke="none" isAnimationActive={false}>
                        {statuses.map((status) => <Cell key={status.label} fill={status.color} />)}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 grid place-items-center text-2xl font-semibold tabular-nums">{recordings.length}</div>
                </div>
                <ul className="min-w-32 flex-1 space-y-2.5" aria-label="Recording storage status counts">
                  {statuses.map((status) => (
                    <li key={status.label} className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex items-center gap-2 text-muted-foreground">
                        <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: status.color }} />{status.label}
                      </span>
                      <strong className="font-medium tabular-nums">{status.count}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            ) : <p className="grid h-44 place-items-center text-center text-sm text-muted-foreground">Storage status will appear after your first recording.</p>}
          </CardContent>
        </Card>
      </div>
    </motion.section>
  )
}
