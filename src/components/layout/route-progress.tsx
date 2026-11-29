'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'

// Thin bar at the top of the viewport during client-side navigation.
// Starts on any internal link click; finishes when the URL actually changes.
export function RouteProgress() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [progress, setProgress] = useState<number | null>(null)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const anchor = (e.target as Element).closest?.('a')
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return
      const url = new URL(anchor.href, location.href)
      if (url.origin !== location.origin) return
      // Same page (or only a #hash change): nothing to load
      if (url.pathname === location.pathname && url.search === location.search) return

      if (timer.current) clearInterval(timer.current)
      setProgress(8)
      // Ease towards 90% so the bar never looks finished before the page is.
      // Give up after ~10s in case the URL never changes (e.g. redirect back).
      let ticks = 0
      timer.current = setInterval(() => {
        ticks++
        setProgress((p) => (p === null ? p : ticks >= 50 ? 100 : p + (90 - p) * 0.1))
      }, 200)
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])

  // URL changed → navigation finished; jump to 100% (state adjusted during render)
  const urlKey = `${pathname}?${searchParams}`
  const [lastUrlKey, setLastUrlKey] = useState(urlKey)
  if (urlKey !== lastUrlKey) {
    setLastUrlKey(urlKey)
    if (progress !== null) setProgress(100)
  }

  useEffect(() => {
    if (progress !== 100) return
    if (timer.current) {
      clearInterval(timer.current)
      timer.current = null
    }
    const hide = setTimeout(() => setProgress(null), 250)
    return () => clearTimeout(hide)
  }, [progress])

  if (progress === null) return null
  return (
    <div className="fixed inset-x-0 top-0 z-[100] h-0.5 pointer-events-none" aria-hidden="true">
      <div
        className="h-full bg-primary shadow-[0_0_8px_var(--color-primary)] transition-[width,opacity] duration-200 ease-out"
        style={{ width: `${progress}%`, opacity: progress === 100 ? 0 : 1 }}
      />
    </div>
  )
}
