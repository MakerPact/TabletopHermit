import { useMemo, useState, type FormEvent } from 'react';
import { Dices, Download, Plus, Star, Trash2, Upload } from 'lucide-react';
import {
  ALL_MEANING_TABLES,
  MEANING_TABLE_CATEGORIES,
} from '../../data/meaningTables';
import {
  filterMeaningTables,
  parseTableText,
  rollMeaningPair,
  type MeaningPairResult,
} from '../../engine/meaningTables';
import { createSoloId } from '../../store/slices/soloActions';
import { useCampaignStore } from '../../store/useCampaignStore';
import type { RollableTable } from '../../types/campaign';

function parseOptionalInt(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isFinite(parsed) ? parsed : undefined;
}

/**
 * Searchable, categorized 49+ offline Meaning & Element Tables browser with
 * pinned Favorites, 1-click 2-word Pair Rolls, Physical Dice Mode lookup,
 * and Custom Table / JSON Pack importer & exporter.
 */
export function MeaningTablesPanel() {
  const customTables = useCampaignStore((s) => s.campaign.tables.custom);
  const favorites = useCampaignStore((s) => s.campaign.tables.favorites);
  const physicalDiceMode = useCampaignStore((s) => s.campaign.oracle.physicalDiceMode);
  const addCustomTable = useCampaignStore((s) => s.addCustomTable);
  const deleteCustomTable = useCampaignStore((s) => s.deleteCustomTable);
  const toggleFavoriteTable = useCampaignStore((s) => s.toggleFavoriteTable);
  const importTablePackJson = useCampaignStore((s) => s.importTablePackJson);
  const recordOracleHistory = useCampaignStore((s) => s.recordOracleHistory);

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [physicalA, setPhysicalA] = useState('');
  const [physicalB, setPhysicalB] = useState('');
  const [lastResult, setLastResult] = useState<MeaningPairResult | null>(null);

  const [showCustomDrawer, setShowCustomDrawer] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState('Custom');
  const [customText, setCustomText] = useState('');
  const [importJson, setImportJson] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const allTables = useMemo(
    () => [...ALL_MEANING_TABLES, ...customTables],
    [customTables],
  );

  const favoriteTables = useMemo(
    () => allTables.filter((t) => favorites.includes(t.id)),
    [allTables, favorites],
  );

  const filteredTables = useMemo(
    () => filterMeaningTables(allTables, query, category === 'All' ? undefined : category),
    [allTables, query, category],
  );

  const getPhysicalRolls = (): [number, number] | undefined => {
    if (!physicalDiceMode) return undefined;
    const a = parseOptionalInt(physicalA);
    const b = parseOptionalInt(physicalB);
    if (a === undefined && b === undefined) return undefined;
    return [a ?? 1, b ?? 1];
  };

  const runPairRoll = (tableA: RollableTable, tableB: RollableTable) => {
    const res = rollMeaningPair(tableA, tableB, { physicalRolls: getPhysicalRolls() });
    setLastResult(res);
    recordOracleHistory({
      kind: 'meaning',
      summary: `${tableA.name === tableB.name ? tableA.name : `${tableA.name} / ${tableB.name}`}: ${res.combined}`,
      details: `Rolls: ${res.first.roll}, ${res.second.roll}`,
      roll: res.first.roll,
    });
  };

  const handleRollCorePair = (idA: string, idB: string) => {
    const tableA = allTables.find((t) => t.id === idA);
    const tableB = allTables.find((t) => t.id === idB);
    if (tableA && tableB) runPairRoll(tableA, tableB);
  };

  const handleCreateCustomTable = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseTableText(customText, {
      id: createSoloId('custom-table'),
      name: customName.trim() || 'Custom Table',
      category: customCategory.trim() || 'Custom',
    });
    if (parsed.entries.length === 0) {
      setStatusMsg('Paste at least one line to create a table.');
      return;
    }
    addCustomTable(parsed);
    setCustomName('');
    setCustomText('');
    setStatusMsg(`Added "${parsed.name}" (${parsed.entries.length} entries).`);
  };

  const handleImportPack = () => {
    const count = importTablePackJson(importJson);
    if (count === 0) {
      setStatusMsg('No valid tables found in JSON pack.');
      return;
    }
    setImportJson('');
    setStatusMsg(`Imported ${count} custom table${count === 1 ? '' : 's'}.`);
  };

  const handleExportCustomJson = () => {
    const json = JSON.stringify(customTables, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'tabletop-hermit-custom-tables.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Hero Core Pair Rollers */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6 }}>
        <button
          type="button"
          className="th-btn th-btn-primary"
          onClick={() => handleRollCorePair('meaning-actions-1', 'meaning-actions-2')}
        >
          <Dices size={14} aria-hidden="true" />
          Actions Pair
        </button>
        <button
          type="button"
          className="th-btn th-btn-primary"
          onClick={() => handleRollCorePair('meaning-descriptions-1', 'meaning-descriptions-2')}
        >
          <Dices size={14} aria-hidden="true" />
          Descriptions Pair
        </button>
      </div>

      {/* Physical Dice Mode d100 + d100 Lookup */}
      {physicalDiceMode && (
        <div style={{ display: 'flex', gap: 6 }}>
          <input
            type="number"
            min={1}
            max={100}
            className="th-input"
            style={{ flex: 1 }}
            aria-label="Physical meaning roll 1"
            placeholder="d100 #1"
            value={physicalA}
            onChange={(e) => setPhysicalA(e.target.value)}
          />
          <input
            type="number"
            min={1}
            max={100}
            className="th-input"
            style={{ flex: 1 }}
            aria-label="Physical meaning roll 2"
            placeholder="d100 #2"
            value={physicalB}
            onChange={(e) => setPhysicalB(e.target.value)}
          />
        </div>
      )}

      {/* Latest Meaning Pair Result */}
      {lastResult && (
        <div
          data-testid="meaning-roll-result"
          style={{
            padding: 10,
            borderRadius: 8,
            border: '1px solid var(--accent)',
            background: 'var(--accent-subtle)',
          }}
        >
          <div style={{ fontSize: 15, fontWeight: 800 }}>{lastResult.combined}</div>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
            {lastResult.first.tableName} ({lastResult.first.roll}) · {lastResult.second.tableName} (
            {lastResult.second.roll})
          </div>
        </div>
      )}

      {/* Pinned Favorites Bar */}
      {favoriteTables.length > 0 && (
        <section aria-label="Favorite meaning tables">
          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 4 }}>
            FAVORITES
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {favoriteTables.map((table) => (
              <button
                key={table.id}
                type="button"
                className="th-btn"
                onClick={() => runPairRoll(table, table)}
              >
                <Star size={11} fill="currentColor" aria-hidden="true" />
                {table.name}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Search & Category Chips */}
      <input
        type="search"
        className="th-input"
        placeholder="Search 49+ tables..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
        {MEANING_TABLE_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className="th-btn"
            style={{ fontSize: 11, padding: '2px 8px', minHeight: 24 }}
            aria-pressed={category === cat}
            onClick={() => setCategory(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Custom Table / JSON Pack Toggle */}
      <div style={{ display: 'flex', gap: 6 }}>
        <button
          type="button"
          className="th-btn"
          style={{ flex: 1 }}
          aria-expanded={showCustomDrawer}
          onClick={() => setShowCustomDrawer((prev) => !prev)}
        >
          <Plus size={14} aria-hidden="true" />
          Custom Table / Import JSON Pack
        </button>
        {customTables.length > 0 && (
          <button
            type="button"
            className="th-btn"
            title="Export custom tables as JSON"
            aria-label="Export custom tables"
            onClick={handleExportCustomJson}
          >
            <Download size={14} aria-hidden="true" />
          </button>
        )}
      </div>

      {statusMsg && (
        <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{statusMsg}</div>
      )}

      {showCustomDrawer && (
        <div
          style={{
            padding: 8,
            borderRadius: 8,
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <form onSubmit={handleCreateCustomTable} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', gap: 4 }}>
              <input
                type="text"
                className="th-input"
                style={{ flex: 1 }}
                placeholder="Table name..."
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
              />
              <input
                type="text"
                className="th-input"
                style={{ width: 92 }}
                placeholder="Category"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
              />
            </div>
            <textarea
              className="th-input"
              rows={4}
              placeholder={'One entry per line or weighted ranges:\n01-25: Rain\n26-100: Clear'}
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
            />
            <button type="submit" className="th-btn th-btn-primary">
              Add Custom Table
            </button>
          </form>

          <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 6, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <textarea
              className="th-input"
              rows={3}
              placeholder="Paste JSON table pack..."
              value={importJson}
              onChange={(e) => setImportJson(e.target.value)}
            />
            <button type="button" className="th-btn" onClick={handleImportPack}>
              <Upload size={13} aria-hidden="true" />
              Import JSON Pack
            </button>
          </div>
        </div>
      )}

      {/* Table List */}
      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
        Showing {filteredTables.length} of {allTables.length} tables (click to roll a 2-word pair)
      </div>

      <ul
        style={{
          listStyle: 'none',
          margin: 0,
          padding: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
        }}
      >
        {filteredTables.map((table) => {
          const isFav = favorites.includes(table.id);
          return (
            <li
              key={table.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <button
                type="button"
                className="th-btn"
                style={{ flex: 1, justifyContent: 'space-between' }}
                onClick={() => runPairRoll(table, table)}
              >
                <span>{table.name}</span>
                <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{table.category}</span>
              </button>
              <button
                type="button"
                className="th-btn th-btn-ghost th-btn-icon"
                aria-label={isFav ? 'Remove from favorites' : 'Add to favorites'}
                title={isFav ? `Unpin ${table.name}` : `Pin ${table.name}`}
                aria-pressed={isFav}
                onClick={() => toggleFavoriteTable(table.id)}
              >
                <Star size={13} fill={isFav ? 'currentColor' : 'none'} aria-hidden="true" />
              </button>
              {table.isCustom && (
                <button
                  type="button"
                  className="th-btn th-btn-ghost th-btn-icon"
                  aria-label={`Delete custom table ${table.name}`}
                  onClick={() => deleteCustomTable(table.id)}
                >
                  <Trash2 size={13} aria-hidden="true" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
