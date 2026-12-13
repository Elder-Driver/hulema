import type { HouseRules, RulesetConfig, RulesetId } from '../types'
import { assertTileId, tileSuit } from '../mpsz'
import { guangdongDefaultHouseRules, guangdongRuleset } from './guangdong'
import { guobiaoDefaultHouseRules, guobiaoRuleset } from './guobiao'
import { hongzhongDefaultHouseRules, hongzhongRuleset } from './hongzhong'
import { riichiDefaultHouseRules, riichiRuleset } from './riichi'
import { sichuanDefaultHouseRules, sichuanRuleset } from './sichuan'

const RULESETS: Record<RulesetId, RulesetConfig> = {
  sichuan: sichuanRuleset,
  hongzhong: hongzhongRuleset,
  guangdong: guangdongRuleset,
  guobiao: guobiaoRuleset,
  riichi: riichiRuleset,
}

const DEFAULTS: Record<RulesetId, HouseRules> = {
  sichuan: sichuanDefaultHouseRules,
  hongzhong: hongzhongDefaultHouseRules,
  guangdong: guangdongDefaultHouseRules,
  guobiao: guobiaoDefaultHouseRules,
  riichi: riichiDefaultHouseRules,
}

export function getDefaultHouseRules(id: RulesetId): HouseRules {
  const rules = DEFAULTS[id]
  return { ...rules, riichiDoraIndicators: rules.riichiDoraIndicators ? [...rules.riichiDoraIndicators] : undefined }
}

export function getRuleset(id: RulesetId, overrides: HouseRules = {}): RulesetConfig {
  const base = RULESETS[id]
  const houseRules = { ...getDefaultHouseRules(id), ...overrides }
  const defaultLaiziIds = [...base.defaultLaiziIds]
  if (id === 'guangdong' && houseRules.gdGhostTile != null) {
    assertTileId(houseRules.gdGhostTile)
    defaultLaiziIds.push(houseRules.gdGhostTile)
  }
  const targetTileLimits = [...base.tileCopies]
  if (id === 'hongzhong') targetTileLimits[33] = 0
  if (id === 'sichuan' && houseRules.sichuanDingque) {
    for (let tile = 0; tile < 27; tile += 1) {
      if (tileSuit(tile) === houseRules.sichuanDingque) targetTileLimits[tile] = 0
    }
  }
  const allowChi = id === 'guangdong' ? houseRules.gdSubMode === 'jipinghu' : base.allowChi
  const allowSevenPairs = id === 'hongzhong'
    ? houseRules.hzAllowSevenPairs === true
    : base.allowSevenPairs

  return {
    ...base,
    allowChi,
    allowSevenPairs,
    tileCopies: [...base.tileCopies],
    targetTileLimits,
    allowedTileIds: [...base.allowedTileIds],
    defaultLaiziIds,
    houseRules,
  }
}
