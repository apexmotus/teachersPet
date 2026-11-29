import Image from 'next/image'
import { cn } from '@/lib/utils'

// public/logo.png is 640×346 — width follows from the height class.
export function Logo({ className, priority }: { className?: string; priority?: boolean }) {
  return (
    <Image
      src="/logo.png"
      alt="Teacher's PET"
      width={640}
      height={346}
      priority={priority}
      className={cn('h-10 w-auto select-none', className)}
    />
  )
}
