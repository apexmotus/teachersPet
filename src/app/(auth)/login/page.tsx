import type { Metadata } from 'next'
import { LoginForm } from '@/components/auth/login-form'

export const metadata: Metadata = {
  title: 'Log in',
  description: "Log in to Teacher's PET to manage attendance, lesson plans, learner records and your school's staff.",
  alternates: { canonical: '/login' },
}

export default function LoginPage() {
  return <LoginForm />
}
