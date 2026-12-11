import { useRef, useState, type ChangeEvent } from 'react';
import { FilePlus2, Trash2 } from 'lucide-react';
import { putBlob } from '../../storage/blobStore';
import { useCampaignStore } from '../../store/useCampaignStore';
import { ModularSheetBuilder } from './ModularSheetBuilder';

export interface CharacterSheetPanelProps {
  selectedFieldId?: string | null;
  onSelectField?: (fieldId: string | null) => void;
}

/**
 * Right-drawer panel for uploading/switching interactive character sheets,
 * toggling Edit vs. Play mode, and adding/sizing overlay fields.
 */
export function CharacterSheetPanel({
  selectedFieldId = null,
  onSelectField,
}: CharacterSheetPanelProps) {
  const sheets = useCampaignStore((s) => s.campaign.characterSheets);
  const activeSheetId = useCampaignStore((s) => s.campaign.activeCharacterSheetId);
  const sheetMode = useCampaignStore((s) => s.campaign.sheetMode);

  const addCharacterSheet = useCampaignStore((s) => s.addCharacterSheet);
  const deleteCharacterSheet = useCampaignStore((s) => s.deleteCharacterSheet);
  const setActiveCharacterSheet = useCampaignStore((s) => s.setActiveCharacterSheet);
  const setCharacterSheetMode = useCampaignStore((s) => s.setCharacterSheetMode);
  const addSheetField = useCampaignStore((s) => s.addSheetField);
  const updateSheetField = useCampaignStore((s) => s.updateSheetField);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [sheetSubTab, setSheetSubTab] = useState<'modular' | 'overlay'>('modular');
  const [pdfPage, setPdfPage] = useState(1);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const activeSheet = sheets.find((s) => s.id === activeSheetId) ?? sheets[0] ?? null;
  const selectedField =
    activeSheet?.fields.find((f) => f.id === selectedFieldId) ?? null;

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError(null);
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const isImage =
      file.type.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif|svg|avif)$/i.test(file.name);

    if (!isPdf && !isImage) {
      setUploadError('Please choose an image or PDF character sheet.');
      return;
    }

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const blobHash = await putBlob(
        bytes,
        file.type || (isPdf ? 'application/pdf' : 'image/png'),
        file.name,
      );
      addCharacterSheet({
        name: file.name,
        blobHash,
        sourceType: isPdf ? 'pdf' : 'image',
        pdfPage: isPdf ? Math.max(1, pdfPage) : 1,
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to load sheet.');
    }
  };

  return (
    <section className="th-panel-section" aria-label="Character Sheets">
      <div className="th-panel-header">
        <h3>Character Sheets</h3>
      </div>

      <div
        role="group"
        aria-label="Character sheet mode"
        style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, marginBottom: 8 }}
      >
        <button
          type="button"
          className="th-btn"
          aria-pressed={sheetSubTab === 'modular'}
          onClick={() => setSheetSubTab('modular')}
        >
          Modular Builder
        </button>
        <button
          type="button"
          className="th-btn"
          aria-pressed={sheetSubTab === 'overlay'}
          onClick={() => setSheetSubTab('overlay')}
        >
          PDF / Image Overlay
        </button>
      </div>

      {sheetSubTab === 'modular' ? (
        <ModularSheetBuilder />
      ) : (
        <>
          <div className="th-control-row">
        <button
          type="button"
          className="th-btn th-btn-primary"
          onClick={() => fileInputRef.current?.click()}
        >
          <FilePlus2 size={14} aria-hidden="true" /> Upload Sheet (Img/PDF)
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,image/*"
          hidden
          onChange={(e) => void handleFileChange(e)}
        />
      </div>

      <label className="th-field-label">
        PDF Page (for PDF upload)
        <input
          type="number"
          min={1}
          value={pdfPage}
          onChange={(e) => setPdfPage(Math.max(1, Number.parseInt(e.target.value, 10) || 1))}
        />
      </label>

      {uploadError && (
        <p className="th-error-text" role="alert">
          {uploadError}
        </p>
      )}

      {sheets.length > 0 ? (
        <>
          <div className="th-control-row">
            <label className="th-field-label" style={{ flex: 1 }}>
              Active Sheet
              <select
                aria-label="Active character sheet"
                value={activeSheet?.id ?? ''}
                onChange={(e) => setActiveCharacterSheet(e.target.value || null)}
              >
                {sheets.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            {activeSheet && (
              <button
                type="button"
                className="th-btn th-btn-danger"
                aria-label="Delete active sheet"
                onClick={() => deleteCharacterSheet(activeSheet.id)}
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="th-segmented" role="group" aria-label="Character sheet mode">
            <button
              type="button"
              className="th-btn"
              aria-pressed={sheetMode === 'edit'}
              onClick={() => setCharacterSheetMode('edit')}
            >
              Edit Mode
            </button>
            <button
              type="button"
              className="th-btn"
              aria-pressed={sheetMode === 'play'}
              onClick={() => setCharacterSheetMode('play')}
            >
              Play Mode
            </button>
          </div>

          {activeSheet && sheetMode === 'edit' && (
            <div className="th-stack-sm">
              <div className="th-control-row">
                <button
                  type="button"
                  className="th-btn"
                  onClick={() => {
                    const id = addSheetField(activeSheet.id, 'text');
                    onSelectField?.(id);
                  }}
                >
                  + Text
                </button>
                <button
                  type="button"
                  className="th-btn"
                  onClick={() => {
                    const id = addSheetField(activeSheet.id, 'number');
                    onSelectField?.(id);
                  }}
                >
                  + Number
                </button>
                <button
                  type="button"
                  className="th-btn"
                  onClick={() => {
                    const id = addSheetField(activeSheet.id, 'checkbox');
                    onSelectField?.(id);
                  }}
                >
                  + Check
                </button>
              </div>

              {selectedField && (
                <label className="th-field-label">
                  Selected Field Font Size
                  <input
                    type="number"
                    min={8}
                    max={72}
                    value={selectedField.fontSize}
                    onChange={(e) => {
                      const next = Number.parseInt(e.target.value, 10);
                      if (Number.isFinite(next) && next >= 8 && next <= 72) {
                        updateSheetField(activeSheet.id, selectedField.id, { fontSize: next });
                      }
                    }}
                  />
                </label>
              )}
            </div>
          )}
        </>
      ) : (
        <p className="th-muted-text">Upload a PNG/JPG or PDF page to overlay editable fields.</p>
      )}
        </>
      )}
    </section>
  );
}
