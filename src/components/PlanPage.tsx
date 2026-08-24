import type { Plan } from '../types'
import { planTotals, channelName } from '../lib/plan'
import { convert, formatMoney } from '../lib/currency'

export function PlanPage({
  plan,
  onCopy,
  onRestart,
  onBack,
}: {
  plan: Plan
  onCopy: () => void
  onRestart: () => void
  onBack?: () => void
}) {
  const totals = planTotals(plan.items)

  const groups = new Map<string, Plan['items']>()
  for (const i of plan.items) {
    const arr = groups.get(i.category) ?? []
    arr.push(i)
    groups.set(i.category, arr)
  }

  return (
    <>
      <h1>{plan.title}</h1>
      <p className="sub">
        {plan.profileSummary}
        {onBack && (
          <button className="btn-sm btn-ghost" style={{ marginLeft: 10 }} onClick={onBack}>← 返回推荐</button>
        )}
      </p>

      <div className="card">
        <table className="build-table">
          <thead>
            <tr>
              <th style={{ width: 110 }}>类别</th>
              <th>商品 / 配件</th>
              <th>购买渠道</th>
              <th style={{ width: 140, textAlign: 'right' }}>价格</th>
            </tr>
          </thead>
          <tbody>
            {[...groups.entries()].flatMap(([cat, items]) =>
              items.map((i, k) => (
                <tr key={`${cat}-${k}`}>
                  <td>{k === 0 ? cat : ''}</td>
                  <td>
                    <strong style={{ fontSize: 13.5 }}>{i.name}</strong>
                    <div style={{ color: 'var(--muted)', fontSize: 12.5 }}>{i.detail}</div>
                    {i.updatedAt && <span className="chip-tag" style={{ marginTop: 3 }}>价格快照 {i.updatedAt}</span>}
                  </td>
                  <td style={{ fontSize: 13 }}>{channelName(i.channel)}</td>
                  <td style={{ textAlign: 'right', fontWeight: 700 }}>
                    {formatMoney(i.priceNative, i.currency)}
                    {(i.currency === 'USD') && (
                      <div style={{ color: 'var(--muted)', fontWeight: 400, fontSize: 12 }}>
                        ≈ ¥{Math.round(convert(i.priceNative, i.currency, 'CNY')).toLocaleString()}
                      </div>
                    )}
                  </td>
                </tr>
              )),
            )}
          </tbody>
        </table>
      </div>

      <div className="total-bar">
        <div className="total-amounts">
          合计 ≈ ¥{Math.round(totals.cny).toLocaleString()}
          <small>≈ HK${Math.round(totals.hkd).toLocaleString()}</small>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn-ghost" onClick={onCopy}>复制方案文本</button>
          <button className="btn-ghost" onClick={downloadJson(plan)}>下载 JSON</button>
          <button onClick={onRestart}>完成,重新开始</button>
        </div>
      </div>

      <div className="notice info" style={{ marginTop: 14 }}>
        方案已自动保存到浏览器本地(localStorage),下次打开首页可查看。价格为调研快照参考价,下单前请以渠道页面实时价为准。
      </div>
    </>
  )
}

function downloadJson(plan: Plan) {
  return () => {
    const blob = new Blob([JSON.stringify(plan, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `pickmypc-plan-${plan.createdAt.slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }
}
