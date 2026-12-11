import { useState, type FormEvent } from 'react';
import { Dices, Plus, Sparkles, Trash2 } from 'lucide-react';
import { CORE_MEANING_TABLES } from '../../data/meaningTables';
import { rollMeaningPair } from '../../engine/meaningTables';
import {
  CHAOS_MODE_BOUNDS,
  FATE_ODDS_LIST,
  expandWeightedSlots,
  getFateThresholds,
  rollEventFocus,
  rollFateCheck,
  rollSceneAdjustment,
  rollSceneCheck,
  rollThreadDiscoveryCheck,
  rollWeightedList,
  type EventFocusResult,
  type FateCheckResult,
  type FateOdds,
  type SceneAdjustmentResult,
  type SceneCheckResult,
  type ThreadDiscoveryResult,
} from '../../engine/oracle';
import { useCampaignStore } from '../../store/useCampaignStore';
import type { ChaosMode } from '../../types/campaign';

type OracleSubTab = 'fate' | 'threads' | 'characters' | 'keyed';

export interface OraclePanelProps {
  /** Optional cross-panel shortcut to immediately roll an Actions 1 + 2 Meaning Pair. */
  onRollMeaningActions?: () => void;
}

function parseOptionalInt(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function formatFateOutcome(outcome: FateCheckResult['outcome']): string {
  switch (outcome) {
    case 'exceptional-yes':
      return 'EXCEPTIONAL YES';
    case 'yes':
      return 'YES';
    case 'no':
      return 'NO';
    case 'exceptional-no':
      return 'EXCEPTIONAL NO';
  }
}

/**
 * Full Mythic GME 2e-style Adventure Sheet & Oracle Panel:
 * Chaos Factor modes, Physical Dice Mode, 9×9 Fate Chart, Event Focus,
 * Scene Check & Adjustments, Weighted 25-slot Threads & Characters with Progress Tracks,
 * and Keyed Scenes.
 */
export function OraclePanel({ onRollMeaningActions }: OraclePanelProps) {
  const oracle = useCampaignStore((s) => s.campaign.oracle);
  const setChaosMode = useCampaignStore((s) => s.setChaosMode);
  const setChaosFactor = useCampaignStore((s) => s.setChaosFactor);
  const setPhysicalDiceMode = useCampaignStore((s) => s.setPhysicalDiceMode);
  const incrementSceneCount = useCampaignStore((s) => s.incrementSceneCount);
  const recordOracleHistory = useCampaignStore((s) => s.recordOracleHistory);
  const clearOracleHistory = useCampaignStore((s) => s.clearOracleHistory);

  const addThread = useCampaignStore((s) => s.addThread);
  const setThreadWeight = useCampaignStore((s) => s.setThreadWeight);
  const stepThreadProgress = useCampaignStore((s) => s.stepThreadProgress);
  const toggleThreadActive = useCampaignStore((s) => s.toggleThreadActive);
  const removeThread = useCampaignStore((s) => s.removeThread);

  const addCharacter = useCampaignStore((s) => s.addCharacter);
  const setCharacterWeight = useCampaignStore((s) => s.setCharacterWeight);
  const toggleCharacterActive = useCampaignStore((s) => s.toggleCharacterActive);
  const removeCharacter = useCampaignStore((s) => s.removeCharacter);

  const addKeyedScene = useCampaignStore((s) => s.addKeyedScene);
  const toggleKeyedSceneTriggered = useCampaignStore((s) => s.toggleKeyedSceneTriggered);
  const removeKeyedScene = useCampaignStore((s) => s.removeKeyedScene);

  const [subTab, setSubTab] = useState<OracleSubTab>('fate');
  const [question, setQuestion] = useState('');
  const [physicalD100, setPhysicalD100] = useState('');
  const [physicalD10, setPhysicalD10] = useState('');

  const [lastFate, setLastFate] = useState<FateCheckResult | null>(null);
  const [lastEventFocus, setLastEventFocus] = useState<EventFocusResult | null>(null);
  const [lastSceneCheck, setLastSceneCheck] = useState<SceneCheckResult | null>(null);
  const [lastSceneAdj, setLastSceneAdj] = useState<SceneAdjustmentResult | null>(null);
  const [lastDiscovery, setLastDiscovery] = useState<{ threadText: string; result: ThreadDiscoveryResult } | null>(null);
  const [lastWeightedRoll, setLastWeightedRoll] = useState<string | null>(null);

  // Forms for Threads / Characters / Keyed Scenes
  const [newThreadText, setNewThreadText] = useState('');
  const [newThreadTrack, setNewThreadTrack] = useState<string>('');
  const [newCharText, setNewCharText] = useState('');
  const [newCharNotes, setNewCharNotes] = useState('');
  const [newTrigger, setNewTrigger] = useState('');
  const [newEvent, setNewEvent] = useState('');

  const bounds = CHAOS_MODE_BOUNDS[oracle.chaosMode];
  const d100Override = oracle.physicalDiceMode ? parseOptionalInt(physicalD100) : undefined;
  const d10Override = oracle.physicalDiceMode ? parseOptionalInt(physicalD10) : undefined;

  const handleFateCheck = (odds: FateOdds) => {
    const q = question.trim() || 'Fate Question';
    const res = rollFateCheck(q, odds, oracle.chaosFactor, { physicalRoll: d100Override });
    setLastFate(res);
    recordOracleHistory({
      kind: 'fate',
      summary: `${q} → ${formatFateOutcome(res.outcome)} (${res.roll})`,
      details: `Odds: ${odds}, CF ${res.chaosFactor}${res.randomEvent ? ' · RANDOM EVENT!' : ''}`,
      roll: res.roll,
      randomEvent: res.randomEvent,
    });
  };

  const handleEventFocus = () => {
    const res = rollEventFocus({ physicalRoll: d100Override });
    setLastEventFocus(res);
    recordOracleHistory({
      kind: 'event-focus',
      summary: `Event Focus: ${res.focus} (${res.roll})`,
      roll: res.roll,
    });
  };

  const handleSceneCheck = () => {
    const res = rollSceneCheck(oracle.chaosFactor, { physicalRoll: d10Override });
    setLastSceneCheck(res);
    incrementSceneCount();
    recordOracleHistory({
      kind: 'scene-check',
      summary: `Scene #${oracle.sceneCount + 1}: ${res.outcome.toUpperCase()} (d10=${res.roll} vs CF ${oracle.chaosFactor})`,
      roll: res.roll,
    });
  };

  const handleSceneAdjustment = () => {
    const res = rollSceneAdjustment({ physicalRoll: d10Override });
    setLastSceneAdj(res);
    recordOracleHistory({
      kind: 'scene-adjustment',
      summary: `Scene Adjustment: ${res.adjustment} (d10=${res.roll})`,
      roll: res.roll,
    });
  };

  const handleRollRandomThread = () => {
    const res = rollWeightedList(oracle.threads);
    if (!res) {
      setLastWeightedRoll('No active threads to roll.');
      return;
    }
    const msg = `Random Thread (${res.roll}/${res.poolSize}): ${res.item.text}`;
    setLastWeightedRoll(msg);
    recordOracleHistory({ kind: 'weighted-roll', summary: msg, roll: res.roll });
  };

  const handleRollRandomCharacter = () => {
    const res = rollWeightedList(oracle.characters);
    if (!res) {
      setLastWeightedRoll('No active characters to roll.');
      return;
    }
    const msg = `Random Character (${res.roll}/${res.poolSize}): ${res.item.text}`;
    setLastWeightedRoll(msg);
    recordOracleHistory({ kind: 'weighted-roll', summary: msg, roll: res.roll });
  };

  const handleRollActionsShortcut = () => {
    if (onRollMeaningActions) {
      onRollMeaningActions();
      return;
    }
    const act1 = CORE_MEANING_TABLES[0];
    const act2 = CORE_MEANING_TABLES[1];
    if (!act1 || !act2) return;
    const res = rollMeaningPair(act1, act2);
    setLastWeightedRoll(`Actions Meaning: ${res.combined} (${res.first.roll}, ${res.second.roll})`);
    recordOracleHistory({
      kind: 'meaning',
      summary: `Actions 1 + 2: ${res.combined}`,
      details: `Rolls: ${res.first.roll}, ${res.second.roll}`,
      roll: res.first.roll,
    });
  };

  const handleAddThread = (e: FormEvent) => {
    e.preventDefault();
    if (!newThreadText.trim()) return;
    const trackMax = newThreadTrack ? Number.parseInt(newThreadTrack, 10) : undefined;
    addThread(newThreadText, trackMax);
    setNewThreadText('');
  };

  const handleAddCharacter = (e: FormEvent) => {
    e.preventDefault();
    if (!newCharText.trim()) return;
    addCharacter(newCharText, newCharNotes);
    setNewCharText('');
    setNewCharNotes('');
  };

  const handleAddKeyedScene = (e: FormEvent) => {
    e.preventDefault();
    if (!newTrigger.trim() || !newEvent.trim()) return;
    addKeyedScene(newTrigger, newEvent);
    setNewTrigger('');
    setNewEvent('');
  };

  const activeThreadSlots = expandWeightedSlots(oracle.threads).length;
  const activeCharSlots = expandWeightedSlots(oracle.characters).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Sub-tabs */}
      <nav aria-label="Oracle sections" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 4 }}>
        {(
          [
            ['fate', 'Fate'],
            ['threads', `Threads (${oracle.threads.filter((t) => t.active).length})`],
            ['characters', `NPCs (${oracle.characters.filter((c) => c.active).length})`],
            ['keyed', `Keyed (${oracle.keyedScenes.filter((k) => !k.triggered).length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className="th-btn"
            style={{ padding: '4px 4px', fontSize: 11 }}
            aria-pressed={subTab === id}
            onClick={() => setSubTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      {/* Chaos Factor + Physical Dice Controls */}
      <section
        aria-label="Chaos factor controls"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          padding: 8,
          borderRadius: 8,
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
            <span>Chaos Mode</span>
            <select
              aria-label="Chaos Mode"
              className="th-select"
              value={oracle.chaosMode}
              onChange={(e) => setChaosMode(e.target.value as ChaosMode)}
            >
              {(Object.keys(CHAOS_MODE_BOUNDS) as ChaosMode[]).map((mode) => (
                <option key={mode} value={mode}>
                  {CHAOS_MODE_BOUNDS[mode].label}
                </option>
              ))}
            </select>
          </label>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <button
              type="button"
              className="th-btn"
              style={{ width: 28, height: 28, padding: 0 }}
              aria-label="Decrease Chaos Factor"
              disabled={oracle.chaosFactor <= bounds.min}
              onClick={() => setChaosFactor(oracle.chaosFactor - 1)}
            >
              -
            </button>
            <strong
              aria-label="Chaos Factor value"
              style={{ minWidth: 26, textAlign: 'center', fontSize: 14 }}
            >
              CF {oracle.chaosFactor}
            </strong>
            <button
              type="button"
              className="th-btn"
              style={{ width: 28, height: 28, padding: 0 }}
              aria-label="Increase Chaos Factor"
              disabled={oracle.chaosFactor >= bounds.max}
              onClick={() => setChaosFactor(oracle.chaosFactor + 1)}
            >
              +
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={oracle.physicalDiceMode}
              onChange={(e) => setPhysicalDiceMode(e.target.checked)}
            />
            Physical Dice Mode
          </label>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Scene #{oracle.sceneCount}</span>
        </div>

        {oracle.physicalDiceMode && (
          <div style={{ display: 'flex', gap: 6 }}>
            <input
              type="number"
              min={1}
              max={100}
              className="th-input"
              style={{ flex: 1 }}
              aria-label="Physical d100 roll"
              placeholder="d100 (1-100)"
              value={physicalD100}
              onChange={(e) => setPhysicalD100(e.target.value)}
            />
            <input
              type="number"
              min={1}
              max={10}
              className="th-input"
              style={{ width: 96 }}
              aria-label="Physical d10 roll"
              placeholder="d10 (1-10)"
              value={physicalD10}
              onChange={(e) => setPhysicalD10(e.target.value)}
            />
          </div>
        )}
      </section>

      {/* FATE & SCENE TAB */}
      {subTab === 'fate' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <input
            type="text"
            className="th-input"
            placeholder="Ask a Yes/No Fate question..."
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 5 }}>
            {FATE_ODDS_LIST.map((odds) => {
              const t = getFateThresholds(odds.id, oracle.chaosFactor);
              const noPct = 100 - t.yes;
              return (
                <button
                  key={odds.id}
                  type="button"
                  className="th-btn"
                  aria-label={odds.label}
                  title={`${odds.label} (CF ${oracle.chaosFactor}): Exc Yes ≤ ${t.exceptionalYes}, Yes ≤ ${t.yes}, Exc No ≥ ${t.exceptionalNo}`}
                  style={{
                    fontSize: 11,
                    padding: '5px 6px',
                    whiteSpace: 'normal',
                    lineHeight: 1.25,
                    justifyContent: 'space-between',
                    textAlign: 'left',
                    minWidth: 0,
                  }}
                  onClick={() => handleFateCheck(odds.id)}
                >
                  <span style={{ overflowWrap: 'anywhere' }}>{odds.label}</span>
                  <span
                    style={{
                      fontSize: 10,
                      color: 'var(--text-muted)',
                      fontVariantNumeric: 'tabular-nums',
                      flexShrink: 0,
                    }}
                  >
                    [{t.yes}/{noPct}]
                  </span>
                </button>
              );
            })}
          </div>

          {lastFate && (
            <div
              data-testid="oracle-fate-result"
              style={{
                padding: 10,
                borderRadius: 8,
                border: `1px solid ${lastFate.randomEvent ? 'var(--warning)' : 'var(--accent)'}`,
                background: 'var(--accent-subtle)',
              }}
            >
              <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{lastFate.question}</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 2 }}>
                <strong style={{ fontSize: 15 }}>{formatFateOutcome(lastFate.outcome)}</strong>
                <span style={{ fontSize: 12 }}>
                  Roll {lastFate.roll} (Yes ≤ {lastFate.thresholds.yes})
                </span>
              </div>
              {lastFate.randomEvent && (
                <div
                  style={{
                    marginTop: 8,
                    padding: 6,
                    borderRadius: 6,
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--warning)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <strong style={{ color: 'var(--warning)', fontSize: 12 }}>
                    ⚡ Random Event Triggered (Doubles ≤ CF {lastFate.chaosFactor})
                  </strong>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button type="button" className="th-btn" onClick={handleEventFocus}>
                      <Sparkles size={13} aria-hidden="true" />
                      Roll Event Focus
                    </button>
                    <button
                      type="button"
                      className="th-btn th-btn-primary"
                      onClick={handleRollActionsShortcut}
                    >
                      <Dices size={13} aria-hidden="true" />
                      Roll Actions 1 + 2
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Scene & Event Focus Actions */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <button type="button" className="th-btn" onClick={handleEventFocus}>
              Event Focus
            </button>
            <button type="button" className="th-btn" onClick={handleSceneCheck}>
              Scene Check
            </button>
            <button type="button" className="th-btn" onClick={handleSceneAdjustment}>
              Scene Adjustment
            </button>
          </div>

          {lastEventFocus && (
            <div
              style={{
                padding: 8,
                borderRadius: 6,
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
                fontSize: 12,
              }}
            >
              <strong>Event Focus ({lastEventFocus.roll}):</strong> {lastEventFocus.focus}
              {lastEventFocus.needsThread && (
                <div style={{ marginTop: 4 }}>
                  <button type="button" className="th-btn" onClick={handleRollRandomThread}>
                    Roll Random Thread
                  </button>
                </div>
              )}
              {lastEventFocus.needsCharacter && (
                <div style={{ marginTop: 4 }}>
                  <button type="button" className="th-btn" onClick={handleRollRandomCharacter}>
                    Roll Random Character
                  </button>
                </div>
              )}
            </div>
          )}

          {lastSceneCheck && (
            <div
              style={{
                padding: 8,
                borderRadius: 6,
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
                fontSize: 12,
              }}
            >
              <strong>Scene Check (d10={lastSceneCheck.roll}):</strong>{' '}
              {lastSceneCheck.outcome.toUpperCase()}
              {lastSceneCheck.outcome === 'altered' && (
                <button
                  type="button"
                  className="th-btn"
                  style={{ marginLeft: 8 }}
                  onClick={handleSceneAdjustment}
                >
                  Roll Adjustment
                </button>
              )}
            </div>
          )}

          {lastSceneAdj && (
            <div
              style={{
                padding: 8,
                borderRadius: 6,
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
                fontSize: 12,
              }}
            >
              <strong>Scene Adjustment (d10={lastSceneAdj.roll}):</strong> {lastSceneAdj.adjustment}
            </div>
          )}

          {lastWeightedRoll && (
            <div
              style={{
                padding: 8,
                borderRadius: 6,
                background: 'var(--accent-subtle)',
                border: '1px solid var(--accent)',
                fontSize: 12,
              }}
            >
              {lastWeightedRoll}
            </div>
          )}

          {/* Recent Oracle History */}
          {oracle.history.length > 0 && (
            <section aria-label="Oracle history">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)' }}>
                  ORACLE LOG ({oracle.history.length})
                </span>
                <button type="button" className="th-btn th-btn-ghost" onClick={clearOracleHistory}>
                  Clear
                </button>
              </div>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                {oracle.history.slice(0, 12).map((entry) => (
                  <li
                    key={entry.id}
                    style={{
                      padding: '5px 8px',
                      borderRadius: 6,
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border-subtle)',
                      fontSize: 11,
                    }}
                  >
                    <div>{entry.summary}</div>
                    {entry.details && <div style={{ color: 'var(--text-muted)' }}>{entry.details}</div>}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {/* WEIGHTED THREADS TAB */}
      {subTab === 'threads' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <form onSubmit={handleAddThread} style={{ display: 'flex', gap: 4 }}>
            <input
              type="text"
              className="th-input"
              style={{ flex: 1 }}
              placeholder="New story thread..."
              value={newThreadText}
              onChange={(e) => setNewThreadText(e.target.value)}
            />
            <select
              aria-label="Thread track length"
              className="th-select"
              value={newThreadTrack}
              onChange={(e) => setNewThreadTrack(e.target.value)}
            >
              <option value="">No Track</option>
              <option value="10">10 pts</option>
              <option value="15">15 pts</option>
              <option value="20">20 pts</option>
            </select>
            <button type="submit" className="th-btn th-btn-primary" aria-label="Add thread">
              <Plus size={14} aria-hidden="true" />
            </button>
          </form>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              Weighted Slots: {activeThreadSlots} / 25
            </span>
            <button type="button" className="th-btn" onClick={handleRollRandomThread}>
              Roll Random Thread
            </button>
          </div>

          {lastWeightedRoll && (
            <div style={{ padding: 6, borderRadius: 6, background: 'var(--accent-subtle)', fontSize: 12 }}>
              {lastWeightedRoll}
            </div>
          )}

          {lastDiscovery && (
            <div style={{ padding: 6, borderRadius: 6, background: 'var(--bg-elevated)', border: '1px solid var(--accent)', fontSize: 12 }}>
              <strong>Discovery ({lastDiscovery.threadText}):</strong> {lastDiscovery.result.result}{' '}
              (d10={lastDiscovery.result.roll}, total={lastDiscovery.result.total})
            </div>
          )}

          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {oracle.threads.map((thread) => (
              <li
                key={thread.id}
                style={{
                  padding: 8,
                  borderRadius: 6,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                  opacity: thread.active ? 1 : 0.6,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="checkbox"
                    checked={thread.active}
                    aria-label={`Toggle thread ${thread.text}`}
                    onChange={() => toggleThreadActive(thread.id)}
                  />
                  <span style={{ flex: 1, textDecoration: thread.active ? 'none' : 'line-through' }}>
                    {thread.text}
                  </span>
                  <div style={{ display: 'inline-flex', gap: 2 }}>
                    {[1, 2, 3].map((w) => (
                      <button
                        key={w}
                        type="button"
                        className="th-btn"
                        style={{ minWidth: 24, minHeight: 24, padding: '0 4px', fontSize: 11 }}
                        aria-pressed={thread.weight === w}
                        onClick={() => setThreadWeight(thread.id, w)}
                      >
                        {w}×
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="th-btn th-btn-ghost th-btn-icon"
                    aria-label={`Remove thread ${thread.text}`}
                    onClick={() => removeThread(thread.id)}
                  >
                    <Trash2 size={12} aria-hidden="true" />
                  </button>
                </div>

                {thread.trackMax && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11 }}>
                      <span>
                        Progress: {thread.progress} / {thread.trackMax}
                      </span>
                      <div style={{ display: 'inline-flex', gap: 3 }}>
                        <button
                          type="button"
                          className="th-btn"
                          style={{ minHeight: 22, padding: '0 6px', fontSize: 11 }}
                          onClick={() => stepThreadProgress(thread.id, -1)}
                        >
                          -1
                        </button>
                        <button
                          type="button"
                          className="th-btn"
                          style={{ minHeight: 22, padding: '0 6px', fontSize: 11 }}
                          onClick={() => stepThreadProgress(thread.id, 1)}
                        >
                          +1
                        </button>
                        <button
                          type="button"
                          className="th-btn"
                          style={{ minHeight: 22, padding: '0 6px', fontSize: 11 }}
                          onClick={() => stepThreadProgress(thread.id, 2)}
                        >
                          +2
                        </button>
                        <button
                          type="button"
                          className="th-btn"
                          style={{ minHeight: 22, padding: '0 6px', fontSize: 11 }}
                          onClick={() => {
                            const res = rollThreadDiscoveryCheck(thread.progress, { physicalRoll: d10Override });
                            setLastDiscovery({ threadText: thread.text, result: res });
                            recordOracleHistory({
                              kind: 'thread-discovery',
                              summary: `Discovery (${thread.text}): ${res.result} (total ${res.total})`,
                              roll: res.roll,
                            });
                          }}
                        >
                          Discovery
                        </button>
                      </div>
                    </div>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: `repeat(${thread.trackMax}, minmax(0, 1fr))`,
                        gap: 2,
                      }}
                    >
                      {Array.from({ length: thread.trackMax }, (_, idx) => {
                        const point = idx + 1;
                        const filled = point <= thread.progress;
                        const isFlashpoint = thread.flashpoints?.includes(point) ?? false;
                        return (
                          <div
                            key={point}
                            title={isFlashpoint ? `Flashpoint ${point}` : `Point ${point}`}
                            style={{
                              height: 8,
                              borderRadius: 2,
                              background: filled
                                ? isFlashpoint
                                  ? 'var(--warning)'
                                  : 'var(--accent)'
                                : 'var(--bg-tertiary)',
                              border: isFlashpoint ? '1px solid var(--warning)' : '1px solid var(--border-subtle)',
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* WEIGHTED CHARACTERS TAB */}
      {subTab === 'characters' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <form onSubmit={handleAddCharacter} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'flex', gap: 4 }}>
              <input
                type="text"
                className="th-input"
                style={{ flex: 1 }}
                placeholder="Character / faction name..."
                value={newCharText}
                onChange={(e) => setNewCharText(e.target.value)}
              />
              <button type="submit" className="th-btn th-btn-primary" aria-label="Add character">
                <Plus size={14} aria-hidden="true" />
              </button>
            </div>
            <input
              type="text"
              className="th-input"
              placeholder="Optional quick notes..."
              value={newCharNotes}
              onChange={(e) => setNewCharNotes(e.target.value)}
            />
          </form>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              Weighted Slots: {activeCharSlots} / 25
            </span>
            <button type="button" className="th-btn" onClick={handleRollRandomCharacter}>
              Roll Random Character
            </button>
          </div>

          {lastWeightedRoll && (
            <div style={{ padding: 6, borderRadius: 6, background: 'var(--accent-subtle)', fontSize: 12 }}>
              {lastWeightedRoll}
            </div>
          )}

          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {oracle.characters.map((char) => (
              <li
                key={char.id}
                style={{
                  padding: 8,
                  borderRadius: 6,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                  opacity: char.active ? 1 : 0.6,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="checkbox"
                    checked={char.active}
                    aria-label={`Toggle character ${char.text}`}
                    onChange={() => toggleCharacterActive(char.id)}
                  />
                  <span style={{ flex: 1, textDecoration: char.active ? 'none' : 'line-through' }}>
                    {char.text}
                  </span>
                  <div style={{ display: 'inline-flex', gap: 2 }}>
                    {[1, 2, 3].map((w) => (
                      <button
                        key={w}
                        type="button"
                        className="th-btn"
                        style={{ minWidth: 24, minHeight: 24, padding: '0 4px', fontSize: 11 }}
                        aria-pressed={char.weight === w}
                        onClick={() => setCharacterWeight(char.id, w)}
                      >
                        {w}×
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="th-btn th-btn-ghost th-btn-icon"
                    aria-label={`Remove character ${char.text}`}
                    onClick={() => removeCharacter(char.id)}
                  >
                    <Trash2 size={12} aria-hidden="true" />
                  </button>
                </div>
                {char.notes && (
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)', paddingLeft: 22 }}>
                    {char.notes}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* KEYED SCENES TAB */}
      {subTab === 'keyed' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <form onSubmit={handleAddKeyedScene} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <input
              type="text"
              className="th-input"
              placeholder="Trigger (e.g. Enter the market)..."
              value={newTrigger}
              onChange={(e) => setNewTrigger(e.target.value)}
            />
            <div style={{ display: 'flex', gap: 4 }}>
              <input
                type="text"
                className="th-input"
                style={{ flex: 1 }}
                placeholder="Event (e.g. Assassin strikes)..."
                value={newEvent}
                onChange={(e) => setNewEvent(e.target.value)}
              />
              <button type="submit" className="th-btn th-btn-primary" aria-label="Add keyed scene">
                <Plus size={14} aria-hidden="true" />
              </button>
            </div>
          </form>

          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {oracle.keyedScenes.map((scene) => (
              <li
                key={scene.id}
                style={{
                  padding: 8,
                  borderRadius: 6,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                  opacity: scene.triggered ? 0.6 : 1,
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 6,
                }}
              >
                <input
                  type="checkbox"
                  checked={scene.triggered}
                  aria-label={`Trigger keyed scene ${scene.trigger}`}
                  onChange={() => toggleKeyedSceneTriggered(scene.id)}
                />
                <div style={{ flex: 1, fontSize: 12, textDecoration: scene.triggered ? 'line-through' : 'none' }}>
                  <div>
                    <strong>When:</strong> {scene.trigger}
                  </div>
                  <div style={{ color: 'var(--text-secondary)' }}>
                    <strong>Then:</strong> {scene.event}
                  </div>
                </div>
                <button
                  type="button"
                  className="th-btn th-btn-ghost th-btn-icon"
                  aria-label={`Remove keyed scene ${scene.trigger}`}
                  onClick={() => removeKeyedScene(scene.id)}
                >
                  <Trash2 size={12} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
