import type { HouseRules } from '../types'
import { makeRuleset, makeTileCopies } from './common'

export const sichuanDefaultHouseRules: HouseRules = {
  sichuanDingque: null,
  sichuanMaxFan: 99,
  sichuanFanNaming: 'zero-base',
  sichuanDuanYaoJiu: false,
  sichuanMenQing: false,
}

export const sichuanRuleset = makeRuleset({
  id: 'sichuan',
  name: '四川血战到底',
  shortName: '川麻',
  totalTiles: 108,
  tileCopies: makeTileCopies(false),
  allowChi: false,
  allowPon: true,
  allowKan: true,
  allowSevenPairs: true,
  sevenPairsAllowQuad: true,
  allowKokushi: false,
  defaultLaiziIds: [],
  houseRules: sichuanDefaultHouseRules,
})
