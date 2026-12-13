import type { HouseRules } from '../types'
import { makeRuleset, makeTileCopies } from './common'

export const riichiDefaultHouseRules: HouseRules = {
  riichiUseAkaDora: true,
  riichiRoundWind: 27,
  riichiSeatWind: 27,
  riichiDoraIndicators: [],
  riichiIsRiichi: false,
}

export const riichiRuleset = makeRuleset({
  id: 'riichi',
  name: '日本立直麻将',
  shortName: '日本立直',
  totalTiles: 136,
  tileCopies: makeTileCopies(true),
  allowChi: true,
  allowPon: true,
  allowKan: true,
  allowSevenPairs: true,
  sevenPairsAllowQuad: false,
  allowKokushi: true,
  defaultLaiziIds: [],
  houseRules: riichiDefaultHouseRules,
})
