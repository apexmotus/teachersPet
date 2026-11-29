import type { Metadata } from 'next'
import { RegisterForm } from '@/components/auth/register-form'

export const metadata: Metadata = {
  title: 'Create a free account',
  description:
    "Register your school on Teacher's PET, or join your school's existing account. Free digital attendance registers, lesson plans and learner records for South African schools.",
  alternates: { canonical: '/register' },
}

type RegisterPageProps = {
  searchParams: Promise<{ confirmation?: string }>
}

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const { confirmation } = await searchParams
  return <RegisterForm confirmationFailed={confirmation === 'failed'} />
}
