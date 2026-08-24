import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { persistLang, readInitialLang, setGlobalLang, toHant } from './core'
import type { Lang } from './core'
import { I18nCtx } from './context'

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(readInitialLang)

  useEffect(() => {
    setGlobalLang(lang)
    persistLang(lang)
    document.documentElement.lang = lang === 'zh-Hant' ? 'zh-Hant-HK' : 'zh-CN'
  }, [lang])

  const tr = useCallback((s: string) => (lang === 'zh-Hant' ? toHant(s) : s), [lang])
  const setLang = useCallback((l: Lang) => setLangState(l), [])
  const value = useMemo(() => ({ lang, setLang, tr }), [lang, setLang, tr])

  return <I18nCtx.Provider value={value}>{children}</I18nCtx.Provider>
}
