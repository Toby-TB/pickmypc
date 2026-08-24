#!/usr/bin/env node
// 选机宝 · 价格快照维护工具
//
// 用法:
//   node scripts/update-prices.mjs --validate              校验所有数据文件结构
//   node scripts/update-prices.mjs --export prices.csv     导出扁平价格表(CSV)
//   node scripts/update-prices.mjs --import prices.csv     把人工核价后的 CSV 合并回 JSON
//
// 为什么不是爬虫:京东/天猫等电商页面价格由 JS 渲染且有严格反爬,
// 稳定做法是"人工核价 + 本工具批量回写"。推荐核价入口:
//   - 大陆成品/配件:京东 App、什么值得买(smzdm.com)、ZOL 报价(zol.com.cn)
//   - 华强北显卡行情:上海证券报/经济日报月度探市报道
//   - 香港:price.com.hk、丰泽 fortress.com.hk、百老汇 broadwaylifestyle.com、HKTVmall
// CSV 列:id,category,channel,region,price,currency,priceType,updatedAt,note

import { readFileSync, writeFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DATA = resolve(ROOT, 'src/data')
const FILES = ['laptops', 'desktops', 'components']

const args = process.argv.slice(2)
const flag = (name) => args.includes(name)
const valueAfter = (name) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : null
}

function loadAll() {
  const data = {}
  for (const f of FILES) {
    if (f === 'components') data[f] = JSON.parse(readFileSync(resolve(DATA, `${f}.json`), 'utf8'))
    else data[f] = JSON.parse(readFileSync(resolve(DATA, `${f}.json`), 'utf8'))
  }
  return data
}

function* itemsOf(data) {
  for (const [file, content] of Object.entries(data)) {
    if (file === 'components') {
      for (const [, list] of Object.entries(content)) yield { file, list, item: null }
    }
  }
}

function flatten(data) {
  const rows = []
  const counters = new Map()
  const walkProduct = (p) => {
    let seq = 0
    for (const e of p.prices ?? []) {
      rows.push({ id: p.id, kind: p.type ?? 'product', seq: seq++, ...e })
    }
    counters.set(p.id, seq)
  }
  for (const p of data.laptops) walkProduct(p)
  for (const p of data.desktops) walkProduct(p)
  for (const [, list] of Object.entries(data.components)) {
    for (const c of list) {
      let seq = 0
      for (const e of c.prices ?? []) {
        rows.push({ id: c.id, kind: c.category, seq: seq++, ...e })
      }
      counters.set(c.id, seq)
    }
  }
  return rows
}

function validate() {
  const data = loadAll()
  const channels = new Set(
    JSON.parse(readFileSync(resolve(DATA, 'channels.json'), 'utf8')).channels.map((c) => c.id),
  )
  const ids = new Set()
  let count = 0
  let errors = 0
  const checkPrices = (ownerId, prices) => {
    if (!Array.isArray(prices) || prices.length === 0) {
      console.error(`✕ ${ownerId}: 缺少 prices`)
      errors++
      return
    }
    for (const e of prices) {
      count++
      for (const k of ['channel', 'region', 'price', 'currency', 'priceType', 'updatedAt']) {
        if (e[k] === undefined) {
          console.error(`✕ ${ownerId}: 价格缺少字段 ${k}`)
          errors++
        }
      }
      if (!(e.price > 0)) console.error(`✕ ${ownerId}: 非法价格 ${e.price}`)
      if (!channels.has(e.channel)) console.error(`✕ ${ownerId}: 未知渠道 ${e.channel}`)
    }
  }
  const reg = (id) => {
    if (ids.has(id)) {
      console.error(`✕ id 重复: ${id}`)
      errors++
    }
    ids.add(id)
  }
  for (const p of [...data.laptops, ...data.desktops]) {
    reg(p.id)
    checkPrices(p.id, p.prices)
  }
  for (const list of itemsOf(data)) {
    void list
  }
  for (const [, list] of Object.entries(data.components)) {
    for (const c of list) {
      reg(c.id)
      checkPrices(c.id, c.prices)
    }
  }
  console.log(errors === 0 ? `✓ 校验通过:${ids.size} 个条目 / ${count} 条价格记录` : `共 ${errors} 处错误`)
  process.exitCode = errors === 0 ? 0 : 1
}

function exportCsv(path) {
  const rows = flatten(loadAll())
  const header = 'id,kind,seq,channel,region,price,currency,priceType,updatedAt'
  const lines = rows.map((r) =>
    [r.id, r.kind, r.seq, r.channel, r.region, r.price, r.currency, r.priceType, r.updatedAt].join(','),
  )
  writeFileSync(resolve(process.cwd(), path), [header, ...lines].join('\n'))
  console.log(`✓ 已导出 ${rows.length} 行 → ${path}`)
}

function importCsv(path) {
  const csv = readFileSync(resolve(process.cwd(), path), 'utf8').trim().split('\n')
  const header = csv[0].split(',')
  const idx = (k) => header.indexOf(k)
  const useSeq = idx('seq') >= 0
  const updates = new Map()
  for (const line of csv.slice(1)) {
    const cols = line.split(',')
    const key = useSeq
      ? `${cols[idx('id')]}#${cols[idx('seq')]}`
      : `${cols[idx('id')]}|${cols[idx('channel')]}|${cols[idx('region')]}`
    updates.set(key, {
      price: Number(cols[idx('price')]),
      currency: cols[idx('currency')],
      priceType: cols[idx('priceType')] || 'daily',
      updatedAt: cols[idx('updatedAt')],
    })
  }
  const data = loadAll()
  let applied = 0
  const applyTo = (item) => {
    if (!item?.prices) return
    item.prices.forEach((e, seq) => {
      const key = useSeq ? `${item.id}#${seq}` : `${item.id}|${e.channel}|${e.region}`
      const u = updates.get(key)
      if (u && u.price > 0) {
        e.price = u.price
        e.currency = u.currency || e.currency
        e.priceType = u.priceType
        e.updatedAt = u.updatedAt || new Date().toISOString().slice(0, 10)
        applied++
      }
    })
  }
  for (const p of [...data.laptops, ...data.desktops]) applyTo(p)
  for (const [, list] of Object.entries(data.components)) for (const c of list) applyTo(c)

  for (const f of FILES) {
    writeFileSync(resolve(DATA, `${f}.json`), JSON.stringify(data[f], null, 2) + '\n')
  }
  console.log(`✓ 已更新 ${applied}/${updates.size} 条价格(其余未匹配的已忽略)`)
}

if (flag('--validate')) validate()
else if (flag('--export')) exportCsv(valueAfter('--export') ?? 'prices.csv')
else if (flag('--import')) importCsv(valueAfter('--import') ?? 'prices.csv')
else {
  console.log('用法: node scripts/update-prices.mjs [--validate | --export out.csv | --import in.csv]')
}
