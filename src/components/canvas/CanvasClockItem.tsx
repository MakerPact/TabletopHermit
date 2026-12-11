import { useRef } from 'react';
import { useCanvasDrag } from '../../hooks/useCanvasDrag';
import { useCampaignStore } from '../../store/useCampaignStore';
import type { ClockTracker } from '../../types/campaign';

/**
 * Renders an interactive SVG progress clock divided into `segments` wedges (4/6/8/10/12).
 * Left-click fills +1 segment; right-click clears -1 segment.
 */
export function ClockSvg({
  segments,
  filled,
  color,
  size = 76,
  onStep,
  label,
}: {
  segments: number;
  filled: number;
  color: string;
  size?: number;
  onStep: (delta: number) => void;
  label: string;
}) {
  const safeSegments = Math.max(2, Math.min(12, Math.round(segments)));
  const r = 44;
  const cx = 50;
  const cy = 50;

  const wedges = Array.from({ length: safeSegments }, (_, i) => {
    const startAngle = (i / safeSegments) * Math.PI * 2 - Math.PI / 2;
    const endAngle = ((i + 1) / safeSegments) * Math.PI * 2 - Math.PI / 2;
    const x1 = cx + r * Math.cos(startAngle);
    const y1 = cy + r * Math.sin(startAngle);
    const x2 = cx + r * Math.cos(endAngle);
    const y2 = cy + r * Math.sin(endAngle);
    const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
    const d = `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
    const isFilled = i < filled;
    return (
      <path
        key={i}
        d={d}
        fill={isFilled ? color : 'var(--th-bg-tertiary)'}
        stroke="var(--th-border)"
        strokeWidth="2"
      />
    );
  });

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label={`${label}: ${filled} of ${safeSegments} segments filled`}
      style={{ cursor: 'pointer', display: 'block', userSelect: 'none' }}
      onClick={(e) => {
        e.stopPropagation();
        onStep(1);
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onStep(-1);
      }}
    >
      {wedges}
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--th-text-muted)" strokeWidth="2.5" />
    </svg>
  );
}

export interface CanvasClockItemProps {
  tracker: ClockTracker;
  scale: number;
}

/**
 * Draggable canvas-pinned Progress Clock or Numeric Counter badge.
 */
export function CanvasClockItem({ tracker, scale }: CanvasClockItemProps) {
  const stepTracker = useCampaignStore((s) => s.stepTracker);
  const moveTracker = useCampaignStore((s) => s.moveTracker);
  const toggleTrackerPinToCanvas = useCampaignStore((s) => s.toggleTrackerPinToCanvas);

  const originRef = useRef({ x: tracker.x, y: tracker.y });

  const { onPointerDown } = useCanvasDrag({
    scale,
    onStart: () => {
      originRef.current = { x: tracker.x, y: tracker.y };
    },
    onMove: (dx, dy) => {
      moveTracker(tracker.id, originRef.current.x + dx, originRef.current.y + dy);
    },
  });

  return (
    <div
      data-testid={`canvas-tracker-${tracker.id}`}
      style={{
        position: 'absolute',
        left: `${tracker.x}px`,
        top: `${tracker.y}px`,
        zIndex: tracker.zIndex,
        minWidth: '132px',
        padding: '0.45rem',
        borderRadius: '8px',
        border: '1px solid var(--th-border)',
        background: 'var(--th-bg-secondary)',
        boxShadow: '0 4px 14px rgba(0, 0, 0, 0.28)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '0.35rem',
        userSelect: 'none',
      }}
    >
      <div
        onPointerDown={onPointerDown}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.25rem',
          cursor: 'grab',
          fontSize: '0.78rem',
          fontWeight: 600,
        }}
        title="Drag to reposition tracker"
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {tracker.name}
        </span>
        <button
          type="button"
          className="th-btn"
          style={{ padding: '0.1rem 0.3rem', fontSize: '0.7rem' }}
          title="Unpin from table"
          aria-label={`Unpin ${tracker.name}`}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => toggleTrackerPinToCanvas(tracker.id)}
        >
          ×
        </button>
      </div>

      {tracker.kind === 'clock' ? (
        <ClockSvg
          segments={tracker.segments}
          filled={tracker.filled}
          color={tracker.color}
          size={84}
          label={tracker.name}
          onStep={(d) => stepTracker(tracker.id, d)}
        />
      ) : (
        <div
          style={{
            fontSize: '1.4rem',
            fontWeight: 700,
            color: tracker.color,
            padding: '0.3rem 0.6rem',
            borderRadius: '6px',
            background: 'var(--th-bg-tertiary)',
          }}
        >
          {tracker.filled}
          {tracker.max !== undefined ? ` / ${tracker.max}` : ''}
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
        <button
          type="button"
          className="th-btn"
          aria-label={`Decrease ${tracker.name}`}
          onClick={() => stepTracker(tracker.id, -1)}
        >
          −
        </button>
        <span style={{ fontSize: '0.75rem', fontVariantNumeric: 'tabular-nums' }}>
          {tracker.kind === 'clock' ? `${tracker.filled}/${tracker.segments}` : tracker.filled}
        </span>
        <button
          type="button"
          className="th-btn"
          aria-label={`Increase ${tracker.name}`}
          onClick={() => stepTracker(tracker.id, 1)}
        >
          +
        </button>
      </div>
    </div>
  );
}
