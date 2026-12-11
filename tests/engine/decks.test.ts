import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import {
  createDeckState,
  shufflePile,
  drawFromDeck,
  discardDrawnCard,
  returnCardToDeck,
  recallAllToDeck,
  filterImageFiles,
  generateStandardPlayingCardDeckBlobs,
  DEFAULT_CARD_BACK_SVG_DATA_URL,
} from '../../src/engine/decks';

describe('deck engine', () => {
  const cards = ['c1', 'c2', 'c3'].map((id) => ({
    id,
    name: `${id}.png`,
    faceBlobHash: id.padEnd(64, '0'),
  }));

  it('draws N cards in a non-overlapping horizontal spread and caps cleanly when fewer remain', () => {
    const deck = createDeckState({
      id: 'dk1',
      name: 'Tarot',
      backBlobHash: null,
      cards,
      layerId: 'tok',
      x: 100,
      y: 100,
      zIndex: 10,
    });
    const { deck: after2, drawn: d2 } = drawFromDeck(deck, 2, 20);
    expect(d2).toHaveLength(2);
    expect(after2.drawPile).toHaveLength(1);
    expect(d2[1]!.x).toBeGreaterThan(d2[0]!.x);

    const { deck: after5, drawn: d5 } = drawFromDeck(after2, 5, 30);
    expect(d5).toHaveLength(1);
    expect(after5.drawPile).toHaveLength(0);
  });

  it('supports deterministic shuffle, discard, return-to-bottom, and recall all', () => {
    const deck = createDeckState({
      id: 'dk1',
      name: 'Oracle',
      backBlobHash: null,
      cards,
      layerId: 'tok',
      x: 0,
      y: 0,
      zIndex: 1,
    });
    expect(shufflePile(['a', 'b', 'c'], () => 0)).toEqual(['b', 'c', 'a']);

    const { deck: d1, drawn } = drawFromDeck(deck, 2, 10);
    const afterDiscard = discardDrawnCard(d1, drawn[0]!);
    expect(afterDiscard.discardPile).toEqual([drawn[0]!.cardId]);

    const afterReturn = returnCardToDeck(afterDiscard, drawn[1]!, 'bottom');
    expect(afterReturn.drawPile[0]).toBe(drawn[1]!.cardId);

    const { deck: recalled, remainingDrawnCards } = recallAllToDeck(afterReturn, []);
    expect(recalled.drawPile).toHaveLength(3);
    expect(recalled.discardPile).toHaveLength(0);
    expect(remainingDrawnCards).toHaveLength(0);
  });

  it('filters folder selections down to valid image files only', () => {
    const files = [
      new File(['x'], 'card1.png', { type: 'image/png' }),
      new File(['x'], 'card2.webp', { type: 'image/webp' }),
      new File(['x'], 'readme.txt', { type: 'text/plain' }),
      new File(['x'], '.DS_Store', { type: '' }),
    ];
    expect(filterImageFiles(files).map((f) => f.name)).toEqual(['card1.png', 'card2.webp']);
  });

  it('generates a complete 54-card standard playing card SVG deck stored in blobStore', async () => {
    expect(DEFAULT_CARD_BACK_SVG_DATA_URL).toMatch(/^data:image\/svg\+xml/);
    const result = await generateStandardPlayingCardDeckBlobs();
    expect(result.backBlobHash).toHaveLength(64);
    expect(result.cards).toHaveLength(54);
    expect(new Set(result.cards.map((c) => c.name)).size).toBe(54);
  });
});
