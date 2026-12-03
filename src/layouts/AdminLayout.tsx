import {
  ClipboardList,
  LayoutDashboard,
  Users,
  LogOut,
} from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import AdminNotifications from '../components/AdminNotifications'
import { BRAND_NAME } from '../config/brand'
import { useAuth } from '../context/AuthContext'

const navItems = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/employees', label: 'Employees', icon: Users },
  { to: '/admin/attendance', label: 'Attendance', icon: ClipboardList },
] as const

function BrandMark({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const dim = size === 'sm' ? 'h-9 w-9 text-sm' : 'h-11 w-11 text-base'
  return (
    <span
      className={[
        'inline-flex items-center justify-center rounded-full bg-ink font-semibold text-white',
        dim,
      ].join(' ')}
      aria-hidden
    >
      {BRAND_NAME.charAt(0)}
    </span>
  )
}

export default function AdminLayout() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const initial = (user?.email?.[0] ?? 'A').toUpperCase()

  async function handleSignOut() {
    await signOut()
    navigate('/admin/login', { replace: true })
  }

  return (
    <div className="bg-canvas flex h-full flex-col p-3 text-ink md:p-5">
      <div className="mx-auto flex min-h-0 w-full flex-1 overflow-hidden rounded-[var(--radius-shell)] bg-surface shadow-[var(--shadow-soft)]">
        <aside className="flex h-full w-[84px] shrink-0 flex-col border-r border-line bg-surface p-3 lg:w-64 lg:p-5">
          <div className="mb-6 flex shrink-0 items-center gap-3 px-1">
            <BrandMark />
            <div className="hidden lg:block">
              <p className="text-lg font-semibold text-ink">{BRAND_NAME}</p>
            </div>
          </div>

          <nav className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto" aria-label="Admin">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={'end' in item ? item.end : false}
                aria-label={item.label}
                title={item.label}
                className={({ isActive }) =>
                  [
                    'flex items-center gap-3 rounded-full px-2 py-2 text-sm font-medium transition lg:px-3',
                    isActive
                      ? 'bg-primary-gradient text-white'
                      : 'text-ink-muted hover:bg-soft hover:text-ink',
                  ].join(' ')
                }
              >
                {({ isActive }) => {
                  const Icon = item.icon
                  return (
                    <>
                      <span
                        className={[
                          'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
                          isActive
                            ? 'bg-white/15 text-white'
                            : 'bg-soft text-ink',
                        ].join(' ')}
                      >
                        <Icon className="h-4 w-4" aria-hidden />
                      </span>
                      <span className="hidden lg:inline">{item.label}</span>
                    </>
                  )
                }}
              </NavLink>
            ))}
          </nav>

          <div className="mt-4 shrink-0 space-y-3 border-t border-line pt-4">
            <div className="flex items-center gap-3 px-1">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-soft text-sm font-semibold text-ink">
                {initial}
              </span>
              <div className="hidden min-w-0 lg:block">
                <p className="truncate text-sm font-medium text-ink">Admin</p>
                <p className="truncate text-xs text-ink-muted">
                  {user?.email}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sign out"
              title="Sign out"
              className="flex w-full items-center gap-3 rounded-full px-2 py-2 text-sm text-ink-muted transition hover:bg-soft hover:text-ink lg:px-3"
            >
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-soft text-ink">
                <LogOut className="h-4 w-4" aria-hidden />
              </span>
              <span className="hidden lg:inline">Sign out</span>
            </button>
          </div>
        </aside>

        <div className="bg-canvas flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center justify-end px-4 pt-4 md:px-6 md:pt-6 lg:px-8">
            <AdminNotifications />
          </div>
          <main className="min-h-0 flex-1 overflow-auto px-4 pt-3 pb-4 md:px-6 md:pb-6 lg:px-8 lg:pb-8">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  )
}
