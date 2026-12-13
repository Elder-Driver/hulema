import type { HouseRules } from '../types'
import { makeRuleset, makeTileCopies } from './common'

export const guobiaoDefaultHouseRules: HouseRules = {}

export const guobiaoRuleset = makeRuleset({
  id: 'guobiao',
  name: '国标麻将',
  shortName: '国标',
  totalTiles: 136,
  tileCopies: makeTileCopies(true),
  allowChi: true,
  allowPon: true,
  allowKan: true,
  allowSevenPairs: true,
  sevenPairsAllowQuad: true,
  allowKokushi: true,
  defaultLaiziIds: [],
  houseRules: guobiaoDefaultHouseRules,
})
