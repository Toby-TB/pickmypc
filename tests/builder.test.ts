import { describe, expect, it } from 'vitest'
import { buildFromProfile } from '../src/lib/builder'
import { checkBuild } from '../src/lib/compat'
import type { Catalog, Component, NeedsProfile } from '../src/types'

const cnPrice = (price: number) => [
  { channel: 'jd', region: 'CN' as const, price, currency: 'CNY' as const, priceType: 'daily' as const, updatedAt: '2026-08-24' },
]
const c = (over: Partial<Component> & { id: string; category: Component['category']; price: number }): Component => ({
  brand: 'T',
  model: over.id,
  prices: cnPrice(over.price),
  ...over,
})

export const catalog: Catalog = {
  cpus: [
    c({ id: 'cpu-8500g', category: 'cpu', price: 899, socket: 'AM5', cores: 6, baseWatts: 65, maxWatts: 88, igpu: true, cpuTier: 4 }),
    c({ id: 'cpu-225f', category: 'cpu', price: 999, socket: 'LGA1851', cores: 10, baseWatts: 65, maxWatts: 121, igpu: false, cpuTier: 7 }),
    c({ id: 'cpu-7500f', category: 'cpu', price: 634, socket: 'AM5', cores: 6, baseWatts: 65, maxWatts: 88, igpu: false, cpuTier: 6 }),
    c({ id: 'cpu-x3d', category: 'cpu', price: 3419, socket: 'AM5', cores: 8, baseWatts: 120, maxWatts: 162, igpu: false, cpuTier: 10 }),
  ],
  gpus: [
    c({ id: 'gpu-b580', category: 'gpu', price: 1999, gpuTier: 5, vramGB: 12, gpuWatts: 190, recommendedPsuW: 600, gpuLengthMm: 280 }),
    c({ id: 'gpu-5060', category: 'gpu', price: 3000, gpuTier: 6, vramGB: 8, gpuWatts: 145, recommendedPsuW: 550, gpuLengthMm: 290 }),
    c({ id: 'gpu-5060ti16', category: 'gpu', price: 4550, gpuTier: 7, vramGB: 16, gpuWatts: 180, recommendedPsuW: 600, gpuLengthMm: 300 }),
  ],
  motherboards: [
    c({ id: 'mb-b850m', category: 'motherboard', price: 899, chipset: 'B850', socket: 'AM5', formFactor: 'mATX', ddrGen: 5, memSlots: 4, maxMemGB: 192, m2Slots: 2 }),
    c({ id: 'mb-b650m', category: 'motherboard', price: 1099, chipset: 'B650', socket: 'AM5', formFactor: 'mATX', ddrGen: 5, memSlots: 4, maxMemGB: 192, m2Slots: 2 }),
    c({ id: 'mb-b860m', category: 'motherboard', price: 999, chipset: 'B860', socket: 'LGA1851', formFactor: 'mATX', ddrGen: 5, memSlots: 4, maxMemGB: 192, m2Slots: 3 }),
  ],
  rams: [
    c({ id: 'ram-d4', category: 'ram', price: 919, capacityGB: 32, ddrGen: 4, speedMTs: 3200, modules: 2 }),
    c({ id: 'ram-d5', category: 'ram', price: 2459, capacityGB: 32, ddrGen: 5, speedMTs: 6000, modules: 2 }),
  ],
  ssds: [c({ id: 'ssd-1t', category: 'ssd', price: 1239, capacityGB: 1024 })],
  psus: [
    c({ id: 'psu-550', category: 'psu', price: 469, wattage: 550, psuRating: '金牌' }),
    c({ id: 'psu-650', category: 'psu', price: 499, wattage: 650, psuRating: '金牌' }),
    c({ id: 'psu-750', category: 'psu', price: 569, wattage: 750, psuRating: '金牌' }),
    c({ id: 'psu-850', category: 'psu', price: 699, wattage: 850, psuRating: '金牌' }),
  ],
  coolers: [
    c({ id: 'cool-axp47', category: 'cooler', price: 169, coolerType: '风冷', tdpCapacity: 70, heightMm: 47 }),
    c({ id: 'cool-pa120', category: 'cooler', price: 179, coolerType: '风冷', tdpCapacity: 245, heightMm: 155 }),
  ],
  cases: [
    c({ id: 'case-matx', category: 'case', price: 129, supportedFormFactors: ['ITX', 'mATX'], coolerMaxHeightMm: 160, gpuMaxLengthMm: 330, radiatorSupport: [240] }),
    c({ id: 'case-atx', category: 'case', price: 249, supportedFormFactors: ['ITX', 'mATX', 'ATX'], coolerMaxHeightMm: 167, gpuMaxLengthMm: 400, radiatorSupport: [240, 360] }),
  ],
  fans: [c({ id: 'fan-c12', category: 'fan', price: 59.9, packSize: 3 })],
}

const profile = (over: Partial<NeedsProfile>): NeedsProfile => ({
  usages: ['aaa-gaming'],
  budgetMin: 6000,
  budgetMax: 8000,
  currency: 'CNY',
  portability: 'fixed',
  upgradeIntent: false,
  diyInterest: 'yes',
  ...over,
})

const byId = (id: string | null): Component | undefined =>
  Object.values(catalog).flat().find((x) => x.id === id)

const totalOf = (ids: (string | null)[]) =>
  ids.reduce((sum, id) => sum + (byId(id)?.prices[0]?.price ?? 0), 0)

describe('buildFromProfile', () => {
  it('8000 元游戏机:产出零兼容错误配置单,总价 ≤ 预算110%', () => {
    const result = buildFromProfile(profile({}), catalog)
    expect(checkBuild(result.build, catalog).filter((i) => i.level === 'error')).toEqual([])
    expect(result.build.gpuId).not.toBeNull()
    const total = totalOf(Object.values(result.build).flat())
    expect(total).toBeLessThanOrEqual(8800)
    expect(total).toBeGreaterThanOrEqual(6000)
  })

  it('3000 元办公机:无独显 + 核显 CPU,兼容合法并如实标注超预算', () => {
    const result = buildFromProfile(profile({ usages: ['office'], budgetMin: 2500, budgetMax: 3000 }), catalog)
    expect(result.build.gpuId).toBeNull()
    expect(byId(result.build.cpuId)?.igpu).toBe(true)
    expect(checkBuild(result.build, catalog).filter((i) => i.level === 'error')).toEqual([])
    expect(result.estimatedTotalCny).toBeGreaterThan(3000)
  })

  it('15000 元创作机:高配 CPU + 大显存显卡', () => {
    const result = buildFromProfile(profile({ usages: ['creation'], budgetMin: 12000, budgetMax: 15000 }), catalog)
    expect(result.build.cpuId).toBe('cpu-x3d')
    expect(result.build.gpuId).toBe('gpu-5060ti16')
    expect(checkBuild(result.build, catalog).filter((i) => i.level === 'error')).toEqual([])
  })
})
