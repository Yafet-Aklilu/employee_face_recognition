import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { am } from './am'
import { en, type TranslationKeys } from './en'

export type Language = 'en' | 'am'

type LanguageContextValue = {
  language: Language
  setLanguage: (language: Language) => void
  t: (key: TranslationKeys) => string
}

const STORAGE_KEY = 'aether-kiosk-language'

const dictionaries = { en, am } as const

const LanguageContext = createContext<LanguageContextValue | null>(null)

function readStoredLanguage(): Language {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored === 'en' || stored === 'am') return stored
  } catch {
    // Ignore storage access errors.
  }
  return 'en'
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() =>
    typeof window === 'undefined' ? 'en' : readStoredLanguage(),
  )

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, language)
    } catch {
      // Ignore storage access errors.
    }
  }, [language])

  function setLanguage(next: Language) {
    setLanguageState(next)
  }

  function t(key: TranslationKeys) {
    return dictionaries[language][key] ?? en[key]
  }

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useI18n() {
  const context = useContext(LanguageContext)
  if (!context) {
    throw new Error('useI18n must be used within a LanguageProvider')
  }
  return context
}
