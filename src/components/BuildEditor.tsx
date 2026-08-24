import { useMemo, useState } from 'react'
import type { BuildSpec, Catalog, Component, NeedsProfile } from '../types'
import { checkBuild } from '../lib/compat'
import { estimatePsuW } from '../lib/psu'
import { findInCatalog, componentLabel, detailOf, itemsFromBuild, channelName } from '../lib/plan'
import { convert, formatMoney } from '../lib/currency'

type CatKey = keyof Catalog

const ROWS: { cat: CatKey; label: string }[] = [
  { cat: 'cpus', label: 'CPU' },
  { cat: 'motherboards', label: '主板' },
  { cat: 'rams', label: '内存' },
  { cat: 'gpus', label: '显卡(可选核显)' },
  { cat: 'ssds', label: '固态硬盘' },
  { cat: 'psus', label: '电源' },
  { cat: 'coolers', label: '散热器' },
  { cat: 'cases', label: '机箱' },
  { cat: 'fans', label: '机箱风扇' },
]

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
  const psuEst = estimatePsuW(cpu?.maxWatts ?? 65, gpu ? { watts: gpu.gpuWatts ?? 0, recommendedPsuW: gpu.recommendedPsuW } : null)

  return (
    <>
      <h1>DIY 配置单微调</h1>
      <p className="sub">
        替换任意配件后兼容性即时重校验。预算:{formatMoney(convert(profile.budgetMax, 'CNY', profile.currency), profile.currency)}
        <button className="btn-sm btn-ghost" style={{ marginLeft: 10 }} onClick={onBack}>← 返回推荐</button>
      </p>

      <div className="card">
        <table className="build-table">
          <thead>
            <tr><th style={{ width: 90 }}>部件</th><th>选择配件</th><th style={{ width: 260 }}>规格 / 渠道价</th></tr>
          </thead>
          <tbody>
            {ROWS.map(({ cat, label }) => {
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
                  <td>{label}</td>
                  <td>
                    <select
                      className="part-select"
                      value={currentId ?? ''}
                      onChange={(e) => setBuild((b) => setPart(b, cat, e.target.value || null))}
                    >
                      {cat === 'gpus' && (
                        <option value="">不装独显(需 CPU 核显)</option>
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
        <strong>兼容性校验</strong>
        {issues.length === 0 && <ul className="reasons"><li>全部通过 ✓</li></ul>}
        {errors.map((i, k) => <div key={`e${k}`} className="issue err">✕ [{i.part}] {i.message}</div>)}
        {warns.map((i, k) => <div key={`w${k}`} className="issue warn">⚠ [{i.part}] {i.message}</div>)}
        <div className="issue" style={{ color: 'var(--muted)' }}>
          电源需求估算:整机 ≥{Math.ceil(psuEst.required)}W,建议档位 {psuEst.recommended}W
        </div>
      </div>

      <div className="total-bar">
        <div className="total-amounts">
          配置单合计 ≈ ¥{Math.round(total).toLocaleString()}
          <small>≈ HK${Math.round(convert(total, 'CNY', 'HKD')).toLocaleString()}</small>
        </div>
        <button disabled={errors.length > 0} onClick={() => onConfirm(itemsFromBuild(build, catalog))}>
          兼容性通过{errors.length > 0 ? ',无法敲定' : ',敲定购买方案 →'}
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
