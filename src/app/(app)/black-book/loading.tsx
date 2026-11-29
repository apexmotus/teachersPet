import { HeaderSkeleton, PageSkeleton, PillsSkeleton, TableSkeleton } from '@/components/loading/page-skeletons'

export default function Loading() {
  return (
    <PageSkeleton width="max-w-5xl">
      <HeaderSkeleton action />
      <PillsSkeleton count={4} />
      <TableSkeleton rows={8} cols={5} />
    </PageSkeleton>
  )
}
