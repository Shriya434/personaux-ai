import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Users,
  Route as RouteIcon,
  PlayCircle,
  ListChecks,
  AlertTriangle,
  GitCompare,
  Settings,
  Sparkles,
  X,
} from 'lucide-react'
import { clsx } from 'clsx'

const navGroups = [
  {
    title: 'Overview',
    items: [
      { to: '/',         icon: LayoutDashboard, label: 'Dashboard' },
      { to: '/new-test', icon: PlayCircle,      label: 'New Test'  },
    ],
  },
  {
    title: 'Configuration',
    items: [
      { to: '/personas', icon: Users,     label: 'Personas' },
      { to: '/journeys', icon: RouteIcon, label: 'Journeys' },
    ],
  },
  {
    title: 'Insights & QA',
    items: [
      { to: '/test-runs',  icon: ListChecks,    label: 'Test Runs'  },
      { to: '/findings',   icon: AlertTriangle, label: 'Findings'   },
      { to: '/comparison', icon: GitCompare,    label: 'Comparison' },
    ],
  },
  {
    title: 'System',
    items: [
      { to: '/settings', icon: Settings, label: 'Settings' },
    ],
  },
]

interface SidebarProps {
  mobileOpen: boolean
  onCloseMobile: () => void
}

export default function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const navContent = (
    <div className="flex flex-col h-full bg-slate-950 text-slate-200 border-r border-slate-800/80 w-64">
      {/* Brand */}
      <div className="h-16 flex items-center justify-between px-5 border-b border-slate-800/80 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/25 ring-1 ring-white/15">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div>
            <span className="font-bold text-white text-sm tracking-tight block leading-tight">
              PersonaUX <span className="text-blue-400">AI</span>
            </span>
            <span className="text-[11px] text-slate-400 font-medium">Autonomous UX Lab</span>
          </div>
        </div>
        <button
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-5 px-3 space-y-5 overflow-y-auto" aria-label="Main navigation">
        {navGroups.map(group => (
          <div key={group.title} className="space-y-1">
            <p className="px-3 text-[10px] font-bold uppercase tracking-widest text-slate-500">
              {group.title}
            </p>
            {group.items.map(({ to, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                onClick={onCloseMobile}
                className={({ isActive }) =>
                  clsx(
                    'group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150',
                    isActive
                      ? 'bg-gradient-to-r from-blue-600/90 to-indigo-600/85 text-white shadow-md shadow-blue-950/60 ring-1 ring-blue-400/35'
                      : 'text-slate-400 hover:text-white hover:bg-slate-900/80',
                  )
                }
              >
                <Icon className="w-4 h-4 shrink-0 opacity-90 group-hover:opacity-100" />
                <span>{label}</span>
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-slate-800/80">
        <div className="rounded-xl bg-gradient-to-br from-slate-900 to-indigo-950/60 border border-slate-800 p-3.5">
          <p className="text-xs font-semibold text-white">Universal UX Engine</p>
          <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
            Playwright + axe-core + AI personas on any website.
          </p>
        </div>
      </div>
    </div>
  )

  return (
    <>
      <aside className="hidden lg:block shrink-0">{navContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onCloseMobile} />
          <div className="relative z-50 flex">{navContent}</div>
        </div>
      )}
    </>
  )
}
