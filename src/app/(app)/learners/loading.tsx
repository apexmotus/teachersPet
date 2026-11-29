import { Skeleton } from '@/components/ui/skeleton'
import { HeaderSkeleton, PageSkeleton, TableSkeleton } from '@/components/loading/page-skeletons'

export default function Loading() {
  return (
    <PageSkeleton width="max-w-5xl">
      <HeaderSkeleton action />
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-9 w-64 rounded-lg" />
        <Skeleton className="h-9 w-40 rounded-lg" />
      </div>
      <TableSkeleton rows={10} cols={5} />
    </PageSkeleton>
  )
}
