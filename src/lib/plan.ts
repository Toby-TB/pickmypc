import type { BestPrice, BuildSpec, Catalog, Component, Plan, PlanItem, Product } from '../types'
import { convert } from './currency'
import { bestPrice } from './pricing'
import channelData from '../data/channels.json'
import { getLang, toHant } from '../i18n'

const CH_MAP: Record<string, string> = Object.fromEntries(
  (channelData.channels as { id: string; name: string }[]).map((c) => [c.id, c.name]),
)

function tr(s: string): string {
  return getLang() === 'zh-Hant' ? toHant(s) : s
}

export function channelName(id: string): string {
  return tr(CH_MAP[id] ?? id)
}

export function typeLabel(t: string): string {
  const map: Record<string, string> = { laptop: '笔记本', aio: '一体机', prebuilt: '台式整机', minipc: '迷你主机' }
  return tr(map[t] ?? t)
}

export function findInCatalog(catalog: Catalog, id: string | null): Component | undefined {
  if (!id) return undefined
  for (const list of Object.values(catalog)) {
    const hit = (list as Component[]).find((x) => x.id === id)
    if (hit) return hit
  }
  return undefined
}

export function componentLabel(c: Component): string {
  return `${c.brand} ${c.model}`
}

export function detailOf(c: Component): string {
  switch (c.category) {
    case 'cpu':
      return tr(`${c.cores}核${c.threads ?? c.cores}线程 / ${c.socket} / 峰值${c.maxWatts}W`)
    case 'gpu':
      return tr(`${c.vramGB}GB 显存 / ${c.gpuWatts}W`)
    case 'motherboard':
      return `${tr(c.chipset ?? '')} / ${c.formFactor} / DDR${c.ddrGen}`
    case 'ram':
      return `DDR${c.ddrGen}-${c.speedMTs} ×${c.modules}`
    case 'ssd':
      return `${((c.capacityGB ?? 0) / 1024).toFixed(1).replace(/\.0$/, '')}TB NVMe PCIe4.0`
    case 'psu':
      return `${c.wattage}W${c.psuRating ? ` / ${tr(c.psuRating)}全模组` : ''}`
    case 'cooler':
      return c.radiatorMm ? tr(`${c.coolerType ?? ''}(解热${c.tdpCapacity}W)`) : tr(`风冷 解热${c.tdpCapacity}W`)
    case 'case':
      return `${(c.supportedFormFactors ?? []).join('/')} / ${tr('显卡限长')}${c.gpuMaxLengthMm}mm`
    case 'fan':
      return tr(`${c.packSize}颗装`) + (c.argb ? ' ARGB' : '')
    default:
      return ''
  }
}

export function planItemFromProduct(p: Product, entry: BestPrice): PlanItem {
  return {
    name: `${p.brand} ${p.model}`,
    detail: `${p.cpu.name} / ${p.gpu.name} / ${p.ramGB}GB 内存 / ${p.storageGB >= 1024 ? p.storageGB / 1024 + 'TB' : p.storageGB + 'GB'} SSD`,
    category: typeLabel(p.type),
    channel: entry.channel,
    region: entry.region,
    priceNative: entry.price,
    currency: entry.currency,
    qty: 1,
    updatedAt: entry.updatedAt,
  }
}

export function itemsFromBuild(build: BuildSpec, catalog: Catalog): PlanItem[] {
  const rows: { cat: string; id: string | null }[] = [
    { cat: 'CPU', id: build.cpuId },
    { cat: '主板', id: build.motherboardId },
    { cat: '内存', id: build.ramId },
    { cat: '显卡', id: build.gpuId },
    { cat: '固态硬盘', id: build.ssdId },
    { cat: '电源', id: build.psuId },
    { cat: '散热器', id: build.coolerId },
    { cat: '机箱', id: build.caseId },
    ...build.fanIds.map((f) => ({ cat: '机箱风扇', id: f })),
  ]
  const items: PlanItem[] = []
  for (const r of rows) {
    const c = findInCatalog(catalog, r.id)
    if (!c) continue
    const bp = bestPrice(c.prices.filter((e) => e.region === 'CN'))
    if (!bp) continue
    items.push({
      name: componentLabel(c),
      detail: detailOf(c),
      category: r.cat,
      channel: bp.channel,
      region: bp.region,
      priceNative: bp.price,
      currency: bp.currency,
      qty: 1,
      updatedAt: bp.updatedAt,
    })
  }
  return items
}

export function planTotals(items: PlanItem[]): { cny: number; hkd: number } {
  let cny = 0
  for (const i of items) cny += convert(i.priceNative * i.qty, i.currency, 'CNY')
  return { cny, hkd: convert(cny, 'CNY', 'HKD') }
}

export function makePlan(title: string, items: PlanItem[], profileSummary: string): Plan {
  return { title, items, createdAt: new Date().toISOString(), profileSummary }
}

export function planToText(plan: Plan): string {
  const lines: string[] = []
  lines.push(tr(`【选机宝 · 购买方案】${plan.title}`))
  lines.push(`${tr('需求')}:${plan.profileSummary}`)
  lines.push(`${tr('时间')}:${plan.createdAt.slice(0, 10)}`)
  lines.push('')
  for (const i of plan.items) {
    lines.push(
      `· [${tr(i.category)}] ${i.name} — ${Math.round(convert(i.priceNative, i.currency, 'CNY'))} ${tr('元')}(${tr('渠道')}:${channelName(i.channel)}${i.updatedAt ? `,${tr('快照')} ${i.updatedAt}` : ''})`,
    )
  }
  const t = planTotals(plan.items)
  lines.push('')
  lines.push(`${tr('合计')}:${tr('约')} ¥${Math.round(t.cny)} / HK$${Math.round(t.hkd)}`)
  lines.push(tr('注:价格为调研快照参考价,下单前请以渠道页面实时价为准。'))
  return lines.join('\n')
}
