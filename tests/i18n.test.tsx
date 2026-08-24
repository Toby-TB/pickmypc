/** @vitest-environment jsdom */
import { describe, expect, it, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import App from '../src/App'
import { I18nProvider } from '../src/i18n'
import { toHant } from '../src/i18n'

afterEach(cleanup)

describe('i18n 简繁切换', () => {
  it('术语级转换:HK 用语优先', () => {
    expect(toHant('内存')).toBe('記憶體')
    expect(toHant('主板')).toBe('主機板')
    expect(toHant('显卡')).toBe('顯示卡')
    expect(toHant('固态硬盘')).toBe('固態硬碟')
    expect(toHant('笔记本')).toBe('手提電腦')
  })

  it('点击「繁」后界面切换为繁体,点「简」切回', () => {
    render(<I18nProvider><App /></I18nProvider>)
    const tradBtn = screen.getByText('繁')
    fireEvent.click(tradBtn)
    expect(screen.getByText(/開始需求問卷/)).toBeTruthy()
    expect(screen.getByText(/款商品與配件/)).toBeTruthy()
    fireEvent.click(screen.getByText('简'))
    expect(screen.getByText(/开始需求问卷/)).toBeTruthy()
  })
})
