import type { HouseRules } from '../types'
import { makeRuleset, makeTileCopies } from './common'

export const hongzhongDefaultHouseRules: HouseRules = {
  hzAllowSevenPairs: true,
  hzFourHongzhongInstantWin: true,
  hzNoLaiziDouble: false,
  hzAllowDianpaoNoLaizi: false,
}

export const hongzhongRuleset = makeRuleset({
  id: 'hongzhong',
  name: '红中赖子麻将',
  shortName: '红中赖子',
  totalTiles: 112,
  tileCopies: makeTileCopies(false, [33, 4]),
  allowChi: false,
  allowPon: true,
  allowKan: true,
  allowSevenPairs: true,
  sevenPairsAllowQuad: true,
  allowKokushi: false,
  defaultLaiziIds: [33],
  houseRules: hongzhongDefaultHouseRules,
})
