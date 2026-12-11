import { Group, Lock, Trash2, Ungroup, Unlock } from 'lucide-react';
import { useCampaignStore } from '../../store/useCampaignStore';

/**
 * Toolbar group for selection actions: group, ungroup, lock/unlock toggle, and delete.
 */
export function SelectionControls() {
  const campaign = useCampaignStore((s) => s.campaign);
  const selectedDrawingIds = useCampaignStore((s) => s.selectedDrawingIds);
  const selectedEntityId = useCampaignStore((s) => s.selectedEntityId);
  const groupSelectedDrawings = useCampaignStore((s) => s.groupSelectedDrawings);
  const ungroupSelectedDrawings = useCampaignStore((s) => s.ungroupSelectedDrawings);
  const deleteSelectedDrawings = useCampaignStore((s) => s.deleteSelectedDrawings);
  const deleteStickyNote = useCampaignStore((s) => s.deleteStickyNote);
  const mutateCampaign = useCampaignStore((s) => s.mutateCampaign);

  const selectedSet = new Set(selectedDrawingIds);
  const selectedDrawings = campaign.drawings.filter((d) => selectedSet.has(d.id));
  const selectedSticky = selectedEntityId
    ? campaign.stickyNotes.find((n) => n.id === selectedEntityId)
    : undefined;
  const selectedAsset = selectedEntityId
    ? campaign.assets.find((a) => a.id === selectedEntityId)
    : undefined;
  const selectedCard = selectedEntityId
    ? campaign.drawnCards.find((c) => c.id === selectedEntityId)
    : undefined;

  const lockableStates: boolean[] = [
    ...selectedDrawings.map((d) => d.locked),
    ...(selectedSticky ? [selectedSticky.locked] : []),
    ...(selectedAsset ? [selectedAsset.locked] : []),
    ...(selectedCard ? [selectedCard.locked] : []),
  ];
  const hasLockableSelection = lockableStates.length > 0;
  const allSelectedLocked = hasLockableSelection && lockableStates.every(Boolean);
  const hasGroupedSelection = selectedDrawings.some((d) => Boolean(d.groupId));
  const hasDeletableSelection = selectedDrawingIds.length > 0 || Boolean(selectedSticky);

  const handleToggleLock = () => {
    if (!hasLockableSelection) return;
    const nextLocked = !allSelectedLocked;
    mutateCampaign((draft) => {
      for (const drawing of draft.drawings) {
        if (selectedSet.has(drawing.id)) drawing.locked = nextLocked;
      }
      if (selectedEntityId) {
        const note = draft.stickyNotes.find((n) => n.id === selectedEntityId);
        if (note) note.locked = nextLocked;
        const asset = draft.assets.find((a) => a.id === selectedEntityId);
        if (asset) asset.locked = nextLocked;
        const card = draft.drawnCards.find((c) => c.id === selectedEntityId);
        if (card) card.locked = nextLocked;
      }
    });
  };

  const handleDeleteSelection = () => {
    if (selectedDrawingIds.length > 0) deleteSelectedDrawings();
    if (selectedSticky) deleteStickyNote(selectedSticky.id);
  };

  return (
    <div className="th-toolbar-group" role="group" aria-label="Selection actions">
      <button
        type="button"
        className="th-btn"
        disabled={selectedDrawingIds.length < 2}
        onClick={groupSelectedDrawings}
      >
        <Group size={14} aria-hidden="true" />
        <span>Group</span>
      </button>
      <button
        type="button"
        className="th-btn"
        disabled={!hasGroupedSelection}
        onClick={ungroupSelectedDrawings}
      >
        <Ungroup size={14} aria-hidden="true" />
        <span>Ungroup</span>
      </button>
      <button
        type="button"
        className="th-btn"
        disabled={!hasLockableSelection}
        aria-pressed={allSelectedLocked}
        aria-label={allSelectedLocked ? 'Unlock selection' : 'Lock selection'}
        onClick={handleToggleLock}
      >
        {allSelectedLocked ? (
          <Unlock size={14} aria-hidden="true" />
        ) : (
          <Lock size={14} aria-hidden="true" />
        )}
        <span>{allSelectedLocked ? 'Unlock' : 'Lock'}</span>
      </button>
      <button
        type="button"
        className="th-btn th-btn-danger"
        disabled={!hasDeletableSelection}
        onClick={handleDeleteSelection}
      >
        <Trash2 size={14} aria-hidden="true" />
        <span>Delete</span>
      </button>
    </div>
  );
}
