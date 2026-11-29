import { Skeleton } from '@/components/ui/skeleton'
import { HeaderSkeleton, ListRowsSkeleton, PageSkeleton } from '@/components/loading/page-skeletons'

export default function Loading() {
  return (
    <PageSkeleton width="max-w-4xl">
      <HeaderSkeleton />
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-9 w-48 rounded-lg" />
        <Skeleton className="h-9 w-40 rounded-lg" />
      </div>
      <ListRowsSkeleton rows={10} />
    </PageSkeleton>
  )
}
