import { useRef, useState, type ChangeEvent } from 'react';
import { Download, Upload } from 'lucide-react';
import { exportCampaignArchive, importCampaignArchive } from '../../storage/archive';
import { useCampaignStore } from '../../store/useCampaignStore';
import { formatErrorMessage, readFileAsBytes } from './panelUtils';

export interface ArchiveControlsProps {
  onError: (message: string | null) => void;
}

function slugifyCampaignName(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return slug || 'campaign';
}

/**
 * Export and Import buttons for portable .hermit ZIP campaign archives.
 */
export function ArchiveControls({ onError }: ArchiveControlsProps) {
  const campaign = useCampaignStore((s) => s.campaign);
  const setCampaign = useCampaignStore((s) => s.setCampaign);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);

  const handleExport = async () => {
    onError(null);
    setBusy(true);
    try {
      const bytes = await exportCampaignArchive(campaign);
      const blob = new Blob([new Uint8Array(bytes)], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      try {
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `${slugifyCampaignName(campaign.name)}.hermit`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      onError(formatErrorMessage(err, 'Failed to export .hermit archive.'));
    } finally {
      setBusy(false);
    }
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    onError(null);
    setBusy(true);
    try {
      const bytes = await readFileAsBytes(file);
      const imported = await importCampaignArchive(bytes);
      setCampaign(imported);
    } catch (err) {
      onError(formatErrorMessage(err, 'Failed to import .hermit archive.'));
    } finally {
      input.value = '';
      setBusy(false);
    }
  };

  return (
    <div className="th-toolbar-group" role="group" aria-label="Archive">
      <button type="button" className="th-btn" disabled={busy} onClick={handleExport}>
        <Download size={14} aria-hidden="true" />
        <span>Export .hermit</span>
      </button>
      <button
        type="button"
        className="th-btn"
        disabled={busy}
        onClick={() => fileInputRef.current?.click()}
      >
        <Upload size={14} aria-hidden="true" />
        <span>Import .hermit</span>
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept=".hermit,.zip"
        className="th-sr-only"
        aria-label="Import .hermit archive"
        onChange={handleImportFile}
      />
    </div>
  );
}
