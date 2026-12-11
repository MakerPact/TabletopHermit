import { useMemo, useState, type FormEvent } from 'react';
import { BookmarkPlus, Dices, ExternalLink, RotateCcw, Trash2 } from 'lucide-react';
import { DiceTray } from '../DiceTray';
import d4Svg from '../../assets/dice/d4.svg';
import d6Svg from '../../assets/dice/d6.svg';
import d8Svg from '../../assets/dice/d8.svg';
import d10Svg from '../../assets/dice/d10.svg';
import d12Svg from '../../assets/dice/d12.svg';
import d20Svg from '../../assets/dice/d20.svg';
import d100Svg from '../../assets/dice/d100.svg';
import dFSvg from '../../assets/dice/dF.svg';
import { evaluateDiceNotation, formatDicePool } from '../../engine/dice';
import { createSoloId } from '../../store/slices/soloActions';
import { useCampaignStore } from '../../store/useCampaignStore';

interface DieDefinition {
  key: string;
  label: string;
  icon: string;
}

const DIE_TYPES: readonly DieDefinition[] = [
  { key: 'd4', label: 'd4', icon: d4Svg },
  { key: 'd6', label: 'd6', icon: d6Svg },
  { key: 'd8', label: 'd8', icon: d8Svg },
  { key: 'd10', label: 'd10', icon: d10Svg },
  { key: 'd12', label: 'd12', icon: d12Svg },
  { key: 'd20', label: 'd20', icon: d20Svg },
  { key: 'd100', label: 'd100', icon: d100Svg },
  { key: 'dF', label: 'dF', icon: dFSvg },
];

type DicePoolState = Record<string, { count: number; mod: number }>;

function createEmptyPool(): DicePoolState {
  const pool: DicePoolState = {};
  for (const die of DIE_TYPES) {
    pool[die.key] = { count: 0, mod: 0 };
  }
  return pool;
}

/**
 * Graphical TTRPG Dice Roller panel supporting d4-d100, dF, keep/drop, exploding dice,
 * quick presets, and persistent roll history.
 */
export function DiceRollerPanel() {
  const history = useCampaignStore((s) => s.campaign.dice.history);
  const presets = useCampaignStore((s) => s.campaign.dice.presets);
  const recordDiceRoll = useCampaignStore((s) => s.recordDiceRoll);
  const clearDiceHistory = useCampaignStore((s) => s.clearDiceHistory);
  const addDicePreset = useCampaignStore((s) => s.addDicePreset);
  const deleteDicePreset = useCampaignStore((s) => s.deleteDicePreset);

  const [pool, setPool] = useState<DicePoolState>(createEmptyPool);
  const [notation, setNotation] = useState('1d20');
  const [rollLabel, setRollLabel] = useState('');
  const [presetName, setPresetName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showTray, setShowTray] = useState(true);
  const [floatingTray, setFloatingTray] = useState(false);

  const executeRoll = (expr: string, label?: string) => {
    const result = evaluateDiceNotation(expr);
    if (result.error) {
      setError(result.error);
      return;
    }
    setError(null);
    recordDiceRoll({
      id: createSoloId('roll'),
      timestamp: Date.now(),
      notation: expr.trim(),
      label: label?.trim() || undefined,
      total: result.total,
      breakdown: result.breakdown,
    });
  };

  const adjustDie = (key: string, field: 'count' | 'mod', delta: number) => {
    setPool((prev) => {
      const cur = prev[key] ?? { count: 0, mod: 0 };
      const nextVal = field === 'count' ? Math.max(0, Math.min(100, cur.count + delta)) : cur.mod + delta;
      const next: DicePoolState = {
        ...prev,
        [key]: { ...cur, [field]: nextVal },
      };
      const formatted = formatDicePool(next);
      if (formatted) setNotation(formatted);
      return next;
    });
  };

  const handleNotationSubmit = (e: FormEvent) => {
    e.preventDefault();
    executeRoll(notation, rollLabel);
  };

  const handleRollPool = () => {
    const formatted = formatDicePool(pool);
    if (!formatted) {
      setError('Select at least one die or enter an expression.');
      return;
    }
    setNotation(formatted);
    executeRoll(formatted, rollLabel);
  };

  const handleSavePreset = () => {
    const trimmedExpr = notation.trim();
    const trimmedName = presetName.trim() || trimmedExpr;
    if (!trimmedExpr) return;
    const validation = evaluateDiceNotation(trimmedExpr);
    if (validation.error) {
      setError(validation.error);
      return;
    }
    setError(null);
    addDicePreset(trimmedName, trimmedExpr);
    setPresetName('');
  };

  const poolFormula = formatDicePool(pool);
  const latestRoll = history[0] ?? null;

  const trayDice = useMemo(() => {
    if (!latestRoll) return [];
    return latestRoll.breakdown.flatMap((term) =>
      term.rolls.map((value) => ({ sides: term.sides, value })),
    );
  }, [latestRoll]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Dice Tray Controls + Felt Tray */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <button
          type="button"
          className="th-btn"
          aria-pressed={showTray}
          onClick={() => setShowTray((v) => !v)}
          style={{ flex: 1 }}
        >
          <Dices size={14} aria-hidden="true" />
          <span>{showTray ? 'Hide 3D Tray' : 'Show 3D Tray'}</span>
        </button>
        {showTray && (
          <button
            type="button"
            className="th-btn"
            aria-pressed={floatingTray}
            title={floatingTray ? 'Dock tray back into sidebar' : 'Pop out tray as floating box'}
            onClick={() => setFloatingTray((v) => !v)}
          >
            <ExternalLink size={13} aria-hidden="true" />
            <span>{floatingTray ? 'Dock' : 'Pop-Out'}</span>
          </button>
        )}
      </div>

      {showTray && (
        <DiceTray
          rollId={latestRoll?.id ?? null}
          dice={trayDice}
          total={latestRoll?.total ?? null}
          notation={latestRoll?.notation ?? null}
          floating={floatingTray}
          onRollAgain={
            latestRoll
              ? () => executeRoll(latestRoll.notation, latestRoll.label)
              : poolFormula
                ? handleRollPool
                : undefined
          }
          onClose={floatingTray ? () => setFloatingTray(false) : undefined}
        />
      )}

      {/* Graphical Dice Grid */}
      <section aria-label="Graphical dice selector">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 6,
          }}
        >
          {DIE_TYPES.map((die) => {
            const state = pool[die.key] ?? { count: 0, mod: 0 };
            return (
              <div
                key={die.key}
                style={{
                  position: 'relative',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  padding: '8px 5px 6px',
                  borderRadius: 8,
                  border: '1px solid var(--border-subtle)',
                  background: state.count > 0 ? 'var(--accent-subtle)' : 'var(--bg-elevated)',
                  minWidth: 0,
                }}
              >
                {state.count > 0 && (
                  <span
                    aria-label={`${die.label} count ${state.count}`}
                    style={{
                      position: 'absolute',
                      top: -6,
                      right: -6,
                      minWidth: 20,
                      height: 20,
                      padding: '0 5px',
                      borderRadius: 999,
                      background: 'var(--accent)',
                      color: 'var(--text-on-accent)',
                      fontSize: 11,
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      pointerEvents: 'none',
                      boxShadow: 'var(--shadow-sm)',
                    }}
                  >
                    {state.count}
                  </span>
                )}

                <div style={{ display: 'flex', alignItems: 'center', gap: 3, minWidth: 0 }}>
                  <button
                    type="button"
                    className="th-btn th-btn-ghost"
                    style={{ padding: 1, minWidth: 24, width: 24, minHeight: 24, height: 24, flexShrink: 0 }}
                    title={`Quick roll 1${die.label}`}
                    aria-label={`Quick roll 1${die.label}`}
                    onClick={() => executeRoll(`1${die.key}`, `1${die.label}`)}
                  >
                    <img
                      src={die.icon}
                      alt={die.label}
                      width={20}
                      height={20}
                      style={{
                        display: 'block',
                        filter: 'invert(0.75)',
                      }}
                    />
                  </button>
                  <span style={{ fontWeight: 600, fontSize: 11, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {die.label}
                  </span>
                  <div style={{ marginLeft: 'auto', display: 'inline-flex', gap: 2, flexShrink: 0 }}>
                    <button
                      type="button"
                      className="th-btn"
                      style={{ minWidth: 22, width: 22, minHeight: 24, height: 24, padding: 0 }}
                      aria-label={`Decrease ${die.label}`}
                      onClick={() => adjustDie(die.key, 'count', -1)}
                    >
                      -
                    </button>
                    <button
                      type="button"
                      className="th-btn"
                      style={{ minWidth: 22, width: 22, minHeight: 24, height: 24, padding: 0 }}
                      aria-label={`Increase ${die.label}`}
                      onClick={() => adjustDie(die.key, 'count', 1)}
                    >
                      +
                    </button>
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 3,
                    fontSize: 11,
                    color: 'var(--text-secondary)',
                    minWidth: 0,
                  }}
                >
                  <span style={{ whiteSpace: 'nowrap' }}>Mod: {state.mod >= 0 ? `+${state.mod}` : state.mod}</span>
                  <div style={{ display: 'inline-flex', gap: 2, flexShrink: 0 }}>
                    <button
                      type="button"
                      className="th-btn"
                      style={{ minWidth: 22, width: 22, minHeight: 22, height: 22, padding: 0 }}
                      aria-label={`Decrease ${die.label} modifier`}
                      onClick={() => adjustDie(die.key, 'mod', -1)}
                    >
                      -
                    </button>
                    <button
                      type="button"
                      className="th-btn"
                      style={{ minWidth: 22, width: 22, minHeight: 22, height: 22, padding: 0 }}
                      aria-label={`Increase ${die.label} modifier`}
                      onClick={() => adjustDie(die.key, 'mod', 1)}
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
          <button
            type="button"
            className="th-btn th-btn-primary"
            style={{ flex: 1 }}
            disabled={!poolFormula}
            onClick={handleRollPool}
          >
            <Dices size={14} aria-hidden="true" />
            {poolFormula ? `Roll ${poolFormula}` : 'Roll Pool'}
          </button>
          <button
            type="button"
            className="th-btn"
            aria-label="Clear dice roll"
            title="Clear dice pool, expression, and roll label"
            onClick={() => {
              setPool(createEmptyPool());
              setNotation('');
              setRollLabel('');
              setError(null);
            }}
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span>Clear</span>
          </button>
        </div>
      </section>

      {/* Expression & Label Input */}
      <form onSubmit={handleNotationSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', gap: 6 }}>
          <input
            type="text"
            className="th-input"
            style={{ flex: 1 }}
            aria-label="Dice notation"
            placeholder="e.g. 2d20kh1, 4d6dl1, 1d6!, 4dF"
            value={notation}
            onChange={(e) => setNotation(e.target.value)}
          />
          <button type="submit" className="th-btn th-btn-primary">
            Roll
          </button>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <input
            type="text"
            className="th-input"
            style={{ flex: 1 }}
            aria-label="Roll label"
            placeholder="Optional label (e.g. Attack)"
            value={rollLabel}
            onChange={(e) => setRollLabel(e.target.value)}
          />
          <input
            type="text"
            className="th-input"
            style={{ width: 92 }}
            aria-label="Preset name"
            placeholder="Preset name"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
          />
          <button
            type="button"
            className="th-btn"
            title="Save expression as preset"
            aria-label="Save preset"
            onClick={handleSavePreset}
          >
            <BookmarkPlus size={14} aria-hidden="true" />
          </button>
        </div>
        {error && (
          <div role="alert" className="th-error-banner" style={{ borderRadius: 6, border: '1px solid var(--danger)' }}>
            {error}
          </div>
        )}
      </form>

      {/* Quick Presets */}
      {presets.length > 0 && (
        <section aria-label="Dice presets">
          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 4 }}>
            PRESETS
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {presets.map((preset) => (
              <div key={preset.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                <button
                  type="button"
                  className="th-btn"
                  onClick={() => executeRoll(preset.notation, preset.name)}
                >
                  {preset.name} ({preset.notation})
                </button>
                <button
                  type="button"
                  className="th-btn th-btn-ghost th-btn-icon"
                  aria-label={`Delete preset ${preset.name}`}
                  onClick={() => deleteDicePreset(preset.id)}
                >
                  <Trash2 size={12} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Latest Result Banner */}
      {latestRoll && (
        <section
          aria-label="Latest roll result"
          data-testid="dice-latest-result"
          style={{
            padding: 10,
            borderRadius: 8,
            border: '1px solid var(--accent)',
            background: 'var(--accent-subtle)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span style={{ fontWeight: 600 }}>
              {latestRoll.label ? `${latestRoll.label} · ` : ''}
              {latestRoll.notation}
            </span>
            <span style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)' }}>
              {latestRoll.total}
            </span>
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>
            {latestRoll.breakdown.map((term, idx) => (
              <div key={idx}>
                {term.expression}: [{term.keptRolls.join(', ')}]
                {term.droppedRolls.length > 0 ? ` (dropped: ${term.droppedRolls.join(', ')})` : ''}
                {term.modifier !== 0 ? ` ${term.modifier > 0 ? '+' : ''}${term.modifier}` : ''} = {term.total}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Roll History */}
      <section aria-label="Dice roll history">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
          <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)' }}>
            HISTORY ({history.length})
          </span>
          {history.length > 0 && (
            <button type="button" className="th-btn th-btn-ghost" onClick={clearDiceHistory}>
              Clear
            </button>
          )}
        </div>
        {history.length === 0 ? (
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>No rolls yet.</div>
        ) : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
            {history.slice(0, 20).map((entry) => (
              <li
                key={entry.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '5px 8px',
                  borderRadius: 6,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: 12,
                }}
              >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {entry.label ? <strong>{entry.label}: </strong> : null}
                  {entry.notation}
                </span>
                <strong style={{ marginLeft: 8 }}>{entry.total}</strong>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
