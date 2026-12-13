import { describe, expect, it } from 'vitest'
import { parseMpsz } from './mpsz'
import { getRuleset } from './rules/registry'
import { calculateSevenPairsShanten, calculateShanten, enumerateWaits } from './shanten'

function countsOf(tiles: readonly number[]): number[] {
  const counts = Array<number>(34).fill(0)
  for (const tile of tiles) counts[tile] += 1
  return counts
}

describe('structural shanten', () => {
  it('recognizes a standard four-meld-and-pair win', () => {
    const hand = parseMpsz('123m456p789s11122z').tiles

    expect(calculateShanten(countsOf(hand), getRuleset('riichi')).shanten).toBe(-1)
  })

  it('does not count a fifth-copy honor trap as tenpai', () => {
    const hand = parseMpsz('1111222333444z').tiles

    expect(hand).toHaveLength(13)
    expect(calculateShanten(countsOf(hand), getRuleset('riichi')).shanten).toBe(1)
    expect(enumerateWaits(countsOf(hand), getRuleset('riichi'), Array(34).fill(0))).toEqual([])
  })

  it('lets Sichuan dingque remove an otherwise complete pair from the legal target', () => {
    const hand = parseMpsz('123456m789222p88s').tiles
    const rules = getRuleset('sichuan')
    const dingque = getRuleset('sichuan', { sichuanDingque: 's' })

    expect(calculateShanten(countsOf(hand), rules).shanten).toBe(-1)
    expect(calculateShanten(countsOf(hand), dingque).shanten).toBe(1)
  })

  it('finds all nine waits and their 23 remaining copies in the terminal-rich hand', () => {
    const hand = parseMpsz('1112345678999m').tiles
    const waits = enumerateWaits(countsOf(hand), getRuleset('sichuan'), Array(34).fill(0))

    expect(calculateShanten(countsOf(hand), getRuleset('sichuan')).shanten).toBe(0)
    expect(waits.map((wait) => wait.tile)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
    expect(waits.reduce((sum, wait) => sum + wait.remaining, 0)).toBe(23)
  })

  it('recognizes a pair wait with four open melds and one concealed five', () => {
    const hand = countsOf([4])
    const waits = enumerateWaits(hand, getRuleset('sichuan'), Array(34).fill(0), 4)

    expect(calculateShanten(hand, getRuleset('sichuan'), 4).shanten).toBe(0)
    expect(waits).toEqual([{ tile: 4, remaining: 3, isKaraten: false }])
  })

  it('reports all winning shapes and separates strict Riichi seven-pairs distance', () => {
    const hand = countsOf(parseMpsz('11112233445566m').tiles)
    const quadPairs = getRuleset('sichuan')
    const strictPairs = getRuleset('riichi')

    expect(calculateSevenPairsShanten(hand, quadPairs)).toBe(-1)
    expect(calculateSevenPairsShanten(hand, strictPairs)).toBe(1)
    expect(calculateShanten(hand, quadPairs)).toMatchObject({ shanten: -1, patterns: expect.arrayContaining(['standard', 'seven-pairs']) })
    expect(calculateShanten(hand, strictPairs)).toMatchObject({ shanten: -1, patterns: ['standard'] })
  })

  it('counts the Hongzhong wildcard as each of 27 suited waits or a wildcard wait', () => {
    const tiles = [...parseMpsz('123456m789p234s').tiles, 33]
    const counts = countsOf(tiles)
    const rules = getRuleset('hongzhong')
    const waits = enumerateWaits(counts, rules, Array(34).fill(0))

    expect(calculateShanten(counts, rules).shanten).toBe(0)
    expect(waits).toHaveLength(28)
    expect(waits.map((wait) => wait.tile)).toContain(33)
  })

  it('uses two Hongzhong wildcards to complete seven pairs', () => {
    const tiles = [...parseMpsz('112233445567m').tiles, 33, 33]

    expect(calculateShanten(countsOf(tiles), getRuleset('hongzhong')).shanten).toBe(-1)
  })

  it('lets a Guangdong ghost tile stand for its own suited value inside a sequence', () => {
    const tiles = [...parseMpsz('123m46m789p234s11z').tiles, 4]
    const rules = getRuleset('guangdong', { gdGhostTile: 4 })

    expect(calculateShanten(countsOf(tiles), rules).shanten).toBe(-1)
  })

  it('supports thirteen-sided kokushi and a Guangdong ghost-tile pair', () => {
    const terminals = parseMpsz('19m19p19s1234567z').tiles
    const rules = getRuleset('guangdong', { gdGhostTile: 4 })

    expect(calculateShanten(countsOf(terminals), rules).shanten).toBe(0)
    expect(calculateShanten(countsOf([...terminals, 4]), rules).shanten).toBe(-1)
  })

  it('keeps a structurally valid wait visible as karaten after its final copy is seen', () => {
    const hand = parseMpsz('123m56p789s11122z').tiles
    const visible = Array<number>(34).fill(0)
    visible[12] = 4
    const waits = enumerateWaits(countsOf(hand), getRuleset('riichi'), visible)

    expect(waits.find((wait) => wait.tile === 12)).toEqual({ tile: 12, remaining: 0, isKaraten: true })
  })

  it('returns only waits that become complete across deterministic random 13-tile hands', () => {
    let state = 0x5eed1234
    const next = () => {
      state ^= state << 13
      state ^= state >>> 17
      state ^= state << 5
      return state >>> 0
    }
    const rules = getRuleset('riichi')
    const emptyVisible = Array<number>(34).fill(0)

    for (let sample = 0; sample < 120; sample += 1) {
      let counts: number[] | undefined
      for (let attempt = 0; attempt < 200 && !counts; attempt += 1) {
        const winningCounts = Array<number>(34).fill(0)
        let legal = true
        for (let group = 0; group < 4; group += 1) {
          const isSequence = next() % 2 === 0
          let groupTiles: number[]
          if (isSequence) {
            const suitOffset = (next() % 3) * 9
            const start = next() % 7
            groupTiles = [suitOffset + start, suitOffset + start + 1, suitOffset + start + 2]
          } else {
            const tile = next() % 34
            groupTiles = [tile, tile, tile]
          }
          for (const tile of groupTiles) {
            winningCounts[tile] += 1
            if (winningCounts[tile] > 4) legal = false
          }
        }
        const pairTile = next() % 34
        winningCounts[pairTile] += 2
        if (winningCounts[pairTile] > 4) legal = false
        if (legal) {
          winningCounts[pairTile] -= 1
          counts = winningCounts
        }
      }
      expect(counts, `could not generate hand ${sample}`).toBeDefined()
      const hand = counts!
      expect(hand.reduce((sum, count) => sum + count, 0)).toBe(13)
      expect(calculateShanten(hand, rules).shanten).toBe(0)
      for (const wait of enumerateWaits(hand, rules, emptyVisible)) {
        const drawn = [...hand]
        drawn[wait.tile] += 1
        expect(calculateShanten(drawn, rules).shanten, `sample ${sample}, tile ${wait.tile}`).toBe(-1)
      }
    }
  })
})
