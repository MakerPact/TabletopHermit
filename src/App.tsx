import { useCallback, useEffect, useMemo, useState } from 'react';
import { CanvasViewport } from './components/CanvasViewport';
import { CardLightbox } from './components/CardLightbox';
import { Shell, type RightPanelTab } from './components/Shell';
import { TabletopAssetsLayer } from './components/TabletopAssetsLayer';
import { CardDecksPanel } from './components/panels/CardDecksPanel';
import { CharacterSheetPanel } from './components/panels/CharacterSheetPanel';
import { DiceRollerPanel } from './components/panels/DiceRollerPanel';
import { GeneratorsPanel } from './components/panels/GeneratorsPanel';
import { JournalPanel } from './components/panels/JournalPanel';
import { MeaningTablesPanel } from './components/panels/MeaningTablesPanel';
import { OraclePanel } from './components/panels/OraclePanel';
import { TrackersPanel } from './components/panels/TrackersPanel';
import { listCampaigns, loadCampaign, saveCampaign } from './storage/blobStore';
import { useCampaignStore } from './store/useCampaignStore';
import { createDefaultCampaign } from './types/defaults';

const LAST_CAMPAIGN_STORAGE_KEY = 'th-last-campaign';

function readLastCampaignId(): string | null {
  try {
    return localStorage.getItem(LAST_CAMPAIGN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeLastCampaignId(id: string): void {
  try {
    localStorage.setItem(LAST_CAMPAIGN_STORAGE_KEY, id);
  } catch {
    // Ignore storage quota or restricted-context errors.
  }
}

/**
 * Root application component: restores the last active campaign from IndexedDB
 * (falling back to the most recent campaign or a fresh default) and mounts the Shell + CanvasViewport.
 */
export function App() {
  const campaignId = useCampaignStore((s) => s.campaign.id);
  const [hasBooted, setHasBooted] = useState(false);
  const [selectedSheetFieldId, setSelectedSheetFieldId] = useState<string | null>(null);
  const [inspectedCard, setInspectedCard] = useState<{ imageUrl: string; title: string } | null>(
    null,
  );

  const handleInspectCard = useCallback((imageUrl: string, title: string) => {
    setInspectedCard({ imageUrl, title });
  }, []);

  const rightPanelTabs: RightPanelTab[] = useMemo(
    () => [
      { id: 'dice', label: 'Dice', render: () => <DiceRollerPanel /> },
      { id: 'oracle', label: 'Oracle', render: () => <OraclePanel /> },
      { id: 'tables', label: 'Tables', render: () => <MeaningTablesPanel /> },
      { id: 'generators', label: 'Generators', render: () => <GeneratorsPanel /> },
      { id: 'decks', label: 'Decks', render: () => <CardDecksPanel /> },
      {
        id: 'sheets',
        label: 'Sheets',
        render: () => (
          <CharacterSheetPanel
            selectedFieldId={selectedSheetFieldId}
            onSelectField={setSelectedSheetFieldId}
          />
        ),
      },
      { id: 'trackers', label: 'Trackers', render: () => <TrackersPanel /> },
      { id: 'journal', label: 'Journal', render: () => <JournalPanel /> },
    ],
    [selectedSheetFieldId],
  );

  useEffect(() => {
    let cancelled = false;
    let mutatedDuringBoot = false;
    const unsubscribe = useCampaignStore.subscribe(() => {
      mutatedDuringBoot = true;
    });

    const boot = async () => {
      try {
        const lastId = readLastCampaignId();
        if (lastId) {
          const existing = await loadCampaign(lastId);
          if (cancelled || mutatedDuringBoot) return;
          if (existing) {
            useCampaignStore.getState().setCampaign(existing);
            writeLastCampaignId(existing.id);
            return;
          }
        }

        const summaries = await listCampaigns();
        if (cancelled || mutatedDuringBoot) return;
        const latestSummary = summaries[0];
        if (latestSummary) {
          const latest = await loadCampaign(latestSummary.id);
          if (cancelled || mutatedDuringBoot) return;
          if (latest) {
            useCampaignStore.getState().setCampaign(latest);
            writeLastCampaignId(latest.id);
            return;
          }
        }

        if (!cancelled && !mutatedDuringBoot) {
          const current = useCampaignStore.getState().campaign;
          const isBlankDefault =
            current.name === 'Untitled Campaign' &&
            current.drawings.length === 0 &&
            current.stickyNotes.length === 0 &&
            current.assets.length === 0 &&
            current.characterSheets.length === 0 &&
            current.decks.length === 0 &&
            current.journal.length === 0;
          const initialDoc = isBlankDefault ? createDefaultCampaign() : current;
          if (isBlankDefault) {
            useCampaignStore.getState().setCampaign(initialDoc);
          }
          await saveCampaign(initialDoc);
          if (!cancelled) {
            writeLastCampaignId(initialDoc.id);
          }
        }
      } finally {
        unsubscribe();
        if (!cancelled) {
          setHasBooted(true);
        }
      }
    };

    void boot();

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!hasBooted) return;
    writeLastCampaignId(campaignId);
  }, [hasBooted, campaignId]);

  return (
    <Shell
      rightPanelTabs={rightPanelTabs}
      canvasOverlaySlot={
        inspectedCard ? (
          <CardLightbox
            imageUrl={inspectedCard.imageUrl}
            title={inspectedCard.title}
            onClose={() => setInspectedCard(null)}
          />
        ) : null
      }
    >
      <CanvasViewport>
        <TabletopAssetsLayer
          selectedSheetFieldId={selectedSheetFieldId}
          onSelectSheetField={setSelectedSheetFieldId}
          onInspectCard={handleInspectCard}
        />
      </CanvasViewport>
    </Shell>
  );
}

export default App;
