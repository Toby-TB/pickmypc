import { useMemo, useState } from 'react'
import type { BuildSpec, Catalog, Component, NeedsProfile } from '../types'
import { checkBuild } from '../lib/compat'
import { estimatePsuW } from '../lib/psu'
import { findInCatalog, componentLabel, detailOf, itemsFromBuild, channelName } from '../lib/plan'
import { convert, formatMoney } from '../lib/currency'
import { useI18n } from '../i18n'

type CatKey = keyof Catalog

const ROWS: { cat: CatKey; icon: string }[] = [
  { cat: 'cpus', icon: '🧠' },
  { cat: 'motherboards', icon: '🔌' },
  { cat: 'rams', icon: '📏' },
  { cat: 'gpus', icon: '🎮' },
  { cat: 'ssds', icon: '💾' },
  { cat: 'psus', icon: '⚡' },
  { cat: 'coolers', icon: '❄️' },
  { cat: 'cases', icon: '🗄️' },
  { cat: 'fans', icon: '🌀' },
]

const ROW_LABELS: Record<CatKey, string> = {
  cpus: 'CPU',
  motherboards: '主板',
  rams: '内存',
  gpus: '显卡(可选核显)',
  ssds: '固态硬盘',
  psus: '电源',
  coolers: '散热器',
  cases: '机箱',
  fans: '机箱风扇',
}

export function BuildEditor({
  profile,
  initialBuild,
  catalog,
  onBack,
  onConfirm,
}: {
  profile: NeedsProfile
  initialBuild: BuildSpec | null
  catalog: Catalog
  onBack: () => void
  onConfirm: (items: ReturnType<typeof itemsFromBuild>) => void
}) {
  const { tr, lang } = useI18n()
  const [build, setBuild] = useState<BuildSpec>(
    () => initialBuild ?? buildFallback(profile, catalog),
  )
  const issues = checkBuild(build, catalog)
  const errors = issues.filter((i) => i.level === 'error')
  const warns = issues.filter((i) => i.level === 'warn')

  const total = useMemo(() => {
    let sum = 0
    for (const id of [build.cpuId, build.motherboardId, build.ramId, build.gpuId, build.ssdId, build.psuId, build.coolerId, build.caseId, ...build.fanIds]) {
      const c = findInCatalog(catalog, id)
      if (!c) continue
      sum += itemLowCny(c)
    }
    return sum
  }, [build, catalog])

  const cpu = findInCatalog(catalog, build.cpuId)
  const gpu = findInCatalog(catalog, build.gpuId)
  const psuComp = findInCatalog(catalog, build.psuId)
  const psuEst = estimatePsuW(cpu?.maxWatts ?? 65, gpu ? { watts: gpu.gpuWatts ?? 0, recommendedPsuW: gpu.recommendedPsuW } : null)
  const psuW = psuComp?.wattage ?? 0
  const loadPct = Math.min(100, Math.round((psuEst.required / Math.max(psuW, 1)) * 100))
  const budgetPct = Math.min(100, Math.round((total / profile.budgetMax) * 100))

  return (
    <>
      <h1>{tr('DIY 配置单微调')}</h1>
      <p className="sub">
        {tr('替换任意配件后兼容性即时重校验')}。{tr('预算')}:{formatMoney(convert(profile.budgetMax, 'CNY', profile.currency), profile.currency)}
        <button className="btn-sm btn-ghost" style={{ marginLeft: 10 }} onClick={onBack}>← {tr('返回推荐')}</button>
      </p>

      <div className="card">
        <table className="build-table">
          <thead>
            <tr>
              <th style={{ width: 110 }}>{tr('部件')}</th>
              <th>{tr('选择配件')}</th>
              <th style={{ width: 280 }}>{tr('规格 / 渠道价')}</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(({ cat, icon }) => {
              const currentId =
                cat === 'cpus' ? build.cpuId :
                cat === 'motherboards' ? build.motherboardId :
                cat === 'rams' ? build.ramId :
                cat === 'gpus' ? build.gpuId :
                cat === 'ssds' ? build.ssdId :
                cat === 'psus' ? build.psuId :
                cat === 'coolers' ? build.coolerId :
                cat === 'cases' ? build.caseId :
                build.fanIds[0] ?? null
              const list = catalog[cat]
              const cur = findInCatalog(catalog, currentId)
              return (
                <tr key={cat}>
                  <td><span className="row-icon">{icon}</span> {tr(ROW_LABELS[cat])}</td>
                  <td>
                    <select
                      className="part-select"
                      value={currentId ?? ''}
                      onChange={(e) => setBuild((b) => setPart(b, cat, e.target.value || null))}
                    >
                      {cat === 'gpus' && (
                        <option value="">{tr('不装独显(需 CPU 核显)')}</option>
                      )}
                      {list.map((item) => (
                        <option key={item.id} value={item.id}>
                          {componentLabel(item)}{` — ¥${Math.round(itemLowCny(item))}`}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td style={{ color: 'var(--muted)', fontSize: 13 }}>
                    {cur ? `${detailOf(cur)} · ${channelName(bestChannelId(cur))} ¥${Math.round(itemLowCny(cur))}` : '—'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="card">
        <div className="meter-block">
          <div className="meter-head">
            <strong>{tr('电源负载仪表')}</strong>
            <span className="opt-desc">
              {tr('需求')} ≥{Math.ceil(psuEst.required)}W / {lang === 'zh-Hant' ? tr('装机') : ''}{psuW}W · {psuEst.recommended}W {tr('建议档')}
            </span>
          </div>
          <div className={`meter ${loadPct > 90 ? 'bad' : loadPct > 75 ? 'warn' : 'ok'}`}>
            <div style={{ width: `${loadPct}%` }} />
            <span>{loadPct}%</span>
          </div>
        </div>

        <div className="meter-block">
          <div className="meter-head">
            <strong>{tr('预算占用')}</strong>
            <span className="opt-desc">¥{Math.round(total).toLocaleString()} / ¥{profile.budgetMax.toLocaleString()}</span>
          </div>
          <div className={`budget-meter ${budgetPct > 105 ? 'bad' : budgetPct > 95 ? 'warn' : 'ok'}`}>
            <div style={{ width: `${Math.min(100, budgetPct)}%` }} />
            <span>{budgetPct}%</span>
          </div>
        </div>
      </div>

      <div className="card">
        <strong>{tr('兼容性校验')}</strong>{' '}
        <span className={`chip-tag ${errors.length ? 'err-chip' : 'good'}`}>{errors.length} ✕</span>{' '}
        <span className={`chip-tag ${warns.length ? 'warn-chip' : ''}`}>{warns.length} ⚠</span>
        {issues.length === 0 && <ul className="reasons"><li>{tr('全部通过 ✓')}</li></ul>}
        {errors.map((i, k) => <div key={`e${k}`} className="issue err">✕ [{tr(i.part)}] {tr(i.message)}</div>)}
        {warns.map((i, k) => <div key={`w${k}`} className="issue warn">⚠ [{tr(i.part)}] {tr(i.message)}</div>)}
      </div>

      <div className="total-bar">
        <div className="total-amounts">
          {tr('配置单合计')} ≈ ¥{Math.round(total).toLocaleString()}
          <small>≈ HK${Math.round(convert(total, 'CNY', 'HKD')).toLocaleString()}</small>
        </div>
        <button disabled={errors.length > 0} onClick={() => onConfirm(itemsFromBuild(build, catalog))}>
          {errors.length > 0 ? `${tr('兼容性冲突未清零,无法敲定')}` : `${tr('敲定购买方案')} →`}
        </button>
      </div>
    </>
  )
}

function itemLowCny(c: Component): number {
  const cn = c.prices.filter((e) => e.region === 'CN')
  return Math.min(...(cn.length > 0 ? cn : c.prices).map((e) => convert(e.price, e.currency, 'CNY')))
}

function bestChannelId(c: Component): string {
  const cn = c.prices.filter((e) => e.region === 'CN')
  return [...(cn.length > 0 ? cn : c.prices)].sort(
    (a, b) => convert(a.price, a.currency, 'CNY') - convert(b.price, b.currency, 'CNY'),
  )[0].channel
}

function setPart(b: BuildSpec, cat: CatKey, id: string | null): BuildSpec {
  if (cat === 'gpus') return { ...b, gpuId: id }
  const v = id ?? ''
  if (!v) return b
  switch (cat) {
    case 'cpus': return { ...b, cpuId: v }
    case 'motherboards': return { ...b, motherboardId: v }
    case 'rams': return { ...b, ramId: v }
    case 'ssds': return { ...b, ssdId: v }
    case 'psus': return { ...b, psuId: v }
    case 'coolers': return { ...b, coolerId: v }
    case 'cases': return { ...b, caseId: v }
    case 'fans': return { ...b, fanIds: [v] }
    default: return b
  }
}

function buildFallback(_profile: NeedsProfile, _catalog: Catalog): BuildSpec {
  throw new Error('no build provided')
}
