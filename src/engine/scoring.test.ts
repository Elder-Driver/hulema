import { describe, expect, it } from 'vitest'
import { countTiles } from './counts'
import { parseMpsz } from './mpsz'
import { getRuleset } from './rules/registry'
import { scoreWait } from './scoring'
import { analyzeHand } from './analyze'
import { PATTERN_GUIDES } from '../data/patterns'
import type { RulesetId } from './types'

describe('wait scoring and multipliers', () => {
  it('scores Sichuan pinghu, duiduihu, qingyise, longqidui, and jinkoudiao', () => {
    const sc = getRuleset('sichuan', { sichuanDingque: 's' })

    // 平胡 (0番 -> 1倍)
    const pinghu = scoreWait(countTiles(parseMpsz('123456m234567p5p').tiles), 13, [], sc, 0)
    expect(pinghu.multiplier).toBe(1)
    expect(pinghu.yaku).toContain('平胡')

    // 清一色 + 对对胡 (2 + 1 = 3番 -> 8倍)
    const qingDui = scoreWait(countTiles(parseMpsz('1112224447779m').tiles), 8, [], sc, 0)
    expect(qingDui.fan).toBe(3)
    expect(qingDui.multiplier).toBe(8)
    expect(qingDui.yaku).toEqual(expect.arrayContaining(['清一色', '对对胡']))

    // 龙七对 (七对2 + 根1 = 3番 -> 8倍)
    const longQidui = scoreWait(countTiles(parseMpsz('11112233m55667p').tiles), 15, [], sc, 0)
    expect(longQidui.fan).toBe(3)
    expect(longQidui.multiplier).toBe(8)
    expect(longQidui.yaku).toContain('龙七对')

    // 金钩钓 (1张单钓 + 4组暗/明副露 -> 金钩钓 + 对对胡 = 2番 -> 4倍)
    const jinkou = scoreWait(countTiles([4]), 4, [], sc, 4)
    expect(jinkou.fan).toBe(2)
    expect(jinkou.multiplier).toBe(4)
    expect(jinkou.yaku).toEqual(expect.arrayContaining(['金钩钓', '对对胡']))

    // 将金钩钓 (4组2/5/8碰 + 单钓5万 -> 将对3 + 金钩钓1 = 4番 -> 16倍)
    const jiangJinkou = scoreWait(
      countTiles([4]),
      4,
      [
        { type: 'pon', tiles: [1, 1, 1] },
        { type: 'pon', tiles: [7, 7, 7] },
        { type: 'pon', tiles: [10, 10, 10] },
        { type: 'pon', tiles: [13, 13, 13] },
      ],
      sc,
      0,
    )
    expect(jiangJinkou.fan).toBe(4)
    expect(jiangJinkou.multiplier).toBe(16)
    expect(jiangJinkou.yaku).toEqual(expect.arrayContaining(['将对', '金钩钓']))

    // 断幺九 (全 2~8 中张，1番 -> 2倍)
    const duanyaojiu = scoreWait(countTiles(parseMpsz('234567m345678p5p').tiles), 13, [], sc, 0)
    expect(duanyaojiu.fan).toBe(1)
    expect(duanyaojiu.multiplier).toBe(2)
    expect(duanyaojiu.yaku).toContain('断幺九')

    // 将七对 (全 2/5/8 两门七对，必带至少1根 -> 将七对4 + 根1 = 5番 32倍)
    const jiangQidui = scoreWait(countTiles(parseMpsz('225588m225588p2p').tiles), 10, [], sc, 0)
    expect(jiangQidui.fan).toBe(5)
    expect(jiangQidui.multiplier).toBe(32)
    expect(jiangQidui.yaku).toContain('将七对')

    // 十八罗汉 (4组杠 + 单钓 -> 6番 64倍)
    const shibaluohan = scoreWait(
      countTiles([0]),
      0,
      [
        { type: 'minkan', tiles: [1, 1, 1, 1] },
        { type: 'ankan', tiles: [11, 11, 11, 11] },
        { type: 'minkan', tiles: [12, 12, 12, 12] },
        { type: 'minkan', tiles: [15, 15, 15, 15] },
      ],
      sc,
      0,
    )
    expect(shibaluohan.fan).toBe(6)
    expect(shibaluohan.multiplier).toBe(64)
    expect(shibaluohan.yaku).toContain('十八罗汉')
  })

  it('scores Hongzhong no-laizi bonus and qingyise', () => {
    const hz = getRuleset('hongzhong', { hzAllowSevenPairs: true })
    const noHz = scoreWait(countTiles(parseMpsz('123456m789p2345s').tiles), 22, [], hz, 0)
    expect(noHz.fan).toBe(1)
    expect(noHz.multiplier).toBe(2)
    expect(noHz.yaku).toContain('无红中')

    // 含红中赖子时无“无红中”加番，且仍可成清一色
    const withHz = scoreWait(countTiles(parseMpsz('111234567899m7z').tiles), 0, [], hz, 0)
    expect(withHz.yaku).toContain('清一色')
    expect(withHz.yaku).not.toContain('无红中')
  })

  it('scores Riichi yaku and multiplier tiers', () => {
    const riichi = getRuleset('riichi', {})
    // 门清清一色 (6番 -> 跳满 12倍)
    const chinitsu = scoreWait(countTiles(parseMpsz('1112345678999m').tiles), 4, [], riichi, 0)
    expect(chinitsu.fan).toBeGreaterThanOrEqual(6)
    expect(chinitsu.multiplier).toBeGreaterThanOrEqual(12)
    expect(chinitsu.yaku).toContain('清一色')

    // 断幺九 + 平和 (2番 -> 2倍)
    const tanpin = scoreWait(countTiles(parseMpsz('234567m345p2256s').tiles), 21, [], riichi, 0)
    expect(tanpin.fan).toBeGreaterThanOrEqual(2)
    expect(tanpin.multiplier).toBeGreaterThanOrEqual(2)
    expect(tanpin.yaku).toEqual(expect.arrayContaining(['断幺九', '平和']))
  })

  it('scores Guangdong hunyise and qingyise', () => {
    const gd = getRuleset('guangdong', { gdSubMode: 'tuidaohu' })
    const hunyise = scoreWait(countTiles(parseMpsz('123456789m1112z').tiles), 28, [], gd, 0)
    expect(hunyise.fan).toBe(2)
    expect(hunyise.multiplier).toBe(4)
    expect(hunyise.yaku).toContain('混一色')

    // 广东十三幺
    const kokushi = scoreWait(countTiles(parseMpsz('19m19p19s1234567z').tiles), 0, [], gd, 0)
    expect(kokushi.multiplier).toBe(256)
    expect(kokushi.yaku).toContain('十三幺')
  })

  it('scores Guobiao yaku and warns when below 8 fan', () => {
    const gb = getRuleset('guobiao', {})

    // 清龙 (16) + 缺一门 (1) + 门前清 (2) + 平和 (2) = 21 番
    const qinglong = scoreWait(countTiles(parseMpsz('123456789m234p5p').tiles), 13, [], gb, 0)
    expect(qinglong.fan).toBe(21)
    expect(qinglong.yaku).toEqual(expect.arrayContaining(['清龙', '平和', '门前清']))

    // 不足8番提示：123m 345p 678s 234m 5p (门清2 + 平和2 = 4番)
    const low = analyzeHand({
      ruleset: 'guobiao',
      handTiles: parseMpsz('123m345p678s234m5p').tiles,
      melds: [],
      ownDiscards: [],
      visibleTiles: [],
      houseRules: {},
    })
    expect(low.waits[0].score?.label).toContain('不够8番')
    expect(low.warnings[0]).toContain('不足 8 番')
  })

  it('verifies every PATTERN_GUIDES handMpsz and tryHandMpsz is valid', () => {
    for (const ruleset of ['sichuan', 'hongzhong', 'guangdong', 'guobiao', 'riichi'] as RulesetId[]) {
      for (const pattern of PATTERN_GUIDES[ruleset]) {
        const displayTiles = parseMpsz(pattern.handMpsz).tiles
        expect(displayTiles.length + (pattern.melds?.length ?? 0) * 3, `${ruleset} ${pattern.name} handMpsz`).toBe(14)
        const result = analyzeHand({
          ruleset,
          handTiles: parseMpsz(pattern.tryHandMpsz).tiles,
          melds: pattern.melds ?? [],
          ownDiscards: [],
          visibleTiles: [],
          houseRules: ruleset === 'hongzhong' ? { hzAllowSevenPairs: true } : {},
        })
        expect(result.mode, `${ruleset} ${pattern.name}`).toBe('to-draw')
        expect(result.currentShanten, `${ruleset} ${pattern.name}`).toBe(0)
        expect(result.waits.length, `${ruleset} ${pattern.name}`).toBeGreaterThan(0)
        const expectedValue = ruleset === 'guobiao'
          ? Number(pattern.badge.match(/(\d+)\s*番/)?.[1] ?? 0)
          : Number(pattern.badge.match(/(\d+)\s*倍/)?.[1] ?? 1)
        expect(result.maxMultiplier, `${ruleset} ${pattern.name}`).toBe(expectedValue)
      }
    }
  })
})
