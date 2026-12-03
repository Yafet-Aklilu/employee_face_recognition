import {
  ClipboardList,
  LayoutDashboard,
  Settings,
  Users,
  FileBarChart,
  LogOut,
} from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import IconCircle from '../components/ui/IconCircle'
import { BRAND } from '../config/brand'
import { useAuth } from '../context/AuthContext'

const navItems = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/employees', label: 'Employees', icon: Users },
  { to: '/admin/attendance', label: 'Attendance', icon: ClipboardList },
  { to: '/admin/reports', label: 'Reports', icon: FileBarChart },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
] as const

function BrandMark({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const dim = size === 'sm' ? 'h-9 w-9' : 'h-11 w-11'
  return (
    <span
      className={[
        'inline-flex items-center justify-center rounded-full bg-primary-gradient text-white',
        dim,
      ].join(' ')}
      aria-hidden
    >
      <span className="h-4 w-4 rounded-full border-2 border-white" />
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
              <p className="text-lg font-semibold text-ink">{BRAND.name}</p>
              <p className="text-xs text-ink-muted">{BRAND.subtitle}</p>
            </div>
          </div>

          <nav className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={'end' in item ? item.end : false}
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
                          'inline-flex h-8 w-8 items-center justify-center rounded-full',
                          isActive
                            ? 'bg-white/15 text-white'
                            : 'bg-soft text-ink',
                        ].join(' ')}
                      >
                        <Icon className="h-4 w-4" />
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
                <p
                  className="truncate text-xs text-ink-muted"
                  title={user?.email ?? undefined}
                >
                  {user?.email}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex w-full items-center gap-3 rounded-full px-2 py-2 text-sm text-ink-muted transition hover:bg-soft hover:text-ink lg:px-3"
            >
              <IconCircle size="sm">
                <LogOut className="h-4 w-4" />
              </IconCircle>
              <span className="hidden lg:inline">Sign out</span>
            </button>
          </div>
        </aside>

        <main className="bg-canvas min-h-0 flex-1 overflow-auto p-4 md:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
