import { Skeleton } from '@/components/ui/skeleton'
import { FormSkeleton, PageSkeleton } from '@/components/loading/page-skeletons'

export default function Loading() {
  return (
    <PageSkeleton width="max-w-xl">
      <Skeleton className="h-7 w-48" />
      <FormSkeleton fields={5} />
    </PageSkeleton>
  )
}
