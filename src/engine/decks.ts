import { putBlob } from '../storage/blobStore';
import type {
  BlobHash,
  CardDeck,
  CardDefinition,
  DrawnCard,
  LayerId,
} from '../types/campaign';

const DEFAULT_CARD_BACK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 280">
  <rect x="4" y="4" width="192" height="272" rx="14" fill="#23273a" stroke="#c8a86b" stroke-width="5"/>
  <rect x="16" y="16" width="168" height="248" rx="8" fill="none" stroke="#c8a86b" stroke-width="2" stroke-dasharray="6 4"/>
  <polygon points="100,66 138,140 100,214 62,140" fill="#2f3550" stroke="#c8a86b" stroke-width="3"/>
  <circle cx="100" cy="140" r="18" fill="#c8a86b" fill-opacity="0.22" stroke="#c8a86b" stroke-width="2.5"/>
  <circle cx="100" cy="140" r="5" fill="#c8a86b"/>
</svg>`;

export const DEFAULT_CARD_BACK_SVG_DATA_URL = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(DEFAULT_CARD_BACK_SVG)}`;

const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|avif|svg)$/i;
const DEFAULT_DECK_WIDTH = 120;
const DEFAULT_DECK_HEIGHT = 170;

let drawnIdSeq = 0;

function createDrawnId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `card-${crypto.randomUUID()}`;
  }
  return `card-${Date.now().toString(36)}-${++drawnIdSeq}`;
}

/**
 * Filters a file list (e.g., from folder webkitdirectory selection) down to valid image files.
 */
export function filterImageFiles(files: readonly File[]): File[] {
  return files.filter((file) => {
    if (!file || !file.name || file.name.startsWith('.')) return false;
    if (file.type && file.type.startsWith('image/')) return true;
    return IMAGE_EXT_RE.test(file.name);
  });
}

/**
 * Creates an immutable initial CardDeck state with drawPile populated in card order.
 */
export function createDeckState(opts: {
  id: string;
  name: string;
  backBlobHash: BlobHash | null;
  cards: CardDefinition[];
  layerId: LayerId;
  x: number;
  y: number;
  zIndex: number;
  width?: number;
  height?: number;
}): CardDeck {
  return {
    id: opts.id,
    name: opts.name,
    backBlobHash: opts.backBlobHash,
    cards: opts.cards.map((c) => ({ ...c })),
    drawPile: opts.cards.map((c) => c.id),
    discardPile: [],
    layerId: opts.layerId,
    x: opts.x,
    y: opts.y,
    width: opts.width ?? DEFAULT_DECK_WIDTH,
    height: opts.height ?? DEFAULT_DECK_HEIGHT,
    zIndex: opts.zIndex,
  };
}

/**
 * Pure Fisher-Yates shuffle with injectable deterministic RNG.
 */
export function shufflePile<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const raw = rng();
    const clamped = Number.isFinite(raw) ? Math.min(0.999999999, Math.max(0, raw)) : 0;
    const j = Math.floor(clamped * (i + 1));
    const tmp = result[i]!;
    result[i] = result[j]!;
    result[j] = tmp;
  }
  return result;
}

/**
 * Pops up to `count` cards from the top (end) of `deck.drawPile` and lays them out
 * in a non-overlapping horizontal spread beside the deck.
 */
export function drawFromDeck(
  deck: CardDeck,
  count: number,
  startZ: number,
  opts?: { faceUp?: boolean; spreadGap?: number },
): { deck: CardDeck; drawn: DrawnCard[] } {
  const requested = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  const actualCount = Math.min(requested, deck.drawPile.length);
  if (actualCount === 0) {
    return { deck, drawn: [] };
  }

  const nextDrawPile = [...deck.drawPile];
  const cardsById = new Map(deck.cards.map((c) => [c.id, c]));
  const faceUp = opts?.faceUp ?? true;
  const spreadGap = opts?.spreadGap ?? 16;
  const drawn: DrawnCard[] = [];

  for (let i = 0; i < actualCount; i += 1) {
    const cardId = nextDrawPile.pop();
    if (!cardId) break;
    const def = cardsById.get(cardId);
    if (!def) continue;

    drawn.push({
      id: createDrawnId(),
      deckId: deck.id,
      cardId: def.id,
      name: def.name,
      faceBlobHash: def.faceBlobHash,
      backBlobHash: deck.backBlobHash,
      layerId: deck.layerId,
      x: deck.x + deck.width + 24 + i * (deck.width + spreadGap),
      y: deck.y,
      width: deck.width,
      height: deck.height,
      zIndex: startZ + i,
      faceUp,
      rotation: 0,
      locked: false,
    });
  }

  return {
    deck: {
      ...deck,
      drawPile: nextDrawPile,
    },
    drawn,
  };
}

/**
 * Moves a drawn card's cardId onto the deck's discardPile.
 */
export function discardDrawnCard(deck: CardDeck, card: DrawnCard): CardDeck {
  if (card.deckId !== deck.id) return deck;
  if (deck.discardPile.includes(card.cardId)) return deck;
  return {
    ...deck,
    discardPile: [...deck.discardPile, card.cardId],
  };
}

/**
 * Returns a drawn card's cardId back into the deck's drawPile (top, bottom, or shuffled in).
 */
export function returnCardToDeck(
  deck: CardDeck,
  card: DrawnCard,
  position: 'top' | 'bottom' | 'shuffle',
  rng: () => number = Math.random,
): CardDeck {
  if (card.deckId !== deck.id) return deck;
  const filtered = deck.drawPile.filter((id) => id !== card.cardId);
  let nextDrawPile: string[];
  if (position === 'bottom') {
    nextDrawPile = [card.cardId, ...filtered];
  } else if (position === 'shuffle') {
    nextDrawPile = shufflePile([...filtered, card.cardId], rng);
  } else {
    nextDrawPile = [...filtered, card.cardId];
  }
  return {
    ...deck,
    drawPile: nextDrawPile,
    discardPile: deck.discardPile.filter((id) => id !== card.cardId),
  };
}

/**
 * Recalls all drawn and discarded cards belonging to `deck` back into `deck.drawPile`,
 * preserving cards from other decks untouched.
 */
export function recallAllToDeck(
  deck: CardDeck,
  allDrawnCards: readonly DrawnCard[],
): { deck: CardDeck; remainingDrawnCards: DrawnCard[] } {
  const remainingDrawnCards: DrawnCard[] = [];
  const recalledIds = new Set<string>(deck.drawPile);
  const nextDrawPile = [...deck.drawPile];

  for (const cardId of deck.discardPile) {
    if (!recalledIds.has(cardId)) {
      recalledIds.add(cardId);
      nextDrawPile.push(cardId);
    }
  }

  for (const drawn of allDrawnCards) {
    if (drawn.deckId === deck.id) {
      if (!recalledIds.has(drawn.cardId)) {
        recalledIds.add(drawn.cardId);
        nextDrawPile.push(drawn.cardId);
      }
    } else {
      remainingDrawnCards.push(drawn);
    }
  }

  return {
    deck: {
      ...deck,
      drawPile: nextDrawPile,
      discardPile: [],
    },
    remainingDrawnCards,
  };
}

function renderPlayingCardSvg(rank: string, suitSymbol: string, color: string, label: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 280">
  <rect x="4" y="4" width="192" height="272" rx="14" fill="#fbf9f4" stroke="#2c2e38" stroke-width="4"/>
  <text x="20" y="38" font-family="Georgia, serif" font-size="28" font-weight="bold" fill="${color}">${rank}</text>
  <text x="20" y="64" font-family="Georgia, serif" font-size="24" fill="${color}">${suitSymbol}</text>
  <text x="100" y="158" text-anchor="middle" font-family="Georgia, serif" font-size="68" fill="${color}">${suitSymbol}</text>
  <text x="100" y="205" text-anchor="middle" font-family="sans-serif" font-size="13" fill="#555">${label}</text>
  <text x="180" y="254" text-anchor="end" font-family="Georgia, serif" font-size="28" font-weight="bold" fill="${color}">${rank}</text>
</svg>`;
}

/**
 * Generates a complete offline 54-card standard playing card deck (52 cards + 2 Jokers)
 * as crisp SVG blobs stored once in IndexedDB via `putBlob`.
 */
export async function generateStandardPlayingCardDeckBlobs(): Promise<{
  backBlobHash: BlobHash;
  cards: CardDefinition[];
}> {
  const encoder = new TextEncoder();
  const backBlobHash = await putBlob(
    encoder.encode(DEFAULT_CARD_BACK_SVG),
    'image/svg+xml',
    'standard-deck-back.svg',
  );

  const suits: ReadonlyArray<{ name: string; symbol: string; color: string }> = [
    { name: 'Spades', symbol: '♠', color: '#1b1d24' },
    { name: 'Hearts', symbol: '♥', color: '#c62828' },
    { name: 'Diamonds', symbol: '♦', color: '#c62828' },
    { name: 'Clubs', symbol: '♣', color: '#1b1d24' },
  ];
  const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

  const cards: CardDefinition[] = [];
  for (const suit of suits) {
    for (const rank of ranks) {
      const name = `${rank} of ${suit.name}`;
      const svg = renderPlayingCardSvg(rank, suit.symbol, suit.color, name);
      const faceBlobHash = await putBlob(
        encoder.encode(svg),
        'image/svg+xml',
        `${rank}-${suit.name.toLowerCase()}.svg`,
      );
      cards.push({
        id: `std-${rank.toLowerCase()}-${suit.name.toLowerCase()}`,
        name,
        faceBlobHash,
      });
    }
  }

  for (const [idx, color, label] of [
    [1, '#c62828', 'Red Joker'],
    [2, '#1b1d24', 'Black Joker'],
  ] as const) {
    const svg = renderPlayingCardSvg('★', '🃏', color, label);
    const faceBlobHash = await putBlob(
      encoder.encode(svg),
      'image/svg+xml',
      `joker-${idx}.svg`,
    );
    cards.push({
      id: `std-joker-${idx}`,
      name: label,
      faceBlobHash,
    });
  }

  return { backBlobHash, cards };
}
