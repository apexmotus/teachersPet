'use client'

import { useState } from 'react'
import { Menu } from 'lucide-react'
import { Sidebar } from './sidebar'
import { Logo } from '@/components/brand/logo'
import { NotificationBell } from '@/components/notifications/notification-bell'
import type { Profile } from '@/lib/types/database'

export function AppShell({
  profile,
  unreadCount,
  pendingApprovals = 0,
  children,
}: {
  profile: Profile
  unreadCount: number
  pendingApprovals?: number
  children: React.ReactNode
}) {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      {/* Mobile top bar — hidden on lg+ */}
      <header className="lg:hidden fixed top-0 inset-x-0 z-30 flex items-center justify-between px-4 h-14 bg-sidebar border-b border-sidebar-border">
        <button
          onClick={() => setMobileOpen(true)}
          className="p-1.5 rounded text-white/70 hover:text-white hover:bg-sidebar-accent transition-colors"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <Logo className="h-8" />
        <NotificationBell userId={profile.id} initialUnreadCount={unreadCount} />
      </header>

      {/* Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-20 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <Sidebar
        profile={profile}
        unreadCount={unreadCount}
        pendingApprovals={pendingApprovals}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />

      {/* Main content — offset by top bar height on mobile */}
      <main className="flex-1 overflow-y-auto pt-14 lg:pt-0">
        {children}
      </main>
    </div>
  )
}
