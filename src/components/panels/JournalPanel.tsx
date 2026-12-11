import { useEffect, useMemo, useState } from 'react';
import { exportJournalMarkdown, exportJournalPlainText } from '../../engine/journal';
import { useCampaignStore } from '../../store/useCampaignStore';
import { VoiceRecorderBar } from '../VoiceRecorderBar';

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Expandable Story Writing Workspace & Auto-Log Journal panel.
 * Supports Compact Sidebar <-> Split-View (~45vw) writing mode,
 * Scene management, Auto-Log toggle, tag/search filtering, and .md/.txt export.
 */
export function JournalPanel() {
  const campaignName = useCampaignStore((s) => s.campaign.name);
  const entries = useCampaignStore((s) => s.campaign.journal);
  const audioClips = useCampaignStore((s) => s.campaign.audioClips);
  const autoLog = useCampaignStore((s) => s.campaign.journalAutoLog);
  const sceneCount = useCampaignStore((s) => s.campaign.oracle.sceneCount);

  const setAutoLogEnabled = useCampaignStore((s) => s.setAutoLogEnabled);
  const addJournalEntry = useCampaignStore((s) => s.addJournalEntry);
  const updateJournalEntry = useCampaignStore((s) => s.updateJournalEntry);
  const deleteJournalEntry = useCampaignStore((s) => s.deleteJournalEntry);
  const incrementSceneCount = useCampaignStore((s) => s.incrementSceneCount);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedSplitView, setExpandedSplitView] = useState(false);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.body.toLowerCase().includes(q) ||
        e.tags.some((t) => t.toLowerCase().includes(q)),
    );
  }, [entries, searchQuery]);

  useEffect(() => {
    if (entries.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !entries.some((e) => e.id === selectedId)) {
      setSelectedId(entries[entries.length - 1]!.id);
    }
  }, [entries, selectedId]);

  const activeEntry = useMemo(
    () => entries.find((e) => e.id === selectedId) ?? entries[entries.length - 1] ?? null,
    [entries, selectedId],
  );

  const handleNewScene = () => {
    const nextNum = entries.length === 0 ? Math.max(1, sceneCount) : Math.max(sceneCount + 1, entries.length + 1);
    if (entries.length > 0) {
      incrementSceneCount();
    }
    const id = addJournalEntry({
      sceneNumber: nextNum,
      title: `Scene ${nextNum}`,
      body: '',
    });
    setSelectedId(id);
  };

  const handleExportMd = () => {
    const md = exportJournalMarkdown(campaignName, entries, audioClips);
    const slug = (campaignName.trim() || 'campaign').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    triggerDownload(`${slug}-journal.md`, md, 'text/markdown;charset=utf-8');
  };

  const handleExportTxt = () => {
    const txt = exportJournalPlainText(campaignName, entries);
    const slug = (campaignName.trim() || 'campaign').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    triggerDownload(`${slug}-journal.txt`, txt, 'text/plain;charset=utf-8');
  };

  const containerStyle: React.CSSProperties = expandedSplitView
    ? {
        position: 'fixed',
        top: '48px',
        right: 0,
        bottom: 0,
        width: '45vw',
        minWidth: '380px',
        zIndex: 900,
        background: 'var(--bg-primary)',
        borderLeft: '2px solid var(--border-subtle)',
        boxShadow: '-8px 0 24px rgba(0, 0, 0, 0.35)',
        padding: '0.75rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.6rem',
        overflowY: 'auto',
      }
    : {
        display: 'flex',
        flexDirection: 'column',
        gap: '0.6rem',
        padding: '0.25rem',
      };

  return (
    <div style={containerStyle} data-testid="journal-panel">
      {/* Header controls */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
          <button type="button" className="th-btn" onClick={handleNewScene}>
            + New Scene
          </button>
          <button
            type="button"
            className="th-btn"
            aria-pressed={expandedSplitView}
            onClick={() => setExpandedSplitView((v) => !v)}
          >
            {expandedSplitView ? 'Compact View' : 'Split-View'}
          </button>
        </div>

        <label style={{ fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
          <input
            type="checkbox"
            checked={autoLog}
            onChange={(e) => setAutoLogEnabled(e.target.checked)}
          />
          Auto-Log
        </label>
      </div>

      {/* Search & Export row */}
      <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
        <input
          type="search"
          placeholder="Search scenes or tags..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{ flex: 1 }}
        />
        <button type="button" className="th-btn" onClick={handleExportMd} title="Export Markdown">
          .md
        </button>
        <button type="button" className="th-btn" onClick={handleExportTxt} title="Export Plain Text">
          .txt
        </button>
      </div>

      {/* Scene selector */}
      {filteredEntries.length > 0 && (
        <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
          <select
            aria-label="Active journal scene"
            value={activeEntry?.id ?? ''}
            onChange={(e) => setSelectedId(e.target.value)}
            style={{ flex: 1 }}
          >
            {filteredEntries.map((entry) => (
              <option key={entry.id} value={entry.id}>
                Scene {entry.sceneNumber} — {entry.title}
              </option>
            ))}
          </select>
          {activeEntry && (
            <button
              type="button"
              className="th-btn"
              aria-label="Delete active scene"
              onClick={() => deleteJournalEntry(activeEntry.id)}
            >
              ×
            </button>
          )}
        </div>
      )}

      {/* Active Scene Editor */}
      {activeEntry ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', flex: 1 }}>
          <input
            type="text"
            aria-label="Scene title"
            value={activeEntry.title}
            onChange={(e) => updateJournalEntry(activeEntry.id, { title: e.target.value })}
            placeholder="Scene title..."
          />
          <input
            type="text"
            aria-label="Scene tags"
            value={activeEntry.tags.join(', ')}
            onChange={(e) =>
              updateJournalEntry(activeEntry.id, {
                tags: e.target.value
                  .split(',')
                  .map((t) => t.trim())
                  .filter(Boolean),
              })
            }
            placeholder="Tags (comma-separated)..."
          />
          <textarea
            aria-label="Scene prose"
            value={activeEntry.body}
            onChange={(e) => updateJournalEntry(activeEntry.id, { body: e.target.value })}
            placeholder="Write your solo story here... Rolls & Oracle results appear automatically when Auto-Log is enabled."
            rows={expandedSplitView ? 22 : 12}
            style={{
              width: '100%',
              flex: 1,
              resize: 'vertical',
              fontFamily: 'inherit',
              lineHeight: 1.5,
              padding: '0.5rem',
            }}
          />
        </div>
      ) : (
        <div
          style={{
            padding: '0.75rem',
            border: '1px dashed var(--border-subtle)',
            borderRadius: '6px',
            fontSize: '0.82rem',
            color: 'var(--text-muted)',
          }}
        >
          No scenes yet. Click <strong>+ New Scene</strong> or enable <strong>Auto-Log</strong> and
          roll dice or an Oracle check to begin Scene 1 automatically.
        </div>
      )}

      <VoiceRecorderBar activeJournalEntryId={activeEntry?.id ?? null} />
    </div>
  );
}
