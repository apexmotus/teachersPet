import { FormSkeleton, HeaderSkeleton, PageSkeleton } from '@/components/loading/page-skeletons'

export default function Loading() {
  return (
    <PageSkeleton width="max-w-2xl">
      <HeaderSkeleton />
      <FormSkeleton fields={6} />
    </PageSkeleton>
  )
}
