import { useMemo, useState } from 'react'
import type { BestPrice, BuildSpec, Catalog, NeedsProfile, Product, Recommendation } from '../types'
import { recommendProducts } from '../lib/recommender'
import { buildFromProfile } from '../lib/builder'
import { checkBuild } from '../lib/compat'
import { channelName, typeLabel } from '../lib/plan'
import { convert, formatMoney } from '../lib/currency'
import { useI18n } from '../i18n'

type Tab = 'laptop' | 'aio' | 'desktop' | 'diy'
type Sort = 'score' | 'priceAsc' | 'priceDesc'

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
  const { tr } = useI18n()
  const [tab, setTab] = useState<Tab>(profile.portability === 'fixed' ? 'diy' : 'laptop')

  const TABS: { id: Tab; label: string; types?: string[] }[] = [
    { id: 'laptop', label: tr('笔记本'), types: ['laptop'] },
    { id: 'aio', label: tr('一体机'), types: ['aio'] },
    { id: 'desktop', label: tr('台式整机 & 迷你主机'), types: ['prebuilt', 'minipc'] },
    { id: 'diy', label: tr('DIY 组装配置单') },
  ]

  return (
    <>
      <h1>{tr('为你筛选的方案')}</h1>
      <p className="sub">
        {tr('需求画像')}:{profile.usages.map((u) => tr(u)).join(' + ')} / {tr('预算')}{' '}
        {formatMoney(convert(profile.budgetMin, 'CNY', profile.currency), profile.currency)}
        ~{formatMoney(convert(profile.budgetMax, 'CNY', profile.currency), profile.currency)} /{' '}
        {profile.portability === 'must' ? tr('必须便携') : profile.portability === 'sometimes' ? tr('偶尔移动') : tr('固定桌面')}
        <button className="btn-sm btn-ghost" style={{ marginLeft: 10 }} onClick={onRestart}>{tr('修改需求')}</button>
        <button className="btn-sm btn-ghost" style={{ marginLeft: 6 }} onClick={onHome}>{tr('回首页')}</button>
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
  const { tr } = useI18n()
  const [sort, setSort] = useState<Sort>('score')
  const recs = useMemo(() => recommendProducts(profile, products, 8), [profile, products])

  const sorted = useMemo(() => {
    const arr = [...recs]
    if (sort === 'priceAsc' || sort === 'priceDesc') {
      arr.sort((a, b) => {
        const pa = convert(a.bestPrice?.price ?? Infinity, a.bestPrice?.currency ?? 'CNY', 'CNY')
        const pb = convert(b.bestPrice?.price ?? Infinity, b.bestPrice?.currency ?? 'CNY', 'CNY')
        return sort === 'priceAsc' ? pa - pb : pb - pa
      })
    }
    return arr
  }, [recs, sort])

  if (recs.length === 0) {
    return <div className="notice">{tr('该类别下暂无符合需求的候选(可能被“必须便携”或品牌回避过滤),试试其它标签页。')}</div>
  }

  const scores = sorted.map((r) => r.score)
  const lo = Math.min(...scores)
  const hi = Math.max(...scores)

  return (
    <>
      <div className="sort-row">
        <label htmlFor="sortsel" style={{ color: 'var(--muted)', fontSize: 13 }}>{tr('排序')}:</label>
        <select id="sortsel" className="part-select sort-select" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
          <option value="score">{tr('按推荐度')}</option>
          <option value="priceAsc">{tr('价格从低到高')}</option>
          <option value="priceDesc">{tr('价格从高到低')}</option>
        </select>
      </div>
      {sorted.map((r, i) => (
        <ProductCard
          key={r.product.id}
          rec={r}
          rank={sort === 'score' ? i : undefined}
          matchPct={
            hi > lo ? Math.round(45 + ((r.score - lo) / (hi - lo)) * 55) : 100
          }
          profile={profile}
          onSelect={onSelectProduct}
        />
      ))}
    </>
  )
}

function ProductCard({
  rec,
  rank,
  matchPct,
  profile,
  onSelect,
}: {
  rec: Recommendation
  rank?: number
  matchPct: number
  profile: NeedsProfile
  onSelect: (p: Product, e: BestPrice) => void
}) {
  const { tr } = useI18n()
  const p = rec.product
  const regional = p.prices.filter((e) => e.region === (profile.currency === 'HKD' ? 'HK' : 'CN'))
  const entries = regional.length > 0 ? regional : p.prices
  const sorted = [...entries].sort(
    (a, b) => convert(a.price, a.currency, 'CNY') - convert(b.price, b.currency, 'CNY'),
  )
  const [chosen, setChosen] = useState(() => sorted[0])
  if (!chosen) return null
  const chosenDisplay = formatMoney(convert(chosen.price, chosen.currency, profile.currency), profile.currency)

  return (
    <div className="card clickable product-card fade-up">
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div>
          {rank !== undefined && rank < 3 && <span className={`rank-badge rank-${rank + 1}`}>#{rank + 1}</span>}
          <strong style={{ fontSize: 16.5 }}>{p.brand} {p.model}</strong>
          <span className="chip-tag" style={{ marginLeft: 8 }}>{typeLabel(p.type)}</span>
          {rec.relaxed && <span className="badge subsidy" style={{ marginLeft: 6 }}>{tr('预算放宽推荐')}</span>}
        </div>
        <div style={{ fontWeight: 800, color: 'var(--accent-2)', whiteSpace: 'nowrap' }}>{chosenDisplay}</div>
      </div>

      <div className="match-row">
        <span className="opt-desc">{tr('匹配度')}</span>
        <div className="match-bar"><div style={{ width: `${matchPct}%` }} /></div>
        <span className="match-pct">{matchPct}%</span>
      </div>

      <div className="spec-chips">
        <span className="chip-tag">CPU {p.cpu.name}</span>
        <span className={`chip-tag ${!p.gpu.integrated ? 'good' : ''}`}>{p.gpu.name}{p.gpu.vram > 0 ? ` ${p.gpu.vram}GB` : ''}</span>
        <span className="chip-tag">{p.ramGB}GB {tr('内存')}</span>
        <span className="chip-tag">{p.storageGB >= 1024 ? p.storageGB / 1024 + 'TB' : p.storageGB + 'GB'} SSD</span>
        {p.screen && <span className="chip-tag">{p.screen.size}" {p.screen.resolution} {p.screen.refreshHz}Hz {p.screen.panelType}</span>}
        {p.weightKg && <span className="chip-tag">{p.weightKg}kg</span>}
        {p.batteryWh && <span className="chip-tag">{p.batteryWh}Wh</span>}
      </div>

      {rec.reasons.length > 0 && (
        <ul className="reasons">
          {rec.reasons.map((r, i) => <li key={i}>{tr(r)}</li>)}
        </ul>
      )}

      <label className="field-label">
        {tr('购买渠道')}({profile.currency} · {tr('价格快照')} {chosen.updatedAt})
      </label>
      {sorted.map((e) => (
        <div
          key={`${e.channel}-${e.price}`}
          className={`price-row ${chosen === e ? 'selected' : ''}`}
          onClick={() => setChosen(e)}
        >
          <input type="radio" checked={chosen === e} readOnly />
          <span className="ch">
            {channelName(e.channel)}
            {sorted.indexOf(e) === 0 && <span className="tag-best">{tr('最低价')}</span>}
          </span>
          <span className={`badge ${e.priceType}`}>
            {e.priceType === 'daily' ? tr('日常价') : e.priceType === 'promo' ? tr('促销价') : tr('补贴价')}
          </span>
          <span className="amt">
            {e.currency === profile.currency
              ? formatMoney(e.price, e.currency)
              : `${formatMoney(convert(e.price, e.currency, profile.currency), profile.currency)} (${formatMoney(e.price, e.currency)})`}
          </span>
        </div>
      ))}

      <div style={{ marginTop: 12 }}>
        <button onClick={() => onSelect(p, { price: chosen.price, currency: chosen.currency, region: chosen.region, channel: chosen.channel, priceType: chosen.priceType, updatedAt: chosen.updatedAt })}>
          {tr('敲定这个方案')} →{` `}{chosenDisplay}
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
  const { tr } = useI18n()
  const result = useMemo(() => buildFromProfile(profile, catalog), [profile, catalog])
  const issues = checkBuild(result.build, catalog)
  const errors = issues.filter((i) => i.level === 'error')
  const warns = issues.filter((i) => i.level === 'warn')

  return (
    <div className="card fade-up">
      <strong style={{ fontSize: 16 }}>
        {tr('按你的需求自动生成的装机单')}({tr('约')} ¥{result.estimatedTotalCny.toLocaleString()})
      </strong>
      {result.overBudget && <div className="notice">{result.notes.join('')}</div>}
      {!result.overBudget && result.notes.map((n, i) => <div key={i} className="notice info">{n}</div>)}
      {errors.length + warns.length > 0 && (
        <div className="spec-chips" style={{ margin: '8px 0' }}>
          {errors.length > 0 && <span className="chip-tag err-chip">✕ {errors.length} {tr('项冲突')}</span>}
          {warns.length > 0 && <span className="chip-tag warn-chip">⚠ {warns.length} {tr('项提醒')}</span>}
        </div>
      )}
      {errors.length === 0 && (
        <ul className="reasons">
          <li>{tr('兼容性校验通过:插槽 / 内存代数 / 电源功率 / 散热与机箱尺寸均匹配')}</li>
          <li>{tr('整机预算占用约')} {Math.round((result.estimatedTotalCny / profile.budgetMax) * 100)}%</li>
        </ul>
      )}
      <div style={{ marginTop: 14, display: 'flex', gap: 10 }}>
        <button disabled={errors.length > 0} onClick={() => onStartBuild(result.build)}>
          {tr('进入配置单微调')} →
        </button>
        <span className="opt-desc" style={{ alignSelf: 'center' }}>{tr('可替换每个配件并实时重新校验兼容性')}</span>
      </div>
    </div>
  )
}
