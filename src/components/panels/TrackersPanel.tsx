import { useState } from 'react';
import { useCampaignStore } from '../../store/useCampaignStore';
import { ClockSvg } from '../canvas/CanvasClockItem';

const CLOCK_SEGMENT_CHOICES = [4, 6, 8, 10, 12] as const;

/**
 * Sidebar panel for managing visual SVG Progress Clocks (4/6/8/10/12 segments)
 * and numeric Counters, with 1-click "Pin to Table" support.
 */
export function TrackersPanel() {
  const trackers = useCampaignStore((s) => s.campaign.trackers);
  const addTracker = useCampaignStore((s) => s.addTracker);
  const stepTracker = useCampaignStore((s) => s.stepTracker);
  const toggleTrackerPinToCanvas = useCampaignStore((s) => s.toggleTrackerPinToCanvas);
  const deleteTracker = useCampaignStore((s) => s.deleteTracker);

  const [name, setName] = useState('');
  const [kind, setKind] = useState<'clock' | 'counter'>('clock');
  const [segments, setSegments] = useState<number>(6);
  const [maxStr, setMaxStr] = useState('');
  const [color, setColor] = useState('#5865f2');

  const handleAdd = () => {
    const parsedMax = maxStr.trim() ? Number.parseInt(maxStr, 10) : undefined;
    addTracker({
      name: name.trim() || (kind === 'clock' ? 'Progress Clock' : 'Counter'),
      kind,
      segments,
      max: kind === 'counter' && parsedMax && Number.isFinite(parsedMax) ? parsedMax : undefined,
      color,
    });
    setName('');
    setMaxStr('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '0.25rem' }}>
      <section
        aria-label="Create Tracker"
        style={{
          border: '1px solid var(--th-border)',
          borderRadius: '6px',
          padding: '0.55rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.4rem',
        }}
      >
        <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>New Clock or Counter</div>

        <input
          type="text"
          placeholder="Tracker Name (e.g. Alert Level)"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
          <select
            aria-label="Tracker kind"
            value={kind}
            onChange={(e) => setKind(e.target.value as 'clock' | 'counter')}
            style={{ flex: 1 }}
          >
            <option value="clock">Progress Clock</option>
            <option value="counter">Numeric Counter</option>
          </select>

          {kind === 'clock' ? (
            <select
              aria-label="Clock segments"
              value={segments}
              onChange={(e) => setSegments(Number(e.target.value))}
            >
              {CLOCK_SEGMENT_CHOICES.map((seg) => (
                <option key={seg} value={seg}>
                  {seg} segs
                </option>
              ))}
            </select>
          ) : (
            <input
              type="number"
              min={1}
              placeholder="Max (opt)"
              value={maxStr}
              onChange={(e) => setMaxStr(e.target.value)}
              style={{ width: '90px' }}
            />
          )}

          <input
            type="color"
            aria-label="Tracker color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            style={{ width: '32px', height: '28px', padding: 0, border: 'none' }}
          />
        </div>

        <button type="button" className="th-btn" onClick={handleAdd}>
          + Add {kind === 'clock' ? 'Clock' : 'Counter'}
        </button>
      </section>

      <section aria-label="Active Trackers" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        {trackers.length === 0 ? (
          <div style={{ fontSize: '0.8rem', color: 'var(--th-text-muted)' }}>
            No clocks or counters yet. Create one above to track danger, quests, or resources.
          </div>
        ) : (
          trackers.map((tracker) => (
            <div
              key={tracker.id}
              style={{
                border: '1px solid var(--th-border)',
                borderRadius: '6px',
                padding: '0.5rem',
                background: 'var(--th-bg-secondary)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem',
              }}
            >
              {tracker.kind === 'clock' ? (
                <ClockSvg
                  segments={tracker.segments}
                  filled={tracker.filled}
                  color={tracker.color}
                  size={60}
                  label={tracker.name}
                  onStep={(d) => stepTracker(tracker.id, d)}
                />
              ) : (
                <div
                  style={{
                    minWidth: '60px',
                    textAlign: 'center',
                    fontSize: '1.15rem',
                    fontWeight: 700,
                    color: tracker.color,
                    padding: '0.4rem',
                    borderRadius: '6px',
                    background: 'var(--th-bg-tertiary)',
                  }}
                >
                  {tracker.filled}
                  {tracker.max !== undefined ? `/${tracker.max}` : ''}
                </div>
              )}

              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                <div style={{ fontWeight: 600, fontSize: '0.85rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {tracker.name}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="th-btn"
                    aria-label={`Decrease ${tracker.name}`}
                    onClick={() => stepTracker(tracker.id, -1)}
                  >
                    −
                  </button>
                  <button
                    type="button"
                    className="th-btn"
                    aria-label={`Increase ${tracker.name}`}
                    onClick={() => stepTracker(tracker.id, 1)}
                  >
                    +
                  </button>
                  <button
                    type="button"
                    className="th-btn"
                    aria-pressed={tracker.pinnedToCanvas}
                    onClick={() => toggleTrackerPinToCanvas(tracker.id)}
                  >
                    {tracker.pinnedToCanvas ? 'Unpin' : 'Pin to Table'}
                  </button>
                  <button
                    type="button"
                    className="th-btn"
                    aria-label={`Delete ${tracker.name}`}
                    onClick={() => deleteTracker(tracker.id)}
                  >
                    ×
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
