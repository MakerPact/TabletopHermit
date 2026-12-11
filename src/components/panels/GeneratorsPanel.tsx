import { useMemo, useState } from 'react';
import { ALL_MEANING_TABLES } from '../../data/meaningTables';
import { BUILTIN_COMBINERS, NAME_PART_TABLES } from '../../data/nameTables';
import { rollCombiner, type CombinerRollResult } from '../../engine/combiners';
import {
  generateDungeonRoom,
  generateHexRegion,
  generatePlotHook,
  generateQuickNpc,
  type DungeonRoomResult,
  type HexRegionResult,
  type PlotHookResult,
  type QuickNpcResult,
} from '../../engine/proceduralGenerators';
import { createSoloId } from '../../store/slices/soloActions';
import { useCampaignStore } from '../../store/useCampaignStore';
import type { CombinerTemplate } from '../../types/campaign';

type GeneratorResult =
  | { kind: 'combiner'; title: string; result: CombinerRollResult; summary: string }
  | { kind: 'npc'; title: string; result: QuickNpcResult; summary: string }
  | { kind: 'dungeon'; title: string; result: DungeonRoomResult; summary: string }
  | { kind: 'hex'; title: string; result: HexRegionResult; summary: string }
  | { kind: 'plot'; title: string; result: PlotHookResult; summary: string };

/**
 * Procedural Solo Generators panel:
 * - 8 built-in 2xd100 Name/Story Combiners + Custom Combiner Builder
 * - Hyphen / join toggle + optional Physical Dice override
 * - Quick NPC, Dungeon Room, Hex Region, and Plot Hook generators
 * - One-click Add to Characters, Add to Threads, Drop Sticky Note on Map, and Log to Journal
 */
export function GeneratorsPanel() {
  const customTables = useCampaignStore((s) => s.campaign.tables.custom);
  const customCombiners = useCampaignStore((s) => s.campaign.tables.combiners);
  const physicalDiceMode = useCampaignStore((s) => s.campaign.oracle.physicalDiceMode);
  const viewport = useCampaignStore((s) => s.campaign.viewport);

  const addCustomCombiner = useCampaignStore((s) => s.addCustomCombiner);
  const deleteCustomCombiner = useCampaignStore((s) => s.deleteCustomCombiner);
  const addCharacter = useCampaignStore((s) => s.addCharacter);
  const addThread = useCampaignStore((s) => s.addThread);
  const addStickyNote = useCampaignStore((s) => s.addStickyNote);
  const recordOracleHistory = useCampaignStore((s) => s.recordOracleHistory);

  const [joinWithoutHyphen, setJoinWithoutHyphen] = useState(false);
  const [physRollA, setPhysRollA] = useState('');
  const [physRollB, setPhysRollB] = useState('');
  const [latest, setLatest] = useState<GeneratorResult | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Custom Combiner Builder state
  const [showBuilder, setShowBuilder] = useState(false);
  const [builderName, setBuilderName] = useState('');
  const [builderTableA, setBuilderTableA] = useState(NAME_PART_TABLES[0]?.id ?? '');
  const [builderTableB, setBuilderTableB] = useState(NAME_PART_TABLES[1]?.id ?? '');
  const [builderSep, setBuilderSep] = useState(' ');

  const allTables = useMemo(
    () => [...NAME_PART_TABLES, ...ALL_MEANING_TABLES, ...customTables],
    [customTables],
  );

  const allCombiners = useMemo(
    () => [...BUILTIN_COMBINERS, ...customCombiners],
    [customCombiners],
  );

  const handleRollCombiner = (tpl: CombinerTemplate) => {
    const physicalRolls: number[] = [];
    if (physicalDiceMode) {
      const a = Number.parseInt(physRollA, 10);
      const b = Number.parseInt(physRollB, 10);
      if (Number.isFinite(a) && a >= 1 && a <= 100) physicalRolls[0] = a;
      if (Number.isFinite(b) && b >= 1 && b <= 100) physicalRolls[1] = b;
    }

    const separatorOverride =
      tpl.separator === '-' && joinWithoutHyphen ? '' : undefined;

    const result = rollCombiner(tpl, allTables, {
      physicalRolls: physicalRolls.length > 0 ? physicalRolls : undefined,
      separatorOverride,
    });

    const partsText = result.parts.map((p) => `[${p.roll}: ${p.value}]`).join(' + ');
    const summary = `${tpl.name}: ${result.combined} (${partsText})`;
    setLatest({ kind: 'combiner', title: tpl.name, result, summary });
    setStatusMessage(null);
  };

  const handleQuickNpc = () => {
    const result = generateQuickNpc();
    setLatest({ kind: 'npc', title: `NPC: ${result.name}`, result, summary: result.summary });
    setStatusMessage(null);
  };

  const handleDungeonRoom = () => {
    const result = generateDungeonRoom();
    setLatest({
      kind: 'dungeon',
      title: `Room: ${result.roomType}`,
      result,
      summary: result.summary,
    });
    setStatusMessage(null);
  };

  const handleHexRegion = () => {
    const result = generateHexRegion();
    setLatest({
      kind: 'hex',
      title: `Hex: ${result.terrain}`,
      result,
      summary: result.summary,
    });
    setStatusMessage(null);
  };

  const handlePlotHook = () => {
    const result = generatePlotHook();
    setLatest({
      kind: 'plot',
      title: `Plot Hook: ${result.objective}`,
      result,
      summary: result.summary,
    });
    setStatusMessage(null);
  };

  const handleDropStickyNote = () => {
    if (!latest) return;
    const centerX = Math.round((-viewport.x + 320) / Math.max(0.1, viewport.scale));
    const centerY = Math.round((-viewport.y + 200) / Math.max(0.1, viewport.scale));
    addStickyNote(centerX, centerY, {
      title: latest.title,
      text: latest.summary,
    });
    setStatusMessage('Dropped sticky note onto tabletop.');
  };

  const handleAddToCharacters = () => {
    if (!latest) return;
    const label =
      latest.kind === 'npc'
        ? latest.result.name
        : latest.kind === 'combiner'
          ? latest.result.combined
          : latest.title;
    addCharacter(label, latest.summary);
    setStatusMessage(`Added "${label}" to Oracle Characters.`);
  };

  const handleAddToThreads = () => {
    if (!latest) return;
    const label =
      latest.kind === 'plot'
        ? `${latest.result.objective} (${latest.result.patron})`
        : latest.title;
    addThread(label, 10);
    setStatusMessage(`Added "${label}" to Oracle Threads.`);
  };

  const handleLogToJournal = () => {
    if (!latest) return;
    const store = useCampaignStore.getState();
    if ('appendToActiveJournal' in store && typeof store.appendToActiveJournal === 'function') {
      (store.appendToActiveJournal as (line: string) => void)(`> **${latest.title}:** ${latest.summary}`);
      setStatusMessage('Logged to active Journal scene.');
    } else {
      recordOracleHistory({
        kind: 'meaning',
        summary: latest.title,
        details: latest.summary,
      });
      setStatusMessage('Logged to Oracle history.');
    }
  };

  const handleCreateCustomCombiner = () => {
    const cleanName = builderName.trim();
    if (!cleanName || !builderTableA || !builderTableB) return;
    addCustomCombiner({
      id: createSoloId('combiner'),
      name: cleanName,
      category: 'Custom',
      tableIds: [builderTableA, builderTableB],
      separator: builderSep,
      isCustom: true,
    });
    setBuilderName('');
    setShowBuilder(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '0.25rem' }}>
      {/* Procedural Solo Generators */}
      <section aria-label="Procedural Solo Generators">
        <div style={{ fontWeight: 600, fontSize: '0.85rem', marginBottom: '0.4rem' }}>
          Procedural Solo Generators
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem' }}>
          <button type="button" className="th-btn" onClick={handleQuickNpc}>
            Quick NPC
          </button>
          <button type="button" className="th-btn" onClick={handleDungeonRoom}>
            Dungeon Room
          </button>
          <button type="button" className="th-btn" onClick={handleHexRegion}>
            Hex Region
          </button>
          <button type="button" className="th-btn" onClick={handlePlotHook}>
            Plot Hook
          </button>
        </div>
      </section>

      {/* Latest Result Card */}
      {latest && (
        <section
          aria-label="Latest generator result"
          style={{
            border: '1px solid var(--border-subtle)',
            borderRadius: '6px',
            padding: '0.6rem',
            background: 'var(--bg-secondary)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.4rem',
          }}
        >
          <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
            {latest.kind === 'combiner' ? latest.result.combined : latest.title}
          </div>

          {latest.kind === 'combiner' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', fontSize: '0.75rem' }}>
              {latest.result.parts.map((part, i) => (
                <span
                  key={`${part.tableName}-${i}`}
                  style={{
                    padding: '0.15rem 0.4rem',
                    borderRadius: '4px',
                    background: 'var(--bg-tertiary)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  [{part.roll}: {part.value}]
                </span>
              ))}
            </div>
          )}

          {latest.kind !== 'combiner' && (
            <div style={{ fontSize: '0.8rem', lineHeight: 1.4 }}>{latest.summary}</div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginTop: '0.2rem' }}>
            <button type="button" className="th-btn" onClick={handleAddToCharacters}>
              Add to Characters
            </button>
            <button type="button" className="th-btn" onClick={handleAddToThreads}>
              Add to Threads
            </button>
            <button type="button" className="th-btn" onClick={handleDropStickyNote}>
              Drop Sticky Note
            </button>
            <button type="button" className="th-btn" onClick={handleLogToJournal}>
              Log to Journal
            </button>
          </div>

          {statusMessage && (
            <div style={{ fontSize: '0.75rem', color: 'var(--accent)' }}>{statusMessage}</div>
          )}
        </section>
      )}

      {/* 2xd100 Name & Story Combiners */}
      <section aria-label="2xd100 Name Combiners">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '0.4rem',
            gap: '0.4rem',
          }}
        >
          <span style={{ fontWeight: 600, fontSize: '0.85rem' }}>2×d100 Name Combiners</span>
          <label style={{ fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
            <input
              type="checkbox"
              checked={joinWithoutHyphen}
              onChange={(e) => setJoinWithoutHyphen(e.target.checked)}
            />
            Join (no hyphen)
          </label>
        </div>

        {physicalDiceMode && (
          <div style={{ display: 'flex', gap: '0.35rem', marginBottom: '0.4rem' }}>
            <input
              type="number"
              min={1}
              max={100}
              placeholder="d100 #1"
              value={physRollA}
              onChange={(e) => setPhysRollA(e.target.value)}
              style={{ width: '50%' }}
            />
            <input
              type="number"
              min={1}
              max={100}
              placeholder="d100 #2"
              value={physRollB}
              onChange={(e) => setPhysRollB(e.target.value)}
              style={{ width: '50%' }}
            />
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.35rem' }}>
          {allCombiners.map((tpl) => (
            <div key={tpl.id} style={{ display: 'flex', gap: '0.2rem' }}>
              <button
                type="button"
                className="th-btn"
                style={{ flex: 1, textAlign: 'left', fontSize: '0.8rem' }}
                onClick={() => handleRollCombiner(tpl)}
              >
                {tpl.name}
              </button>
              {tpl.isCustom && (
                <button
                  type="button"
                  className="th-btn"
                  aria-label={`Delete ${tpl.name}`}
                  onClick={() => deleteCustomCombiner(tpl.id)}
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Custom Combiner Builder */}
      <section aria-label="Custom Combiner Builder">
        <button
          type="button"
          className="th-btn"
          style={{ width: '100%' }}
          onClick={() => setShowBuilder((v) => !v)}
        >
          {showBuilder ? 'Hide Custom Combiner Builder' : '+ Custom Combiner Builder'}
        </button>

        {showBuilder && (
          <div
            style={{
              marginTop: '0.45rem',
              padding: '0.5rem',
              border: '1px solid var(--border-subtle)',
              borderRadius: '6px',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.4rem',
            }}
          >
            <input
              type="text"
              placeholder="Combiner Name (e.g. Pirate Ship)"
              value={builderName}
              onChange={(e) => setBuilderName(e.target.value)}
            />
            <select value={builderTableA} onChange={(e) => setBuilderTableA(e.target.value)}>
              {allTables.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.category})
                </option>
              ))}
            </select>
            <select value={builderTableB} onChange={(e) => setBuilderTableB(e.target.value)}>
              {allTables.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.category})
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Separator (space, -, or empty)"
              value={builderSep}
              onChange={(e) => setBuilderSep(e.target.value)}
            />
            <button type="button" className="th-btn" onClick={handleCreateCustomCombiner}>
              Save Custom Combiner
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
