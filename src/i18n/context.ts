import { createContext, useContext } from 'react'
import type { Lang } from './core'

export interface I18nCtx {
  lang: Lang
  setLang: (l: Lang) => void
  tr: (s: string) => string
}

export const I18nCtx = createContext<I18nCtx>({ lang: 'zh-CN', setLang: () => {}, tr: (s) => s })

export function useI18n(): I18nCtx {
  return useContext(I18nCtx)
}
