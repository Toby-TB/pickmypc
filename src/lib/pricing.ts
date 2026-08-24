import type { BestPrice, Currency, PriceEntry } from '../types'
import { convert } from './currency'

export function priceIn(entry: PriceEntry | null | undefined, to: Currency): number | null {
  if (!entry) return null
  return convert(entry.price, entry.currency, to)
}

export function bestPrice(entries: PriceEntry[], to: Currency = 'CNY'): BestPrice | null {
  if (entries.length === 0) return null
  let min: PriceEntry | null = null
  let minVal = Infinity
  for (const e of entries) {
    const v = priceIn(e, 'CNY')
    if (v !== null && v < minVal) {
      minVal = v
      min = e
    }
  }
  if (!min) return null
  return {
    price: min.price,
    currency: min.currency,
    region: min.region,
    channel: min.channel,
    priceType: min.priceType,
    updatedAt: min.updatedAt,
    ...(to !== 'CNY' ? {} : {}),
  }
}

export function lowestCny(entries: PriceEntry[]): number | null {
  let min: number | null = null
  for (const e of entries) {
    const v = priceIn(e, 'CNY')
    if (v !== null && (min === null || v < min)) min = v
  }
  return min
}
