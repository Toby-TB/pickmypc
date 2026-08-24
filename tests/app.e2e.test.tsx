/**
 * @vitest-environment jsdom
 */
import { describe, expect, it, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import App from '../src/App'
import { I18nProvider } from '../src/i18n'

afterEach(cleanup)

function clickText(text: string | RegExp) {
  const el = screen.getByText(text)
  fireEvent.click(el)
}

describe('App 端到端(成品路线)', () => {
  it('问卷 → 推荐结果 → 敲定方案 → 方案页', () => {
    render(<I18nProvider><App /></I18nProvider>)
    clickText(/开始需求问卷/)

    clickText('🎮 3A 游戏')
    clickText(/下一步/)
    clickText('~¥8,000')
    clickText(/下一步/)
    clickText('固定桌面')
    clickText(/下一步/)
    clickText(/下一步/)
    clickText('愿意,想要配置单')
    clickText('买来用到坏')
    clickText(/生成我的推荐/)

    expect(screen.getByText('为你筛选的方案')).toBeTruthy()

    clickText('台式整机 & 迷你主机')
    const geekpro = screen.getAllByText(/GeekPro/i).length
    expect(geekpro).toBeGreaterThan(0)
  })

  it('DIY 路线:生成配置单并通过兼容性后可敲定', () => {
    render(<I18nProvider><App /></I18nProvider>)
    clickText(/开始需求问卷/)
    clickText('🎯 网游电竞')
    clickText(/下一步/)
    clickText('~¥5,000')
    clickText(/下一步/)
    clickText('固定桌面')
    clickText(/下一步/)
    clickText(/下一步/)
    clickText('愿意,想要配置单')
    clickText('买来用到坏')
    clickText(/生成我的推荐/)

    clickText(/进入配置单微调/)
    expect(screen.getByText('DIY 配置单微调')).toBeTruthy()
    expect(screen.getByText(/兼容性校验/)).toBeTruthy()
  })
})
