import s2t from './s2t.json'
import { TERMS_S2HANT } from './terms'

export type Lang = 'zh-CN' | 'zh-Hant'

const LANG_KEY = 'pickmypc.lang'
const TERM_ENTRIES = [...TERMS_S2HANT].sort((a, b) => b[0].length - a[0].length)

let currentLang: Lang = 'zh-CN'

export function getLang(): Lang {
  return currentLang
}

export function setGlobalLang(l: Lang): void {
  currentLang = l
}

export function readInitialLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY)
    return saved === 'zh-Hant' ? 'zh-Hant' : 'zh-CN'
  } catch {
    return 'zh-CN'
  }
}

export function persistLang(l: Lang): void {
  try {
    localStorage.setItem(LANG_KEY, l)
  } catch {
    /* storage unavailable */
  }
}

export function toHant(s: string): string {
  let out = s
  for (const [k, v] of TERM_ENTRIES) {
    if (out.includes(k)) out = out.split(k).join(v)
  }
  const map = s2t as Record<string, string>
  let needsMap = false
  for (const ch of out) {
    if (map[ch]) {
      needsMap = true
      break
    }
  }
  if (!needsMap) return out
  let res = ''
  for (const ch of out) res += map[ch] ?? ch
  return res
}
