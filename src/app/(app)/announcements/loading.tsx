import { CardSkeleton, HeaderSkeleton, PageSkeleton } from '@/components/loading/page-skeletons'

export default function Loading() {
  return (
    <PageSkeleton width="max-w-3xl">
      <HeaderSkeleton action />
      <div className="space-y-3">
        {Array.from({ length: 4 }, (_, i) => <CardSkeleton key={i} lines={2} />)}
      </div>
    </PageSkeleton>
  )
}
