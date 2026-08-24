import { useEffect, useMemo, useState } from 'react'
import type { BestPrice, BuildSpec, NeedsProfile, Plan, PlanItem, Product } from './types'
import { products, catalog } from './data'
import { channels as channelData } from './data/channels.json'
import { Wizard } from './components/Wizard'
import { Results } from './components/Results'
import { BuildEditor } from './components/BuildEditor'
import { PlanPage } from './components/PlanPage'
import { makePlan, planItemFromProduct, planToText } from './lib/plan'
import { convert, formatMoney } from './lib/currency'
import { useI18n } from './i18n'

type Step = 'welcome' | 'profile' | 'results' | 'build' | 'plan'

const LS_KEY = 'pickmypc.plan'

function loadSaved(): Plan | null {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return null
    const p = JSON.parse(raw) as Plan
    return Array.isArray(p.items) && p.items.length > 0 ? p : null
  } catch {
    return null
  }
}

const FEATURE_CARDS = [
  { icon: '💻', key: 'laptop', descKey: '轻薄便携,通勤学园首选' },
  { icon: '🖥️', key: 'aio', descKey: '一线整洁,省去接线烦恼' },
  { icon: '🕹️', key: 'desktop', descKey: '性能释放,升级空间大' },
  { icon: '🧰', key: 'diy', descKey: '逐件把关,预算自己掌控' },
] as const

export default function App() {
  const { tr, lang, setLang } = useI18n()
  const [step, setStep] = useState<Step>('welcome')
  const [profile, setProfile] = useState<NeedsProfile | null>(null)
  const [build, setBuild] = useState<BuildSpec | null>(null)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [saved] = useState<Plan | null>(() => loadSaved())

  useEffect(() => {
    if (!plan) return
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(plan))
    } catch {
      /* storage unavailable */
    }
  }, [plan])

  useEffect(() => {
    document.title = tr('选机宝 PickMyPC · 需求驱动的购机决策助手')
  }, [lang, tr])

  const stats = useMemo(
    () => ({
      items: products.length + Object.values(catalog).flat().length,
      prices:
        products.reduce((n, p) => n + p.prices.length, 0) +
        Object.values(catalog).flat().reduce((n: number, c) => n + (c.prices?.length ?? 0), 0),
      channels: (channelData as unknown[]).length,
    }),
    [],
  )

  const summary = useMemo(() => {
    if (!profile) return ''
    const usageMap: Record<string, string> = {
      office: '日常办公', study: '学习网课', 'home-theater': '家庭影音',
      esports: '网游电竞', 'aaa-gaming': '3A 游戏', creation: '内容创作',
      dev: '编程开发', ai: '本地 AI',
    }
    const usageText = profile.usages.map((u) => usageMap[u] ?? u).join(' + ')
    return `${usageText} / ${tr('预算')} ${formatMoney(convert(profile.budgetMin, 'CNY', profile.currency), profile.currency)}~${formatMoney(convert(profile.budgetMax, 'CNY', profile.currency), profile.currency)} / ${profile.portability === 'must' ? tr('必须便携') : profile.portability === 'sometimes' ? tr('偶尔移动') : tr('固定桌面')}`
  }, [profile, tr])

  const chooseProduct = (p: Product, entry: BestPrice) => {
    const item = planItemFromProduct(p, entry)
    setPlan(makePlan(`${p.brand} ${p.model}`, [item], summary))
    setStep('plan')
  }

  const finishBuild = (items: PlanItem[]) => {
    setPlan(makePlan(tr('DIY 组装配置单'), items, summary))
    setStep('plan')
  }

  const copyText = async (p: Plan) => {
    try {
      await navigator.clipboard.writeText(planToText(p))
    } catch {
      /* clipboard blocked */
    }
  }

  return (
    <div className="container">
      <header className="topbar sticky">
        <div className="logo">{tr('选机宝')}<span>·PickMyPC</span></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="lang-switch" role="group" aria-label={tr('语言')}>
            <button
              className={`lang-pill ${lang === 'zh-CN' ? 'active' : ''}`}
              onClick={() => setLang('zh-CN')}
            >简</button>
            <button
              className={`lang-pill ${lang === 'zh-Hant' ? 'active' : ''}`}
              onClick={() => setLang('zh-Hant')}
            >繁</button>
          </div>
        </div>
      </header>

      {step === 'welcome' && (
        <>
          <div className="hero">
            <h1>{tr('别再为营销话术买单,')}</h1>
            <h1 className="hero-line2">{tr('按真实需求定位你的下一台电脑。')}</h1>
            <p className="sub">
              {tr('回答几个问题,我们为你筛选 笔记本 / 一体机 / 台式整机,或生成一份经过兼容性校验的 DIY 配置单,')}
              <br />
              {tr('并列出京东、天猫、拼多多、丰泽、百老汇等渠道的参考价(CNY/HKD)。')}
            </p>
            <div className="stat-chips">
              <span className="stat-chip"><strong>{stats.items}</strong> {tr('款商品与配件')}</span>
              <span className="stat-chip"><strong>{stats.prices}</strong> {tr('条价格快照')}</span>
              <span className="stat-chip"><strong>{stats.channels}</strong> {tr('个购买渠道')}</span>
              <span className="stat-chip"><strong>CNY/HKD</strong> {tr('双币支持')}</span>
            </div>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 22 }}>
              <button onClick={() => setStep('profile')}>{tr('开始需求问卷')} →</button>
              {saved && (
                <button className="btn-ghost" onClick={() => { setPlan(saved); setStep('plan') }}>
                  {tr('查看上次保存的方案')}({saved.createdAt.slice(0, 10)})
                </button>
              )}
            </div>
          </div>

          <div className="grid opts-4 feature-grid">
            {FEATURE_CARDS.map((f, i) => (
              <div key={f.key} className="feature-card fade-up" style={{ animationDelay: `${i * 70}ms` }}>
                <div className="feature-icon">{f.icon}</div>
                <div className="opt-title">{tr(f.key === 'desktop' ? '台式整机' : f.key === 'laptop' ? '笔记本' : f.key === 'aio' ? '一体机' : 'DIY 组装')}</div>
                <div className="opt-desc">{tr(f.descKey)}</div>
              </div>
            ))}
          </div>
        </>
      )}

      {step === 'profile' && (
        <Wizard
          onDone={(p) => { setProfile(p); setStep('results') }}
          onCancel={() => setStep('welcome')}
        />
      )}

      {step === 'results' && profile && (
        <Results
          profile={profile}
          products={products}
          catalog={catalog}
          onSelectProduct={chooseProduct}
          onStartBuild={(b) => { setBuild(b); setStep('build') }}
          onRestart={() => setStep('profile')}
          onHome={() => setStep('welcome')}
        />
      )}

      {step === 'build' && profile && (
        <BuildEditor
          profile={profile}
          initialBuild={build}
          catalog={catalog}
          onBack={() => setStep('results')}
          onConfirm={(items) => finishBuild(items)}
        />
      )}

      {step === 'plan' && plan && (
        <PlanPage
          plan={plan}
          onCopy={() => copyText(plan)}
          onRestart={() => { setProfile(null); setPlan(null); setStep('welcome') }}
          onBack={profile ? () => setStep('results') : undefined}
        />
      )}

      <p className="footer-note">
        {tr('数据说明:价格为 2026-08-24 调研快照(来源:IT之家、ZOL 中关村在线、太平洋电脑网、什么值得买、逛丢、上海证券报华强北探市、Apple 官网、丰泽/百老汇/卫讯/HKTVmall/price.com.hk/电器帮/中田電腦 等),仅供参考;内存与显卡正处于高位波动期,下单前请以渠道页面实时价为准。汇率基准 1 CNY ≈ 1.156 HKD。')}
      </p>
    </div>
  )
}
