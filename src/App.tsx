import { useEffect, useState } from 'react';
import { CanvasViewport } from './components/CanvasViewport';
import { Shell } from './components/Shell';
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
    <Shell>
      <CanvasViewport />
    </Shell>
  );
}

export default App;
