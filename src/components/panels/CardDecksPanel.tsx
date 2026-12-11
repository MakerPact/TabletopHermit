import { useRef, useState, type ChangeEvent, type InputHTMLAttributes } from 'react';
import { FolderOpen, ImagePlus, RotateCcw, Shuffle, Sparkles, Trash2 } from 'lucide-react';
import {
  filterImageFiles,
  generateStandardPlayingCardDeckBlobs,
} from '../../engine/decks';
import { putBlob } from '../../storage/blobStore';
import { useCampaignStore } from '../../store/useCampaignStore';
import type { BlobHash, CardDefinition } from '../../types/campaign';

const FOLDER_INPUT_ATTRS = {
  webkitdirectory: '',
  directory: '',
} as unknown as InputHTMLAttributes<HTMLInputElement>;

/**
 * Right-drawer panel for importing image folders or multi-file card decks,
 * spawning the built-in 54-card standard playing card deck, and managing
 * draw, spread, shuffle, discard, and recall actions.
 */
export function CardDecksPanel() {
  const decks = useCampaignStore((s) => s.campaign.decks);
  const createDeck = useCampaignStore((s) => s.createDeck);
  const renameDeck = useCampaignStore((s) => s.renameDeck);
  const shuffleDeck = useCampaignStore((s) => s.shuffleDeck);
  const drawCardsFromDeck = useCampaignStore((s) => s.drawCardsFromDeck);
  const recallDeck = useCampaignStore((s) => s.recallDeck);
  const deleteDeck = useCampaignStore((s) => s.deleteDeck);

  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const facesInputRef = useRef<HTMLInputElement | null>(null);
  const backInputRef = useRef<HTMLInputElement | null>(null);

  const [deckName, setDeckName] = useState('');
  const [backFile, setBackFile] = useState<File | null>(null);
  const [drawCounts, setDrawCounts] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const importFilesAsDeck = async (rawFiles: FileList | null) => {
    if (!rawFiles || rawFiles.length === 0) return;
    const validImages = filterImageFiles(Array.from(rawFiles));
    if (validImages.length === 0) {
      setStatusMsg('No valid image files found in selection.');
      return;
    }

    setBusy(true);
    setStatusMsg(null);
    try {
      let backBlobHash: BlobHash | null = null;
      if (backFile) {
        const backBytes = new Uint8Array(await backFile.arrayBuffer());
        backBlobHash = await putBlob(backBytes, backFile.type || 'image/png', backFile.name);
      }

      const cards: CardDefinition[] = [];
      for (let i = 0; i < validImages.length; i += 1) {
        const file = validImages[i]!;
        const bytes = new Uint8Array(await file.arrayBuffer());
        const faceBlobHash = await putBlob(bytes, file.type || 'image/png', file.name);
        cards.push({
          id: `card-def-${Date.now().toString(36)}-${i}`,
          name: file.name.replace(/\.[^.]+$/, ''),
          faceBlobHash,
        });
      }

      createDeck({
        name: deckName.trim() || `Deck ${decks.length + 1}`,
        backBlobHash,
        cards,
      });
      setDeckName('');
      setBackFile(null);
      setStatusMsg(`Created deck with ${cards.length} cards.`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to import deck.');
    } finally {
      setBusy(false);
    }
  };

  const handleSpawnStandardDeck = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const { backBlobHash, cards } = await generateStandardPlayingCardDeckBlobs();
      createDeck({
        name: 'Standard 54-Card Deck',
        backBlobHash,
        cards,
      });
      setStatusMsg('Spawned 54-card playing card deck.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to create standard deck.');
    } finally {
      setBusy(false);
    }
  };

  const handleBackChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    e.target.value = '';
    setBackFile(file);
  };

  return (
    <section className="th-panel-section" aria-label="Card Decks">
      <div className="th-panel-header">
        <h3>Card Decks</h3>
      </div>

      <p className="th-muted-text" style={{ margin: '0 0 6px', fontSize: 11 }}>
        Tip: Hover or select any drawn card and <strong>hold Z</strong> to view it fullscreen.
      </p>

      <div className="th-stack-sm">
        <input
          type="text"
          placeholder="New deck name (optional)"
          aria-label="New deck name"
          value={deckName}
          onChange={(e) => setDeckName(e.target.value)}
        />

        <div className="th-control-row">
          <button
            type="button"
            className="th-btn"
            disabled={busy}
            onClick={() => backInputRef.current?.click()}
          >
            {backFile ? `Back: ${backFile.name}` : 'Optional Card Back'}
          </button>
          <input
            ref={backInputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={handleBackChange}
          />
        </div>

        <div className="th-control-row">
          <button
            type="button"
            className="th-btn th-btn-primary"
            disabled={busy}
            onClick={() => folderInputRef.current?.click()}
          >
            <FolderOpen size={14} aria-hidden="true" /> Import Folder
          </button>
          <input
            ref={folderInputRef}
            type="file"
            multiple
            hidden
            {...FOLDER_INPUT_ATTRS}
            onChange={(e) => {
              const files = e.target.files;
              void importFilesAsDeck(files).finally(() => {
                e.target.value = '';
              });
            }}
          />

          <button
            type="button"
            className="th-btn"
            disabled={busy}
            onClick={() => facesInputRef.current?.click()}
          >
            <ImagePlus size={14} aria-hidden="true" /> Select Card Images
          </button>
          <input
            ref={facesInputRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              const files = e.target.files;
              void importFilesAsDeck(files).finally(() => {
                e.target.value = '';
              });
            }}
          />
        </div>

        <button
          type="button"
          className="th-btn"
          disabled={busy}
          onClick={() => void handleSpawnStandardDeck()}
        >
          <Sparkles size={14} aria-hidden="true" /> Spawn Standard 54-Card Deck
        </button>

        {statusMsg && <p className="th-muted-text">{statusMsg}</p>}
      </div>

      <div className="th-deck-list">
        {decks.length === 0 ? (
          <p className="th-muted-text">
            Import a folder of oracle/tarot images or spawn the 54-card deck to begin.
          </p>
        ) : (
          decks.map((deck) => {
            const drawN = drawCounts[deck.id] ?? 3;
            return (
              <div key={deck.id} className="th-deck-card">
                <div className="th-control-row">
                  <input
                    type="text"
                    className="th-deck-name-input"
                    aria-label={`Deck name for ${deck.name}`}
                    value={deck.name}
                    onChange={(e) => renameDeck(deck.id, e.target.value)}
                  />
                  <button
                    type="button"
                    className="th-btn th-btn-danger"
                    aria-label={`Delete deck ${deck.name}`}
                    onClick={() => deleteDeck(deck.id)}
                  >
                    <Trash2 size={13} aria-hidden="true" />
                  </button>
                </div>

                <div className="th-deck-meta">
                  <span>{deck.drawPile.length} in deck</span>
                  <span>{deck.discardPile.length} discarded</span>
                </div>

                <div className="th-control-row">
                  <button
                    type="button"
                    className="th-btn th-btn-primary"
                    disabled={deck.drawPile.length === 0}
                    onClick={() => drawCardsFromDeck(deck.id, 1)}
                  >
                    Draw 1
                  </button>
                  <input
                    type="number"
                    className="th-draw-n-input"
                    aria-label={`Draw count for ${deck.name}`}
                    min={1}
                    max={20}
                    value={drawN}
                    onChange={(e) =>
                      setDrawCounts((prev) => ({
                        ...prev,
                        [deck.id]: Math.max(1, Number.parseInt(e.target.value, 10) || 1),
                      }))
                    }
                  />
                  <button
                    type="button"
                    className="th-btn"
                    disabled={deck.drawPile.length === 0}
                    onClick={() => drawCardsFromDeck(deck.id, drawN)}
                  >
                    Draw {drawN}
                  </button>
                </div>

                <div className="th-control-row">
                  <button
                    type="button"
                    className="th-btn"
                    onClick={() => shuffleDeck(deck.id)}
                  >
                    <Shuffle size={13} aria-hidden="true" /> Shuffle
                  </button>
                  {deck.discardPile.length > 0 && (
                    <button
                      type="button"
                      className="th-btn"
                      onClick={() => shuffleDeck(deck.id, { includeDiscard: true })}
                    >
                      Shuffle Discard In
                    </button>
                  )}
                  <button
                    type="button"
                    className="th-btn"
                    onClick={() => recallDeck(deck.id)}
                  >
                    <RotateCcw size={13} aria-hidden="true" /> Recall All
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
