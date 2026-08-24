import type { BuildSpec, Catalog, Component, NeedsProfile } from '../types'
import { checkBuild } from './compat'
import { estimatePsuW } from './psu'
import { lowestCny } from './pricing'

type Shares = Record<string, number>

const GPU_SHARES: Record<string, Shares> = {
  'aaa-gaming': { gpu: 0.4, cpu: 0.16, mb: 0.1, ram: 0.13, ssd: 0.07, psu: 0.05, cooler: 0.03, case: 0.04, fan: 0.01 },
  esports: { gpu: 0.36, cpu: 0.18, mb: 0.11, ram: 0.14, ssd: 0.07, psu: 0.05, cooler: 0.03, case: 0.04, fan: 0.01 },
  creation: { cpu: 0.22, gpu: 0.3, ram: 0.17, mb: 0.09, ssd: 0.08, psu: 0.05, cooler: 0.03, case: 0.04, fan: 0.01 },
  dev: { cpu: 0.26, gpu: 0.24, ram: 0.19, mb: 0.09, ssd: 0.08, psu: 0.05, cooler: 0.03, case: 0.04, fan: 0.01 },
  ai: { cpu: 0.18, gpu: 0.36, ram: 0.16, mb: 0.08, ssd: 0.07, psu: 0.06, cooler: 0.03, case: 0.04, fan: 0.01 },
}
const IGPU_SHARES: Shares = { cpu: 0.24, mb: 0.2, ram: 0.28, ssd: 0.12, psu: 0.06, cooler: 0.03, case: 0.05, fan: 0.01 }

function mergedShares(usages: string[], needsDiscreteGpu: boolean): Shares {
  if (!needsDiscreteGpu) return IGPU_SHARES
  const gpuUsages = usages.filter((u) => GPU_SHARES[u])
  const list = gpuUsages.length > 0 ? gpuUsages : ['aaa-gaming']
  const out: Shares = {}
  const keys = new Set<string>(['gpu', 'cpu', 'mb', 'ram', 'ssd', 'psu', 'cooler', 'case', 'fan'])
  for (const k of keys) {
    let sum = 0
    for (const u of list) sum += GPU_SHARES[u][k] ?? 0
    out[k] = sum / list.length
  }
  return out
}

function pickByShare(list: Component[], shareBudget: number): Component {
  const cap = shareBudget * 1.25
  const affordable = list.filter((x) => (lowestCny(x.prices) ?? Infinity) <= cap)
  if (affordable.length === 0) {
    return list.reduce((a, b) => ((lowestCny(a.prices) ?? Infinity) <= (lowestCny(b.prices) ?? Infinity) ? a : b))
  }
  return affordable.reduce((a, b) => ((lowestCny(a.prices) ?? -1) >= (lowestCny(b.prices) ?? -1) ? a : b))
}

export function buildFromProfile(
  profile: NeedsProfile,
  catalog: Catalog,
): { build: BuildSpec; estimatedTotalCny: number; overBudget: boolean; notes: string[] } {
  const notes: string[] = []
  const budget = profile.budgetMax
  const usages: string[] =
    profile.usages.length > 0 ? profile.usages : ['office']
  const needsDiscreteGpu = usages.some((u) => GPU_SHARES[u] !== undefined)

  let build = initialPick(catalog, budget, needsDiscreteGpu, usages)
  build = stabilize(build, catalog, budget, needsDiscreteGpu, notes)

  let total = buildTotal(build, catalog)
  let guard = 0
  while (total > budget * 1.1 && guard++ < 12) {
    const before = total
    const downgraded = downgradeOnce(build, catalog, needsDiscreteGpu)
    if (downgraded === build) break
    build = stabilize(downgraded, catalog, budget, needsDiscreteGpu, notes)
    total = buildTotal(build, catalog)
    if (total >= before) break
  }
  const overBudget = total > budget
  if (overBudget) {
    notes.push(`按当前市场行情(内存/显卡高价期),该预算下配置约 ¥${Math.round(total)},建议预算上调至 ¥${Math.ceil(total / 500) * 500} 或选择成品机。`)
  }

  return { build, estimatedTotalCny: Math.round(total), overBudget, notes: [...new Set(notes)] }
}

function stabilize(
  build: BuildSpec,
  catalog: Catalog,
  budget: number,
  needsDiscreteGpu: boolean,
  notes: string[],
): BuildSpec {
  for (let i = 0; i < 10; i++) {
    const errors = checkBuild(build, catalog).filter((x) => x.level === 'error')
    if (errors.length === 0) return build
    const next = autoFix(build, catalog, budget, needsDiscreteGpu, notes)
    if (next === build) return build
    build = next
  }
  return build
}

function initialPick(
  catalog: Catalog,
  budget: number,
  needsDiscreteGpu: boolean,
  usages: string[],
): BuildSpec {
  const shares = mergedShares(usages, needsDiscreteGpu)

  let gpuId: string | null = null
  let cpus = catalog.cpus
  if (!needsDiscreteGpu) {
    const igpuCpus = catalog.cpus.filter((x) => x.igpu === true)
    if (igpuCpus.length > 0) cpus = igpuCpus
  }
  const cpu = pickByShare(cpus, budget * shares.cpu)

  if (needsDiscreteGpu && catalog.gpus.length > 0) {
    gpuId = pickByShare(catalog.gpus, budget * shares.gpu).id
  }

  const mbPool = catalog.motherboards.filter((m) => !cpu.socket || m.socket === cpu.socket)
  const mb = pickByShare(mbPool.length > 0 ? mbPool : catalog.motherboards, budget * shares.mb)

  const ramPool = catalog.rams.filter((r) => !mb.ddrGen || r.ddrGen === mb.ddrGen)
  const ram = pickByShare(ramPool.length > 0 ? ramPool : catalog.rams, budget * shares.ram)

  const ssd = pickByShare(catalog.ssds, budget * shares.ssd)
  const est = estimatePsuW(cpu.maxWatts ?? 65, gpuId ? psuInfo(catalog, gpuId) : null)
  const psuPool = catalog.psus.filter((p) => (p.wattage ?? 0) >= est.recommended)
  const psu = pickByShare(psuPool.length > 0 ? psuPool : catalog.psus, budget * shares.psu)

  const coolerPool = catalog.coolers.filter((k) => (k.tdpCapacity ?? 0) >= (cpu.maxWatts ?? 65))
  const cooler = pickByShare(coolerPool.length > 0 ? coolerPool : catalog.coolers, budget * shares.cooler)

  const casePool = catalog.cases.filter((kase) => {
    if (!mb.formFactor) return true
    return (kase.supportedFormFactors ?? []).includes(mb.formFactor)
  })
  const kase = pickByShare(casePool.length > 0 ? casePool : catalog.cases, budget * shares.case)

  return {
    cpuId: cpu.id,
    motherboardId: mb.id,
    ramId: ram.id,
    gpuId,
    ssdId: ssd.id,
    psuId: psu.id,
    coolerId: cooler.id,
    caseId: kase.id,
    fanIds: [catalog.fans[0]?.id].filter(Boolean) as string[],
  }
}

function psuInfo(catalog: Catalog, gpuId: string) {
  const g = catalog.gpus.find((x) => x.id === gpuId)
  return { watts: g?.gpuWatts ?? 0, recommendedPsuW: g?.recommendedPsuW }
}

function autoFix(
  build: BuildSpec,
  catalog: Catalog,
  budget: number,
  needsDiscreteGpu: boolean,
  notes: string[],
): BuildSpec {
  const errors = checkBuild(build, catalog).filter((x) => x.level === 'error')
  for (const e of errors) {
    if (e.part === 'cpu') {
      const cpu = catalog.cpus.find((x) => x.id === build.cpuId)
      const fixed = catalog.motherboards.filter((m) => m.socket === cpu?.socket)
      if (fixed.length > 0) {
        build = { ...build, motherboardId: cheapest(fixed).id }
        notes.push('已自动更换主板以匹配 CPU 插槽')
      }
    } else if (e.part === 'ram') {
      const mb = catalog.motherboards.find((x) => x.id === build.motherboardId)
      const fixed = catalog.rams.filter((r) => r.ddrGen === mb?.ddrGen)
      if (fixed.length > 0) {
        build = { ...build, ramId: cheapest(fixed).id }
        notes.push('已自动更换内存代数以匹配主板')
      }
    } else if (e.part === 'cooler') {
      const cpu = catalog.cpus.find((x) => x.id === build.cpuId)
      const fixed = catalog.coolers
        .filter((k) => (k.tdpCapacity ?? 0) >= (cpu?.maxWatts ?? 65))
        .sort((a, b) => (lowestCny(a.prices) ?? 0) - (lowestCny(b.prices) ?? 0))
      if (fixed.length > 0) {
        build = { ...build, coolerId: fixed[0].id }
        notes.push('已升级散热器')
      }
    } else if (e.part === 'case') {
      const mb = catalog.motherboards.find((x) => x.id === build.motherboardId)
      const cooler = catalog.coolers.find((x) => x.id === build.coolerId)
      const gpu = catalog.gpus.find((x) => x.id === build.gpuId)
      const fixed = catalog.cases.filter(
        (kase) =>
          (!mb?.formFactor || (kase.supportedFormFactors ?? []).includes(mb.formFactor)) &&
          (!(cooler?.heightMm && cooler.coolerType === '风冷') || (kase.coolerMaxHeightMm ?? 0) >= (cooler.heightMm ?? 0)) &&
          (!gpu || (kase.gpuMaxLengthMm ?? 0) >= (gpu.gpuLengthMm ?? 0)),
      )
      if (fixed.length > 0) {
        build = { ...build, caseId: cheapest(fixed).id }
        notes.push('已更换机箱解决尺寸冲突')
      }
    } else if (e.part === 'psu') {
      const cpu = catalog.cpus.find((x) => x.id === build.cpuId)
      const est = estimatePsuW(cpu?.maxWatts ?? 65, build.gpuId ? psuInfo(catalog, build.gpuId) : null)
      const fixed = catalog.psus
        .filter((p) => (p.wattage ?? 0) >= est.required)
        .sort((a, b) => (a.wattage ?? 0) - (b.wattage ?? 0))
      if (fixed.length > 0) {
        build = { ...build, psuId: fixed[0].id }
        notes.push('已升级电源功率')
      } else {
        build = { ...build, psuId: biggest(catalog.psus).id }
      }
    } else if (e.part === 'gpu' && /显示/.test(e.message)) {
      const igpuCpus = catalog.cpus.filter((x) => x.igpu === true)
      if (!needsDiscreteGpu && igpuCpus.length > 0) {
        build = { ...build, cpuId: cheapest(igpuCpus).id }
      } else if (catalog.gpus.length > 0) {
        build = { ...build, gpuId: cheapest(catalog.gpus).id }
        notes.push('已加入独立显卡保证显示输出')
      }
    }
  }
  void budget
  return build
}

function downgradeOnce(build: BuildSpec, catalog: Catalog, hasGpu: boolean): BuildSpec {
  if (hasGpu && build.gpuId) {
    const cheaper = catalog.gpus
      .filter((g) => g.id !== build.gpuId && (lowestCny(g.prices) ?? 0) < (lowestCny(catalog.gpus.find((x) => x.id === build.gpuId)?.prices ?? []) ?? 0))
      .sort((a, b) => (lowestCny(b.prices) ?? 0) - (lowestCny(a.prices) ?? 0))
    if (cheaper.length > 0) return { ...build, gpuId: cheaper[0].id }
    const noGpuIssues = checkBuild({ ...build, gpuId: null }, catalog).filter((i) => i.level === 'error')
    if (noGpuIssues.length === 0) return { ...build, gpuId: null }
  }
  const cheaperCpu = catalog.cpus
    .filter((x) => x.id !== build.cpuId && (lowestCny(x.prices) ?? 0) < (lowestCny(catalog.cpus.find((c) => c.id === build.cpuId)?.prices ?? []) ?? 0))
    .sort((a, b) => (lowestCny(b.prices) ?? 0) - (lowestCny(a.prices) ?? 0))
  const currentMb = catalog.motherboards.find((m) => m.id === build.motherboardId)
  let fallback: BuildSpec | null = null
  for (const cand of cheaperCpu) {
    if (cand.igpu === false && !build.gpuId) continue
    if (!cand.socket || !currentMb?.socket || cand.socket === currentMb.socket) {
      return { ...build, cpuId: cand.id }
    }
    if (!fallback) {
      const altBoards = catalog.motherboards
        .filter((m) => m.socket === cand.socket)
        .sort((a, b) => (lowestCny(a.prices) ?? Infinity) - (lowestCny(b.prices) ?? Infinity))
      for (const altBoard of altBoards) {
        const altRam = catalog.rams
          .filter((r) => r.ddrGen === altBoard.ddrGen)
          .sort((a, b) => (lowestCny(a.prices) ?? Infinity) - (lowestCny(b.prices) ?? Infinity))[0]
        if (altRam) {
          fallback = { ...build, cpuId: cand.id, motherboardId: altBoard.id, ramId: altRam.id }
          break
        }
      }
    }
  }
  if (fallback) return fallback
  const cheaperCooler = catalog.coolers
    .filter((k) => k.id !== build.coolerId && (lowestCny(k.prices) ?? 0) < (lowestCny(catalog.coolers.find((x) => x.id === build.coolerId)?.prices ?? []) ?? 0))
    .filter((k) => {
      const cpu = catalog.cpus.find((c) => c.id === build.cpuId)
      return (k.tdpCapacity ?? 0) >= (cpu?.maxWatts ?? 65)
    })
    .sort((a, b) => (lowestCny(b.prices) ?? 0) - (lowestCny(a.prices) ?? 0))
  if (cheaperCooler.length > 0) return { ...build, coolerId: cheaperCooler[0].id }

  const cheaperCase = catalog.cases
    .filter((k) => k.id !== build.caseId && (lowestCny(k.prices) ?? 0) < (lowestCny(catalog.cases.find((x) => x.id === build.caseId)?.prices ?? []) ?? 0))
    .filter((k) => {
      const mb = catalog.motherboards.find((m) => m.id === build.motherboardId)
      const cooler = catalog.coolers.find((x) => x.id === build.coolerId)
      const gpu = catalog.gpus.find((g) => g.id === build.gpuId)
      return (
        (!mb?.formFactor || (k.supportedFormFactors ?? []).includes(mb.formFactor)) &&
        (!(cooler?.heightMm && cooler.coolerType === '风冷') || (k.coolerMaxHeightMm ?? 0) >= (cooler.heightMm ?? 0)) &&
        (!gpu || (k.gpuMaxLengthMm ?? 0) >= (gpu.gpuLengthMm ?? 0))
      )
    })
    .sort((a, b) => (lowestCny(b.prices) ?? 0) - (lowestCny(a.prices) ?? 0))
  if (cheaperCase.length > 0) return { ...build, caseId: cheaperCase[0].id }

  const cheaperFanless = build.fanIds.length > 1
  if (cheaperFanless) return { ...build, fanIds: build.fanIds.slice(0, 1) }
  return build
}

function buildTotal(build: BuildSpec, catalog: Catalog): number {
  const ids: string[] = [
    build.cpuId,
    build.motherboardId,
    build.ramId,
    build.ssdId,
    build.psuId,
    build.coolerId,
    build.caseId,
    ...build.fanIds,
  ]
  if (build.gpuId) ids.push(build.gpuId)
  let sum = 0
  for (const id of ids) {
    const item = Object.values(catalog).flat().find((x) => x.id === id)
    if (!item) continue
    sum += lowestCny(item.prices) ?? 0
  }
  return sum
}

function cheapest<T extends Component>(list: T[]): T {
  return list.reduce((a, b) => ((lowestCny(a.prices) ?? Infinity) <= (lowestCny(b.prices) ?? Infinity) ? a : b))
}

function biggest<T extends Component>(list: T[]): T {
  return list.reduce((a, b) => ((a.wattage ?? 0) >= (b.wattage ?? 0) ? a : b))
}
