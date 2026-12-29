"use client"

import { useEffect, useState, type ReactNode } from "react"
import { ThemeProvider, useTheme } from "next-themes"
import { Moon, Sun, Monitor } from "lucide-react"

export function Appearance({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider attribute="data-theme" storageKey="preppath-theme"
      defaultTheme="system" enableSystem enableColorScheme disableTransitionOnChange>
      {children}
    </ThemeProvider>
  )
}

export function ThemeToggle() {
  const { setTheme } = useTheme()
  const toggle = () => {
    const dark = document.documentElement.dataset.theme === "dark"
    setTheme(dark ? "light" : "dark")
  }

  return (
    <button type="button" className="theme-toggle" onClick={toggle}>
      <span className="to-dark" title="Switch to dark mode">
        <Moon aria-hidden="true"/><span className="theme-caption">Switch to dark mode</span>
      </span>
      <span className="to-light" title="Switch to light mode">
        <Sun aria-hidden="true"/><span className="theme-caption">Switch to light mode</span>
      </span>
    </button>
  )
}

const choices = [
  ["Light", Sun], ["Dark", Moon], ["System", Monitor],
] as const

export function AppearanceSettings() {
  const { theme, setTheme } = useTheme()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return (
    <div className="theme-settings">
      <h3>Appearance</h3>
      <div className="theme-choices" role="group" aria-label="Appearance">
        {choices.map(([name, Icon]) => (
          <button key={name} type="button" aria-pressed={ready && theme === name.toLowerCase()}
            onClick={() => setTheme(name.toLowerCase())}>
            <Icon aria-hidden="true"/>{name}
          </button>
        ))}
      </div>
      <small>Applies immediately in this browser. System follows your device.</small>
    </div>
  )
}
