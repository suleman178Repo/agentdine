import type { Metadata } from 'next'
import { AuthShell } from '@/components/login/AuthShell'
import { LoginForm } from '@/components/login/LoginForm'

export const metadata: Metadata = {
  title: 'Sign In | AgentDine',
  description: 'Sign in to the AgentDine owner dashboard',
}

export default function LoginPage() {
  return (
    <AuthShell subtitle="Owner dashboard — sign in to continue">
      <LoginForm />
    </AuthShell>
  )
}
