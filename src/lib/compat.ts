import type { BuildSpec, Catalog, CompatIssue, Component } from '../types'
import { estimatePsuW } from './psu'

function find<T extends Component>(list: T[], id: string | null | undefined): T | undefined {
  if (!id) return undefined
  return list.find((x) => x.id === id)
}

export function checkBuild(build: BuildSpec, catalog: Catalog): CompatIssue[] {
  const issues: CompatIssue[] = []
  const cpu = find(catalog.cpus, build.cpuId)
  const mb = find(catalog.motherboards, build.motherboardId)
  const ram = find(catalog.rams, build.ramId)
  const gpu = find(catalog.gpus, build.gpuId)
  const psu = find(catalog.psus, build.psuId)
  const cooler = find(catalog.coolers, build.coolerId)
  const kase = find(catalog.cases, build.caseId)

  if (!cpu || !mb || !ram || !psu || !cooler || !kase) {
    issues.push({ level: 'error', part: 'build', message: '配置单缺少必要部件' })
    return issues
  }

  if (cpu.socket && mb.socket && cpu.socket !== mb.socket) {
    issues.push({ level: 'error', part: 'cpu', message: `CPU 接口 ${cpu.socket} 与主板 ${mb.chipset ?? ''}(${mb.socket})不兼容` })
  }

  if (ram.ddrGen && mb.ddrGen && ram.ddrGen !== mb.ddrGen) {
    issues.push({ level: 'error', part: 'ram', message: `内存为 DDR${ram.ddrGen},主板仅支持 DDR${mb.ddrGen}` })
  }
  if (ram.capacityGB && mb.maxMemGB && ram.capacityGB > mb.maxMemGB) {
    issues.push({ level: 'warn', part: 'ram', message: `内存 ${ram.capacityGB}GB 超过主板支持上限 ${mb.maxMemGB}GB` })
  }

  if (!gpu && cpu.igpu === false) {
    issues.push({ level: 'error', part: 'gpu', message: '该 CPU 无核显且未选独立显卡,主机无法显示输出' })
  }

  if (cooler.tdpCapacity && cpu.maxWatts && cooler.tdpCapacity < cpu.maxWatts) {
    issues.push({
      level: 'error',
      part: 'cooler',
      message: `散热器解热 ${cooler.tdpCapacity}W 低于 CPU 峰值 ${cpu.maxWatts}W`,
    })
  } else if (cooler.tdpCapacity && cpu.maxWatts && cooler.tdpCapacity < cpu.maxWatts * 1.2) {
    issues.push({
      level: 'warn',
      part: 'cooler',
      message: `散热余量偏小(${cooler.tdpCapacity}W / ${cpu.maxWatts}W),高负载温度可能偏高`,
    })
  }

  if (kase.supportedFormFactors && mb.formFactor && !kase.supportedFormFactors.includes(mb.formFactor)) {
    issues.push({ level: 'error', part: 'case', message: `机箱不支持 ${mb.formFactor} 板型` })
  }

  if (gpu) {
    if (
      cooler.coolerType === '风冷' &&
      cooler.heightMm &&
      kase.coolerMaxHeightMm &&
      cooler.heightMm > kase.coolerMaxHeightMm
    ) {
      issues.push({
        level: 'error',
        part: 'case',
        message: `散热器高 ${cooler.heightMm}mm 超出机箱限高 ${kase.coolerMaxHeightMm}mm`,
      })
    }
    if (cooler.radiatorMm && kase.radiatorSupport && !kase.radiatorSupport.includes(cooler.radiatorMm)) {
      issues.push({
        level: 'error',
        part: 'case',
        message: `机箱不支持 ${cooler.radiatorMm}mm 冷排(支持:${kase.radiatorSupport.join('/')})`,
      })
    }
    if (gpu.gpuLengthMm && kase.gpuMaxLengthMm && gpu.gpuLengthMm > kase.gpuMaxLengthMm) {
      issues.push({
        level: 'error',
        part: 'gpu',
        message: `显卡长 ${gpu.gpuLengthMm}mm 超出机箱限长 ${kase.gpuMaxLengthMm}mm`,
      })
    }
  }

  if (psu.wattage) {
    const est = estimatePsuW(cpu.maxWatts ?? cpu.baseWatts ?? 65, gpu ? { watts: gpu.gpuWatts ?? 0, recommendedPsuW: gpu.recommendedPsuW } : null)
    if (psu.wattage < est.required) {
      issues.push({
        level: 'error',
        part: 'psu',
        message: `电源 ${psu.wattage}W 不足,建议 ≥${Math.ceil(est.required)}W(推荐档 ${est.recommended}W)`,
      })
    } else if (psu.wattage < est.required * 1.2) {
      issues.push({ level: 'warn', part: 'psu', message: '电源余量偏小,长期高负载建议升一档' })
    }
  }

  if (mb.m2Slots !== undefined && mb.m2Slots < 1) {
    issues.push({ level: 'warn', part: 'motherboard', message: '主板无 M.2 插槽' })
  }

  return issues
}
