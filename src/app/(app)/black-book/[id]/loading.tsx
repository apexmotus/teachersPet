import { Skeleton } from '@/components/ui/skeleton'
import { CardSkeleton, FormSkeleton, PageSkeleton } from '@/components/loading/page-skeletons'

export default function Loading() {
  return (
    <PageSkeleton width="max-w-2xl">
      <div className="space-y-3">
        <Skeleton className="h-7 w-16 rounded-lg" />
        <Skeleton className="h-6 w-72" />
      </div>
      <CardSkeleton lines={4} />
      <FormSkeleton fields={1} />
    </PageSkeleton>
  )
}
