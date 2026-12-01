import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Menu, PlayCircle, ExternalLink } from 'lucide-react'
import { healthCheck } from '../../services/api'

interface HeaderProps {
  onOpenMobile: () => void
}

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Executive Dashboard',
  '/personas': 'AI Persona Studio',
  '/journeys': 'Journey Library',
  '/new-test': 'Launch UX Test',
  '/test-runs': 'Execution History',
  '/findings': 'Findings & QA Review',
  '/comparison': 'Run Comparison',
  '/settings': 'System Settings',
}

export default function Header({ onOpenMobile }: HeaderProps) {
  const [apiOnline, setApiOnline] = useState<boolean | null>(null)
  const { pathname } = useLocation()

  useEffect(() => {
    healthCheck()
      .then(() => setApiOnline(true))
      .catch(() => setApiOnline(false))
  }, [])

  const pageTitle =
    ROUTE_TITLES[pathname] ||
    (pathname.includes('/live')
      ? 'Live Execution Console'
      : pathname.includes('/replay')
      ? 'Journey Replay'
      : 'PersonaUX AI')

  return (
    <header className="h-16 border-b border-slate-800/90 bg-slate-950/85 backdrop-blur-md flex items-center justify-between px-4 sm:px-6 shrink-0 z-20">
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenMobile}
          aria-label="Open menu"
          className="lg:hidden p-2 rounded-xl text-slate-300 hover:bg-slate-800"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2.5">
          <span className="text-sm font-bold text-white tracking-tight">{pageTitle}</span>
          <span className="hidden md:inline-block text-xs text-slate-600">•</span>
          <p className="text-xs text-slate-400 hidden md:block">
            Test any website through the eyes of real users
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full border ${
            apiOnline === true
              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
              : apiOnline === false
              ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
              : 'bg-slate-800 text-slate-300 border-slate-700'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              apiOnline === true ? 'bg-emerald-400 animate-pulse' : apiOnline === false ? 'bg-rose-400' : 'bg-slate-400'
            }`}
          />
          {apiOnline === true ? 'API Connected' : apiOnline === false ? 'API Offline' : 'Checking…'}
        </span>

        <a
          href="http://localhost:3001"
          target="_blank"
          rel="noreferrer"
          className="btn-secondary hidden md:inline-flex py-1.5 px-3 text-xs"
        >
          Demo App <ExternalLink className="w-3.5 h-3.5" />
        </a>

        <Link to="/new-test" className="btn-primary py-1.5 px-3.5 text-xs">
          <PlayCircle className="w-3.5 h-3.5" /> New Test
        </Link>
      </div>
    </header>
  )
}
