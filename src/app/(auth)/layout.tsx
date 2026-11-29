import { Logo } from '@/components/brand/logo'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#0F1F3D] to-[#1a3a6b] p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Logo priority className="h-20 mx-auto mb-2" />
          <p className="text-sm text-white/60">Innobuntu Group</p>
        </div>
        <div className="bg-white rounded-2xl shadow-2xl p-8">{children}</div>
      </div>
    </div>
  )
}
