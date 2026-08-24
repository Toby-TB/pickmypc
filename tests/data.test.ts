import { describe, expect, it } from 'vitest'
import laptops from '../src/data/laptops.json'
import desktops from '../src/data/desktops.json'
import components from '../src/data/components.json'
import channels from '../src/data/channels.json'
import meta from '../src/data/meta.json'
import { checkBuild } from '../src/lib/compat'
import { buildFromProfile } from '../src/lib/builder'
import type { Catalog, Component, NeedsProfile } from '../src/types'

const catalog = components as unknown as Catalog
const channelIds = new Set(channels.channels.map((c) => c.id))

function expectValidPrices(prices: { channel: string; price: number; updatedAt: string; currency: string }[]) {
  for (const p of prices) {
    expect(channelIds.has(p.channel)).toBe(true)
    expect(p.price).toBeGreaterThan(0)
    expect(p.updatedAt).toBe('2026-08-24')
    expect(['CNY', 'HKD', 'USD']).toContain(p.currency)
  }
}

describe('seed data integrity', () => {
  it('笔记本 ≥20 款且字段完整', () => {
    expect(laptops.length).toBeGreaterThanOrEqual(20)
    for (const p of laptops) {
      expect(p.id).toBeTruthy()
      expect(p.cpu.tier).toBeGreaterThan(0)
      expect(p.prices.length).toBeGreaterThan(0)
      expectValidPrices(p.prices as never)
    }
  })

  it('桌面类 ≥8 款,含 aio/prebuilt/minipc', () => {
    expect(desktops.length).toBeGreaterThanOrEqual(8)
    const types = new Set(desktops.map((d) => d.type))
    expect(types.has('aio')).toBe(true)
    expect(types.has('prebuilt')).toBe(true)
    expect(types.has('minipc')).toBe(true)
  })

  it('配件目录九大类齐全、id 全局唯一', () => {
    const cats = Object.keys(catalog)
    expect(cats.sort()).toEqual(['cases', 'cooler' in catalog ? 'coolers' : 'coolers', 'cpus', 'fans', 'gpus', 'motherboards', 'psus', 'rams', 'ssds'].sort())
    const all = Object.values(catalog).flat() as Component[]
    const ids = new Set(all.map((x) => x.id))
    expect(ids.size).toBe(all.length)
    for (const item of all) {
      expect(item.prices.length).toBeGreaterThan(0)
      expectValidPrices(item.prices as never)
    }
  })

  it('DIY 实战校验:6000-8000 游戏机可由真实目录生成零错误配置单', () => {
    const profile: NeedsProfile = {
      usages: ['aaa-gaming'],
      budgetMin: 6000,
      budgetMax: 8000,
      currency: 'CNY',
      portability: 'fixed',
      upgradeIntent: false,
      diyInterest: 'yes',
    }
    const { build } = buildFromProfile(profile, catalog)
    const errors = checkBuild(build, catalog).filter((i) => i.level === 'error')
    expect(errors).toEqual([])
  })

  it('汇率快照存在', () => {
    expect(meta.rates.HKD).toBeCloseTo(1.156, 3)
  })
})
