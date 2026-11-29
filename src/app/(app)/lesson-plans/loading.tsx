import { CardSkeleton, HeaderSkeleton, PageSkeleton, PillsSkeleton } from '@/components/loading/page-skeletons'

export default function Loading() {
  return (
    <PageSkeleton width="max-w-4xl">
      <HeaderSkeleton action />
      <PillsSkeleton count={2} />
      <div className="space-y-3">
        {Array.from({ length: 5 }, (_, i) => <CardSkeleton key={i} lines={1} />)}
      </div>
    </PageSkeleton>
  )
}
