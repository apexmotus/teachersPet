import { HeaderSkeleton, ListRowsSkeleton, PageSkeleton } from '@/components/loading/page-skeletons'

export default function Loading() {
  return (
    <PageSkeleton width="max-w-3xl">
      <HeaderSkeleton />
      <ListRowsSkeleton rows={6} />
    </PageSkeleton>
  )
}
