import { FormSkeleton, HeaderSkeleton, PageSkeleton } from '@/components/loading/page-skeletons'

export default function Loading() {
  return (
    <PageSkeleton width="max-w-3xl">
      <HeaderSkeleton />
      <FormSkeleton fields={7} />
    </PageSkeleton>
  )
}
