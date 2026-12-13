import { describe, expect, it } from 'vitest'
import { analyzeHand } from './analyze'
import type { HandContext } from './types'
import { parseMpsz } from './mpsz'

function context(overrides: Partial<HandContext> = {}): HandContext {
  return {
    ruleset: 'riichi', handTiles: parseMpsz('123m56p789s11122z').tiles,
    melds: [], ownDiscards: [], visibleTiles: [], houseRules: {}, ...overrides,
  }
}

describe('hand analysis', () => {
  it('identifies a draw state and accounts for the concealed hand in live waits', () => {
    const result = analyzeHand(context())
    expect(result).toMatchObject({ mode: 'to-draw', currentShanten: 0 })
    expect(result.waits.map((wait) => wait.tile)).toEqual([12, 15])
    expect(result.waits.map((wait) => wait.remaining)).toEqual([4, 4])
  })

  it('counts own discards as seen and warns about Riichi furiten', () => {
    const result = analyzeHand(context({ ownDiscards: [12] }))
    expect(result.waits.find((wait) => wait.tile === 12)?.remaining).toBe(3)
    expect(result.warnings).toContain('舍牌振听：听牌包含自家舍牌，仅可自摸')
  })

  it('rejects malformed turn sizes, invalid meld shapes, and enforces Sichuan missing-suit when unspecified', () => {
    expect(analyzeHand(context({ handTiles: [0, 1, 2] })).mode).toBe('invalid')
    expect(analyzeHand(context({ melds: [{ type: 'chi', tiles: [0, 1, 3] }] })).mode).toBe('invalid')
    // 川麻未指定定缺时：三门手牌不能直接胡，提示需缺一门，并推荐打第三门
    const threeSuit = analyzeHand(context({ ruleset: 'sichuan', handTiles: parseMpsz('123456m789222p88s').tiles }))
    expect(threeSuit.currentShanten).toBeGreaterThan(-1)
    expect(threeSuit.warnings[0]).toMatch(/缺一门/)
    expect(threeSuit.discards[0].discardTile).toBe(25) // 8s

    const oneAwaySuit = analyzeHand(context({ ruleset: 'sichuan', handTiles: parseMpsz('123456m789222p1m8s').tiles }))
    expect(oneAwaySuit.discards[0].discardTile).toBe(25)
    expect(oneAwaySuit.discards[0].tags).toContain('达成缺一门')
    expect(oneAwaySuit.discards[0].shantenAfter).toBe(0)

    // 两门手牌不选定缺也可直接算听牌
    const twoSuitWait = analyzeHand(context({ ruleset: 'sichuan', handTiles: parseMpsz('123456m789123p5m').tiles }))
    expect(twoSuitWait.mode).toBe('to-draw')
    expect(twoSuitWait.currentShanten).toBe(0)
    expect(twoSuitWait.waits.map(w => w.tile)).toEqual([4])
  })

  it('ranks discards by resulting shanten then live ukeire and returns no illegal discard', () => {
    const handTiles = parseMpsz('123m456m789p123s55s').tiles
    const result = analyzeHand(context({ handTiles }))
    expect(result.mode).toBe('to-discard')
    expect(result.discards.length).toBeGreaterThan(0)
    expect(result.discards[0].shantenAfter).toBe(0)
    for (let i = 1; i < result.discards.length; i += 1) {
      const previous = result.discards[i - 1]
      const current = result.discards[i]
      expect(previous.shantenAfter < current.shantenAfter || previous.shantenAfter === current.shantenAfter && previous.ukeireTotal >= current.ukeireTotal).toBe(true)
    }
    expect(result.discards.every((option) => handTiles.includes(option.discardTile))).toBe(true)
  })

  it('prioritizes discarding the Sichuan dingque suit', () => {
    const handTiles = parseMpsz('123m456m789p123s55s').tiles
    const result = analyzeHand(context({ ruleset: 'sichuan', handTiles, houseRules: { sichuanDingque: 'm' } }))
    expect(result.discards[0].tags).toContain('优先打定缺门')
  })

  it('accounts for four melds when analyzing a one-tile Sichuan pair wait', () => {
    const result = analyzeHand(context({
      ruleset: 'sichuan', handTiles: [4], houseRules: { sichuanDingque: 's' },
      melds: [
        { type: 'pon', tiles: [0, 0, 0] }, { type: 'pon', tiles: [1, 1, 1] },
        { type: 'pon', tiles: [11, 11, 11] }, { type: 'pon', tiles: [12, 12, 12] },
      ],
    }))
    expect(result).toMatchObject({ mode: 'to-draw', currentShanten: 0 })
    expect(result.waits[0]).toMatchObject({
      tile: 4,
      remaining: 3,
      isKaraten: false,
      score: { fan: 2, multiplier: 4, yaku: ['金钩钓', '对对胡'] },
    })
  })

  it('counts the proposed discard as seen and marks self-furiten', () => {
    const handTiles = [...parseMpsz('123m56p789s11122z').tiles, 12]
    const option = analyzeHand(context({ handTiles })).discards.find(item => item.discardTile === 12)
    expect(option?.waits?.find(wait => wait.tile === 12)?.remaining).toBe(3)
    expect(option?.tags).toContain('舍牌后振听')
  })

  it('supports partial 3n+1 and 3n+2 hands (e.g. 3334m with implied melds)', () => {
    const waitResult = analyzeHand(context({
      ruleset: 'sichuan',
      houseRules: { sichuanDingque: 's' },
      handTiles: parseMpsz('3334m').tiles,
    }))
    expect(waitResult.mode).toBe('to-draw')
    expect(waitResult.currentShanten).toBe(0)
    expect(waitResult.impliedMelds).toBe(3)
    expect(waitResult.waits.map(w => w.tile)).toEqual([1, 3, 4])
    expect(waitResult.maxMultiplier).toBeGreaterThanOrEqual(1)

    const discardResult = analyzeHand(context({
      ruleset: 'sichuan',
      houseRules: { sichuanDingque: 's' },
      handTiles: parseMpsz('33345m').tiles,
    }))
    expect(discardResult.mode).toBe('to-discard')
    expect(discardResult.discards[0].shantenAfter).toBe(0)
  })
})
