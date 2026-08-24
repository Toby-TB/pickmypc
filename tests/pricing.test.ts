import { describe, expect, it } from 'vitest'
import { bestPrice, priceIn } from '../src/lib/pricing'
import type { PriceEntry } from '../src/types'

const p = (over: Partial<PriceEntry>): PriceEntry => ({
  channel: 'jd',
  region: 'CN',
  price: 100,
  currency: 'CNY',
  priceType: 'daily',
  updatedAt: '2026-08-24',
  ...over,
})

describe('pricing', () => {
  const entries = [
    p({ channel: 'pdd', price: 95 }),
    p({ channel: 'jd', price: 100 }),
    p({ channel: 'apple-hk', region: 'HK', currency: 'HKD', price: 1156 }),
    p({ channel: 'amazon-us', region: 'US', currency: 'USD', price: 14.8 }),
  ]

  it('bestPrice 取换算成 CNY 后最低', () => {
    const b = bestPrice(entries)
    expect(b?.channel).toBe('pdd')
    expect(b?.price).toBe(95)
  })
  it('空数组返回 null', () => {
    expect(bestPrice([])).toBeNull()
  })
  it('priceIn 统一换算到目标币种', () => {
    expect(priceIn(entries[2], 'CNY')).toBeCloseTo(1000, 0)
    expect(priceIn(entries[3], 'HKD')).toBeCloseTo(115.6, 1)
  })
  it('无价格返回 null', () => {
    expect(priceIn(null, 'CNY')).toBeNull()
  })
})
