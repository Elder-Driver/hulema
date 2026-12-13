import type { TileId } from '../engine/types'

const SUIT_SHORT = ['万', '筒', '条'] as const
const HONOR_SHORT = ['东', '南', '西', '北', '白', '发', '中'] as const
const NUM_ZH = ['一', '二', '三', '四', '五', '六', '七', '八', '九'] as const
const HONOR_FULL = ['东风', '南风', '西风', '北风', '白板', '发财', '红中'] as const

/** 返回简短牌名（如 1万、8筒、白） */
export function tileLabel(tile: TileId): string {
  if (tile < 27) return `${(tile % 9) + 1}${SUIT_SHORT[Math.floor(tile / 9)]}`
  return HONOR_SHORT[tile - 27]
}

/** 返回完整中文牌名（如 一万、四筒、白板） */
export function tileName(tile: TileId): string {
  if (tile < 27) return `${NUM_ZH[tile % 9]}${SUIT_SHORT[Math.floor(tile / 9)]}`
  return HONOR_FULL[tile - 27]
}

/** 返回牌张花色索引：0万 1筒 2条 3字 */
export function tileSuit(tile: TileId): number {
  return Math.floor(tile / 9)
}
