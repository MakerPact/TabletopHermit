import { useEffect, useMemo, useRef, useState } from 'react';
import { formatDurationMs, MicRecorderController } from '../audio/micRecorder';
import { putBlob } from '../storage/blobStore';
import { useBlobUrl } from '../storage/blobUrlCache';
import { useCampaignStore } from '../store/useCampaignStore';
import type { AudioClip } from '../types/campaign';

function extensionForMime(mimeType: string): string {
  if (mimeType.includes('ogg')) return 'ogg';
  if (mimeType.includes('mp4')) return 'm4a';
  return 'webm';
}

function AudioClipRow({
  clip,
  onRename,
  onDelete,
}: {
  clip: AudioClip;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
}) {
  const blobUrl = useBlobUrl(clip.blobHash);
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(clip.title);

  const handleSaveTitle = () => {
    const clean = draftTitle.trim();
    if (clean && clean !== clip.title) {
      onRename(clip.id, clean);
    }
    setEditing(false);
  };

  const handleDownload = () => {
    if (!blobUrl) return;
    const ext = extensionForMime(clip.mimeType);
    const slug = clip.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'voice-note';
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = `${slug}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div
      style={{
        border: '1px solid var(--th-border)',
        borderRadius: '6px',
        padding: '0.4rem',
        background: 'var(--th-bg-secondary)',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.35rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', justifyContent: 'space-between' }}>
        {editing ? (
          <input
            type="text"
            aria-label="Edit clip title"
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            onBlur={handleSaveTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSaveTitle();
              if (e.key === 'Escape') {
                setDraftTitle(clip.title);
                setEditing(false);
              }
            }}
            style={{ flex: 1, fontSize: '0.78rem' }}
            autoFocus
          />
        ) : (
          <button
            type="button"
            className="th-btn"
            style={{ flex: 1, textAlign: 'left', fontSize: '0.78rem', overflow: 'hidden', textOverflow: 'ellipsis' }}
            title="Click to rename voice clip"
            onClick={() => {
              setDraftTitle(clip.title);
              setEditing(true);
            }}
          >
            🎙️ {clip.title}
          </button>
        )}

        <span style={{ fontSize: '0.72rem', color: 'var(--th-text-muted)', fontVariantNumeric: 'tabular-nums' }}>
          {formatDurationMs(clip.durationMs)}
        </span>

        <button
          type="button"
          className="th-btn"
          disabled={!blobUrl}
          onClick={handleDownload}
          title="Download audio clip"
          aria-label={`Download ${clip.title}`}
        >
          ↓
        </button>
        <button
          type="button"
          className="th-btn"
          onClick={() => onDelete(clip.id)}
          title="Delete audio clip"
          aria-label={`Delete ${clip.title}`}
        >
          ×
        </button>
      </div>

      {blobUrl ? (
        <audio controls src={blobUrl} style={{ width: '100%', height: '30px' }} />
      ) : (
        <div style={{ fontSize: '0.74rem', color: 'var(--th-text-muted)' }}>
          Loading audio clip…
        </div>
      )}
    </div>
  );
}

export interface VoiceRecorderBarProps {
  activeJournalEntryId: string | null;
}

/**
 * Offline Microphone Voice Recorder bar with Record / Pause / Resume / Stop,
 * live mm:ss timer, RMS level meter, device selector, guaranteed stream cleanup
 * on unmount or campaign switch, and inline AudioClip playback list.
 */
export function VoiceRecorderBar({ activeJournalEntryId }: VoiceRecorderBarProps) {
  const campaignId = useCampaignStore((s) => s.campaign.id);
  const journal = useCampaignStore((s) => s.campaign.journal);
  const audioClips = useCampaignStore((s) => s.campaign.audioClips);
  const addJournalEntry = useCampaignStore((s) => s.addJournalEntry);
  const addAudioClip = useCampaignStore((s) => s.addAudioClip);
  const renameAudioClip = useCampaignStore((s) => s.renameAudioClip);
  const deleteAudioClip = useCampaignStore((s) => s.deleteAudioClip);

  const controllerRef = useRef<MicRecorderController | null>(null);
  if (!controllerRef.current) {
    controllerRef.current = new MicRecorderController();
  }

  const [recordingState, setRecordingState] = useState<'idle' | 'recording' | 'paused'>('idle');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [level01, setLevel01] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');

  // Discover available microphones best-effort
  useEffect(() => {
    let cancelled = false;
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.enumerateDevices) {
      void navigator.mediaDevices
        .enumerateDevices()
        .then((list) => {
          if (cancelled) return;
          setDevices(list.filter((d) => d.kind === 'audioinput'));
        })
        .catch(() => {
          // Ignore device enumeration errors prior to permission grant.
        });
    }
    return () => {
      cancelled = true;
    };
  }, []);

  // Guaranteed OS mic release on unmount OR campaign switch (Review Focus #2)
  useEffect(() => {
    const ctrl = controllerRef.current;
    return () => {
      ctrl?.dispose();
      setRecordingState('idle');
      setElapsedMs(0);
      setLevel01(0);
    };
  }, [campaignId]);

  // Live elapsed timer tick while recording
  useEffect(() => {
    if (recordingState !== 'recording') return;
    const timer = window.setInterval(() => {
      setElapsedMs(controllerRef.current?.getElapsedMs() ?? 0);
    }, 250);
    return () => window.clearInterval(timer);
  }, [recordingState]);

  const visibleClips = useMemo(() => {
    if (!activeJournalEntryId) return audioClips;
    const entry = journal.find((j) => j.id === activeJournalEntryId);
    if (!entry) return audioClips;
    const idSet = new Set(entry.audioClipIds);
    return audioClips.filter((c) => idSet.has(c.id));
  }, [activeJournalEntryId, journal, audioClips]);

  const handleStart = async () => {
    setErrorMsg(null);
    try {
      await controllerRef.current!.start({
        deviceId: selectedDeviceId || undefined,
        onLevel: (lvl) => setLevel01(lvl),
      });
      setElapsedMs(0);
      setRecordingState('recording');
    } catch (err) {
      controllerRef.current?.dispose();
      setRecordingState('idle');
      setLevel01(0);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start microphone recording.');
    }
  };

  const handlePause = () => {
    controllerRef.current?.pause();
    setRecordingState('paused');
    setLevel01(0);
  };

  const handleResume = () => {
    controllerRef.current?.resume();
    setRecordingState('recording');
  };

  const handleStop = async () => {
    try {
      const result = await controllerRef.current!.stop();
      setRecordingState('idle');
      setElapsedMs(0);
      setLevel01(0);

      if (result.bytes.length === 0) return;

      let targetEntryId = activeJournalEntryId;
      if (!targetEntryId) {
        targetEntryId = addJournalEntry({ sceneNumber: 1, title: 'Scene 1', body: '' });
      }

      const ext = extensionForMime(result.mimeType);
      const blobHash = await putBlob(
        result.bytes,
        result.mimeType,
        `voice-note-${Date.now()}.${ext}`,
      );

      addAudioClip({
        title: `Voice Note ${audioClips.length + 1}`,
        blobHash,
        mimeType: result.mimeType,
        durationMs: result.durationMs,
        attachToJournalEntryId: targetEntryId,
      });
    } catch (err) {
      controllerRef.current?.dispose();
      setRecordingState('idle');
      setLevel01(0);
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save voice recording.');
    }
  };

  return (
    <section
      aria-label="Voice Journal Recorder"
      style={{
        border: '1px solid var(--th-border)',
        borderRadius: '6px',
        padding: '0.5rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.45rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem' }}>
        <span style={{ fontWeight: 600, fontSize: '0.82rem' }}>Voice Journal</span>
        <span
          aria-live="polite"
          style={{ fontSize: '0.78rem', fontVariantNumeric: 'tabular-nums', color: recordingState === 'recording' ? '#ef4444' : 'var(--th-text-muted)' }}
        >
          {recordingState === 'recording' ? '● REC ' : recordingState === 'paused' ? '❚❚ PAUSED ' : ''}
          {formatDurationMs(elapsedMs)}
        </span>
      </div>

      {devices.length > 1 && (
        <select
          aria-label="Microphone input"
          value={selectedDeviceId}
          onChange={(e) => setSelectedDeviceId(e.target.value)}
          disabled={recordingState !== 'idle'}
          style={{ fontSize: '0.78rem' }}
        >
          <option value="">Default Microphone</option>
          {devices.map((d, idx) => (
            <option key={d.deviceId || idx} value={d.deviceId}>
              {d.label || `Microphone ${idx + 1}`}
            </option>
          ))}
        </select>
      )}

      <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
        {recordingState === 'idle' ? (
          <button type="button" className="th-btn" onClick={() => void handleStart()}>
            ● Record
          </button>
        ) : (
          <>
            {recordingState === 'recording' ? (
              <button type="button" className="th-btn" onClick={handlePause}>
                Pause
              </button>
            ) : (
              <button type="button" className="th-btn" onClick={handleResume}>
                Resume
              </button>
            )}
            <button type="button" className="th-btn" onClick={() => void handleStop()}>
              ■ Stop &amp; Save
            </button>
          </>
        )}

        {/* Live RMS volume meter */}
        <div
          aria-hidden="true"
          style={{
            flex: 1,
            height: '8px',
            borderRadius: '4px',
            background: 'var(--th-bg-tertiary)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${Math.round(level01 * 100)}%`,
              height: '100%',
              background: recordingState === 'recording' ? '#22c55e' : 'var(--th-accent)',
              transition: 'width 80ms linear',
            }}
          />
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          style={{
            fontSize: '0.78rem',
            padding: '0.4rem',
            borderRadius: '4px',
            background: 'rgba(239, 68, 68, 0.14)',
            border: '1px solid #ef4444',
            color: 'var(--th-text-primary)',
          }}
        >
          {errorMsg}
        </div>
      )}

      {visibleClips.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          {visibleClips.map((clip) => (
            <AudioClipRow
              key={clip.id}
              clip={clip}
              onRename={renameAudioClip}
              onDelete={deleteAudioClip}
            />
          ))}
        </div>
      )}
    </section>
  );
}
