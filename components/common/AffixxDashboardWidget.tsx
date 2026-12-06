'use client'

// components/common/AffixxDashboardWidget.tsx
// Affixx Media Employee Dashboard Model — Today Summary (from Task Punches), This Week Hours, & Monthly Calendar.

import { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { Card, Badge } from '@/components/ui'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import { useTaskTimer } from '@/lib/task-timer-context'
import type {
  Project,
  Client,
  ProjectTask,
  TaskPunch,
  LeaveRequest,
} from '@/lib/types'
import { formatMinutesAsHoursMinutes } from '@/lib/utils'
import {
  Clock,
  CalendarOff,
  FileCheck,
  Mail,
  ListTodo,
  ArrowRight,
  CheckCircle2,
  Circle,
} from 'lucide-react'

interface AffixxDashboardWidgetProps {
  tasks: ProjectTask[]
  projects?: Project[]
  clients?: Client[]
  onStartTask?: (task: ProjectTask) => void
}

function toLocalDateKey(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function formatClockOnly(iso?: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (isNaN(d.getTime())) return '—'
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

export function AffixxDashboardWidget({
  tasks,
  projects = [],
  clients = [],
  onStartTask,
}: AffixxDashboardWidgetProps) {
  const { currentUser } = useAuth()
  const { activePunch, elapsedSeconds } = useTaskTimer()

  const [punches, setPunches] = useState<TaskPunch[]>([])
  const [leaves, setLeaves] = useState<LeaveRequest[]>([])

  useEffect(() => {
    let mounted = true

    const loadActivity = () => {
      if (!currentUser.id) return
      Promise.allSettled([
        api.employees.getWorksheet(currentUser.id, undefined, { projects, clients }),
        api.hrms.getLeaves(),
      ]).then(([wsRes, leaveRes]) => {
        if (!mounted) return
        if (wsRes.status === 'fulfilled' && wsRes.value?.punches) {
          setPunches(wsRes.value.punches)
        }
        if (leaveRes.status === 'fulfilled' && Array.isArray(leaveRes.value)) {
          setLeaves(leaveRes.value)
        }
      })
    }

    loadActivity()
    window.addEventListener('crm_punch_started', loadActivity)
    window.addEventListener('crm_punch_stopped', loadActivity)
    return () => {
      mounted = false
      window.removeEventListener('crm_punch_started', loadActivity)
      window.removeEventListener('crm_punch_stopped', loadActivity)
    }
  }, [currentUser.id, projects, clients])

  // Daily, Weekly, and Calendar computation derived cleanly from direct Task Punches
  const stats = useMemo(() => {
    const now = new Date()
    const todayKey = toLocalDateKey(now)

    const secondsByDay = new Map<string, number>()
    const todayPunches: TaskPunch[] = []

    punches.forEach((p) => {
      const start = new Date(p.startTime || p.createdAt)
      if (isNaN(start.getTime())) return
      const key = toLocalDateKey(start)
      const secs =
        typeof p.durationSeconds === 'number' && p.durationSeconds >= 0
          ? p.durationSeconds
          : p.endTime
          ? Math.max(0, Math.floor((new Date(p.endTime).getTime() - start.getTime()) / 1000))
          : 0
      secondsByDay.set(key, (secondsByDay.get(key) || 0) + secs)
      if (key === todayKey) todayPunches.push(p)
    })

    // Include live running task timer in today's totals
    if (activePunch) {
      secondsByDay.set(todayKey, (secondsByDay.get(todayKey) || 0) + elapsedSeconds)
    }

    const todaySeconds = secondsByDay.get(todayKey) || 0
    const dailyTargetSeconds = 8 * 3600
    const todayPct = Math.min(100, Math.round((todaySeconds / dailyTargetSeconds) * 100))
    const todayRemainingMins = Math.max(0, Math.round((dailyTargetSeconds - todaySeconds) / 60))

    // Earliest start and latest end today
    const sortedToday = [...todayPunches].sort((a, b) =>
      (a.startTime || '').localeCompare(b.startTime || ''),
    )
    const firstInIso = sortedToday[0]?.startTime || activePunch?.startTime
    const lastOutIso = activePunch
      ? undefined
      : sortedToday[sortedToday.length - 1]?.endTime

    // Current week (Sunday to Saturday, showing label Mon-Sun or Sun-Sat)
    const weekStart = new Date(now)
    weekStart.setHours(0, 0, 0, 0)
    weekStart.setDate(now.getDate() - ((now.getDay() + 6) % 7)) // Monday start
    const weekEnd = new Date(weekStart)
    weekEnd.setDate(weekStart.getDate() + 6)

    let weekSeconds = 0
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart)
      d.setDate(weekStart.getDate() + i)
      weekSeconds += secondsByDay.get(toLocalDateKey(d)) || 0
    }

    const weeklyRequiredMins = 40 * 60
    const weekCompletedMins = Math.round(weekSeconds / 60)
    const weekRemainingMins = Math.max(0, weeklyRequiredMins - weekCompletedMins)
    const weekSurplusMins = Math.max(0, weekCompletedMins - weeklyRequiredMins)
    const weekPct = Math.min(100, Math.round((weekCompletedMins / weeklyRequiredMins) * 100))

    // Approved leave dates set
    const approvedLeaveDates = new Set<string>()
    leaves
      .filter((l) => l.status === 'approved')
      .forEach((l) => {
        const s = new Date(l.startDate)
        const e = new Date(l.endDate)
        if (isNaN(s.getTime()) || isNaN(e.getTime())) return
        const cur = new Date(s)
        let guard = 0
        while (cur <= e && guard < 60) {
          approvedLeaveDates.add(toLocalDateKey(cur))
          cur.setDate(cur.getDate() + 1)
          guard++
        }
      })

    // Calendar grid for current month
    const year = now.getFullYear()
    const month = now.getMonth()
    const monthLabel = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    const firstDayWeekday = new Date(year, month, 1).getDay()
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const todayDateNum = now.getDate()

    const calendarCells: Array<{
      day: number | null
      key?: string
      dot?: 'green' | 'amber' | 'red' | 'purple' | 'blue'
      isToday?: boolean
    }> = []

    for (let i = 0; i < firstDayWeekday; i++) {
      calendarCells.push({ day: null })
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const cellDate = new Date(year, month, d)
      const key = toLocalDateKey(cellDate)
      const weekday = cellDate.getDay()
      const workedSecs = secondsByDay.get(key) || 0

      let dot: 'green' | 'amber' | 'red' | 'purple' | 'blue' | undefined
      if (d <= todayDateNum) {
        if (approvedLeaveDates.has(key)) {
          dot = 'purple'
        } else if (weekday === 0) {
          dot = 'blue'
        } else if (workedSecs >= 4 * 3600) {
          dot = 'green'
        } else if (workedSecs > 0) {
          dot = 'amber'
        } else if (d < todayDateNum) {
          dot = 'red'
        }
      }

      calendarCells.push({
        day: d,
        key,
        dot,
        isToday: d === todayDateNum,
      })
    }

    const weekRangeLabel = `${weekStart.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    })} – ${weekEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`

    return {
      todaySeconds,
      todayPct,
      todayRemainingMins,
      firstInIso,
      lastOutIso,
      weekRangeLabel,
      weekCompletedMins,
      weekRemainingMins,
      weekSurplusMins,
      weekPct,
      monthLabel,
      daysInMonth,
      todayDateNum,
      calendarCells,
    }
  }, [punches, leaves, activePunch, elapsedSeconds])

  const hrmsShortcuts = [
    { label: 'Leave', href: '/employee/hrms/leave', icon: CalendarOff },
    { label: 'Permission', href: '/employee/hrms/permission', icon: FileCheck },
    { label: 'Send Mail', href: '/employee/hrms/mail', icon: Mail },
    { label: 'Attendance', href: '/employee/hrms/attendance', icon: Clock },
  ]

  const dotColorClass: Record<string, string> = {
    green: 'bg-emerald-500',
    amber: 'bg-amber-400',
    red: 'bg-rose-400',
    purple: 'bg-purple-500',
    blue: 'bg-sky-400',
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Card 1: Today's Work Status (Direct Task Punches) */}
        <Card padding="md" className="flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`h-9 w-9 rounded-xl flex items-center justify-center ${
                    activePunch
                      ? 'bg-emerald-100 text-emerald-700'
                      : stats.todaySeconds >= 8 * 3600
                      ? 'bg-emerald-50 text-emerald-600'
                      : 'bg-brand-50 text-brand-600'
                  }`}
                >
                  <Clock className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-bold text-text-primary">
                    {activePunch
                      ? 'Task Timer Running'
                      : stats.todaySeconds >= 8 * 3600
                      ? 'Day Complete'
                      : 'Today’s Work Summary'}
                  </p>
                  <p className="text-[11px] text-text-muted">
                    {activePunch
                      ? activePunch.taskTitle
                      : stats.todaySeconds > 0
                      ? 'Tracked via direct task punches'
                      : 'Start a task timer below to log hours'}
                  </p>
                </div>
              </div>
              <Badge variant={activePunch ? 'green' : 'default'} size="sm">
                {activePunch ? 'Active' : 'Task Mode'}
              </Badge>
            </div>

            {/* IN -> Worked -> OUT bar matching Affixx model */}
            <div className="p-3 rounded-xl bg-surface border border-border/80 flex items-center justify-between gap-2 text-xs">
              <div>
                <p className="text-[10px] uppercase font-semibold text-text-muted">First Punch</p>
                <p className="font-bold text-text-primary mt-0.5">
                  {formatClockOnly(stats.firstInIso)}
                </p>
              </div>
              <div className="flex-1 flex flex-col items-center px-2">
                <div className="w-full h-px bg-border relative flex items-center justify-center">
                  <span className="bg-surface px-2 text-[11px] font-semibold text-text-secondary font-mono">
                    {formatMinutesAsHoursMinutes(Math.round(stats.todaySeconds / 60))}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <p className="text-[10px] uppercase font-semibold text-text-muted">Last Stop</p>
                <p className="font-bold text-text-primary mt-0.5">
                  {activePunch ? 'Live' : formatClockOnly(stats.lastOutIso)}
                </p>
              </div>
            </div>

            {/* Daily Productivity Bar */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-text-secondary font-medium">Daily Target Progress</span>
                <span className="font-bold text-emerald-600">{stats.todayPct}%</span>
              </div>
              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                  style={{ width: `${stats.todayPct}%` }}
                />
              </div>
            </div>

            {/* Daily Target Notice */}
            <div className="p-3 rounded-xl bg-brand-50/70 border border-brand-200/70 text-xs">
              <div className="flex items-center justify-between font-semibold text-brand-900">
                <span>Daily 8h Task Goal</span>
                <span>{formatMinutesAsHoursMinutes(stats.todayRemainingMins)} left</span>
              </div>
              <p className="text-[11px] text-brand-800/80 mt-1">
                {stats.todayRemainingMins === 0
                  ? 'You have completed your full 8-hour work target today.'
                  : 'Time is automatically capped and prompted for an update if any task runs 8 hours.'}
              </p>
            </div>

            {/* Quick Task Checklist */}
            <div className="space-y-1.5">
              {tasks.slice(0, 3).map((t) => {
                const isDone = t.status === 'completed'
                return (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-2 text-xs text-text-secondary"
                  >
                    <button
                      type="button"
                      onClick={() => onStartTask?.(t)}
                      className="flex items-center gap-2 min-w-0 text-left hover:text-brand-600 cursor-pointer"
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 flex-shrink-0" />
                      ) : (
                        <Circle className="h-3.5 w-3.5 text-slate-300 flex-shrink-0" />
                      )}
                      <span className={`truncate ${isDone ? 'line-through text-text-muted' : ''}`}>
                        {t.title}
                      </span>
                    </button>
                    <span className="font-mono text-[11px] text-text-muted flex-shrink-0">
                      {formatMinutesAsHoursMinutes(t.totalLoggedMinutes)}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-border text-center text-[11px] text-text-muted">
            {formatMinutesAsHoursMinutes(Math.round(stats.todaySeconds / 60))} total task time today
          </div>
        </Card>

        {/* Card 2: This Week Summary */}
        <Card padding="md" className="flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-text-primary">
                This Week ({stats.weekRangeLabel})
              </h3>
              <Link
                href="/employee/tasks"
                className="text-[11px] font-medium text-brand-600 hover:underline inline-flex items-center gap-0.5"
              >
                <span>Tasks</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            {/* 4 Colored Summary Tiles matching Affixx reference */}
            <div className="grid grid-cols-4 gap-2 text-center">
              <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-100">
                <p className="text-[10px] font-medium text-purple-700">Required</p>
                <p className="text-sm font-bold text-purple-900 mt-1">40h</p>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-100">
                <p className="text-[10px] font-medium text-emerald-700">Completed</p>
                <p className="text-sm font-bold text-emerald-900 mt-1">
                  {formatMinutesAsHoursMinutes(stats.weekCompletedMins)}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-100">
                <p className="text-[10px] font-medium text-amber-700">Remaining</p>
                <p className="text-sm font-bold text-amber-900 mt-1">
                  {formatMinutesAsHoursMinutes(stats.weekRemainingMins)}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-teal-50 border border-teal-100">
                <p className="text-[10px] font-medium text-teal-700">Surplus</p>
                <p className="text-sm font-bold text-teal-900 mt-1">
                  +{formatMinutesAsHoursMinutes(stats.weekSurplusMins)}
                </p>
              </div>
            </div>

            {/* Weekly Progress */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-text-secondary">
                  {formatMinutesAsHoursMinutes(stats.weekCompletedMins)} completed
                </span>
                <span className="text-text-muted">40h required</span>
              </div>
              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                  style={{ width: `${stats.weekPct}%` }}
                />
              </div>
            </div>

            {/* Quick HRMS Access Row */}
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-2">
                HRMS Quick Actions
              </p>
              <div className="grid grid-cols-2 gap-2">
                {hrmsShortcuts.map((item) => {
                  const Icon = item.icon
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="flex items-center gap-2 px-2.5 py-2 rounded-xl border border-border bg-white hover:bg-surface text-xs font-medium text-text-primary transition-colors"
                    >
                      <Icon className="h-3.5 w-3.5 text-brand-600 flex-shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  )
                })}
              </div>
            </div>
          </div>

          <div
            className={`p-2.5 rounded-xl text-center text-xs font-semibold border ${
              stats.weekSurplusMins > 0
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-surface text-text-secondary border-border'
            }`}
          >
            {stats.weekSurplusMins > 0
              ? `Surplus: +${formatMinutesAsHoursMinutes(stats.weekSurplusMins)} — Great work!`
              : `${stats.weekPct}% of weekly 40h target logged`}
          </div>
        </Card>

        {/* Card 3: Attendance & Work Calendar */}
        <Card padding="md" className="flex flex-col justify-between space-y-3">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-text-primary">Work & Attendance Calendar</h3>
              <span className="text-xs font-medium text-text-muted">{stats.monthLabel}</span>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-text-muted mb-1">
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                <span key={i} className="py-1">
                  {d}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-xs">
              {stats.calendarCells.map((cell, idx) =>
                cell.day === null ? (
                  <div key={`empty-${idx}`} className="h-8" />
                ) : (
                  <div
                    key={cell.key}
                    className={`h-8 flex flex-col items-center justify-center rounded-lg ${
                      cell.isToday
                        ? 'border-2 border-purple-500 bg-purple-50/40 font-bold text-text-primary'
                        : 'text-text-secondary'
                    }`}
                  >
                    <span className="leading-none">{cell.day}</span>
                    {cell.dot && (
                      <span
                        className={`h-1 w-1 rounded-full mt-0.5 ${dotColorClass[cell.dot]}`}
                      />
                    )}
                  </div>
                ),
              )}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-border">
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] text-text-muted">
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                4h+ Task Log
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                Partial
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                0h Log
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-purple-500" />
                Leave
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
                Sunday
              </span>
            </div>
            <div className="text-center text-[11px] text-text-muted flex items-center justify-center gap-2">
              <ListTodo className="h-3 w-3" />
              <span>
                Total Days: {stats.daysInMonth} | Today: {stats.todayDateNum}
              </span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}
