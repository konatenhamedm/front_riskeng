import { useEffect, useState } from 'react'

export function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    try { localStorage.setItem('rg_theme_v2', dark ? 'dark' : 'light') } catch { /* noop */ }
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#061f2e' : '#082c40')
  }, [dark])
  return [dark, () => setDark(d => !d)] as const
}
