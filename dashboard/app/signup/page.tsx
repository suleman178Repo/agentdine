import type { Metadata } from 'next'
import { AuthShell } from '@/components/login/AuthShell'
import { SignupForm } from '@/components/login/SignupForm'

export const metadata: Metadata = {
  title: 'Sign Up | AgentDine',
  description: 'Create your AgentDine restaurant owner account',
}

export default function SignupPage() {
  return (
    <AuthShell subtitle="Create your restaurant owner account">
      <SignupForm />
    </AuthShell>
  )
}
