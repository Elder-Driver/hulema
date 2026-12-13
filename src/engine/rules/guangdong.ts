import type { HouseRules } from '../types'
import { makeRuleset, makeTileCopies } from './common'

export const guangdongDefaultHouseRules: HouseRules = {
  gdSubMode: 'tuidaohu',
  gdGhostTile: null,
  gdMinFan: 0,
}

export const guangdongRuleset = makeRuleset({
  id: 'guangdong',
  name: '广东推倒胡 / 鸡平胡',
  shortName: '广东麻将',
  totalTiles: 136,
  tileCopies: makeTileCopies(true),
  allowChi: false,
  allowPon: true,
  allowKan: true,
  allowSevenPairs: true,
  sevenPairsAllowQuad: true,
  allowKokushi: true,
  defaultLaiziIds: [],
  houseRules: guangdongDefaultHouseRules,
})
