import { useState } from 'react'
import type { Currency, NeedsProfile, Usage } from '../types'
import { formatMoney } from '../lib/currency'
import { useI18n } from '../i18n'

const USAGES: { id: Usage; icon: string }[] = [
  { id: 'office', icon: '📄' },
  { id: 'study', icon: '📚' },
  { id: 'home-theater', icon: '🎬' },
  { id: 'esports', icon: '🎯' },
  { id: 'aaa-gaming', icon: '🎮' },
  { id: 'creation', icon: '🎨' },
  { id: 'dev', icon: '💻' },
  { id: 'ai', icon: '🤖' },
]

const USAGE_META: Record<Usage, [string, string]> = {
  office: ['日常办公', '文档、网页、视频会议'],
  study: ['学习网课', '上网课、查资料、轻度多任务'],
  'home-theater': ['家庭影音', '追剧、电影、接电视'],
  esports: ['网游电竞', 'LOL / CS2 / 无畏契约 高帧率'],
  'aaa-gaming': ['3A 游戏', '黑神话、赛博朋克 2077 等大作'],
  creation: ['内容创作', '视频剪辑、修图、直播'],
  dev: ['编程开发', '编译、容器、虚拟机、多开'],
  ai: ['本地 AI', '本地跑大模型、AI 绘图推理'],
}

const BRANDS = ['联想', '华硕', '惠普', '小米', '荣耀', '机械革命', '雷神', '微星', '宏碁', '神舟', '七彩虹', '戴尔', 'Apple', '华为']
const BUDGET_CHIPS = [3000, 5000, 8000, 12000, 16000, 25000]

export function Wizard({ onDone, onCancel }: { onDone: (p: NeedsProfile) => void; onCancel: () => void }) {
  const { tr } = useI18n()
  const [stepIdx, setStepIdx] = useState(0)
  const [usages, setUsages] = useState<Usage[]>([])
  const [currency, setCurrency] = useState<Currency>('CNY')
  const [budgetMinD, setBudgetMinD] = useState(4000)
  const [budgetMaxD, setBudgetMaxD] = useState(7000)
  const [portability, setPortability] = useState<NeedsProfile['portability'] | null>(null)
  const [brandPref, setBrandPref] = useState<string[]>([])
  const [brandsAvoid, setBrandsAvoid] = useState<string[]>([])
  const [upgradeIntent, setUpgradeIntent] = useState<boolean | null>(null)
  const [diyInterest, setDiyInterest] = useState<NeedsProfile['diyInterest'] | null>(null)

  const steps = [
    {
      title: tr('这台电脑主要用来做什么?(可多选)'),
      valid: usages.length > 0,
      body: (
        <>
          <div className="grid opts-4">
            {USAGES.map((u) => {
              const [t, d] = USAGE_META[u.id]
              return (
                <button
                  key={u.id}
                  className={`option ${usages.includes(u.id) ? 'selected' : ''}`}
                  onClick={() =>
                    setUsages((s) => (s.includes(u.id) ? s.filter((x) => x !== u.id) : [...s, u.id]))
                  }
                >
                  <div className="opt-title">{u.icon} {tr(t)}</div>
                  <div className="opt-desc">{tr(d)}</div>
                </button>
              )
            })}
          </div>
          <p className="opt-desc" style={{ marginTop: 10 }}>
            {tr('第一个选中的将作为主要用途(权重更高),其余为兼顾用途。建议选 1~3 项。')}
          </p>
          {usages.length > 1 && (
            <div className="spec-chips" style={{ marginTop: 8 }}>
              {usages.map((u, i) => (
                <span key={u} className={`chip-tag ${i === 0 ? 'good' : ''}`}>
                  {i === 0 ? `${tr('主')}: ` : ''}{tr(USAGE_META[u][0])}
                </span>
              ))}
            </div>
          )}
        </>
      ),
    },
    {
      title: tr('你的预算区间是多少?'),
      valid: budgetMaxD >= Math.max(budgetMinD, 1500),
      body: (
        <>
          <label className="field-label">{tr('币种')}</label>
          <div className="grid" style={{ gridTemplateColumns: '140px 140px', gap: 8 }}>
            {(['CNY', 'HKD'] as Currency[]).map((c) => (
              <button key={c} className={`option chip ${currency === c ? 'selected' : ''}`} onClick={() => setCurrency(c)}>
                {c === 'CNY' ? tr('人民币 ¥(大陆)') : '港币 HK$(香港)'}
              </button>
            ))}
          </div>
          <label className="field-label">{tr('最低预算')}({currency})</label>
          <input type="number" value={budgetMinD} min={0} step={500}
            onChange={(e) => setBudgetMinD(Number(e.target.value))} />
          <label className="field-label">{tr('最高预算')}({currency})</label>
          <input type="number" value={budgetMaxD} min={0} step={500}
            onChange={(e) => setBudgetMaxD(Number(e.target.value))} />
          <div className="budget-bar" aria-hidden>
            <div style={{
              left: `${Math.min(100, (budgetMinD / 30000) * 100)}%`,
              width: `${Math.min(100, ((budgetMaxD - budgetMinD) / 30000) * 100)}%`,
            }} />
          </div>
          <div className="grid opts-4" style={{ marginTop: 12 }}>
            {BUDGET_CHIPS.map((bCny) => {
              const disp = Math.round(bCny * (currency === 'HKD' ? 1.156 : 1))
              return (
                <button key={bCny} className="option chip"
                  onClick={() => { setBudgetMinD(Math.round(disp * 0.75)); setBudgetMaxD(disp) }}>
                  ~{formatMoney(disp, currency)}
                </button>
              )
            })}
          </div>
          <p className="opt-desc" style={{ marginTop: 10 }}>
            {tr('提示:2026 年内存与显卡处于涨价周期,同预算下 DIY 性价比相对下降,问卷结果会如实反映这一点。')}
          </p>
        </>
      ),
    },
    {
      title: tr('你希望电脑以什么方式使用?'),
      valid: portability !== null,
      body: (
        <div className="grid opts-2">
          {([
            ['must', '必须便携', '每天通勤/上学携带 → 只推荐笔记本'],
            ['sometimes', '偶尔移动', '偶尔带出门或在家换位置 → 笔记本优先'],
            ['fixed', '固定桌面', '放家里/工位不动 → 台式与一体机性价比更高'],
          ] as const).map(([id, t, d]) => (
            <button key={id} className={`option ${portability === id ? 'selected' : ''}`} onClick={() => setPortability(id)}>
              <div className="opt-title">{tr(t)}</div>
              <div className="opt-desc">{tr(d)}</div>
            </button>
          ))}
        </div>
      ),
    },
    {
      title: tr('有品牌偏好吗?(可跳过)'),
      valid: true,
      body: (
        <>
          <label className="field-label">{tr('偏好(点选)')}</label>
          <div className="grid opts-4">
            {BRANDS.map((b) => (
              <button key={b} className={`option chip ${brandPref.includes(b) ? 'selected' : ''}`}
                onClick={() => setBrandPref((s) => (s.includes(b) ? s.filter((x) => x !== b) : [...s, b]))}>
                {tr(b)}
              </button>
            ))}
          </div>
          <label className="field-label">{tr('回避(点选后不再推荐该品牌)')}</label>
          <div className="grid opts-4">
            {BRANDS.map((b) => (
              <button key={b} className={`option chip ${brandsAvoid.includes(b) ? 'selected' : ''}`}
                onClick={() => setBrandsAvoid((s) => (s.includes(b) ? s.filter((x) => x !== b) : [...s, b]))}>
                {tr(b)}
              </button>
            ))}
          </div>
        </>
      ),
    },
    {
      title: tr('最后两个问题'),
      valid: upgradeIntent !== null && diyInterest !== null,
      body: (
        <>
          <label className="field-label">{tr('以后想自己升级配件吗?(内存/硬盘/显卡)')}</label>
          <div className="grid opts-2">
            {[true, false].map((v) => (
              <button key={String(v)} className={`option ${upgradeIntent === v ? 'selected' : ''}`} onClick={() => setUpgradeIntent(v)}>
                <div className="opt-title">{v ? tr('希望可以升级') : tr('买来用到坏')}</div>
              </button>
            ))}
          </div>
          <label className="field-label">{tr('愿意考虑自己组装(DIY)吗?')}</label>
          <div className="grid opts-2">
            {(['yes', 'maybe', 'no'] as const).map((v) => (
              <button key={v} className={`option ${diyInterest === v ? 'selected' : ''}`} onClick={() => setDiyInterest(v)}>
                <div className="opt-title">{v === 'yes' ? tr('愿意,想要配置单') : v === 'maybe' ? tr('看情况,先看看推荐') : tr('不想折腾,要成品')}</div>
              </button>
            ))}
          </div>
        </>
      ),
    },
  ]

  const cur = steps[stepIdx]
  const progress = `${((stepIdx + (cur.valid ? 1 : 0)) / steps.length) * 100}%`

  const submit = () => {
    if (usages.length === 0 || !portability || diyInterest === null || upgradeIntent === null) return
    const rate = currency === 'HKD' ? 1.156 : 1
    onDone({
      usages,
      budgetMin: Math.round(budgetMinD / rate),
      budgetMax: Math.round(budgetMaxD / rate),
      currency,
      portability,
      brandPref,
      brandsAvoid,
      upgradeIntent,
      diyInterest,
    })
  }

  return (
    <>
      <div className="steps-dots" role="tablist" aria-label={tr('问卷进度')}>
        {steps.map((_, i) => (
          <button
            key={i}
            disabled={i > stepIdx}
            className={`dot ${i === stepIdx ? 'now' : i < stepIdx ? 'done' : ''}`}
            onClick={() => i <= stepIdx && setStepIdx(i)}
            aria-label={`${tr('第')} ${i + 1} ${tr('步')}`}
          />
        ))}
      </div>
      <div className="progress"><div style={{ width: progress }} /></div>
      <h1>{cur.title}</h1>
      <p className="sub">{tr('第')} {stepIdx + 1} {tr('步 / 共')} {steps.length} {tr('步')}</p>
      <div className="fade-up" key={stepIdx}>{cur.body}</div>
      <div className="wizard-nav">
        <button className="btn-ghost" onClick={() => (stepIdx === 0 ? onCancel() : setStepIdx(stepIdx - 1))}>
          {stepIdx === 0 ? tr('取消') : tr('上一步')}
        </button>
        {stepIdx < steps.length - 1 ? (
          <button disabled={!cur.valid} onClick={() => setStepIdx(stepIdx + 1)}>{tr('下一步')} →</button>
        ) : (
          <button disabled={!cur.valid} onClick={submit}>{tr('生成我的推荐')} ✨</button>
        )}
      </div>
    </>
  )
}
