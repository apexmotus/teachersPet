import { CardSkeleton, HeaderSkeleton, PageSkeleton } from '@/components/loading/page-skeletons'

export default function Loading() {
  return (
    <PageSkeleton width="max-w-3xl">
      <HeaderSkeleton />
      <CardSkeleton lines={3} />
      <CardSkeleton lines={5} />
    </PageSkeleton>
  )
}
