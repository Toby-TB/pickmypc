import { describe, expect, it } from 'vitest'
import { estimatePsuW, pickPsu } from '../src/lib/psu'

describe('estimatePsuW', () => {
  it('办公核显机(无独显)→ 450W 档', () => {
    expect(estimatePsuW(65, null)).toEqual({ required: 168.75, recommended: 450 })
  })
  it('12400F + RTX4060:厂商推荐550主导', () => {
    const r = estimatePsuW(117, { watts: 115, recommendedPsuW: 550 })
    expect(r.required).toBe(Math.max((117 + 115 + 60) * 1.35, 550))
    expect(r.required).toBe(550)
    expect(r.recommended).toBe(550)
  })
  it('9800X3D + 5070Ti:厂商推荐750主导', () => {
    const r = estimatePsuW(162, { watts: 300, recommendedPsuW: 750 })
    expect(r.required).toBe(750)
    expect(r.recommended).toBeGreaterThan(700)
    expect(r.recommended).toBeLessThanOrEqual(1000)
  })
})

describe('pickPsu', () => {
  const tiers = [450, 550, 650, 750, 850, 1000]
  it('向上取档', () => {
    expect(pickPsu(451, tiers)).toBe(550)
    expect(pickPsu(850, tiers)).toBe(850)
  })
  it('超出最高档返回最高档', () => {
    expect(pickPsu(999, tiers)).toBe(1000)
    expect(pickPsu(1200, tiers)).toBe(1000)
  })
})
