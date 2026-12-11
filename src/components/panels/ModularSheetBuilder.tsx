import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Dices,
  Download,
  Maximize2,
  Minimize2,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { evaluateDiceNotation } from '../../engine/dice';
import {
  MODULAR_SHEET_TEMPLATES,
  createEmptyBlock,
  createModularSheetFromTemplate,
  createSheetUid,
  exportModularSheetJson,
  parseModularSheetJson,
  resolveSheetFormula,
  type ModularTemplateId,
} from '../../engine/modularSheets';
import { createSoloId } from '../../store/slices/soloActions';
import { useCampaignStore } from '../../store/useCampaignStore';
import type { ModularCharacterSheet, SheetBlock } from '../../types/campaign';

const EMPTY_MODULAR_SHEETS: ModularCharacterSheet[] = [];

interface NumericInputProps {
  value: number;
  onCommit: (next: number) => void;
  ariaLabel: string;
  title?: string;
  min?: number;
  step?: number;
  allowFloat?: boolean;
  style?: React.CSSProperties;
}

/**
 * Number input that supports free typing (clearing, leading '-', decimals) AND
 * native up/down spinner arrows without snapping mid-keystroke.
 */
function NumericInput({
  value,
  onCommit,
  ariaLabel,
  title,
  min,
  step = 1,
  allowFloat = false,
  style,
}: NumericInputProps) {
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(String(value));
    }
  }, [value, focused]);

  const parseValue = (raw: string): number | null => {
    const trimmed = raw.trim();
    if (trimmed === '' || trimmed === '-' || trimmed === '.' || trimmed === '-.') return null;
    const parsed = allowFloat ? Number.parseFloat(trimmed) : Number.parseInt(trimmed, 10);
    if (!Number.isFinite(parsed)) return null;
    return min !== undefined ? Math.max(min, parsed) : parsed;
  };

  return (
    <input
      type="number"
      className="th-input"
      aria-label={ariaLabel}
      title={title}
      min={min}
      step={step}
      value={draft}
      onFocus={() => setFocused(true)}
      onChange={(e) => {
        const nextRaw = e.target.value;
        setDraft(nextRaw);
        const parsed = parseValue(nextRaw);
        if (parsed !== null) {
          onCommit(parsed);
        }
      }}
      onBlur={() => {
        setFocused(false);
        const parsed = parseValue(draft);
        if (parsed !== null) {
          setDraft(String(parsed));
          if (parsed !== value) onCommit(parsed);
        } else {
          const fallback = min !== undefined ? Math.max(min, 0) : 0;
          setDraft(String(fallback));
          if (fallback !== value) onCommit(fallback);
        }
      }}
      style={style}
    />
  );
}

function downloadJson(filename: string, text: string): void {
  const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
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
 * Configurable no-code Modular Character Sheet Builder inspired by
 * Character Sheet Online, Fari, and Quest Portal.
 * Supports 1-click system templates, #STAT linked roll macros, Edit/Play modes,
 * Split-View expansion, JSON template export/import, and full .hermit save persistence.
 */
export function ModularSheetBuilder() {
  const sheets = useCampaignStore((s) => s.campaign.modularSheets ?? EMPTY_MODULAR_SHEETS);
  const addModularSheet = useCampaignStore((s) => s.addModularSheet);
  const updateModularSheet = useCampaignStore((s) => s.updateModularSheet);
  const deleteModularSheet = useCampaignStore((s) => s.deleteModularSheet);
  const addModularBlock = useCampaignStore((s) => s.addModularBlock);
  const updateModularBlock = useCampaignStore((s) => s.updateModularBlock);
  const moveModularBlock = useCampaignStore((s) => s.moveModularBlock);
  const deleteModularBlock = useCampaignStore((s) => s.deleteModularBlock);
  const recordDiceRoll = useCampaignStore((s) => s.recordDiceRoll);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [templateId, setTemplateId] = useState<ModularTemplateId>('osr-classic');
  const [editMode, setEditMode] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [rollBanner, setRollBanner] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (sheets.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !sheets.some((s) => s.id === selectedId)) {
      setSelectedId(sheets[0]!.id);
    }
  }, [sheets, selectedId]);

  const activeSheet: ModularCharacterSheet | null = useMemo(
    () => sheets.find((s) => s.id === selectedId) ?? sheets[0] ?? null,
    [sheets, selectedId],
  );

  const handleCreateSheet = () => {
    const created = createModularSheetFromTemplate(templateId);
    const id = addModularSheet(created);
    setSelectedId(id);
    setRollBanner(null);
  };

  const handleRollMacro = (label: string, rawFormula: string) => {
    if (!activeSheet) return;
    const resolved = resolveSheetFormula(rawFormula, activeSheet);
    const res = evaluateDiceNotation(resolved);
    if (res.error) {
      setRollBanner(`Formula error (${resolved}): ${res.error}`);
      return;
    }
    const fullLabel = `${activeSheet.name}: ${label}`;
    recordDiceRoll({
      id: createSoloId('roll'),
      timestamp: Date.now(),
      notation: resolved,
      label: fullLabel,
      total: res.total,
      breakdown: res.breakdown,
    });
    setRollBanner(`${label} (${resolved}) = ${res.total}`);
  };

  const handleExportJson = () => {
    if (!activeSheet) return;
    const slug = (activeSheet.name.trim() || 'character').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    downloadJson(`${slug}-sheet.json`, exportModularSheetJson(activeSheet));
  };

  const handleImportJson = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      const parsed = parseModularSheetJson(text);
      if (!parsed) {
        setImportError('Invalid sheet JSON template.');
        return;
      }
      const id = addModularSheet(parsed);
      setSelectedId(id);
    } catch {
      setImportError('Could not read sheet JSON file.');
    }
  };

  const containerStyle: React.CSSProperties = expanded
    ? {
        position: 'fixed',
        top: 48,
        right: 0,
        bottom: 0,
        width: '46vw',
        minWidth: 400,
        zIndex: 900,
        background: 'var(--bg-primary)',
        borderLeft: '2px solid var(--border-subtle)',
        boxShadow: '-8px 0 24px rgba(0, 0, 0, 0.4)',
        padding: 12,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        overflowY: 'auto',
      }
    : {
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
      };

  return (
    <div style={containerStyle} data-testid="modular-sheet-builder">
      {/* Template Creator Row */}
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
        <select
          className="th-select"
          aria-label="Character sheet template"
          value={templateId}
          onChange={(e) => setTemplateId(e.target.value as ModularTemplateId)}
          style={{ flex: 1, minWidth: 120 }}
        >
          {MODULAR_SHEET_TEMPLATES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <button type="button" className="th-btn th-btn-primary" onClick={handleCreateSheet}>
          <Plus size={13} aria-hidden="true" />
          <span>New Sheet</span>
        </button>
        <button
          type="button"
          className="th-btn th-btn-icon"
          title="Import modular sheet JSON template"
          aria-label="Import sheet JSON"
          onClick={() => importInputRef.current?.click()}
        >
          <Upload size={13} aria-hidden="true" />
        </button>
        <input
          ref={importInputRef}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => void handleImportJson(e)}
        />
      </div>

      {importError && (
        <div className="th-error-banner" role="alert">
          <span className="th-error-message">{importError}</span>
        </div>
      )}

      {!activeSheet ? (
        <div
          style={{
            padding: 12,
            borderRadius: 8,
            border: '1px dashed var(--border-subtle)',
            color: 'var(--text-muted)',
            fontSize: 12,
          }}
        >
          Pick a template above and click <strong>New Sheet</strong> to create a configurable
          character sheet (saved automatically inside your campaign & <code>.hermit</code> file).
        </div>
      ) : (
        <>
          {/* Active Sheet Selector + Mode Controls */}
          <div style={{ display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
            <select
              className="th-select"
              aria-label="Active modular sheet"
              value={activeSheet.id}
              onChange={(e) => setSelectedId(e.target.value)}
              style={{ flex: 1, minWidth: 110 }}
            >
              {sheets.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.system})
                </option>
              ))}
            </select>
            <button
              type="button"
              className="th-btn"
              aria-pressed={editMode}
              onClick={() => setEditMode((v) => !v)}
            >
              {editMode ? 'Done Editing' : 'Edit Layout'}
            </button>
            <button
              type="button"
              className="th-btn th-btn-icon"
              aria-pressed={expanded}
              title={expanded ? 'Compact sidebar view' : 'Expand Split-View sheet'}
              aria-label={expanded ? 'Compact sheet view' : 'Expand sheet view'}
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? <Minimize2 size={13} aria-hidden="true" /> : <Maximize2 size={13} aria-hidden="true" />}
            </button>
            <button
              type="button"
              className="th-btn th-btn-icon"
              title="Export sheet as reusable JSON template"
              aria-label="Export sheet JSON"
              onClick={handleExportJson}
            >
              <Download size={13} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="th-btn th-btn-danger th-btn-icon"
              title="Delete this sheet"
              aria-label="Delete modular sheet"
              onClick={() => deleteModularSheet(activeSheet.id)}
            >
              <Trash2 size={13} aria-hidden="true" />
            </button>
          </div>

          {/* Character Header */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
              padding: 8,
              borderRadius: 8,
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                type="text"
                className="th-input"
                aria-label="Character name"
                value={activeSheet.name}
                onChange={(e) => updateModularSheet(activeSheet.id, { name: e.target.value })}
                style={{ flex: 1, fontWeight: 700 }}
                placeholder="Character name..."
              />
              <input
                type="text"
                className="th-input"
                aria-label="Character system"
                value={activeSheet.system}
                onChange={(e) => updateModularSheet(activeSheet.id, { system: e.target.value })}
                style={{ width: 92 }}
                placeholder="System"
              />
            </div>
            <input
              type="text"
              className="th-input"
              aria-label="Character subtitle"
              value={activeSheet.subtitle ?? ''}
              onChange={(e) => updateModularSheet(activeSheet.id, { subtitle: e.target.value })}
              placeholder="Class, level, concept, or archetype..."
            />
          </div>

          {/* Roll Feedback Banner */}
          {rollBanner && (
            <div
              data-testid="sheet-roll-banner"
              style={{
                padding: '6px 8px',
                borderRadius: 6,
                background: 'var(--accent-subtle)',
                border: '1px solid var(--accent)',
                fontSize: 12,
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 6,
              }}
            >
              <span>🎲 {rollBanner}</span>
              <button
                type="button"
                className="th-btn th-btn-ghost"
                style={{ minHeight: 20, padding: '0 6px', fontSize: 11 }}
                onClick={() => setRollBanner(null)}
              >
                ×
              </button>
            </div>
          )}

          {/* Edit Mode: Add Block Bar */}
          {editMode && (
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 4,
                padding: 6,
                borderRadius: 8,
                background: 'var(--bg-tertiary)',
                border: '1px dashed var(--border-subtle)',
              }}
            >
              <span style={{ width: '100%', fontSize: 11, color: 'var(--text-muted)' }}>
                Add Module Block (use <code>#KEY</code> like <code>#STR</code> in roll formulas):
              </span>
              {(
                [
                  ['stats', '+ Stats'],
                  ['trackers', '+ Bars'],
                  ['pips', '+ Pips'],
                  ['skills', '+ Skills/Rolls'],
                  ['inventory', '+ Gear'],
                  ['notes', '+ Notes'],
                ] as const
              ).map(([type, label]) => (
                <button
                  key={type}
                  type="button"
                  className="th-btn"
                  style={{ fontSize: 11, padding: '2px 7px', minHeight: 24 }}
                  onClick={() => addModularBlock(activeSheet.id, createEmptyBlock(type))}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {/* Render Modular Blocks */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {activeSheet.blocks.map((block, bIdx) => (
              <BlockCard
                key={block.id}
                block={block}
                editMode={editMode}
                isFirst={bIdx === 0}
                isLast={bIdx === activeSheet.blocks.length - 1}
                onMove={(dir) => moveModularBlock(activeSheet.id, block.id, dir)}
                onDelete={() => deleteModularBlock(activeSheet.id, block.id)}
                onUpdate={(updater) => updateModularBlock(activeSheet.id, block.id, updater)}
                onRoll={handleRollMacro}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

interface BlockCardProps {
  block: SheetBlock;
  editMode: boolean;
  isFirst: boolean;
  isLast: boolean;
  onMove: (dir: 'up' | 'down') => void;
  onDelete: () => void;
  onUpdate: (updater: (b: SheetBlock) => SheetBlock) => void;
  onRoll: (label: string, formula: string) => void;
}

function BlockCard({
  block,
  editMode,
  isFirst,
  isLast,
  onMove,
  onDelete,
  onUpdate,
  onRoll,
}: BlockCardProps) {
  return (
    <section
      style={{
        padding: 8,
        borderRadius: 8,
        background: 'var(--bg-elevated)',
        border: '1px solid var(--border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
      }}
    >
      {/* Block Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
        {editMode ? (
          <input
            type="text"
            className="th-input"
            aria-label="Block title"
            value={block.title}
            onChange={(e) => onUpdate((b) => ({ ...b, title: e.target.value }))}
            style={{ flex: 1, fontWeight: 700, minHeight: 24 }}
          />
        ) : (
          <strong style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-secondary)' }}>
            {block.title}
          </strong>
        )}

        {editMode && (
          <div style={{ display: 'inline-flex', gap: 2 }}>
            <button
              type="button"
              className="th-btn th-btn-ghost th-btn-icon"
              disabled={isFirst}
              aria-label={`Move ${block.title} up`}
              onClick={() => onMove('up')}
            >
              <ArrowUp size={12} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="th-btn th-btn-ghost th-btn-icon"
              disabled={isLast}
              aria-label={`Move ${block.title} down`}
              onClick={() => onMove('down')}
            >
              <ArrowDown size={12} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="th-btn th-btn-danger th-btn-icon"
              aria-label={`Delete ${block.title}`}
              onClick={onDelete}
            >
              <Trash2 size={12} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* STATS BLOCK */}
      {block.type === 'stats' && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(84px, 1fr))', gap: 5 }}>
            {block.items.map((stat) => (
              <div
                key={stat.id}
                style={{
                  padding: 6,
                  borderRadius: 6,
                  background: 'var(--bg-tertiary)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 3,
                }}
              >
                {editMode ? (
                  <>
                    <input
                      type="text"
                      className="th-input"
                      aria-label="Stat key"
                      value={stat.key}
                      onChange={(e) =>
                        onUpdate((b) =>
                          b.type === 'stats'
                            ? {
                                ...b,
                                items: b.items.map((it) =>
                                  it.id === stat.id ? { ...it, key: e.target.value.toUpperCase() } : it,
                                ),
                              }
                            : b,
                        )
                      }
                      style={{ width: '100%', textAlign: 'center', fontSize: 11, minHeight: 22 }}
                      placeholder="KEY"
                    />
                    <input
                      type="text"
                      className="th-input"
                      aria-label="Stat formula"
                      value={stat.rollFormula ?? ''}
                      onChange={(e) =>
                        onUpdate((b) =>
                          b.type === 'stats'
                            ? {
                                ...b,
                                items: b.items.map((it) =>
                                  it.id === stat.id ? { ...it, rollFormula: e.target.value } : it,
                                ),
                              }
                            : b,
                        )
                      }
                      style={{ width: '100%', fontSize: 10, minHeight: 22 }}
                      placeholder="1d20+#STR"
                    />
                    <button
                      type="button"
                      className="th-btn th-btn-danger"
                      aria-label={`Remove ${stat.key}`}
                      style={{ width: '100%', minHeight: 20, fontSize: 10, padding: 1 }}
                      onClick={() =>
                        onUpdate((b) =>
                          b.type === 'stats' ? { ...b, items: b.items.filter((it) => it.id !== stat.id) } : b,
                        )
                      }
                    >
                      Remove
                    </button>
                  </>
                ) : (
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                    {stat.key}
                  </span>
                )}

                {editMode && (
                  <span style={{ fontSize: 9, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                    Score
                  </span>
                )}
                <NumericInput
                  ariaLabel={`${stat.key} score`}
                  value={stat.value}
                  onCommit={(val) => {
                    onUpdate((b) =>
                      b.type === 'stats'
                        ? { ...b, items: b.items.map((it) => (it.id === stat.id ? { ...it, value: val } : it)) }
                        : b,
                    );
                  }}
                  style={{ width: 58, textAlign: 'center', fontWeight: 700, fontSize: 14, minHeight: 24, padding: '2px 4px' }}
                />

                {(stat.modifier !== undefined || editMode) && (
                  <>
                    {editMode && (
                      <span style={{ fontSize: 9, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                        Mod
                      </span>
                    )}
                    <NumericInput
                      ariaLabel={`${stat.key} modifier`}
                      title="Stat modifier (used by #KEY in roll formulas)"
                      value={stat.modifier ?? 0}
                      onCommit={(mod) => {
                        onUpdate((b) =>
                          b.type === 'stats'
                            ? { ...b, items: b.items.map((it) => (it.id === stat.id ? { ...it, modifier: mod } : it)) }
                            : b,
                        );
                      }}
                      style={{ width: 52, textAlign: 'center', fontSize: 11, minHeight: 20, padding: '1px 3px' }}
                    />
                  </>
                )}

                {!editMode && stat.rollFormula && (
                  <button
                    type="button"
                    className="th-btn"
                    style={{ width: '100%', minHeight: 22, padding: '1px 4px', fontSize: 10 }}
                    title={`Roll ${stat.rollFormula}`}
                    onClick={() => onRoll(stat.label || stat.key, stat.rollFormula!)}
                  >
                    <Dices size={11} aria-hidden="true" />
                    <span>Roll</span>
                  </button>
                )}
              </div>
            ))}
          </div>
          {editMode && (
            <button
              type="button"
              className="th-btn"
              style={{ fontSize: 11, minHeight: 24 }}
              onClick={() =>
                onUpdate((b) =>
                  b.type === 'stats'
                    ? {
                        ...b,
                        items: [
                          ...b.items,
                          {
                            id: createSheetUid('st'),
                            key: `STAT${b.items.length + 1}`,
                            label: 'New Stat',
                            value: 10,
                            modifier: 0,
                            rollFormula: `1d20+#STAT${b.items.length + 1}`,
                          },
                        ],
                      }
                    : b,
                )
              }
            >
              + Add Stat
            </button>
          )}
        </>
      )}

      {/* TRACKERS / RESOURCE BARS BLOCK */}
      {block.type === 'trackers' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {block.items.map((tr) => {
            const pct = tr.max > 0 ? Math.max(0, Math.min(100, (tr.current / tr.max) * 100)) : 0;
            return (
              <div key={tr.id} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                  {editMode ? (
                    <input
                      type="text"
                      className="th-input"
                      value={tr.label}
                      onChange={(e) =>
                        onUpdate((b) =>
                          b.type === 'trackers'
                            ? { ...b, items: b.items.map((it) => (it.id === tr.id ? { ...it, label: e.target.value } : it)) }
                            : b,
                        )
                      }
                      style={{ flex: 1, minHeight: 22 }}
                    />
                  ) : (
                    <span style={{ fontSize: 12, fontWeight: 600 }}>{tr.label}</span>
                  )}
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                    <button
                      type="button"
                      className="th-btn"
                      style={{ width: 22, minWidth: 22, height: 22, minHeight: 22, padding: 0 }}
                      aria-label={`Decrease ${tr.label}`}
                      onClick={() =>
                        onUpdate((b) =>
                          b.type === 'trackers'
                            ? { ...b, items: b.items.map((it) => (it.id === tr.id ? { ...it, current: it.current - 1 } : it)) }
                            : b,
                        )
                      }
                    >
                      -
                    </button>
                    <span style={{ fontSize: 12, fontWeight: 700, minWidth: 42, textAlign: 'center' }}>
                      {tr.current}/{tr.max}
                    </span>
                    <button
                      type="button"
                      className="th-btn"
                      style={{ width: 22, minWidth: 22, height: 22, minHeight: 22, padding: 0 }}
                      aria-label={`Increase ${tr.label}`}
                      onClick={() =>
                        onUpdate((b) =>
                          b.type === 'trackers'
                            ? { ...b, items: b.items.map((it) => (it.id === tr.id ? { ...it, current: it.current + 1 } : it)) }
                            : b,
                        )
                      }
                    >
                      +
                    </button>
                    {editMode && (
                      <>
                        <NumericInput
                          ariaLabel={`${tr.label} max`}
                          min={1}
                          value={tr.max}
                          onCommit={(max) => {
                            onUpdate((b) =>
                              b.type === 'trackers'
                                ? { ...b, items: b.items.map((it) => (it.id === tr.id ? { ...it, max } : it)) }
                                : b,
                            );
                          }}
                          style={{ width: 50, minHeight: 22, padding: '1px 4px' }}
                        />
                        <button
                          type="button"
                          className="th-btn th-btn-danger th-btn-icon"
                          onClick={() =>
                            onUpdate((b) =>
                              b.type === 'trackers' ? { ...b, items: b.items.filter((it) => it.id !== tr.id) } : b,
                            )
                          }
                        >
                          ×
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <div style={{ height: 6, borderRadius: 999, background: 'var(--bg-tertiary)', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${pct}%`,
                      height: '100%',
                      background: tr.color ?? 'var(--accent)',
                      transition: 'width 140ms ease',
                    }}
                  />
                </div>
              </div>
            );
          })}
          {editMode && (
            <button
              type="button"
              className="th-btn"
              style={{ fontSize: 11, minHeight: 24 }}
              onClick={() =>
                onUpdate((b) =>
                  b.type === 'trackers'
                    ? {
                        ...b,
                        items: [...b.items, { id: createSheetUid('tr'), label: 'Resource', current: 5, max: 5, color: '#5865f2' }],
                      }
                    : b,
                )
              }
            >
              + Add Resource Bar
            </button>
          )}
        </div>
      )}

      {/* PIPS / CHECKBOXES BLOCK */}
      {block.type === 'pips' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {block.items.map((pip) => (
            <div key={pip.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
              {editMode ? (
                <input
                  type="text"
                  className="th-input"
                  value={pip.label}
                  onChange={(e) =>
                    onUpdate((b) =>
                      b.type === 'pips'
                        ? { ...b, items: b.items.map((it) => (it.id === pip.id ? { ...it, label: e.target.value } : it)) }
                        : b,
                    )
                  }
                  style={{ flex: 1, minHeight: 22 }}
                />
              ) : (
                <span style={{ fontSize: 12 }}>{pip.label}</span>
              )}
              <div style={{ display: 'inline-flex', gap: 3, alignItems: 'center', flexWrap: 'wrap' }}>
                {Array.from({ length: Math.min(12, Math.max(1, pip.max)) }, (_, idx) => {
                  const filled = idx < pip.checked;
                  return (
                    <button
                      key={idx}
                      type="button"
                      aria-label={`${pip.label} pip ${idx + 1}`}
                      aria-pressed={filled}
                      onClick={() => {
                        const nextChecked = idx + 1 === pip.checked ? idx : idx + 1;
                        onUpdate((b) =>
                          b.type === 'pips'
                            ? { ...b, items: b.items.map((it) => (it.id === pip.id ? { ...it, checked: nextChecked } : it)) }
                            : b,
                        );
                      }}
                      style={{
                        width: 16,
                        height: 16,
                        borderRadius: '50%',
                        border: '1.5px solid var(--accent)',
                        background: filled ? 'var(--accent)' : 'transparent',
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    />
                  );
                })}
                {editMode && (
                  <button
                    type="button"
                    className="th-btn th-btn-danger th-btn-icon"
                    onClick={() =>
                      onUpdate((b) =>
                        b.type === 'pips' ? { ...b, items: b.items.filter((it) => it.id !== pip.id) } : b,
                      )
                    }
                  >
                    ×
                  </button>
                )}
              </div>
            </div>
          ))}
          {editMode && (
            <button
              type="button"
              className="th-btn"
              style={{ fontSize: 11, minHeight: 24 }}
              onClick={() =>
                onUpdate((b) =>
                  b.type === 'pips'
                    ? { ...b, items: [...b.items, { id: createSheetUid('pip'), label: 'Track', checked: 0, max: 5 }] }
                    : b,
                )
              }
            >
              + Add Pip Track
            </button>
          )}
        </div>
      )}

      {/* SKILLS & ROLL MACROS BLOCK */}
      {block.type === 'skills' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {block.items.map((sk) => (
            <div key={sk.id} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              {editMode ? (
                <>
                  <input
                    type="text"
                    className="th-input"
                    value={sk.label}
                    onChange={(e) =>
                      onUpdate((b) =>
                        b.type === 'skills'
                          ? { ...b, items: b.items.map((it) => (it.id === sk.id ? { ...it, label: e.target.value } : it)) }
                          : b,
                      )
                    }
                    style={{ flex: 1, minHeight: 24 }}
                    placeholder="Skill / Attack"
                  />
                  <input
                    type="text"
                    className="th-input"
                    value={sk.formula}
                    onChange={(e) =>
                      onUpdate((b) =>
                        b.type === 'skills'
                          ? { ...b, items: b.items.map((it) => (it.id === sk.id ? { ...it, formula: e.target.value } : it)) }
                          : b,
                      )
                    }
                    style={{ width: 92, minHeight: 24 }}
                    placeholder="1d20+#STR"
                  />
                  <button
                    type="button"
                    className="th-btn th-btn-danger th-btn-icon"
                    onClick={() =>
                      onUpdate((b) =>
                        b.type === 'skills' ? { ...b, items: b.items.filter((it) => it.id !== sk.id) } : b,
                      )
                    }
                  >
                    ×
                  </button>
                </>
              ) : (
                <>
                  <span style={{ flex: 1, fontSize: 12 }}>{sk.label}</span>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{sk.formula}</span>
                  <button
                    type="button"
                    className="th-btn"
                    style={{ minHeight: 22, padding: '1px 7px', fontSize: 11 }}
                    onClick={() => onRoll(sk.label, sk.formula)}
                  >
                    <Dices size={11} aria-hidden="true" />
                    <span>Roll</span>
                  </button>
                </>
              )}
            </div>
          ))}
          {editMode && (
            <button
              type="button"
              className="th-btn"
              style={{ fontSize: 11, minHeight: 24 }}
              onClick={() =>
                onUpdate((b) =>
                  b.type === 'skills'
                    ? {
                        ...b,
                        items: [...b.items, { id: createSheetUid('sk'), label: 'New Skill', bonus: '+0', formula: '1d20+0' }],
                      }
                    : b,
                )
              }
            >
              + Add Skill / Macro
            </button>
          )}
        </div>
      )}

      {/* INVENTORY / EQUIPMENT BLOCK */}
      {block.type === 'inventory' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {block.items.map((item) => (
            <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <input
                type="text"
                className="th-input"
                aria-label="Item name"
                value={item.name}
                onChange={(e) =>
                  onUpdate((b) =>
                    b.type === 'inventory'
                      ? { ...b, items: b.items.map((it) => (it.id === item.id ? { ...it, name: e.target.value } : it)) }
                      : b,
                  )
                }
                style={{ flex: 1, minHeight: 24 }}
              />
              <NumericInput
                ariaLabel={`${item.name} qty`}
                title="Quantity"
                min={0}
                value={item.qty}
                onCommit={(qty) => {
                  onUpdate((b) =>
                    b.type === 'inventory'
                      ? { ...b, items: b.items.map((it) => (it.id === item.id ? { ...it, qty } : it)) }
                      : b,
                  );
                }}
                style={{ width: 48, minHeight: 24, textAlign: 'center' }}
              />
              <NumericInput
                ariaLabel={`${item.name} weight`}
                title="Weight / Slots"
                min={0}
                step={0.5}
                allowFloat
                value={item.weight}
                onCommit={(weight) => {
                  onUpdate((b) =>
                    b.type === 'inventory'
                      ? { ...b, items: b.items.map((it) => (it.id === item.id ? { ...it, weight } : it)) }
                      : b,
                  );
                }}
                style={{ width: 48, minHeight: 24, textAlign: 'center' }}
              />
              {editMode && (
                <button
                  type="button"
                  className="th-btn th-btn-danger th-btn-icon"
                  onClick={() =>
                    onUpdate((b) =>
                      b.type === 'inventory' ? { ...b, items: b.items.filter((it) => it.id !== item.id) } : b,
                    )
                  }
                >
                  ×
                </button>
              )}
            </div>
          ))}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: 'var(--text-muted)' }}>
            <span>
              Total Weight/Slots:{' '}
              <strong>
                {block.items.reduce((sum, it) => sum + it.qty * it.weight, 0).toFixed(1).replace(/\.0$/, '')}
              </strong>
            </span>
            <button
              type="button"
              className="th-btn"
              style={{ fontSize: 11, minHeight: 22, padding: '1px 7px' }}
              onClick={() =>
                onUpdate((b) =>
                  b.type === 'inventory'
                    ? { ...b, items: [...b.items, { id: createSheetUid('inv'), name: 'Item', qty: 1, weight: 1 }] }
                    : b,
                )
              }
            >
              + Item
            </button>
          </div>
        </div>
      )}

      {/* NOTES BLOCK */}
      {block.type === 'notes' && (
        <textarea
          className="th-input"
          aria-label={block.title}
          rows={4}
          value={block.content}
          onChange={(e) =>
            onUpdate((b) => (b.type === 'notes' ? { ...b, content: e.target.value } : b))
          }
          placeholder="Traits, spells, abilities, bonds, or backstory..."
          style={{ width: '100%', resize: 'vertical', lineHeight: 1.45 }}
        />
      )}
    </section>
  );
}
