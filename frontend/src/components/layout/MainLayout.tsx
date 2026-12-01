import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import Header from './Header'
import Sidebar from './Sidebar'

export default function MainLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div className="dark-shell flex h-screen overflow-hidden bg-slate-950 text-slate-100">
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      <div className="relative flex flex-col flex-1 overflow-hidden min-w-0 bg-[#050a18]">
        {/* Subtle blue ambient glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 right-0 w-[560px] h-[300px] rounded-full bg-gradient-to-br from-blue-600/20 via-indigo-600/10 to-transparent blur-3xl"
        />
        <Header onOpenMobile={() => setMobileOpen(true)} />
        <main className="relative flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
