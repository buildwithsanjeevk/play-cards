import { describe, expect, it } from 'vitest'
import { createDeck, dealCards, RANKS, shuffleDeck, SUITS } from './cards'

describe('Call Break cards', () => {
  it('creates a standard 52-card deck with every suit and rank once', () => {
    const deck = createDeck()

    expect(deck).toHaveLength(52)
    expect(new Set(deck.map(({ suit }) => suit))).toEqual(new Set(SUITS))
    expect(new Set(deck.map(({ rank }) => rank))).toEqual(new Set(RANKS))
    expect(new Set(deck.map(({ suit, rank }) => `${suit}-${rank}`)).size).toBe(
      52,
    )
  })

  it('shuffles a copy without losing or duplicating cards', () => {
    const deck = createDeck()
    const shuffled = shuffleDeck(deck, () => 0)

    expect(shuffled).not.toBe(deck)
    expect(deck).toEqual(createDeck())
    expect(shuffled).not.toEqual(deck)
    expect(
      shuffled.map(({ suit, rank }) => `${suit}-${rank}`).sort(),
    ).toEqual(deck.map(({ suit, rank }) => `${suit}-${rank}`).sort())
  })

  it('rejects invalid random values', () => {
    expect(() => shuffleDeck(createDeck(), () => 1)).toThrow(RangeError)
  })

  it('deals every card to four hands of 13', () => {
    const deck = createDeck()
    const hands = dealCards(deck)

    expect(hands).toHaveLength(4)
    expect(hands.map((hand) => hand.length)).toEqual([13, 13, 13, 13])
    expect(
      hands
        .flat()
        .map(({ suit, rank }) => `${suit}-${rank}`)
        .sort(),
    ).toEqual(deck.map(({ suit, rank }) => `${suit}-${rank}`).sort())
  })

  it('deals clockwise starting with the player after the dealer', () => {
    const deck = createDeck()
    const hands = dealCards(deck, 2)

    expect(hands[2][0]).toEqual(deck[0])
    expect(hands[3][0]).toEqual(deck[1])
    expect(hands[0][0]).toEqual(deck[2])
    expect(hands[1][0]).toEqual(deck[3])
  })

  it('rejects a deck that does not contain 52 cards', () => {
    expect(() => dealCards(createDeck().slice(0, 51))).toThrow(RangeError)
  })
})
