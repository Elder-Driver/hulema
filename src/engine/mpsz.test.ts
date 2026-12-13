import { describe, expect, it } from 'vitest'
import { formatMpsz, parseMpsz } from './mpsz'

describe('MPSZ hand notation', () => {
  it('parses and formats ordinary suited and honor tiles in canonical order', () => {
    const hand = parseMpsz('123m456p789s1122z')

    expect(hand.tiles).toEqual([0, 1, 2, 12, 13, 14, 24, 25, 26, 27, 27, 28, 28])
    expect(formatMpsz(hand.tiles)).toBe('123m456p789s1122z')
  })

  it('keeps red fives as metadata while counting them as physical fives', () => {
    const hand = parseMpsz('0m55p0s')

    expect(hand.tiles).toEqual([4, 13, 13, 22])
    expect(hand.akaFives).toEqual({ m: 1, p: 0, s: 1 })
    expect(formatMpsz(hand.tiles, hand.akaFives)).toBe('0m55p0s')
  })

  it.each(['123', '12x', '8z', '11111z', '0z', '1m!'])('rejects malformed or impossible notation: %s', (input) => {
    expect(() => parseMpsz(input)).toThrow()
  })

  it('accepts whitespace between groups without changing tile counts', () => {
    expect(parseMpsz('123m 456p').tiles).toEqual([0, 1, 2, 12, 13, 14])
  })
})
