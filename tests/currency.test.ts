import { describe, expect, it } from 'vitest'
import { convert, formatMoney } from '../src/lib/currency'

describe('convert', () => {
  it('CNY→HKD 使用 1.156 汇率', () => {
    expect(convert(1000, 'CNY', 'HKD')).toBeCloseTo(1156, 5)
  })
  it('HKD→CNY 反向换算往返误差 < 0.01', () => {
    const back = convert(convert(888, 'CNY', 'HKD'), 'HKD', 'CNY')
    expect(Math.abs(back - 888)).toBeLessThan(0.01)
  })
  it('USD→CNY ≈ 6.75 倍关系', () => {
    expect(convert(1, 'USD', 'CNY')).toBeCloseTo(6.7568, 3)
  })
  it('同币种原样返回', () => {
    expect(convert(42, 'HKD', 'HKD')).toBe(42)
  })
  it('未知币种抛错', () => {
    expect(() => convert(1, 'XXX' as never, 'CNY')).toThrow()
  })
})

describe('formatMoney', () => {
  it('千分位+币符', () => {
    expect(formatMoney(12345.6, 'CNY')).toBe('¥12,346')
    expect(formatMoney(7999, 'HKD')).toBe('HK$7,999')
    expect(formatMoney(1299, 'USD')).toBe('$1,299')
  })
})
