'use client'

// components/layout/Sidebar.tsx
import { Suspense, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import {
  LayoutDashboard,
  Users,
  Briefcase,
  Phone,
  UserCheck,
  BarChart2,
  Settings,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  X,
  LogOut,
  Clock,
  ClipboardList,
  Plus,
  CalendarOff,
  FileCheck,
  Mail,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { APP_NAME } from '@/lib/constants'
import { useAuth } from '@/lib/auth-context'

const ICON_MAP = {
  LayoutDashboard,
  Users,
  Briefcase,
  Phone,
  UserCheck,
  BarChart2,
  Settings,
  ClipboardList,
  Clock,
  CalendarOff,
  FileCheck,
  Mail,
}

interface SubNavItem {
  label: string
  href: string
  icon?: keyof typeof ICON_MAP
  isAction?: boolean
}

interface NavItem {
  label: string
  href: string
  icon: keyof typeof ICON_MAP
  children?: SubNavItem[]
}

const ADMIN_NAV: NavItem[] = [
  { label: 'Dashboard',    href: '/admin/dashboard',  icon: 'LayoutDashboard' },
  { label: 'Clients',      href: '/admin/clients',    icon: 'Users' },
  { label: 'Projects',     href: '/admin/projects',   icon: 'Briefcase' },
  { label: 'Follow-ups',   href: '/admin/followups',  icon: 'Phone' },
  { label: 'Employees',    href: '/admin/employees',  icon: 'UserCheck' },
  { label: 'HRMS & Leave', href: '/admin/hrms',       icon: 'CalendarOff' },
  { label: 'Analytics',    href: '/admin/analytics',  icon: 'BarChart2' },
  { label: 'Settings',     href: '/admin/settings',   icon: 'Settings' },
]

const EMPLOYEE_NAV: NavItem[] = [
  { label: 'Dashboard',   href: '/employee/dashboard',  icon: 'LayoutDashboard' },
  { label: 'My Projects', href: '/employee/projects',   icon: 'Briefcase' },
  {
    label: 'Tasks',
    href: '/employee/tasks',
    icon: 'ClipboardList',
    children: [
      { label: 'Add Task', href: '/employee/tasks?action=add', isAction: true },
    ],
  },
  { label: 'Follow-ups',  href: '/employee/followups',  icon: 'Phone' },
  {
    label: 'HRMS',
    href: '/employee/hrms/attendance',
    icon: 'Users',
    children: [
      { label: 'Attendance', href: '/employee/hrms/attendance', icon: 'Clock' },
      { label: 'Leave',      href: '/employee/hrms/leave',      icon: 'CalendarOff' },
      { label: 'Permission', href: '/employee/hrms/permission', icon: 'FileCheck' },
      { label: 'Send Mail',  href: '/employee/hrms/mail',       icon: 'Mail' },
    ],
  },
]

interface SidebarProps {
  role: 'admin' | 'employee'
  isCollapsed?: boolean
  onCollapse?: () => void
  isOpen?: boolean
  onClose?: () => void
}

function SidebarNavLinks({
  navItems,
  isCollapsed,
  onClose,
}: {
  navItems: NavItem[]
  isCollapsed: boolean
  onClose?: () => void
}) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [hrmsExpanded, setHrmsExpanded] = useState(true)

  return (
    <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-1" aria-label="Main navigation">
      {navItems.map((item) => {
        const Icon = ICON_MAP[item.icon]
        const isHrms = item.label === 'HRMS'
        const isActive = isHrms
          ? pathname?.startsWith('/employee/hrms')
          : pathname === item.href || pathname?.startsWith(item.href + '/')

        if (isHrms) {
          return (
            <div key={item.label} className="pt-1">
              {isCollapsed ? (
                <Link
                  href={item.href}
                  onClick={onClose}
                  title="HRMS"
                  className={cn(
                    'flex items-center justify-center px-0 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150',
                    isActive
                      ? 'bg-sidebar-active text-white'
                      : 'text-sidebar-text hover:bg-sidebar-hover hover:text-sidebar-text-active',
                  )}
                >
                  <Icon className="h-5 w-5 flex-shrink-0" />
                </Link>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setHrmsExpanded((v) => !v)}
                    className={cn(
                      'w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors duration-150 cursor-pointer',
                      isActive
                        ? 'text-white bg-sidebar-hover'
                        : 'text-sidebar-text hover:bg-sidebar-hover hover:text-sidebar-text-active',
                    )}
                    aria-expanded={hrmsExpanded}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-5 w-5 flex-shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    <ChevronDown
                      className={cn(
                        'h-4 w-4 transition-transform duration-150',
                        hrmsExpanded && 'rotate-180',
                      )}
                    />
                  </button>

                  {hrmsExpanded && item.children && (
                    <div className="mt-1 ml-4 pl-3 border-l border-sidebar-border space-y-0.5">
                      {item.children.map((sub) => {
                        const SubIcon = sub.icon ? ICON_MAP[sub.icon] : null
                        const subActive = pathname === sub.href
                        return (
                          <Link
                            key={sub.href}
                            href={sub.href}
                            onClick={onClose}
                            className={cn(
                              'flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors duration-150',
                              subActive
                                ? 'bg-sidebar-active text-white'
                                : 'text-sidebar-text hover:bg-sidebar-hover hover:text-sidebar-text-active',
                            )}
                          >
                            {SubIcon && <SubIcon className="h-4 w-4 flex-shrink-0" />}
                            <span>{sub.label}</span>
                          </Link>
                        )
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          )
        }

        return (
          <div key={item.href}>
            <div className="flex items-center gap-1">
              <Link
                href={item.href}
                onClick={onClose}
                className={cn(
                  'flex-1 flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium',
                  'transition-colors duration-150',
                  isCollapsed && 'justify-center px-0',
                  isActive
                    ? 'bg-sidebar-active text-white'
                    : 'text-sidebar-text hover:bg-sidebar-hover hover:text-sidebar-text-active',
                )}
                title={isCollapsed ? item.label : undefined}
              >
                <Icon className="h-5 w-5 flex-shrink-0" />
                {!isCollapsed && <span>{item.label}</span>}
              </Link>

              {!isCollapsed &&
                item.children?.map((sub) => (
                  <Link
                    key={sub.href}
                    href={sub.href}
                    onClick={onClose}
                    title={sub.label}
                    className={cn(
                      'inline-flex items-center gap-1 px-2 py-1.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap',
                      searchParams.get('action') === 'add' && pathname === item.href
                        ? 'bg-brand-500 text-white'
                        : 'bg-sidebar-hover text-brand-300 hover:text-white hover:bg-brand-600/80',
                    )}
                  >
                    <Plus className="h-3 w-3" />
                    <span>{sub.label}</span>
                  </Link>
                ))}
            </div>
          </div>
        )
      })}
    </nav>
  )
}

export function Sidebar({
  role,
  isCollapsed = false,
  onCollapse,
  isOpen = false,
  onClose,
}: SidebarProps) {
  const router = useRouter()
  const { currentUser, logout } = useAuth()
  const navItems = role === 'admin' ? ADMIN_NAV : EMPLOYEE_NAV

  function handleLogout() {
    if (onClose) onClose()
    logout()
    router.push('/login')
  }

  const sidebarContent = (
    <div
      className={cn(
        'flex flex-col h-full bg-sidebar-bg transition-all duration-300',
        isCollapsed ? 'w-16' : 'w-64',
      )}
    >
      {/* Logo */}
      <div
        className={cn(
          'flex items-center border-b border-sidebar-border',
          isCollapsed ? 'justify-center h-16 px-0' : 'justify-between h-16 px-5',
        )}
      >
        {!isCollapsed && (
          <div className="flex items-center gap-2">
            <span className="text-white font-bold text-lg tracking-tight">
              {APP_NAME}
            </span>
            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-brand-900/60 text-brand-300 border border-brand-700/50">
              Agency OS
            </span>
          </div>
        )}
        {/* Mobile close button */}
        {onClose && (
          <button
            onClick={onClose}
            className="text-sidebar-text hover:text-white p-1 rounded-md md:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        )}
        {/* Desktop collapse button */}
        {onCollapse && (
          <button
            onClick={onCollapse}
            className="text-sidebar-text hover:text-white p-1 rounded-md hidden md:flex"
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {/* Nav items wrapped in Suspense for Next.js 16 partial prefetching */}
      <Suspense fallback={<div className="flex-1" />}>
        <SidebarNavLinks
          navItems={navItems}
          isCollapsed={isCollapsed}
          onClose={onClose}
        />
      </Suspense>

      {/* Sidebar Footer: Active User Card & Direct Logout (direct task punching replaces Shift Punch) */}
      {!isCollapsed ? (
        <div className="p-3 border-t border-sidebar-border space-y-2.5">
          {/* Active User Indicator */}
          <div className="px-2.5 py-2 rounded-lg bg-sidebar-hover/40 border border-sidebar-border/30">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-sidebar-text/70">
              Logged in as
            </p>
            <p className="text-xs font-bold text-white truncate">
              {currentUser.fullName || 'Team Member'}
            </p>
            <p className="text-[10px] text-brand-300 truncate">
              {currentUser.designation || 'Staff'}
            </p>
          </div>

          {/* Direct Logout */}
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-danger/80 hover:bg-sidebar-hover hover:text-danger transition-colors cursor-pointer text-left"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      ) : (
        <div className="p-2 border-t border-sidebar-border flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={handleLogout}
            title="Sign Out"
            className="p-2 rounded-lg text-danger/80 hover:text-danger hover:bg-sidebar-hover transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  )

  return (
    <>
      <aside className="hidden md:flex flex-shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {isOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative z-50 flex h-full w-64">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  )
}
