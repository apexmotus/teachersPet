import { HeaderSkeleton, PageSkeleton, TableSkeleton } from '@/components/loading/page-skeletons'

export default function Loading() {
  return (
    <PageSkeleton width="max-w-3xl">
      <HeaderSkeleton action />
      <TableSkeleton rows={6} cols={3} />
    </PageSkeleton>
  )
}
