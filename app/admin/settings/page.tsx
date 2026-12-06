'use client'

// app/admin/settings/page.tsx
// Agency Settings & Administration — Service categories, automated global reminder milestones, and security.

import { useState, useEffect, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { ContentWrapper } from '@/components/layout/ContentWrapper'
import { PageHeader } from '@/components/layout/PageHeader'
import {
  Card,
  CardHeader,
  Button,
  Input,
  Tabs,
  Toggle,
  PageLoader,
} from '@/components/ui'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import { generateId } from '@/lib/utils'
import {
  Bell,
  Plus,
  Trash2,
  Check,
  AlertCircle,
  Lock,
  Eye,
  EyeOff,
} from 'lucide-react'
import type { ServiceCategory, Project } from '@/lib/types'

export default function AdminSettingsPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <AdminSettingsContent />
    </Suspense>
  )
}

function AdminSettingsContent() {
  const searchParams = useSearchParams()
  const initialTab = searchParams.get('tab')
  const { currentUser, setCurrentUser } = useAuth()

  const [activeTab, setActiveTab] = useState(() =>
    initialTab === 'profile' || initialTab === 'reminders' || initialTab === 'notifications'
      ? initialTab
      : 'categories',
  )

  // Categories state
  const [categories, setCategories] = useState<ServiceCategory[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [newCatName, setNewCatName] = useState('')
  const [newCatColor, setNewCatColor] = useState('#3b82f6')
  const [catError, setCatError] = useState('')

  // Reminders state
  const [reminderDays, setReminderDays] = useState<number[]>([3, 2, 1, 0])
  const [newReminderDay, setNewReminderDay] = useState('')

  // Admin Profile state (synced with active session)
  const [adminName, setAdminName] = useState(currentUser.fullName || '')
  const [adminEmail, setAdminEmail] = useState(currentUser.email || '')
  const [adminPhone, setAdminPhone] = useState('')
  const [isSavingProfile, setIsSavingProfile] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [savedProfileSuccess, setSavedProfileSuccess] = useState(false)

  // Admin Password Reset / Change state
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPasswords, setShowPasswords] = useState(false)
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false)
  const [passwordError, setPasswordError] = useState('')
  const [passwordSuccess, setPasswordSuccess] = useState('')

  // Notification toggles
  const [emailDeadlineReminders, setEmailDeadlineReminders] = useState(true)
  const [emailOverdueAlerts, setEmailOverdueAlerts] = useState(true)
  const [emailDoubtAlerts, setEmailDoubtAlerts] = useState(true)
  const [emailFollowupReminders, setEmailFollowupReminders] = useState(true)

  useEffect(() => {
    let mounted = true

    Promise.allSettled([
      api.settings.getCategories(),
      api.projects.list({ limit: 100 }),
      api.settings.getReminders(),
      api.settings.getNotificationPreferences(),
      api.auth.getMe(),
    ])
      .then(([catRes, projRes, remRes, notifRes, meRes]) => {
        if (!mounted) return

        if (catRes.status === 'fulfilled' && catRes.value) {
          setCategories(catRes.value)
        }
        if (projRes.status === 'fulfilled') {
          setProjects(projRes.value?.projects || [])
        }
        if (remRes.status === 'fulfilled' && remRes.value) {
          setReminderDays(remRes.value.map((r) => r.daysBeforeDeadline))
        }
        if (notifRes.status === 'fulfilled' && notifRes.value) {
          const p = notifRes.value
          setEmailDeadlineReminders(p.emailDeadlineReminders ?? true)
          setEmailOverdueAlerts(p.emailOverdueAlerts ?? true)
          setEmailDoubtAlerts(p.emailDoubtAlerts ?? true)
          setEmailFollowupReminders(p.emailFollowupReminders ?? true)
        }
        if (meRes.status === 'fulfilled' && meRes.value) {
          setAdminName(meRes.value.fullName || '')
          setAdminEmail(meRes.value.email || '')
          setAdminPhone(meRes.value.phone || '')
        }
      })

    return () => {
      mounted = false
    }
  }, [])

  // Add Category
  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault()
    setCatError('')
    if (!newCatName.trim()) return

    if (
      categories.some(
        (c) => c.name.toLowerCase() === newCatName.trim().toLowerCase(),
      )
    ) {
      setCatError('A service category with this name already exists.')
      return
    }

    const created: ServiceCategory = {
      id: `cat-${generateId()}`,
      name: newCatName.trim(),
      color: newCatColor,
      isDefault: false,
      createdAt: new Date().toISOString(),
    }

    setCategories([...categories, created])
    setNewCatName('')

    try {
      await api.settings.createCategory({
        name: created.name,
        color: created.color,
      })
    } catch {}
  }

  // Delete Category with safety check
  async function handleDeleteCategory(catId: string) {
    const isUsed = projects.some((p) => p.serviceCategories?.includes(catId))
    if (isUsed) {
      alert(
        'Cannot delete this service category: it is currently referenced by one or more active projects.',
      )
      return
    }

    setCategories((prev) => prev.filter((c) => c.id !== catId))

    try {
      await api.settings.deleteCategory(catId)
    } catch {}
  }

  // Reminders
  async function handleAddReminder() {
    const num = parseInt(newReminderDay, 10)
    if (!isNaN(num) && num >= 0 && !reminderDays.includes(num)) {
      const updated = [...reminderDays, num].sort((a, b) => b - a)
      setReminderDays(updated)
      setNewReminderDay('')

      try {
        await api.settings.updateReminders(
          updated.map((d) => ({ daysBeforeDeadline: d })),
        )
      } catch {}
    }
  }

  async function handleRemoveReminder(day: number) {
    const updated = reminderDays.filter((d) => d !== day)
    setReminderDays(updated)

    try {
      await api.settings.updateReminders(
        updated.map((d) => ({ daysBeforeDeadline: d })),
      )
    } catch {}
  }

  async function handleToggleNotification(
    field: 'deadline' | 'overdue' | 'doubt' | 'followup',
  ) {
    let nextDeadline = emailDeadlineReminders
    let nextOverdue = emailOverdueAlerts
    let nextDoubt = emailDoubtAlerts
    let nextFollowup = emailFollowupReminders

    if (field === 'deadline') {
      nextDeadline = !emailDeadlineReminders
      setEmailDeadlineReminders(nextDeadline)
    } else if (field === 'overdue') {
      nextOverdue = !emailOverdueAlerts
      setEmailOverdueAlerts(nextOverdue)
    } else if (field === 'doubt') {
      nextDoubt = !emailDoubtAlerts
      setEmailDoubtAlerts(nextDoubt)
    } else if (field === 'followup') {
      nextFollowup = !emailFollowupReminders
      setEmailFollowupReminders(nextFollowup)
    }

    try {
      await api.settings.updateNotificationPreferences({
        emailDeadlineReminders: nextDeadline,
        emailOverdueAlerts: nextOverdue,
        emailDoubtAlerts: nextDoubt,
        emailFollowupReminders: nextFollowup,
      })
    } catch {}
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault()
    setProfileError('')
    setSavedProfileSuccess(false)
    const cleanName = adminName.trim()
    if (!cleanName) {
      setProfileError('Administrator name cannot be empty.')
      return
    }
    setIsSavingProfile(true)
    try {
      const updated = await api.auth.updateProfile({
        fullName: cleanName,
        email: adminEmail.trim() || undefined,
        phone: adminPhone.trim() || undefined,
      })
      setCurrentUser({
        ...currentUser,
        fullName: updated.fullName || cleanName,
        email: updated.email || adminEmail.trim() || currentUser.email,
      })
      setSavedProfileSuccess(true)
      setTimeout(() => setSavedProfileSuccess(false), 3500)
    } catch (err: unknown) {
      setProfileError(err instanceof Error ? err.message : 'Failed to update profile details.')
    } finally {
      setIsSavingProfile(false)
    }
  }

  async function handleChangeAdminPassword(e: React.FormEvent) {
    e.preventDefault()
    setPasswordError('')
    setPasswordSuccess('')

    if (!currentPassword) {
      setPasswordError('Please enter your current password.')
      return
    }
    if (!newPassword || newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters long.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.')
      return
    }

    setIsUpdatingPassword(true)
    try {
      await api.auth.changePassword({
        currentPassword,
        newPassword,
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPasswordSuccess('Admin password updated successfully.')
      setTimeout(() => setPasswordSuccess(''), 4000)
    } catch (err: unknown) {
      setPasswordError(
        err instanceof Error ? err.message : 'Failed to update password. Check your current password.',
      )
    } finally {
      setIsUpdatingPassword(false)
    }
  }

  const tabs = [
    { id: 'categories', label: 'Service Categories' },
    { id: 'reminders', label: 'Global Reminders' },
    { id: 'profile', label: 'Admin Profile' },
    { id: 'notifications', label: 'Email Alerts' },
  ]

  const colorPresets = [
    '#3b82f6', // blue
    '#8b5cf6', // purple
    '#f59e0b', // amber
    '#ef4444', // red
    '#22c55e', // green
    '#06b6d4', // cyan
    '#ec4899', // pink
  ]

  return (
    <ContentWrapper narrow>
      <PageHeader
        title="Settings & System Configuration"
        description="Configure agency service categories, default deadline reminder intervals, and notification channels."
      />

      <div className="mb-6">
        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />
      </div>

      {/* Tab 1: Service Categories */}
      {activeTab === 'categories' && (
        <div className="space-y-6">
          <Card padding="lg">
            <CardHeader
              title="Marketing Service Categories"
              description="Customize the digital marketing offerings available when onboarding projects"
            />

            {/* Add Category Form */}
            <form onSubmit={handleAddCategory} className="mb-6 p-4 rounded-xl border border-border bg-surface space-y-3">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
                <div className="flex-1">
                  <Input
                    label="New Category Title"
                    placeholder="e.g. Influencer Marketing, Video Production"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    error={catError}
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-text-primary block mb-1.5">
                    Color Accent
                  </label>
                  <div className="flex items-center gap-1.5 h-10">
                    {colorPresets.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setNewCatColor(c)}
                        className={`h-6 w-6 rounded-full transition-transform ${
                          newCatColor === c
                            ? 'scale-110 ring-2 ring-brand-500 ring-offset-1'
                            : 'opacity-70 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: c }}
                        aria-label={`Color ${c}`}
                      />
                    ))}
                  </div>
                </div>

                <Button type="submit" variant="primary" size="md">
                  <Plus className="h-4 w-4" />
                  <span>Add Category</span>
                </Button>
              </div>
            </form>

            {/* Category List */}
            <div className="divide-y divide-border text-xs">
              {categories.map((cat) => {
                const projectCount = projects.filter((p) =>
                  p.serviceCategories?.includes(cat.id),
                ).length

                return (
                  <div
                    key={cat.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3.5 w-3.5 rounded-full flex-shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                      <div>
                        <span className="font-semibold text-text-primary text-sm">
                          {cat.name}
                        </span>
                        <p className="text-[11px] text-text-muted mt-0.5">
                          {projectCount} active projects assigned
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {cat.isDefault && (
                        <span className="text-[10px] bg-surface text-text-muted px-2 py-0.5 rounded border border-border">
                          Default
                        </span>
                      )}

                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDeleteCategory(cat.id)}
                        aria-label={`Delete ${cat.name}`}
                        className="text-text-muted hover:text-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>
        </div>
      )}

      {/* Tab 2: Global Reminders */}
      {activeTab === 'reminders' && (
        <Card padding="lg" className="space-y-6">
          <CardHeader
            title="Global Deadline Reminder Schedule"
            description="Milestone days before project delivery when automated emails & alerts are triggered"
          />

          <p className="text-xs text-text-muted leading-relaxed">
            These timing rules will apply automatically to all newly created deliverables. Reminders stop automatically when a project is marked as <strong>Delivered</strong>.
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-2">
            {reminderDays.map((day) => (
              <span
                key={day}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-50 border border-brand-200 text-xs font-semibold text-brand-700"
              >
                <Bell className="h-3.5 w-3.5" />
                <span>{day === 0 ? 'On Day of Deadline' : `${day} Days Before`}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveReminder(day)}
                  className="hover:text-danger ml-1"
                  aria-label={`Delete reminder for ${day} days`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
          </div>

          <div className="pt-4 border-t border-border flex items-center gap-3 max-w-sm">
            <Input
              type="number"
              min="0"
              max="60"
              placeholder="e.g. 5 days before"
              value={newReminderDay}
              onChange={(e) => setNewReminderDay(e.target.value)}
            />
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={handleAddReminder}
              disabled={!newReminderDay}
            >
              Add Milestone
            </Button>
          </div>
        </Card>
      )}

      {/* Tab 3: Admin Profile & Password Security */}
      {activeTab === 'profile' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveProfile}>
            <Card padding="lg" className="space-y-6">
              <CardHeader
                title="Administrator Profile"
                description="Update your admin display name and primary contact details"
              />

              {profileError && (
                <div className="p-3 rounded-lg bg-danger-light border border-danger/30 text-danger-dark text-xs flex items-center gap-2">
                  <AlertCircle className="h-4 w-4" />
                  <span>{profileError}</span>
                </div>
              )}

              {savedProfileSuccess && (
                <div className="p-3 rounded-lg bg-success-light text-success-dark text-xs flex items-center gap-2">
                  <Check className="h-4 w-4" />
                  <span>Administrator profile updated successfully!</span>
                </div>
              )}

              <div className="space-y-4">
                <Input
                  label="Administrator Full Name"
                  placeholder="Enter your display name"
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  required
                />

                <Input
                  label="Registered Admin Email"
                  type="email"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  required
                />

                <Input
                  label="Direct Phone Number (optional)"
                  type="tel"
                  placeholder="+91 98765 43210"
                  value={adminPhone}
                  onChange={(e) => setAdminPhone(e.target.value)}
                />
              </div>

              <div className="pt-4 border-t border-border flex justify-end">
                <Button type="submit" variant="primary" isLoading={isSavingProfile}>
                  Save Profile Name
                </Button>
              </div>
            </Card>
          </form>

          <form onSubmit={handleChangeAdminPassword}>
            <Card padding="lg" className="space-y-5">
              <CardHeader
                title="Password & Account Security"
                description="Reset or update your Admin Panel login password"
              />

              {passwordError && (
                <div className="p-3 rounded-lg bg-danger-light border border-danger/30 text-danger-dark text-xs flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 flex-shrink-0" />
                  <span>{passwordError}</span>
                </div>
              )}

              {passwordSuccess && (
                <div className="p-3 rounded-lg bg-success-light text-success-dark text-xs flex items-center gap-2">
                  <Check className="h-4 w-4 flex-shrink-0" />
                  <span>{passwordSuccess}</span>
                </div>
              )}

              <div className="space-y-4">
                <Input
                  label="Current Password"
                  type={showPasswords ? 'text' : 'password'}
                  placeholder="Enter current password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  leftIcon={<Lock className="h-4 w-4 text-text-muted" />}
                  required
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="New Password (min 6 chars)"
                    type={showPasswords ? 'text' : 'password'}
                    placeholder="Enter new password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                  <Input
                    label="Confirm New Password"
                    type={showPasswords ? 'text' : 'password'}
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => setShowPasswords((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-text-primary cursor-pointer"
                  >
                    {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    <span>{showPasswords ? 'Hide passwords' : 'Show passwords'}</span>
                  </button>
                </div>
              </div>

              <div className="pt-4 border-t border-border flex justify-end">
                <Button type="submit" variant="primary" isLoading={isUpdatingPassword}>
                  Update Admin Password
                </Button>
              </div>
            </Card>
          </form>
        </div>
      )}

      {/* Tab 4: Email Alerts */}
      {activeTab === 'notifications' && (
        <Card padding="lg" className="space-y-6">
          <CardHeader
            title="Notification & Email Dispatch Rules"
            description="Control which system events trigger email notifications"
          />

          <div className="divide-y divide-border text-xs">
            <div className="py-4 first:pt-0 flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-text-primary text-sm">
                  Upcoming Deadline Reminders
                </p>
                <p className="text-text-muted mt-0.5">
                  Send reminder emails 3 days, 2 days, and 1 day before delivery dates.
                </p>
              </div>
              <Toggle
                checked={emailDeadlineReminders}
                onChange={() => handleToggleNotification('deadline')}
              />
            </div>

            <div className="py-4 flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-text-primary text-sm">
                  Overdue Project Alerts
                </p>
                <p className="text-text-muted mt-0.5">
                  Alert admin immediately if delivery date has passed without completion.
                </p>
              </div>
              <Toggle
                checked={emailOverdueAlerts}
                onChange={() => handleToggleNotification('overdue')}
              />
            </div>

            <div className="py-4 flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-text-primary text-sm">
                  Employee Doubt Notifications
                </p>
                <p className="text-text-muted mt-0.5">
                  Email admin when staff submits an urgent question or project blocker.
                </p>
              </div>
              <Toggle
                checked={emailDoubtAlerts}
                onChange={() => handleToggleNotification('doubt')}
              />
            </div>

            <div className="py-4 last:pb-0 flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-text-primary text-sm">
                  Scheduled Follow-up Reminders
                </p>
                <p className="text-text-muted mt-0.5">
                  Send notifications when a client callback date and time arrives.
                </p>
              </div>
              <Toggle
                checked={emailFollowupReminders}
                onChange={() => handleToggleNotification('followup')}
              />
            </div>
          </div>
        </Card>
      )}
    </ContentWrapper>
  )
}
