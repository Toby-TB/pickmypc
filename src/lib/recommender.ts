import type { BestPrice, NeedsProfile, Product, Recommendation, Usage } from '../types'
import { convert } from './currency'
import { bestPrice, lowestCny } from './pricing'

interface UsageSpec {
  weights: { cpu: number; gpu: number; ram: number; storage: number; screen: number; portability: number }
  hard?: (p: Product) => boolean
  boost?: Partial<Record<'cpu' | 'gpu' | 'ram' | 'screen', (p: Product) => string | null>>
}

const USAGE: Record<string, UsageSpec> = {
  office: {
    weights: { cpu: 0.25, gpu: 0.05, ram: 0.2, storage: 0.15, screen: 0.1, portability: 0.25 },
    boost: {
      ram: (p) => (p.ramGB >= 16 ? '16GB 内存多任务不卡顿' : null),
    },
  },
  study: {
    weights: { cpu: 0.2, gpu: 0.05, ram: 0.15, storage: 0.15, screen: 0.15, portability: 0.3 },
  },
  'home-theater': {
    weights: { cpu: 0.15, gpu: 0.1, ram: 0.1, storage: 0.2, screen: 0.35, portability: 0.1 },
    boost: { screen: (p) => (p.screen && p.screen.size >= 24 ? '大屏影音体验佳' : p.screen ? '高分辨率屏观影舒适' : null) },
  },
  esports: {
    weights: { cpu: 0.2, gpu: 0.3, ram: 0.15, storage: 0.1, screen: 0.2, portability: 0.05 },
    hard: (p) => p.gpu.integrated || p.gpu.tier >= 4,
    boost: {
      screen: (p) => (p.screen && p.screen.refreshHz >= 144 ? `${p.screen.refreshHz}Hz 高刷电竞体验` : null),
    },
  },
  'aaa-gaming': {
    weights: { cpu: 0.15, gpu: 0.4, ram: 0.1, storage: 0.05, screen: 0.25, portability: 0.05 },
    hard: (p) => p.gpu.tier >= 6 || (p.type !== 'laptop' && p.gpu.tier >= 5),
    boost: {
      gpu: (p) => (!p.gpu.integrated && p.gpu.vram >= 8 ? `${p.gpu.name} ${p.gpu.vram}GB 独显流畅3A大作` : null),
      screen: (p) => (p.screen && p.screen.refreshHz >= 165 ? `${p.screen.refreshHz}Hz 高刷屏` : null),
    },
  },
  creation: {
    weights: { cpu: 0.3, gpu: 0.2, ram: 0.2, storage: 0.15, screen: 0.1, portability: 0.05 },
    hard: (p) => p.cpu.tier >= 7,
    boost: {
      cpu: (p) => (p.cpu.cores >= 10 ? `${p.cpu.cores} 核高性能 CPU,剪辑导出更快` : null),
      ram: (p) => (p.ramGB >= 32 ? '32GB 内存适合视频剪辑/虚拟机' : null),
    },
  },
  dev: {
    weights: { cpu: 0.25, gpu: 0.05, ram: 0.3, storage: 0.15, screen: 0.1, portability: 0.15 },
    hard: (p) => p.cpu.tier >= 4,
    boost: { ram: (p) => (p.ramGB >= 32 ? '32GB 大内存适合编译/容器/虚拟机' : null) },
  },
  ai: {
    weights: { cpu: 0.1, gpu: 0.45, ram: 0.25, storage: 0.1, screen: 0, portability: 0.1 },
    hard: (p) => p.gpu.vram >= 12 || p.ramGB >= 32,
    boost: {
      gpu: (p) => (p.gpu.vram >= 12 ? `${p.gpu.name} ${p.gpu.vram}GB 显存可跑本地 AI 模型` : null),
      ram: (p) => (p.ramGB >= 32 ? '大内存支持本地大模型推理' : null),
    },
  },
}

function specScore(p: Product, usage: UsageSpec): number {
  const w = usage.weights
  const cpuS = Math.min(10, p.cpu.tier * 1.1)
  const gpuS = p.gpu.integrated ? Math.min(6, p.gpu.tier * 1.2) : Math.min(10, p.gpu.tier * 1.35)
  const ramS = Math.min(10, (p.ramGB / 32) * 8 + (p.ramGB >= 16 ? 2 : 0))
  const stoS = Math.min(10, (p.storageGB / 1024) * 7 + 1)
  const scrS = p.screen
    ? Math.min(10, p.screen.refreshHz / 24 + (p.screen.panelType === 'OLED' ? 3 : 1) + p.screen.size / 8)
    : 4
  const portS =
    p.type === 'laptop' ? 10 - (p.weightKg ?? 1.5) * 2.5 + ((p.batteryWh ?? 50) >= 70 ? 1 : 0) : 3

  return (
    cpuS * w.cpu +
    gpuS * w.gpu +
    ramS * w.ram +
    stoS * w.storage +
    scrS * w.screen +
    portS * w.portability
  )
}

function budgetFit(priceCny: number, profile: NeedsProfile): number {
  const center = (profile.budgetMin + profile.budgetMax) / 2
  const half = Math.max(1, (profile.budgetMax - profile.budgetMin) / 2)
  const dist = Math.abs(priceCny - center) / half
  return Math.max(0, 10 - dist * 7)
}

export function recommendProducts(
  profile: NeedsProfile,
  products: Product[],
  topN = 4,
): Recommendation[] {
  const prefRegion = profile.currency === 'HKD' ? 'HK' : 'CN'
  const pickDisplayPrice = (product: Product): BestPrice | null => {
    const regional = product.prices.filter((e) => e.region === prefRegion)
    const bp = bestPrice(regional.length > 0 ? regional : product.prices)
    if (!bp) return null
    if (bp.currency === profile.currency) return bp
    return { ...bp, currency: profile.currency, price: convert(bp.price, bp.currency, profile.currency) }
  }

  const usages: Usage[] = profile.usages.length > 0 ? profile.usages : ['office']
  const specs = usages.map((u) => USAGE[u] ?? USAGE.office)

  const passesAnyHard = (p: Product): boolean =>
    specs.every((s) => !s.hard) || specs.some((s) => s.hard && s.hard(p))

  const mergedScore = (p: Product): number => {
    let total = 0
    let weights = 0
    specs.forEach((s, i) => {
      const w = i === 0 ? 2 : 1
      total += specScore(p, s) * w
      weights += w
    })
    return total / weights
  }

  const mergedReasons = (p: Product): string[] => {
    const reasons: string[] = []
    for (const s of specs) {
      for (const fn of [s.boost?.gpu, s.boost?.cpu, s.boost?.ram, s.boost?.screen]) {
        const r = fn?.(p)
        if (r && !reasons.includes(r)) reasons.push(r)
      }
    }
    if (
      p.screen &&
      p.screen.refreshHz >= 120 &&
      !usages.includes('aaa-gaming') &&
      !reasons.some((x) => x.includes('Hz'))
    )
      reasons.push(`${p.screen.refreshHz}Hz 高刷屏`)
    if (!p.gpu.integrated && p.gpu.vram >= 8 && !reasons.some((x) => x.includes('独显')))
      reasons.push(`${p.gpu.name} 独立显卡`)
    return reasons
  }

  const run = (relaxedFactor: number | null): Recommendation[] => {
    const maxB =
      relaxedFactor === null ? Infinity : profile.budgetMax * relaxedFactor
    const minB = relaxedFactor === null ? 0 : profile.budgetMin * (relaxedFactor > 1 ? 0.7 : 1)

    const candidates = products.filter((p) => {
      if (!passesAnyHard(p)) return false
      if (profile.brandsAvoid?.includes(p.brand)) return false
      if (profile.portability === 'must' && p.type !== 'laptop') return false
      const priceCny = lowestCny(p.prices)
      if (priceCny === null) return false
      return priceCny <= maxB && priceCny >= minB
    })

    const scored = candidates.map((product) => {
      let score = mergedScore(product)
      const priceCny = lowestCny(product.prices) ?? 0
      score += budgetFit(priceCny, profile)

      if (profile.portability === 'fixed') score += product.type === 'laptop' ? -1.5 : 1.5
      else if (profile.portability === 'sometimes') score += product.type === 'laptop' ? 0.8 : -0.4
      if (profile.brandPref?.includes(product.brand)) score += 0.6
      if (profile.upgradeIntent && (product.type === 'prebuilt' || product.type === 'minipc') === false)
        score += product.type === 'laptop' ? -0.3 : 0.3

      const reasons = mergedReasons(product)
      const displayPrice = pickDisplayPrice(product)

      return { product, score, reasons, bestPrice: displayPrice, relaxed: relaxedFactor === null || relaxedFactor > 1 } satisfies Recommendation
    })

    scored.sort((a, b) => b.score - a.score)
    return scored.slice(0, topN)
  }

  const strict = run(1).map((r) => ({ ...r, relaxed: false }))
  if (strict.length > 0) return strict
  const widened = run(1.18)
  if (widened.length > 0) return widened
  return run(null)
}
