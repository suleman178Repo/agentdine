export const ONBOARDING_STORAGE_KEY = 'agentdine-onboarding-v1'

export type OnboardingPersisted = {
  completed: boolean
  steps: {
    profile: boolean
    menu: boolean
    bot: boolean
    whatsapp: boolean
  }
  whatsappStatus: 'none' | 'pending' | 'connected'
}

export const defaultOnboarding: OnboardingPersisted = {
  completed: false,
  steps: { profile: false, menu: false, bot: false, whatsapp: false },
  whatsappStatus: 'none',
}

export function loadOnboarding(): OnboardingPersisted {
  if (typeof window === 'undefined') return defaultOnboarding
  try {
    const raw = localStorage.getItem(ONBOARDING_STORAGE_KEY)
    if (!raw) return defaultOnboarding
    return { ...defaultOnboarding, ...JSON.parse(raw) }
  } catch {
    return defaultOnboarding
  }
}

export function saveOnboarding(data: OnboardingPersisted) {
  localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(data))
}
