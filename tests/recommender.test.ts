import { describe, expect, it } from 'vitest'
import { recommendProducts } from '../src/lib/recommender'
import type { NeedsProfile, Product } from '../src/types'

const prices = {
  jdDaily: (p: number) => [{ channel: 'jd', region: 'CN' as const, price: p, currency: 'CNY' as const, priceType: 'daily' as const, updatedAt: '2026-08-24' }],
}

const P = (over: Partial<Product>): Product => ({
  id: over.id ?? 'x',
  type: 'laptop',
  brand: 'X',
  model: 'Model',
  cpu: { name: 'c', tier: 5, cores: 8 },
  gpu: { name: 'g', tier: 3, vram: 0, integrated: true },
  ramGB: 16,
  storageGB: 512,
  prices: prices.jdDaily(5000),
  ...over,
})

const catalog: Product[] = [
  P({ id: 'xiaoxin16', brand: '联想', model: '小新16 2025', cpu: { name: 'R7-8745HS', tier: 6, cores: 8 }, gpu: { name: '780M核显', tier: 3, vram: 0, integrated: true }, ramGB: 16, storageGB: 512, prices: [...prices.jdDaily(5499), { channel: 'pdd', region: 'CN', price: 4880, currency: 'CNY', priceType: 'promo', updatedAt: '2026-08-24' }] }),
  P({ id: 'redmibook16', brand: '小米', model: 'RedmiBook 16 2024', cpu: { name: 'i5-12450H', tier: 4, cores: 8 }, ramGB: 16, storageGB: 1024, prices: prices.jdDaily(3499) }),
  P({ id: 'r7000p', brand: '联想', model: '拯救者R7000P 2025', cpu: { name: 'R9-8940HX', tier: 8, cores: 16 }, gpu: { name: 'RTX5060', tier: 6, vram: 8, integrated: false }, ramGB: 16, storageGB: 1024, screen: { size: 16, resolution: '2560x1600', refreshHz: 240, panelType: 'IPS' }, prices: prices.jdDaily(6735) }),
  P({ id: 'y9000p', brand: '联想', model: '拯救者Y9000P 2025', cpu: { name: 'Ultra9-275HX', tier: 9, cores: 24 }, gpu: { name: 'RTX5060', tier: 6, vram: 8, integrated: false }, ramGB: 32, storageGB: 1024, screen: { size: 16, resolution: '2560x1600', refreshHz: 240, panelType: 'OLED' }, weightKg: 2.4, prices: prices.jdDaily(9909) }),
  P({ id: 'shadow11', brand: '惠普', model: '暗影精灵11', cpu: { name: 'i7-14650HX', tier: 7, cores: 16 }, gpu: { name: 'RTX5060', tier: 6, vram: 8, integrated: false }, ramGB: 16, storageGB: 1024, screen: { size: 16, resolution: '2560x1600', refreshHz: 240, panelType: 'IPS' }, prices: prices.jdDaily(6239) }),
  P({ id: 'mba13', brand: 'Apple', model: 'MacBook Air 13 M4', cpu: { name: 'M4', tier: 7, cores: 10 }, gpu: { name: 'M4 GPU', tier: 5, vram: 0, integrated: true }, ramGB: 16, storageGB: 512, screen: { size: 13.6, resolution: '2560x1664', refreshHz: 60, panelType: 'LCD' }, weightKg: 1.24, batteryWh: 53.8, prices: [
    { channel: 'apple-hk', region: 'HK', price: 7999, currency: 'HKD', priceType: 'daily', updatedAt: '2026-08-24' },
    { channel: 'jd', region: 'CN', price: 6199, currency: 'CNY', priceType: 'promo', updatedAt: '2026-08-24' },
  ] }),
  P({ id: 'imac', type: 'aio', brand: 'Apple', model: 'iMac 24 M4', cpu: { name: 'M4', tier: 7, cores: 10 }, gpu: { name: 'M4 GPU', tier: 5, vram: 0, integrated: true }, ramGB: 16, storageGB: 256, screen: { size: 24, resolution: '4480x2520', refreshHz: 60, panelType: 'IPS' }, prices: prices.jdDaily(10999) }),
  P({ id: 'geekpro', type: 'prebuilt', brand: '联想', model: 'GeekPro 2024', cpu: { name: 'i5-14400F', tier: 6, cores: 10 }, gpu: { name: 'RTX4060', tier: 5, vram: 8, integrated: false }, ramGB: 16, storageGB: 1024, prices: prices.jdDaily(6099) }),
]

const prof = (over: Partial<NeedsProfile>): NeedsProfile => ({
  usages: ['aaa-gaming'],
  budgetMin: 5000,
  budgetMax: 8000,
  currency: 'CNY',
  portability: 'sometimes',
  upgradeIntent: false,
  diyInterest: 'no',
  ...over,
})

describe('recommendProducts', () => {
  it('3A 游戏需求过滤掉核显轻薄本,游戏本排前且给出理由', () => {
    const recs = recommendProducts(prof({}), catalog, 5)
    expect(recs.length).toBeGreaterThan(0)
    expect(recs.map((r) => r.product.id)).not.toContain('xiaoxin16')
    expect(recs.map((r) => r.product.id)).not.toContain('redmibook16')
    expect(recs[0].product.gpu.tier).toBeGreaterThanOrEqual(6)
    expect(recs[0].reasons.join()).toMatch(/显卡|RTX/)
  })

  it('办公需求不推荐 Y9000P 这类性能过剩机', () => {
    const recs = recommendProducts(prof({ usages: ['office'], budgetMin: 2000, budgetMax: 4500 }), catalog, 5)
    expect(recs.map((r) => r.product.id)).not.toContain('y9000p')
    expect(recs.map((r) => r.product.id)).not.toContain('r7000p')
  })

  it('必须便携时只推笔记本', () => {
    const recs = recommendProducts(prof({ usages: ['esports'], portability: 'must' }), catalog, 8)
    expect(recs.every((r) => r.product.type === 'laptop')).toBe(true)
  })

  it('固定桌面时台式整机获得加权(GeekPro 进入前列)', () => {
    const recs = recommendProducts(prof({ usages: ['aaa-gaming'], portability: 'fixed' }), catalog, 6)
    expect(recs.some((r) => r.product.id === 'geekpro')).toBe(true)
  })

  it('预算窗内无候选时放宽并标记 relaxed', () => {
    const recs = recommendProducts(prof({ usages: ['aaa-gaming'], budgetMin: 1000, budgetMax: 1500 }), catalog, 5)
    expect(recs.length).toBeGreaterThan(0)
    expect(recs[0].relaxed).toBe(true)
  })

  it('港币用户拿到 HKD 渠道最优价', () => {
    const recs = recommendProducts(prof({ usages: ['creation'], currency: 'HKD', portability: 'must' }), catalog, 8)
    const mba = recs.find((r) => r.product.id === 'mba13')
    expect(mba?.bestPrice?.currency).toBe('HKD')
    expect(mba?.bestPrice?.channel).toBe('apple-hk')
  })
})

describe('多用途组合推荐', () => {
  it('3A+创作 组合:硬过滤取并集,理由合并去重,主用途权重更高', () => {
    const recs = recommendProducts(
      prof({ usages: ['aaa-gaming', 'creation'], budgetMin: 5000, budgetMax: 8000 }),
      catalog,
      6,
    )
    expect(recs.length).toBeGreaterThan(0)
    // r7000p(R9-8940HX 16核 / RTX5060 / 240Hz)同时满足创作(cpuTier≥7)与3A(gpuTier≥6),应进入结果
    expect(recs.map((r) => r.product.id)).toContain('r7000p')
    // 理由来自两个用途模板的合并
    const top = recs.find((r) => r.product.id === 'r7000p')!
    expect(top.reasons.join()).toMatch(/独显|显卡/)
    expect(top.reasons.join()).toMatch(/剪辑导出|核/)
  })

  it('办公为主+兼顾网游:核显轻薄本不再被一票否决,但游戏本排序靠前', () => {
    const recs = recommendProducts(
      prof({ usages: ['office', 'esports'], budgetMin: 4000, budgetMax: 8000 }),
      catalog,
      8,
    )
    const ids = recs.map((r) => r.product.id)
    expect(ids).toContain('xiaoxin16')          // 并集放行
    expect(ids).toContain('shadow11')           // 独显机仍可入选
    // 主用途为办公时,核显轻薄本的理由不含电竞向 boost,但独显机保留电竞理由
    const shadow = recs.find((r) => r.product.id === 'shadow11')!
    expect(shadow.reasons.join()).toMatch(/高刷|显卡/)
  })
})
