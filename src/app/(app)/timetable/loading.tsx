import { Skeleton } from '@/components/ui/skeleton'
import { HeaderSkeleton, PageSkeleton, PillsSkeleton } from '@/components/loading/page-skeletons'

export default function Loading() {
  return (
    <PageSkeleton width="max-w-6xl">
      <HeaderSkeleton />
      <PillsSkeleton count={5} />
      <div className="rounded-xl ring-1 ring-foreground/10 p-4 overflow-hidden">
        <div className="grid grid-cols-6 gap-2">
          {Array.from({ length: 6 * 7 }, (_, i) => (
            <Skeleton key={i} className={i < 6 ? 'h-5' : 'h-14'} />
          ))}
        </div>
      </div>
    </PageSkeleton>
  )
}
