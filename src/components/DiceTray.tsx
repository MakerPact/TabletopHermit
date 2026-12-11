import { useEffect, useRef, useState } from 'react';
import { Dices, Volume2, VolumeX, X } from 'lucide-react';

export interface TrayDie {
  id: string;
  sides: number | 'F';
  value: number;
  display: string;
  x: number;
  y: number;
  rotZ: number;
  rotX: number;
  rotY: number;
  isCritMax: boolean;
  isCritMin: boolean;
}

export interface DiceTrayProps {
  /** Monotonically increasing roll trigger id; changes trigger a fresh tumble animation. */
  rollId: string | null;
  /** Dice results to render inside the felt tray. */
  dice: Array<{ sides: number | 'F'; value: number }>;
  /** Total value of the roll (for tray header badge). */
  total: number | null;
  /** Roll notation label. */
  notation: string | null;
  /** Called when the user clicks "Roll Again" inside the tray. */
  onRollAgain?: () => void;
  /** Optional close handler when rendered as a floating box. */
  onClose?: () => void;
  /** Render as a floating overlay box over the tabletop instead of inline. */
  floating?: boolean;
}

const DIE_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  '4': { bg: '#2563eb', border: '#60a5fa', text: '#ffffff' },
  '6': { bg: '#dc2626', border: '#f87171', text: '#ffffff' },
  '8': { bg: '#059669', border: '#34d399', text: '#ffffff' },
  '10': { bg: '#7c3aed', border: '#a78bfa', text: '#ffffff' },
  '12': { bg: '#d97706', border: '#fbbf24', text: '#ffffff' },
  '20': { bg: '#4f46e5', border: '#818cf8', text: '#ffffff' },
  '100': { bg: '#0f766e', border: '#2dd4bf', text: '#ffffff' },
  F: { bg: '#475569', border: '#94a3b8', text: '#ffffff' },
};

function formatDieFace(sides: number | 'F', value: number): string {
  if (sides === 'F') {
    if (value > 0) return '+';
    if (value < 0) return '−';
    return '0';
  }
  return String(value);
}

/**
 * Deterministic-friendly layout generator that places rolled dice cleanly inside
 * a 0..100% felt tray without overlapping edges.
 */
export function layoutTrayDice(
  dice: Array<{ sides: number | 'F'; value: number }>,
  rng: () => number = Math.random,
): TrayDie[] {
  const count = dice.length;
  if (count === 0) return [];
  const cols = Math.min(5, Math.max(1, Math.ceil(Math.sqrt(count))));
  const rows = Math.ceil(count / cols);

  return dice.map((d, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cellW = 84 / cols;
    const cellH = 74 / rows;
    const jitterX = (rng() - 0.5) * Math.min(10, cellW * 0.35);
    const jitterY = (rng() - 0.5) * Math.min(10, cellH * 0.35);
    const x = Math.max(10, Math.min(90, 8 + cellW * (col + 0.5) + jitterX));
    const y = Math.max(14, Math.min(86, 13 + cellH * (row + 0.5) + jitterY));
    const isCritMax = typeof d.sides === 'number' && d.sides >= 4 && d.value === d.sides;
    const isCritMin = typeof d.sides === 'number' && d.sides >= 4 && d.value === 1;

    return {
      id: `td-${idx}-${d.sides}-${d.value}`,
      sides: d.sides,
      value: d.value,
      display: formatDieFace(d.sides, d.value),
      x,
      y,
      rotZ: Math.round((rng() - 0.5) * 34),
      rotX: Math.round((rng() - 0.5) * 18),
      rotY: Math.round((rng() - 0.5) * 18),
      isCritMax,
      isCritMin,
    };
  });
}

/** Synthesize a short offline wooden dice-clatter sound via Web Audio API. */
function playDiceClatterSound(): void {
  if (typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const clacks = [0, 0.06, 0.13, 0.22, 0.34];
    clacks.forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220 + idx * 55 + Math.random() * 80, now + offset);
      osc.frequency.exponentialRampToValueAtTime(75, now + offset + 0.045);
      gain.gain.setValueAtTime(0.11 / (idx * 0.4 + 1), now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.055);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Ignore audio context restrictions.
  }
}

function DieShapeSvg({ sides, color, border }: { sides: number | 'F'; color: string; border: string }) {
  switch (sides) {
    case 4:
      return (
        <svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
          <polygon points="24,4 44,41 4,41" fill={color} stroke={border} strokeWidth="2.5" strokeLinejoin="round" />
        </svg>
      );
    case 8:
      return (
        <svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
          <polygon points="24,3 44,24 24,45 4,24" fill={color} stroke={border} strokeWidth="2.5" strokeLinejoin="round" />
        </svg>
      );
    case 10:
    case 100:
      return (
        <svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
          <polygon points="24,3 43,21 24,45 5,21" fill={color} stroke={border} strokeWidth="2.5" strokeLinejoin="round" />
        </svg>
      );
    case 12:
      return (
        <svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
          <polygon points="24,3 43,17 36,41 12,41 5,17" fill={color} stroke={border} strokeWidth="2.5" strokeLinejoin="round" />
        </svg>
      );
    case 20:
      return (
        <svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
          <polygon points="24,3 42,13 42,35 24,45 6,35 6,13" fill={color} stroke={border} strokeWidth="2.5" strokeLinejoin="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
          <rect x="6" y="6" width="36" height="36" rx="7" fill={color} stroke={border} strokeWidth="2.5" />
        </svg>
      );
  }
}

/**
 * 100% offline felt-lined 3D-style Dice Tray with tumbling animation,
 * critical-hit/fail glow, and optional synthesized wooden dice clatter sound.
 */
export function DiceTray({
  rollId,
  dice,
  total,
  notation,
  onRollAgain,
  onClose,
  floating = false,
}: DiceTrayProps) {
  const [trayDice, setTrayDice] = useState<TrayDie[]>(() => layoutTrayDice(dice));
  const [rolling, setRolling] = useState(false);
  const [muted, setMuted] = useState(false);
  const lastRollIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!rollId || rollId === lastRollIdRef.current) {
      setTrayDice(layoutTrayDice(dice));
      return;
    }
    lastRollIdRef.current = rollId;
    setTrayDice(layoutTrayDice(dice));
    setRolling(true);
    if (!muted && dice.length > 0) {
      playDiceClatterSound();
    }
    const timer = window.setTimeout(() => {
      setRolling(false);
    }, 520);
    return () => window.clearTimeout(timer);
  }, [rollId, dice, muted]);

  const wrapperStyle: React.CSSProperties = floating
    ? {
        position: 'fixed',
        bottom: 18,
        right: 340,
        width: 340,
        zIndex: 850,
        borderRadius: 12,
        border: '3px solid #6b4423',
        background: '#2c1b0e',
        boxShadow: '0 12px 32px rgba(0, 0, 0, 0.55)',
        padding: 8,
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
      }
    : {
        borderRadius: 10,
        border: '3px solid #6b4423',
        background: '#2c1b0e',
        boxShadow: 'inset 0 2px 8px rgba(0, 0, 0, 0.5)',
        padding: 6,
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
      };

  return (
    <div style={wrapperStyle} data-testid="dice-tray" aria-label="3D Dice Tray">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, color: '#f3e5d0' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 600 }}>
          <Dices size={14} aria-hidden="true" />
          <span>Dice Tray</span>
          {total !== null && (
            <span
              style={{
                padding: '1px 7px',
                borderRadius: 999,
                background: 'rgba(255,255,255,0.14)',
                fontSize: 11,
              }}
            >
              {notation ? `${notation} = ` : ''}
              <strong>{total}</strong>
            </span>
          )}
        </div>
        <div style={{ display: 'inline-flex', gap: 4 }}>
          {onRollAgain && (
            <button
              type="button"
              className="th-btn"
              style={{ minHeight: 22, padding: '1px 7px', fontSize: 11 }}
              onClick={onRollAgain}
            >
              Roll Again
            </button>
          )}
          <button
            type="button"
            className="th-btn th-btn-ghost th-btn-icon"
            style={{ minHeight: 22, width: 24, color: '#f3e5d0' }}
            aria-label={muted ? 'Unmute dice sound' : 'Mute dice sound'}
            title={muted ? 'Unmute dice sound' : 'Mute dice sound'}
            onClick={() => setMuted((m) => !m)}
          >
            {muted ? <VolumeX size={13} aria-hidden="true" /> : <Volume2 size={13} aria-hidden="true" />}
          </button>
          {onClose && (
            <button
              type="button"
              className="th-btn th-btn-ghost th-btn-icon"
              style={{ minHeight: 22, width: 24, color: '#f3e5d0' }}
              aria-label="Close dice tray"
              onClick={onClose}
            >
              <X size={13} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Felt rolling surface */}
      <div
        style={{
          position: 'relative',
          height: floating ? 176 : 138,
          borderRadius: 8,
          background:
            'radial-gradient(circle at 50% 45%, #1e5638 0%, #143d27 72%, #0e2c1c 100%)',
          border: '2px solid #4a2e16',
          boxShadow: 'inset 0 4px 14px rgba(0, 0, 0, 0.55)',
          overflow: 'hidden',
          perspective: '500px',
        }}
      >
        {trayDice.length === 0 ? (
          <div
            style={{
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'rgba(232, 245, 236, 0.65)',
              fontSize: 12,
              textAlign: 'center',
              padding: 12,
            }}
          >
            Roll any die or dice pool to tumble dice in the tray.
          </div>
        ) : (
          trayDice.map((die) => {
            const palette = DIE_COLORS[String(die.sides)] ?? DIE_COLORS['6']!;
            const transform = rolling
              ? `translate(-50%, -50%) rotateX(${die.rotX + 360}deg) rotateY(${die.rotY + 360}deg) rotateZ(${die.rotZ + 180}deg) scale(1.16)`
              : `translate(-50%, -50%) rotateX(${die.rotX}deg) rotateY(${die.rotY}deg) rotateZ(${die.rotZ}deg) scale(1)`;
            const glow = die.isCritMax
              ? 'drop-shadow(0 0 8px rgba(74, 222, 128, 0.95))'
              : die.isCritMin
                ? 'drop-shadow(0 0 8px rgba(248, 113, 113, 0.95))'
                : 'drop-shadow(0 4px 5px rgba(0, 0, 0, 0.55))';

            return (
              <div
                key={die.id}
                data-testid="tray-die"
                title={`d${die.sides}: ${die.display}`}
                style={{
                  position: 'absolute',
                  left: `${die.x}%`,
                  top: `${die.y}%`,
                  width: 44,
                  height: 44,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transform,
                  transition: 'transform 480ms cubic-bezier(0.22, 1.28, 0.36, 1), left 420ms ease-out, top 420ms ease-out',
                  filter: glow,
                  userSelect: 'none',
                }}
              >
                <DieShapeSvg sides={die.sides} color={palette.bg} border={palette.border} />
                <span
                  style={{
                    position: 'absolute',
                    color: palette.text,
                    fontWeight: 800,
                    fontSize: die.display.length > 2 ? 11 : 14,
                    textShadow: '0 1px 2px rgba(0,0,0,0.7)',
                    pointerEvents: 'none',
                    marginTop: die.sides === 4 ? 7 : 0,
                  }}
                >
                  {die.display}
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
