import { describe, expect, it } from 'vitest'
import { getDefaultHouseRules, getRuleset } from './rules/registry'

describe('ruleset registry', () => {
  it.each([
    ['sichuan', 108],
    ['hongzhong', 112],
    ['guangdong', 136],
    ['guobiao', 136],
    ['riichi', 136],
  ] as const)('accounts for the physical tile pool in %s', (id, total) => {
    const rules = getRuleset(id)

    expect(rules.tileCopies.reduce((sum, count) => sum + count, 0)).toBe(total)
    expect(rules.allowedTileIds).toEqual(rules.tileCopies.flatMap((count, tile) => count > 0 ? [tile] : []))
  })

  it('limits Sichuan to suited tiles and requires a selectable dingque rule', () => {
    const rules = getRuleset('sichuan')
    const dingqueRules = getRuleset('sichuan', { sichuanDingque: 's' })

    expect(rules.tileCopies.slice(27)).toEqual(Array(7).fill(0))
    expect(rules.allowChi).toBe(false)
    expect(getDefaultHouseRules('sichuan').sichuanDingque).toBeNull()
    expect(dingqueRules.targetTileLimits.slice(18, 27)).toEqual(Array(9).fill(0))
  })

  it('uses only red dragons as Hongzhong wildcards and can make four reds an instant win', () => {
    const rules = getRuleset('hongzhong')

    expect(rules.tileCopies.slice(27, 33)).toEqual(Array(6).fill(0))
    expect(rules.tileCopies[33]).toBe(4)
    expect(rules.defaultLaiziIds).toEqual([33])
    expect(rules.targetTileLimits[33]).toBe(0)
    expect(getDefaultHouseRules('hongzhong').hzFourHongzhongInstantWin).toBe(true)
  })

  it('keeps Riichi seven pairs strict and includes all 34 tile kinds', () => {
    const rules = getRuleset('riichi')

    expect(rules.allowedTileIds).toHaveLength(34)
    expect(rules.sevenPairsAllowQuad).toBe(false)
    expect(rules.allowKokushi).toBe(true)
  })

  it('switches Guangdong chi availability with the selected submode', () => {
    const defaultRules = getRuleset('guangdong')
    const chickenHandRules = getRuleset('guangdong', { gdSubMode: 'jipinghu' })
    const ghostTileRules = getRuleset('guangdong', { gdGhostTile: 4 })

    expect(defaultRules.allowChi).toBe(false)
    expect(chickenHandRules.allowChi).toBe(true)
    expect(chickenHandRules.houseRules.gdSubMode).toBe('jipinghu')
    expect(ghostTileRules.defaultLaiziIds).toEqual([4])
    expect(ghostTileRules.targetTileLimits[4]).toBe(4)
  })
})
