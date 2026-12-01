import { createContext, useContext, useState, useEffect, type ReactNode } from 'react'
import type { UXModeContextType } from '../types'

const UXModeContext = createContext<UXModeContextType | null>(null)

export function UXModeProvider({ children }: { children: ReactNode }) {
  const [issueMode, setIssueMode] = useState<boolean>(() => {
    try { return localStorage.getItem('ux-issue-mode') === 'true' }
    catch { return false }
  })

  useEffect(() => {
    localStorage.setItem('ux-issue-mode', String(issueMode))
    // Apply global class to body for CSS-level issues
    document.body.classList.toggle('ux-issue-mode', issueMode)
  }, [issueMode])

  const toggleIssueMode = () => setIssueMode(prev => !prev)

  return (
    <UXModeContext.Provider value={{ issueMode, toggleIssueMode }}>
      {children}
    </UXModeContext.Provider>
  )
}

export function useUXMode(): UXModeContextType {
  const ctx = useContext(UXModeContext)
  if (!ctx) throw new Error('useUXMode must be used inside UXModeProvider')
  return ctx
}
