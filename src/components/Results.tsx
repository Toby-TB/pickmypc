import { useMemo, useState } from 'react'
import type { BestPrice, BuildSpec, Catalog, NeedsProfile, Product, Recommendation } from '../types'
import { recommendProducts } from '../lib/recommender'
import { buildFromProfile } from '../lib/builder'
import { checkBuild } from '../lib/compat'
import { channelName, typeLabel } from '../lib/plan'
import { convert, formatMoney } from '../lib/currency'

type Tab = 'laptop' | 'aio' | 'desktop' | 'diy'

const TABS: { id: Tab; label: string; types?: string[] }[] = [
  { id: 'laptop', label: '笔记本', types: ['laptop'] },
  { id: 'aio', label: '一体机', types: ['aio'] },
  { id: 'desktop', label: '台式整机 & 迷你主机', types: ['prebuilt', 'minipc'] },
  { id: 'diy', label: 'DIY 组装配置单' },
]

export function Results({
  profile,
  products,
  catalog,
  onSelectProduct,
  onStartBuild,
  onRestart,
  onHome,
}: {
  profile: NeedsProfile
  products: Product[]
  catalog: Catalog
  onSelectProduct: (p: Product, entry: BestPrice) => void
  onStartBuild: (b: BuildSpec) => void
  onRestart: () => void
  onHome: () => void
}) {
  const [tab, setTab] = useState<Tab>(profile.portability === 'fixed' ? 'diy' : 'laptop')

  return (
    <>
      <h1>为你筛选的方案</h1>
      <p className="sub">
        需求画像:{profile.usages.join(' + ')} / 预算 {formatMoney(convert(profile.budgetMin, 'CNY', profile.currency), profile.currency)}
        ~{formatMoney(convert(profile.budgetMax, 'CNY', profile.currency), profile.currency)} /{' '}
        {profile.portability === 'must' ? '必须便携' : profile.portability === 'sometimes' ? '偶尔移动' : '固定桌面'}
        <button className="btn-sm btn-ghost" style={{ marginLeft: 10 }} onClick={onRestart}>修改需求</button>
        <button className="btn-sm btn-ghost" style={{ marginLeft: 6 }} onClick={onHome}>回首页</button>
      </p>

      <div className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={`tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab !== 'diy' && (
        <ProductList
          profile={profile}
          products={products.filter((p) => TABS.find((t) => t.id === tab)?.types?.includes(p.type))}
          onSelectProduct={onSelectProduct}
        />
      )}

      {tab === 'diy' && <DiyPanel profile={profile} catalog={catalog} onStartBuild={onStartBuild} />}
    </>
  )
}

function ProductList({
  profile,
  products,
  onSelectProduct,
}: {
  profile: NeedsProfile
  products: Product[]
  onSelectProduct: (p: Product, e: BestPrice) => void
}) {
  const recs = useMemo(() => recommendProducts(profile, products, 6), [profile, products])
  if (recs.length === 0) {
    return <div className="notice">该类别下暂无符合需求的候选(可能被“必须便携”或品牌回避过滤),试试其它标签页。</div>
  }
  return (
    <>
      {recs.map((r) => <ProductCard key={r.product.id} rec={r} profile={profile} onSelect={onSelectProduct} />)}
    </>
  )
}

function ProductCard({
  rec,
  profile,
  onSelect,
}: {
  rec: Recommendation
  profile: NeedsProfile
  onSelect: (p: Product, e: BestPrice) => void
}) {
  const p = rec.product
  const regional = p.prices.filter((e) => e.region === (profile.currency === 'HKD' ? 'HK' : 'CN'))
  const entries = regional.length > 0 ? regional : p.prices
  const sorted = [...entries].sort(
    (a, b) => convert(a.price, a.currency, 'CNY') - convert(b.price, b.currency, 'CNY'),
  )
  const [chosen, setChosen] = useState(() => sorted[0])
  const chosenDisplay = formatMoney(convert(chosen.price, chosen.currency, profile.currency), profile.currency)

  return (
    <div className="card clickable">
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <strong style={{ fontSize: 16.5 }}>{p.brand} {p.model}</strong>
          <span className="chip-tag" style={{ marginLeft: 8 }}>{typeLabel(p.type)}</span>
          {rec.relaxed && <span className="badge subsidy" style={{ marginLeft: 6 }}>预算放宽推荐</span>}
        </div>
        <div style={{ fontWeight: 800, color: 'var(--accent-2)', whiteSpace: 'nowrap' }}>{chosenDisplay}</div>
      </div>

      <div className="spec-chips">
        <span className="chip-tag">CPU {p.cpu.name}</span>
        <span className={`chip-tag ${!p.gpu.integrated ? 'good' : ''}`}>{p.gpu.name}{p.gpu.vram > 0 ? ` ${p.gpu.vram}GB` : ''}</span>
        <span className="chip-tag">{p.ramGB}GB 内存</span>
        <span className="chip-tag">{p.storageGB >= 1024 ? p.storageGB / 1024 + 'TB' : p.storageGB + 'GB'} SSD</span>
        {p.screen && <span className="chip-tag">{p.screen.size}" {p.screen.resolution} {p.screen.refreshHz}Hz {p.screen.panelType}</span>}
        {p.weightKg && <span className="chip-tag">{p.weightKg}kg</span>}
        {p.batteryWh && <span className="chip-tag">{p.batteryWh}Wh</span>}
      </div>

      {rec.reasons.length > 0 && (
        <ul className="reasons">
          {rec.reasons.map((r, i) => <li key={i}>{r}</li>)}
        </ul>
      )}

      <label className="field-label">购买渠道({profile.currency} 计价 · 价格快照 {chosen.updatedAt})</label>
      {sorted.map((e) => (
        <div
          key={`${e.channel}-${e.price}`}
          className={`price-row ${chosen === e ? 'selected' : ''}`}
          onClick={() => setChosen(e)}
        >
          <input type="radio" checked={chosen === e} readOnly />
          <span className="ch">{channelName(e.channel)}</span>
          <span className={`badge ${e.priceType}`}>{e.priceType === 'daily' ? '日常价' : e.priceType === 'promo' ? '促销价' : '补贴价'}</span>
          <span className="amt">
            {e.currency === profile.currency
              ? formatMoney(e.price, e.currency)
              : `${formatMoney(convert(e.price, e.currency, profile.currency), profile.currency)} (${formatMoney(e.price, e.currency)})`}
          </span>
        </div>
      ))}
      {sorted.length === 0 && <div className="notice">暂无该区域渠道报价</div>}

      <div style={{ marginTop: 12 }}>
        <button onClick={() => onSelect(p, { price: chosen.price, currency: chosen.currency, region: chosen.region, channel: chosen.channel, priceType: chosen.priceType, updatedAt: chosen.updatedAt })}>
          敲定这个方案 →{` `}{chosenDisplay}
        </button>
      </div>
    </div>
  )
}

function DiyPanel({
  profile,
  catalog,
  onStartBuild,
}: {
  profile: NeedsProfile
  catalog: Catalog
  onStartBuild: (b: BuildSpec) => void
}) {
  const result = useMemo(() => buildFromProfile(profile, catalog), [profile, catalog])
  const issues = checkBuild(result.build, catalog)
  const errors = issues.filter((i) => i.level === 'error')
  const warns = issues.filter((i) => i.level === 'warn')

  return (
    <div className="card">
      <strong style={{ fontSize: 16 }}>按你的需求自动生成的装机单({result.estimatedTotalCny.toLocaleString()} 元)</strong>
      {result.overBudget && (
        <div className="notice">
          {result.notes.join('')}
        </div>
      )}
      {!result.overBudget && result.notes.map((n, i) => <div key={i} className="notice info">{n}</div>)}
      {errors.map((i, k) => <div key={`e${k}`} className="issue err">✕ {i.message}</div>)}
      {warns.map((i, k) => <div key={`w${k}`} className="issue warn">⚠ {i.message}</div>)}
      {errors.length === 0 && (
        <ul className="reasons">
          <li>兼容性校验通过:插槽 / 内存代数 / 电源功率 / 散热与机箱尺寸均匹配</li>
          <li>整机预算占用约 {Math.round((result.estimatedTotalCny / profile.budgetMax) * 100)}%</li>
        </ul>
      )}
      <div style={{ marginTop: 14, display: 'flex', gap: 10 }}>
        <button disabled={errors.length > 0} onClick={() => onStartBuild(result.build)}>进入配置单微调</button>
        <span className="opt-desc" style={{ alignSelf: 'center' }}>可替换每个配件并实时重新校验兼容性</span>
      </div>
    </div>
  )
}
