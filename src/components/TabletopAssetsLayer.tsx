import { useEffect, useMemo } from 'react';
import { screenToWorld } from '../engine/camera';
import { loadPdfDocument } from '../engine/pdfRuntime';
import { putBlob } from '../storage/blobStore';
import { useCampaignStore } from '../store/useCampaignStore';
import { CanvasClockItem } from './canvas/CanvasClockItem';
import { CharacterSheetItem } from './canvas/CharacterSheetItem';
import { DeckPileItem } from './canvas/DeckPileItem';
import { DrawnCardItem, type CardPeekTarget } from './canvas/DrawnCardItem';
import { ImageAssetItem } from './canvas/ImageAssetItem';
import { PdfAssetItem } from './canvas/PdfAssetItem';
import '../styles/assets.css';

export type { CardPeekTarget };

export interface TabletopAssetsLayerProps {
  selectedSheetFieldId?: string | null;
  onSelectSheetField?: (fieldId: string | null) => void;
  onInspectCard: (imageUrl: string, title: string) => void;
  onHoverCard?: (target: CardPeekTarget | null) => void;
  onSelectedCardPreview?: (target: CardPeekTarget | null) => void;
}

/**
 * Renders all Plan 2 world-space tabletop entities (Maps, Tokens, Multi-PDFs,
 * Character Sheets, Deck Piles, and Drawn Cards) inside CanvasViewport and
 * wires drag-and-drop file ingestion onto the tabletop stage.
 */
export function TabletopAssetsLayer({
  selectedSheetFieldId = null,
  onSelectSheetField,
  onInspectCard,
  onHoverCard,
  onSelectedCardPreview,
}: TabletopAssetsLayerProps) {
  const campaign = useCampaignStore((s) => s.campaign);
  const addImageAsset = useCampaignStore((s) => s.addImageAsset);
  const addPdfAsset = useCampaignStore((s) => s.addPdfAsset);

  const layersById = useMemo(
    () => new Map(campaign.layers.map((layer) => [layer.id, layer])),
    [campaign.layers],
  );

  // Listen for drag-and-drop image/PDF files anywhere on the canvas viewport.
  useEffect(() => {
    const handleDragOver = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) {
        e.preventDefault();
      }
    };

    const handleDrop = async (e: DragEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-testid="canvas-viewport"]')) return;
      const files = e.dataTransfer?.files;
      if (!files || files.length === 0) return;
      e.preventDefault();

      const viewportEl = target.closest('[data-testid="canvas-viewport"]') as HTMLElement | null;
      const rect = viewportEl?.getBoundingClientRect();
      const sx = rect ? e.clientX - rect.left : e.clientX;
      const sy = rect ? e.clientY - rect.top : e.clientY;
      const { viewport, grid } = useCampaignStore.getState().campaign;
      const dropWorld = screenToWorld(sx, sy, viewport);

      for (let i = 0; i < files.length; i += 1) {
        const file = files[i]!;
        const offsetX = Math.round(dropWorld.x + i * 24);
        const offsetY = Math.round(dropWorld.y + i * 24);
        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
        const isImage =
          file.type.startsWith('image/') ||
          /\.(png|jpe?g|webp|gif|svg|avif)$/i.test(file.name);

        if (!isPdf && !isImage) continue;

        const bytes = new Uint8Array(await file.arrayBuffer());
        const blobHash = await putBlob(
          bytes,
          file.type || (isPdf ? 'application/pdf' : 'image/png'),
          file.name,
        );

        if (isPdf) {
          let pageCount = 1;
          try {
            const doc = await loadPdfDocument(blobHash);
            pageCount = doc.numPages;
          } catch {
            pageCount = 1;
          }
          addPdfAsset({
            title: file.name,
            blobHash,
            pageCount,
            x: offsetX,
            y: offsetY,
          });
        } else {
          const isLikelyMap = file.size > 250_000 || /map/i.test(file.name);
          addImageAsset({
            title: file.name,
            blobHash,
            role: isLikelyMap ? 'map' : 'token',
            x: offsetX,
            y: offsetY,
            width: isLikelyMap ? 800 : Math.max(40, grid.size),
            height: isLikelyMap ? 600 : Math.max(40, grid.size),
          });
        }
      }
    };

    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('drop', handleDrop);
    return () => {
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('drop', handleDrop);
    };
  }, [addImageAsset, addPdfAsset]);

  const scale = campaign.viewport.scale;

  return (
    <>
      {campaign.assets.map((asset) => {
        const layer = layersById.get(asset.layerId);
        if (layer && !layer.visible) return null;
        if (asset.kind === 'image') {
          return (
            <ImageAssetItem
              key={asset.id}
              asset={asset}
              scale={scale}
              layerLocked={Boolean(layer?.locked)}
            />
          );
        }
        return (
          <PdfAssetItem
            key={asset.id}
            asset={asset}
            scale={scale}
            layerLocked={Boolean(layer?.locked)}
          />
        );
      })}

      {campaign.characterSheets.map((sheet) => {
        const layer = layersById.get(sheet.layerId);
        if (layer && !layer.visible) return null;
        return (
          <CharacterSheetItem
            key={sheet.id}
            sheet={sheet}
            scale={scale}
            layerLocked={Boolean(layer?.locked)}
            selectedFieldId={selectedSheetFieldId}
            onSelectField={onSelectSheetField}
          />
        );
      })}

      {campaign.decks.map((deck) => {
        const layer = layersById.get(deck.layerId);
        if (layer && !layer.visible) return null;
        return (
          <DeckPileItem
            key={deck.id}
            deck={deck}
            scale={scale}
            layerLocked={Boolean(layer?.locked)}
          />
        );
      })}

      {campaign.drawnCards.map((card) => {
        const layer = layersById.get(card.layerId);
        if (layer && !layer.visible) return null;
        return (
          <DrawnCardItem
            key={card.id}
            card={card}
            scale={scale}
            layerLocked={Boolean(layer?.locked)}
            onInspect={onInspectCard}
            onHoverCard={onHoverCard}
            onSelectedCardPreview={onSelectedCardPreview}
          />
        );
      })}

      {campaign.trackers
        .filter((tracker) => tracker.pinnedToCanvas)
        .map((tracker) => (
          <CanvasClockItem key={tracker.id} tracker={tracker} scale={scale} />
        ))}
    </>
  );
}
