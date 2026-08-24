#!/usr/bin/env node
// 构建期生成「简→繁(HK)」字级映射:扫描项目内实际用到的汉字,
// 用 OpenCC(cn→hk)转换,仅保留有差异的字,输出 src/i18n/s2t.json。
// 运行时零依赖。数据/文案变更后重跑:npm run gen:s2t

import * as OpenCC from 'opencc-js'
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { resolve, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const convert = OpenCC.Converter({ from: 'cn', to: 'hk' })

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) yield* walk(p)
    else if (/\.(ts|tsx|json)$/.test(name)) yield p
  }
}

const chars = new Set()
for (const dir of ['src/data', 'src/components', 'src/lib']) {
  for (const file of walk(resolve(ROOT, dir))) {
    const text = readFileSync(file, 'utf8')
    for (const ch of text) if (/[\u4e00-\u9fff]/.test(ch)) chars.add(ch)
  }
}

const map = {}
for (const ch of [...chars].sort()) {
  const t = convert(ch)
  if (t !== ch && t.length === 1) map[ch] = t
}

const out = resolve(ROOT, 'src/i18n/s2t.json')
writeFileSync(out, JSON.stringify(map, null, 0) + '\n')
console.log(`✓ s2t.json: ${Object.keys(map).length}/${chars.size} 个字需要转换`)
