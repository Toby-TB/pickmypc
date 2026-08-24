import type { Currency } from '../types'

export const DEFAULT_RATES: Record<Currency, number> = {
  CNY: 1,
  HKD: 1.156,
  USD: 0.148,
}

export function convert(
  amount: number,
  from: Currency,
  to: Currency,
  rates: Record<Currency, number> = DEFAULT_RATES,
): number {
  const f = rates[from]
  const t = rates[to]
  if (f === undefined || t === undefined) throw new Error(`unknown currency ${from}/${to}`)
  if (from === to) return amount
  return (amount / f) * t
}

const SYMBOLS: Record<Currency, string> = { CNY: '¥', HKD: 'HK$', USD: '$' }

export function formatMoney(amount: number, currency: Currency): string {
  const rounded = Math.round(amount)
  const sign = rounded < 0 ? '-' : ''
  const digits = Math.abs(rounded).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${sign}${SYMBOLS[currency]}${digits}`
}
