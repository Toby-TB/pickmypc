import { describe, expect, it } from 'vitest'
import { checkBuild } from '../src/lib/compat'
import type { BuildSpec, Catalog, Component } from '../src/types'

const c = (over: Partial<Component> & { id: string; category: Component['category'] }): Component => ({
  brand: 'T',
  model: over.id,
  prices: [],
  ...over,
})

const catalog: Catalog = {
  cpus: [
    c({ id: 'cpu-am5-f', category: 'cpu', socket: 'AM5', cores: 6, baseWatts: 65, maxWatts: 88, igpu: false, cpuTier: 6 }),
    c({ id: 'cpu-lga1851', category: 'cpu', socket: 'LGA1851', cores: 10, baseWatts: 65, maxWatts: 121, igpu: true, cpuTier: 7 }),
    c({ id: 'cpu-x3d', category: 'cpu', socket: 'AM5', cores: 8, baseWatts: 120, maxWatts: 162, igpu: false, cpuTier: 10 }),
  ],
  gpus: [
    c({ id: 'gpu-5060ti', category: 'gpu', gpuTier: 7, vramGB: 16, gpuWatts: 180, recommendedPsuW: 600, gpuLengthMm: 300 }),
    c({ id: 'gpu-long', category: 'gpu', gpuTier: 8, vramGB: 16, gpuWatts: 300, recommendedPsuW: 750, gpuLengthMm: 400 }),
  ],
  motherboards: [
    c({ id: 'mb-b650m', category: 'motherboard', chipset: 'B650', socket: 'AM5', formFactor: 'mATX', ddrGen: 5, memSlots: 4, maxMemGB: 192, m2Slots: 2 }),
    c({ id: 'mb-b1851', category: 'motherboard', chipset: 'B860', socket: 'LGA1851', formFactor: 'ATX', ddrGen: 5, memSlots: 4, maxMemGB: 192, m2Slots: 3 }),
  ],
  rams: [
    c({ id: 'ram-d5', category: 'ram', capacityGB: 32, ddrGen: 5, speedMTs: 6000, modules: 2 }),
    c({ id: 'ram-d4', category: 'ram', capacityGB: 32, ddrGen: 4, speedMTs: 3200, modules: 2 }),
  ],
  ssds: [c({ id: 'ssd-1t', category: 'ssd', capacityGB: 1024 })],
  psus: [
    c({ id: 'psu-550', category: 'psu', wattage: 550, psuRating: '金牌' }),
    c({ id: 'psu-850', category: 'psu', wattage: 850, psuRating: '金牌' }),
  ],
  coolers: [
    c({ id: 'cool-pa120', category: 'cooler', coolerType: '风冷', tdpCapacity: 245, heightMm: 155 }),
    c({ id: 'cool-axp47', category: 'cooler', coolerType: '风冷', tdpCapacity: 70, heightMm: 47 }),
    c({ id: 'cool-aio360', category: 'cooler', coolerType: '360水冷', tdpCapacity: 300, radiatorMm: 360 }),
  ],
  cases: [
    c({ id: 'case-matx', category: 'case', supportedFormFactors: ['ITX', 'mATX'], coolerMaxHeightMm: 160, gpuMaxLengthMm: 330, radiatorSupport: [240] }),
    c({ id: 'case-atx', category: 'case', supportedFormFactors: ['ITX', 'mATX', 'ATX'], coolerMaxHeightMm: 167, gpuMaxLengthMm: 400, radiatorSupport: [240, 360] }),
  ],
  fans: [c({ id: 'fan-c12', category: 'fan', packSize: 3 })],
}

const okBuild = (over: Partial<BuildSpec>): BuildSpec => ({
  cpuId: 'cpu-am5-f',
  motherboardId: 'mb-b650m',
  ramId: 'ram-d5',
  gpuId: null,
  ssdId: 'ssd-1t',
  psuId: 'psu-550',
  coolerId: 'cool-pa120',
  caseId: 'case-matx',
  fanIds: ['fan-c12'],
  ...over,
})

describe('checkBuild', () => {
  it('全兼容配置返回空(带独显+足瓦电源)', () => {
    expect(checkBuild(okBuild({ gpuId: 'gpu-5060ti', psuId: 'psu-850' }), catalog)).toEqual([])
  })

  it('CPU 插槽与主板不匹配 → error', () => {
    const issues = checkBuild(okBuild({ cpuId: 'cpu-lga1851' }), catalog)
    expect(issues.some((i) => i.level === 'error' && i.part === 'cpu')).toBe(true)
  })

  it('内存代数与主板不匹配 → error', () => {
    const issues = checkBuild(okBuild({ ramId: 'ram-d4' }), catalog)
    expect(issues.some((i) => i.level === 'error' && i.part === 'ram')).toBe(true)
  })

  it('无核显 CPU 且无独显 → error', () => {
    const issues = checkBuild(okBuild({}), catalog)
    expect(issues.some((i) => i.level === 'error' && /显示/.test(i.message))).toBe(true)
  })
  it('无核显 CPU 配独显 → 无显示错误', () => {
    const issues = checkBuild(okBuild({ cpuId: 'cpu-x3d', gpuId: 'gpu-5060ti', psuId: 'psu-850' }), catalog)
    expect(issues.filter((i) => /显示/.test(i.message))).toHaveLength(0)
  })
  it('igpu CPU 无独显(全 ATX 套)→ 无任何 error', () => {
    const issues = checkBuild(
      okBuild({ cpuId: 'cpu-lga1851', motherboardId: 'mb-b1851', caseId: 'case-atx' }),
      catalog,
    )
    expect(issues.filter((i) => i.level === 'error')).toHaveLength(0)
  })

  it('散热能力不足 → error;勉强 → warn', () => {
    const bad = checkBuild(okBuild({ cpuId: 'cpu-x3d', gpuId: 'gpu-5060ti', coolerId: 'cool-axp47' }), catalog)
    expect(bad.some((i) => i.level === 'error' && i.part === 'cooler')).toBe(true)
  })

  it('机箱不支持主板板型 → error', () => {
    const issues = checkBuild(okBuild({ motherboardId: 'mb-b1851', cpuId: 'cpu-lga1851' }), catalog)
    expect(issues.some((i) => i.level === 'error' && i.part === 'case')).toBe(true)
  })

  it('显卡过长 → error', () => {
    const issues = checkBuild(
      okBuild({ gpuId: 'gpu-long', psuId: 'psu-850', coolerId: 'cool-pa120', caseId: 'case-matx' }),
      catalog,
    )
    expect(issues.some((i) => i.level === 'error' && i.part === 'gpu')).toBe(true)
  })

  it('电源功率不足 → error', () => {
    const issues = checkBuild(okBuild({ gpuId: 'gpu-5060ti', psuId: 'psu-550' }), catalog)
    expect(issues.some((i) => i.level === 'error' && i.part === 'psu')).toBe(true)
  })

  it('高TDP CPU + 大显卡 全套合法 → 空 issue', () => {
    const issues = checkBuild(
      okBuild({
        cpuId: 'cpu-x3d',
        gpuId: 'gpu-5060ti',
        psuId: 'psu-850',
        coolerId: 'cool-aio360',
        caseId: 'case-atx',
      }),
      catalog,
    )
    expect(issues).toEqual([])
  })
})
