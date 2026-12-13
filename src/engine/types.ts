export type TileId = number
export type SuitKey = 'm' | 'p' | 's' | 'z'
export type RulesetId = 'sichuan' | 'hongzhong' | 'guangdong' | 'guobiao' | 'riichi'
export type GuangdongMode = 'tuidaohu' | 'jipinghu'
export type MeldType = 'chi' | 'pon' | 'minkan' | 'ankan'

export interface AkaFives {
  m?: number
  p?: number
  s?: number
}

export interface ParsedMpsz {
  tiles: TileId[]
  akaFives: Required<AkaFives>
}

export interface Meld {
  type: MeldType
  tiles: TileId[]
}

export interface HouseRules {
  sichuanDingque?: Exclude<SuitKey, 'z'> | null
  sichuanMaxFan?: number
  sichuanFanNaming?: 'zero-base' | 'one-base'
  sichuanDuanYaoJiu?: boolean
  sichuanMenQing?: boolean
  hzAllowSevenPairs?: boolean
  hzFourHongzhongInstantWin?: boolean
  hzNoLaiziDouble?: boolean
  hzAllowDianpaoNoLaizi?: boolean
  riichiUseAkaDora?: boolean
  riichiRoundWind?: 27 | 28 | 29 | 30
  riichiSeatWind?: 27 | 28 | 29 | 30
  riichiDoraIndicators?: TileId[]
  riichiIsRiichi?: boolean
  gdSubMode?: GuangdongMode
  gdGhostTile?: TileId | null
  gdMinFan?: number
}

export interface RulesetConfig {
  id: RulesetId
  name: string
  shortName: string
  totalTiles: 108 | 112 | 136
  allowedTileIds: readonly TileId[]
  tileCopies: readonly number[]
  targetTileLimits: readonly number[]
  allowChi: boolean
  allowPon: boolean
  allowKan: boolean
  allowSevenPairs: boolean
  sevenPairsAllowQuad: boolean
  allowKokushi: boolean
  defaultLaiziIds: readonly TileId[]
  houseRules: HouseRules
}

export interface HandContext {
  ruleset: RulesetId
  handTiles: TileId[]
  akaFives?: AkaFives
  melds: Meld[]
  ownDiscards: TileId[]
  visibleTiles: TileId[]
  houseRules: HouseRules
}

export interface WaitScore {
  fan: number
  multiplier: number
  yaku: string[]
  label: string
}

export interface WaitDetail {
  tile: TileId
  remaining: number
  isKaraten: boolean
  score?: WaitScore
}

export interface ImprovingTile {
  tile: TileId
  remaining: number
}

export interface DiscardOption {
  discardTile: TileId
  shantenAfter: number
  isReceding: boolean
  ukeireTotal: number
  ukeireTypes: ImprovingTile[]
  tags: string[]
  waits?: WaitDetail[]
  maxMultiplier?: number
}

export interface AnalysisResult {
  mode: 'to-draw' | 'to-discard' | 'invalid'
  currentShanten: number
  impliedMelds: number
  maxMultiplier?: number
  warnings: string[]
  waits: WaitDetail[]
  ukeireToAdvance: ImprovingTile[]
  discards: DiscardOption[]
  computeTimeMs: number
}
