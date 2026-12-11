import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { FolderOpen, Plus, Trash2 } from 'lucide-react';
import {
  deleteCampaign,
  listCampaigns,
  loadCampaign,
  saveCampaign,
  type CampaignSummary,
} from '../../storage/blobStore';
import { flushAutoSave, useCampaignStore } from '../../store/useCampaignStore';
import { createDefaultCampaign } from '../../types/defaults';
import { formatErrorMessage } from './panelUtils';

/**
 * IndexedDB campaign manager supporting rename, create, switch, and delete-with-confirm.
 */
export function CampaignManager() {
  const campaign = useCampaignStore((s) => s.campaign);
  const saveStatus = useCampaignStore((s) => s.saveStatus);
  const renameCampaign = useCampaignStore((s) => s.renameCampaign);
  const setCampaign = useCampaignStore((s) => s.setCampaign);

  const [campaigns, setCampaigns] = useState<CampaignSummary[]>([]);
  const [renameDraft, setRenameDraft] = useState(campaign.name);
  const [newCampaignName, setNewCampaignName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [managerError, setManagerError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    setRenameDraft(campaign.name);
  }, [campaign.id, campaign.name]);

  useEffect(() => {
    setConfirmDeleteId(null);
  }, [campaign.id]);

  const refreshCampaigns = useCallback(async () => {
    setCampaigns(await listCampaigns());
  }, []);

  useEffect(() => {
    let active = true;
    listCampaigns()
      .then((items) => {
        if (active) setCampaigns(items);
      })
      .catch((err) => {
        if (active) setManagerError(formatErrorMessage(err, 'Failed to list campaigns.'));
      });
    return () => {
      active = false;
    };
  }, [campaign.id, campaign.name, saveStatus]);

  const persistCurrentCampaign = async () => {
    await flushAutoSave();
    await saveCampaign(useCampaignStore.getState().campaign);
  };

  const handleRenameSubmit = (e: FormEvent) => {
    e.preventDefault();
    renameCampaign(renameDraft);
  };

  const handleCreateCampaign = async (e: FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setIsBusy(true);
    setManagerError(null);
    try {
      await persistCurrentCampaign();
      const created = createDefaultCampaign(newCampaignName.trim() || 'Untitled Campaign');
      await saveCampaign(created);
      setCampaign(created);
      setNewCampaignName('');
      await refreshCampaigns();
    } catch (err) {
      setManagerError(formatErrorMessage(err, 'Failed to create campaign.'));
    } finally {
      setIsBusy(false);
    }
  };

  const handleSwitchCampaign = async (id: string) => {
    if (id === campaign.id || isBusy) return;
    setIsBusy(true);
    setManagerError(null);
    try {
      await persistCurrentCampaign();
      const loaded = await loadCampaign(id);
      if (!loaded) {
        setManagerError('Selected campaign could not be loaded.');
        await refreshCampaigns();
        return;
      }
      setCampaign(loaded);
      setConfirmDeleteId(null);
      await refreshCampaigns();
    } catch (err) {
      setManagerError(formatErrorMessage(err, 'Failed to switch campaign.'));
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmDelete = async (id: string) => {
    if (isBusy) return;
    setIsBusy(true);
    setManagerError(null);
    try {
      await deleteCampaign(id);
      setConfirmDeleteId(null);
      const remaining = await listCampaigns();
      if (id === campaign.id) {
        const nextSummary = remaining[0];
        const loaded = nextSummary ? await loadCampaign(nextSummary.id) : null;
        if (loaded) {
          setCampaign(loaded);
        } else {
          const fallback = createDefaultCampaign('Untitled Campaign');
          await saveCampaign(fallback);
          setCampaign(fallback);
        }
      }
      await refreshCampaigns();
    } catch (err) {
      setManagerError(formatErrorMessage(err, 'Failed to delete campaign.'));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <>
      <div className="th-section">
        <h4 className="th-section-title">Active Campaign</h4>
        <form className="th-row-actions" onSubmit={handleRenameSubmit}>
          <input
            type="text"
            className="th-input"
            style={{ flex: 1, minWidth: 0 }}
            aria-label="Campaign name"
            value={renameDraft}
            onChange={(e) => setRenameDraft(e.target.value)}
          />
          <button type="submit" className="th-btn">
            Rename
          </button>
        </form>
      </div>

      <div className="th-section">
        <h4 className="th-section-title">Campaigns</h4>
        <form className="th-row-actions" onSubmit={handleCreateCampaign}>
          <input
            type="text"
            className="th-input"
            style={{ flex: 1, minWidth: 0 }}
            aria-label="New campaign name"
            placeholder="New campaign name..."
            value={newCampaignName}
            onChange={(e) => setNewCampaignName(e.target.value)}
          />
          <button type="submit" className="th-btn th-btn-primary">
            <Plus size={14} aria-hidden="true" />
            <span>New</span>
          </button>
        </form>

        {managerError && (
          <div className="th-error-banner" role="alert">
            <span className="th-error-message">{managerError}</span>
          </div>
        )}

        <ul className="th-list" aria-label="Saved campaigns">
          {campaigns.map((item) => {
            const isCurrent = item.id === campaign.id;
            const isConfirming = confirmDeleteId === item.id;
            return (
              <li key={item.id} className={`th-list-item ${isCurrent ? 'is-active' : ''}`}>
                <div className="th-list-item-main">
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.name}
                  </span>
                  {isCurrent && <span className="th-badge">Active</span>}
                </div>

                <div className="th-row-actions">
                  {!isCurrent && (
                    <button
                      type="button"
                      className="th-btn th-btn-ghost th-btn-icon"
                      aria-label={`Open campaign ${item.name}`}
                      onClick={() => handleSwitchCampaign(item.id)}
                    >
                      <FolderOpen size={14} aria-hidden="true" />
                    </button>
                  )}

                  {isConfirming ? (
                    <>
                      <button
                        type="button"
                        className="th-btn th-btn-danger"
                        aria-label={`Confirm delete ${item.name}`}
                        onClick={() => handleConfirmDelete(item.id)}
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        className="th-btn th-btn-ghost"
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="th-btn th-btn-ghost th-btn-icon"
                      aria-label={`Delete campaign ${item.name}`}
                      onClick={() => setConfirmDeleteId(item.id)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
