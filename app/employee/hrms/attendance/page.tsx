'use client'

// app/employee/hrms/attendance/page.tsx
// HRMS Attendance Page — Daily work-hour attendance derived from direct task punch sessions.

import { useState, useEffect, useMemo, Suspense } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ContentWrapper } from '@/components/layout/ContentWrapper'
import { PageHeader } from '@/components/layout/PageHeader'
import {
  Card,
  Badge,
  Button,
  EmptyState,
  PageLoader,
  MetricCardSkeleton,
  TableSkeleton,
} from '@/components/ui'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import { useTaskTimer } from '@/lib/task-timer-context'
import type { TaskPunch } from '@/lib/types'
import { Clock, ListTodo, Calendar, Play } from 'lucide-react'
import {
  formatDate,
  formatDateTime,
  formatMinutesAsHoursMinutes,
  formatSecondsAsHoursMinutes,
} from '@/lib/utils'

interface DailyWorkSummary {
  date: string
  firstStart: string
  lastEnd?: string
  totalSeconds: number
  sessions: number
  tasks: string[]
}

export default function HrmsAttendancePage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <HrmsAttendanceContent />
    </Suspense>
  )
}

function HrmsAttendanceContent() {
  const router = useRouter()
  const { currentUser } = useAuth()
  const { activePunch } = useTaskTimer()

  const [punches, setPunches] = useState<TaskPunch[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true
    const loadWorkAttendance = () => {
      if (!currentUser.id) {
        setLoading(false)
        return
      }
      api.employees
        .getWorksheet(currentUser.id)
        .then((ws) => {
          if (mounted) setPunches(ws.punches || [])
        })
        .catch(() => {})
        .finally(() => {
          if (mounted) setLoading(false)
        })
    }

    loadWorkAttendance()
    window.addEventListener('crm_punch_started', loadWorkAttendance)
    window.addEventListener('crm_punch_stopped', loadWorkAttendance)
    return () => {
      mounted = false
      window.removeEventListener('crm_punch_started', loadWorkAttendance)
      window.removeEventListener('crm_punch_stopped', loadWorkAttendance)
    }
  }, [currentUser.id])

  const dailyRecords = useMemo<DailyWorkSummary[]>(() => {
    const byDate = new Map<string, DailyWorkSummary>()
    punches.forEach((p) => {
      const startIso = p.startTime || p.createdAt
      const d = new Date(startIso)
      if (isNaN(d.getTime())) return
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate(),
      ).padStart(2, '0')}`
      const secs =
        typeof p.durationSeconds === 'number' && p.durationSeconds >= 0
          ? p.durationSeconds
          : p.endTime
          ? Math.max(0, Math.floor((new Date(p.endTime).getTime() - d.getTime()) / 1000))
          : 0
      const taskLabel = p.taskTitle || 'Task'
      const existing = byDate.get(key)
      if (!existing) {
        byDate.set(key, {
          date: key,
          firstStart: startIso,
          lastEnd: p.endTime,
          totalSeconds: secs,
          sessions: 1,
          tasks: [taskLabel],
        })
      } else {
        existing.totalSeconds += secs
        existing.sessions += 1
        if (startIso < existing.firstStart) existing.firstStart = startIso
        if (p.endTime && (!existing.lastEnd || p.endTime > existing.lastEnd)) {
          existing.lastEnd = p.endTime
        }
        if (!existing.tasks.includes(taskLabel)) existing.tasks.push(taskLabel)
      }
    })
    return Array.from(byDate.values()).sort((a, b) => b.date.localeCompare(a.date))
  }, [punches])

  const totalWorkedMins = Math.round(
    dailyRecords.reduce((sum, r) => sum + r.totalSeconds, 0) / 60,
  )

  return (
    <ContentWrapper>
      <PageHeader
        title="HRMS — Task Work Attendance"
        description="Attendance is tracked automatically from your direct task work punches."
        breadcrumbs={[{ label: 'HRMS' }, { label: 'Attendance' }]}
        action={
          <Link href="/employee/tasks">
            <Button variant="primary" size="sm">
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Open My Tasks to Punch</span>
            </Button>
          </Link>
        }
      />

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => <MetricCardSkeleton key={i} />)
        ) : (
          <>
            <Card padding="md">
              <p className="text-xs text-text-muted">Active Work Status</p>
              <div className="mt-1.5 flex items-center gap-2">
                <Badge variant={activePunch ? 'green' : 'gray'} dot>
                  {activePunch ? 'Punching Task' : 'Idle'}
                </Badge>
                {activePunch && (
                  <span className="text-xs text-text-muted truncate max-w-[160px]">
                    {activePunch.taskTitle}
                  </span>
                )}
              </div>
            </Card>

            <Card padding="md">
              <p className="text-xs text-text-muted">Active Work Days</p>
              <p className="text-2xl font-bold text-text-primary mt-1">{dailyRecords.length}</p>
            </Card>

            <Card padding="md">
              <p className="text-xs text-text-muted">Total Logged Work Time</p>
              <p className="text-2xl font-bold text-brand-700 mt-1 font-mono">
                {formatMinutesAsHoursMinutes(totalWorkedMins)}
              </p>
            </Card>
          </>
        )}
      </div>

      {/* History */}
      {loading ? (
        <TableSkeleton rows={5} cols={4} />
      ) : dailyRecords.length === 0 ? (
        <Card padding="lg">
          <EmptyState
            icon={<ListTodo className="h-10 w-10 text-slate-300 mx-auto" />}
            title="No Task Punches Recorded Yet"
            description="Start a work timer directly on any assigned task to record your attendance and work hours."
            action={{
              label: 'Go to My Tasks',
              onClick: () => router.push('/employee/tasks'),
            }}
          />
        </Card>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {dailyRecords.map((rec) => (
              <Card key={rec.date} padding="md" className="text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-text-primary flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-text-muted" />
                    {formatDate(rec.date)}
                  </span>
                  <Badge variant="blue" size="sm">
                    {formatSecondsAsHoursMinutes(rec.totalSeconds)}
                  </Badge>
                </div>
                <p className="text-[11px] text-text-secondary">
                  Tasks ({rec.sessions} punches): {rec.tasks.join(', ')}
                </p>
                <div className="grid grid-cols-2 gap-2 pt-1 text-text-secondary">
                  <div>
                    <span className="text-text-muted block">First Punch</span>
                    <span className="font-medium text-text-primary">
                      {formatDateTime(rec.firstStart)}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-muted block">Last Stop</span>
                    <span className="font-medium text-text-primary">
                      {rec.lastEnd ? formatDateTime(rec.lastEnd) : 'Active'}
                    </span>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          {/* Desktop Table */}
          <Card padding="none" className="hidden md:block overflow-hidden">
            <table className="w-full text-left text-xs text-text-secondary">
              <thead className="bg-surface border-b border-border text-text-primary font-semibold">
                <tr>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">First Task Punch</th>
                  <th className="py-3 px-4">Last Task Stop</th>
                  <th className="py-3 px-4">Tasks Worked</th>
                  <th className="py-3 px-4 text-right">Total Hours Worked</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-white">
                {dailyRecords.map((rec) => (
                  <tr key={rec.date} className="hover:bg-surface/50">
                    <td className="py-3.5 px-4 font-semibold text-text-primary">
                      {formatDate(rec.date)}
                    </td>
                    <td className="py-3.5 px-4">{formatDateTime(rec.firstStart)}</td>
                    <td className="py-3.5 px-4">
                      {rec.lastEnd ? formatDateTime(rec.lastEnd) : 'Active'}
                    </td>
                    <td className="py-3.5 px-4 max-w-xs truncate">
                      {rec.tasks.join(', ')} ({rec.sessions} punches)
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-brand-700">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {formatSecondsAsHoursMinutes(rec.totalSeconds)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </ContentWrapper>
  )
}
