import { describe, expect, it } from 'vitest'
import { buildFromProfile } from '../src/lib/builder'
import { checkBuild } from '../src/lib/compat'
import { recommendProducts } from '../src/lib/recommender'
import { catalog, products } from '../src/data'
import { toHant } from '../src/i18n'
import type { NeedsProfile } from '../src/types'

const prof = (usages: NeedsProfile['usages'], min: number, max: number): NeedsProfile => ({
  usages, budgetMin: min, budgetMax: max, currency: 'CNY', portability: 'fixed',
  upgradeIntent: false, diyInterest: 'yes',
})

describe('压力抽查:多用途 × 预算带 装机单', () => {
  const cases: [NeedsProfile['usages'], number][] = [
    [['aaa-gaming'], 5000], [['aaa-gaming'], 8000], [['aaa-gaming'], 12000],
    [['esports'], 4000], [['creation'], 15000], [['dev'], 10000],
    [['ai'], 20000], [['office'], 3000],
    [['aaa-gaming', 'creation'], 10000], [['office', 'esports'], 6000],
    [['study'], 3500], [['home-theater'], 5000],
  ]
  for (const [usages, budget] of cases) {
    it(`${usages.join('+')} @ ¥${budget}:零兼容错误`, () => {
      const r = buildFromProfile(prof(usages, Math.round(budget * 0.7), budget), catalog)
      const errs = checkBuild(r.build, catalog).filter((i) => i.level === 'error')
      expect(errs).toEqual([])
      expect(r.estimatedTotalCny).toBeGreaterThan(0)
    })
  }
})

describe('推荐引擎抽查', () => {
  it('8 种用途在典型预算下均有非空推荐', () => {
    for (const u of ['office','study','home-theater','esports','aaa-gaming','creation','dev','ai'] as const) {
      const recs = recommendProducts(prof([u], 4000, 9000), products, 4)
      expect(recs.length, `usage=${u}`).toBeGreaterThan(0)
    }
  })
})

describe('简繁转换抽查(数据派生文本)', () => {
  it('渠道/部件/方案文案转换正确', () => {
    expect(toHant('京东自营')).toBe('京東自營')
    expect(toHant('中田電腦 CentralField')).toContain('中田電腦')
    expect(toHant('固态硬盘')).toBe('固態硬碟')
    expect(toHant('台式整机')).toBe('桌上型整機')
    expect(toHant('价格从低到高')).toBe('價格從低到高')
  })
})
