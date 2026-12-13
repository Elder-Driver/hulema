// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Window } from 'happy-dom'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import App from './App'

let root: Root
let container: HTMLElement
let dom: Window

beforeEach(() => {
  dom = new Window({ url: 'http://localhost/' })
  Object.assign(globalThis, {
    window: dom,
    document: dom.document,
    HTMLElement: dom.HTMLElement,
    IS_REACT_ACT_ENVIRONMENT: true,
  })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => root.render(<App />))
})

afterEach(() => {
  act(() => root.unmount())
  dom.close()
})

function button(label: string): HTMLButtonElement {
  const element = [...container.querySelectorAll('button')].find(item =>
    item.getAttribute('aria-label')?.startsWith(label) || item.textContent?.trim() === label,
  )
  if (!element) throw new Error(`找不到按钮：${label}`)
  return element
}

function maybeButton(label: string): HTMLButtonElement | undefined {
  return [...container.querySelectorAll('button')].find(item =>
    item.getAttribute('aria-label')?.startsWith(label) || item.textContent?.trim() === label,
  )
}

function click(label: string) {
  act(() => button(label).click())
}

describe('手牌分析页面', () => {
  it('默认打开即为四川血战，且日本立直排在最后', () => {
    const ruleButtons = [...container.querySelectorAll('.rule-pills button')].map(b => b.textContent?.trim())
    expect(ruleButtons).toEqual(['四川血战', '红中赖子', '广东麻将', '国标麻将', '日本立直'])
    expect(button('四川血战').className).toContain('is-active')
  })

  it('打开页面就能点牌并自动理牌', () => {
    expect(container.querySelector('[aria-label="胡了吗"]')).toBeTruthy()
    expect(container.textContent).toContain('点下方麻将牌')
    expect(container.textContent).toContain('选牌后显示听牌与打法')
    click('加入九筒')
    click('加入五筒')
    click('加入一万')
    const handButtons = [...container.querySelectorAll('.hand-tray button')]
    expect(handButtons[0].getAttribute('aria-label')).toBe('移除一万')
    expect(handButtons[1].getAttribute('aria-label')).toBe('移除五筒')
    expect(handButtons[2].getAttribute('aria-label')).toBe('移除九筒')
  })

  it('支持点牌、移除和撤销', () => {
    click('加入一万')
    expect(container.textContent).toContain('已听牌 · 听 1 种共')
    click('移除一万')
    expect(container.textContent).toContain('选牌后显示听牌与打法')
    click('撤销')
    expect(container.textContent).toContain('已听牌 · 听 1 种共')
  })

  it('默认四川血战不点定缺直接点 3334m 即可算听牌与倍数', () => {
    click('加入三万')
    click('加入三万')
    click('加入三万')
    click('加入四万')
    expect(container.textContent).toContain('已听牌 · 听 3 种共 11 张')
    expect(container.textContent).toContain('最高胡')
    expect(container.textContent).toContain('按已碰杠 3 组估算')
    expect(container.querySelector('[aria-label^="二万，最多剩余4张"]')).toBeTruthy()
    expect(container.querySelector('[aria-label^="四万，最多剩余3张"]')).toBeTruthy()
    expect(container.querySelector('[aria-label^="五万，最多剩余4张"]')).toBeTruthy()
  })

  it('试一手在四川血战和日本立直下直接替换且可撤销', () => {
    click('加入一万')
    click('试一手')
    expect(container.textContent).toContain('已听牌 · 听 1 种共 2 张')
    click('撤销')
    expect(container.textContent).toContain('已听牌 · 听 1 种共 3 张')

    click('日本立直')
    click('试一手')
    expect(container.textContent).toContain('已听牌 · 听 2 种共 8 张')

    click('红中赖子')
    click('试一手')
    expect(container.textContent).toContain('已听牌')
    expect(container.textContent).not.toContain('牌张输入无效')

    click('国标麻将')
    click('试一手')
    expect(container.textContent).toContain('最高 21 番')
    expect(container.textContent).toContain('清龙')
  })

  it('摸八筒后高亮推荐舍牌，支持一键打出并撤销', () => {
    click('日本立直')
    click('试一手')
    click('加入八筒')
    expect(container.textContent).toContain('打8筒')
    expect(container.textContent).toContain('听 2 种 · 共 8 张')
    expect(container.textContent).toContain('剩4·2倍')
    expect(container.querySelector('.mj-tile.is-recommended')).toBeTruthy()

    click('打出八筒')
    expect(container.textContent).toContain('已听牌 · 听 2 种共 8 张')

    click('撤销')
    expect(container.textContent).toContain('打8筒')
  })

  it('底栏直接点击碰录入碰牌并自动回到正常选牌', () => {
    click('碰')
    expect(container.textContent).toContain('点下方任意 1 张牌完成碰')
    click('加入五筒')
    expect(container.querySelector('[aria-label="移除第1组"]')).toBeTruthy()
    expect(container.textContent).not.toContain('点下方任意 1 张牌完成碰')
  })

  it('广东推倒胡隐藏吃牌，切到鸡平胡后显示吃牌', () => {
    click('广东麻将')
    expect(maybeButton('吃')).toBeUndefined()
    click('鸡平胡')
    expect(maybeButton('吃')).toBeTruthy()
  })

  it('可切换牌型图鉴并在四种玩法间切换无报错，且无切牌练习', () => {
    expect(container.textContent).not.toContain('切牌练习')
    click('牌型图鉴')
    expect(container.textContent).toContain('断幺九')
    expect(container.textContent).toContain('清一色')
    expect(container.textContent).toContain('十八罗汉')

    click('红中赖子')
    expect(container.textContent).toContain('四红中')
    expect(container.textContent).toContain('豪华七对')

    click('广东麻将')
    expect(container.textContent).toContain('十三幺')

    click('国标麻将')
    expect(container.textContent).toContain('清龙')
    expect(container.textContent).toContain('大三元')

    click('日本立直')
    expect(container.textContent).toContain('国士无双')
    expect(container.textContent).not.toContain('试算')
  })

  it('支持在设置中切换牌面样式并持久化，支持按钮与 Escape 关闭', () => {
    expect(container.querySelector('.tile-picker img.tile-svg')?.getAttribute('src')).toBe('/tiles/china/Man1.svg')

    click('设置')
    expect(container.querySelector('[role="dialog"]')).toBeTruthy()
    expect(container.textContent).toContain('牌面样式')
    expect(container.textContent).toContain('开源致谢')
    expect(container.textContent).toContain('samoheen/mahjong-tiles')
    expect(container.textContent).toContain('FluffyStuff/riichi-mahjong-tiles')

    const radio = (name: string) => {
      const btn = [...container.querySelectorAll('[role="radio"]')].find(el => el.textContent?.includes(name))
      if (!btn) throw new Error(`找不到牌面选项：${name}`)
      return btn as HTMLButtonElement
    }

    act(() => radio('台式牌面').click())
    expect(container.querySelector('.tile-picker img.tile-svg')?.getAttribute('src')).toBe('/tiles/taiwan/Man1.svg')
    expect(dom.localStorage.getItem('hulema:tileTheme')).toBe('taiwan')

    act(() => radio('港式牌面').click())
    expect(container.querySelector('.tile-picker img.tile-svg')?.getAttribute('src')).toBe('/tiles/hongkong/Man1.svg')
    expect(dom.localStorage.getItem('hulema:tileTheme')).toBe('hongkong')

    act(() => radio('日本牌面').click())
    expect(container.querySelector('.tile-picker img.tile-svg')?.getAttribute('src')).toBe('/tiles/Man1.svg')
    expect(dom.localStorage.getItem('hulema:tileTheme')).toBe('classic')

    act(() => radio('中式牌面').click())
    expect(container.querySelector('.tile-picker img.tile-svg')?.getAttribute('src')).toBe('/tiles/china/Man1.svg')
    expect(dom.localStorage.getItem('hulema:tileTheme')).toBe('china')

    click('关闭设置')
    expect(container.querySelector('[role="dialog"]')).toBeNull()

    click('设置')
    expect(container.querySelector('[role="dialog"]')).toBeTruthy()
    act(() => {
      dom.dispatchEvent(new dom.KeyboardEvent('keydown', { key: 'Escape' }))
    })
    expect(container.querySelector('[role="dialog"]')).toBeNull()
  })
})
