import { useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Layers,
  Lock,
  Pencil,
  Plus,
  Trash2,
  Unlock,
} from 'lucide-react';
import { useCampaignStore } from '../../store/useCampaignStore';

/**
 * Layer stack panel for selecting the active layer, creating/renaming/deleting
 * layers, and toggling per-layer visibility and lock states.
 */
export function LayersPanel() {
  const layers = useCampaignStore((s) => s.campaign.layers);
  const activeLayerId = useCampaignStore((s) => s.campaign.activeLayerId);
  const setActiveLayer = useCampaignStore((s) => s.setActiveLayer);
  const addLayer = useCampaignStore((s) => s.addLayer);
  const deleteLayer = useCampaignStore((s) => s.deleteLayer);
  const toggleLayerVisibility = useCampaignStore((s) => s.toggleLayerVisibility);
  const toggleLayerLock = useCampaignStore((s) => s.toggleLayerLock);
  const renameLayer = useCampaignStore((s) => s.renameLayer);
  const moveLayerOrder = useCampaignStore((s) => s.moveLayerOrder);
  const ensureZLevels = useCampaignStore((s) => s.ensureZLevels);

  const [newLayerName, setNewLayerName] = useState('');
  const [editingLayerId, setEditingLayerId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  const orderedLayers = [...layers].sort((a, b) => b.order - a.order);

  const handleAddLayer = (e: FormEvent) => {
    e.preventDefault();
    addLayer(newLayerName || undefined);
    setNewLayerName('');
  };

  const startRename = (id: string, currentName: string) => {
    setEditingLayerId(id);
    setEditingName(currentName);
  };

  const commitRename = (id: string) => {
    if (editingName.trim()) {
      renameLayer(id, editingName);
    }
    setEditingLayerId(null);
  };

  return (
    <section className="th-panel" aria-label="Layers">
      <div className="th-section-header">
        <h3 className="th-panel-title">Layers (Z-Levels)</h3>
        {layers.length < 10 && (
          <button
            type="button"
            className="th-btn"
            title="Expand layer stack to 10 Z-levels (Z0–Z9)"
            onClick={() => ensureZLevels(10)}
          >
            <Layers size={13} aria-hidden="true" />
            <span>10 Z-Levels</span>
          </button>
        )}
      </div>

      <form className="th-row-actions" onSubmit={handleAddLayer}>
        <input
          type="text"
          className="th-input"
          style={{ flex: 1, minWidth: 0 }}
          placeholder="New layer name..."
          aria-label="New layer name"
          value={newLayerName}
          onChange={(e) => setNewLayerName(e.target.value)}
        />
        <button type="submit" className="th-btn th-btn-primary">
          <Plus size={14} aria-hidden="true" />
          <span>Add</span>
        </button>
      </form>

      <ul className="th-list">
        {orderedLayers.map((layer, index) => {
          const isActive = layer.id === activeLayerId;
          const isEditing = editingLayerId === layer.id;
          const isTop = index === 0;
          const isBottom = index === orderedLayers.length - 1;
          const zLevel = orderedLayers.length - 1 - index;

          return (
            <li
              key={layer.id}
              className={`th-list-item ${isActive ? 'is-active' : ''}`}
            >
              <div className="th-list-item-main">
                {isEditing ? (
                  <input
                    type="text"
                    className="th-input"
                    style={{ flex: 1, minWidth: 0 }}
                    aria-label={`Rename layer ${layer.name}`}
                    value={editingName}
                    autoFocus
                    onChange={(e) => setEditingName(e.target.value)}
                    onBlur={() => commitRename(layer.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        commitRename(layer.id);
                      } else if (e.key === 'Escape') {
                        setEditingLayerId(null);
                      }
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    className="th-btn th-btn-ghost"
                    style={{ flex: 1, justifyContent: 'space-between', minWidth: 0 }}
                    aria-pressed={isActive}
                    onClick={() => setActiveLayer(layer.id)}
                    onDoubleClick={() => startRename(layer.id, layer.name)}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {layer.name}
                    </span>
                    <span className="th-badge">Z{zLevel}</span>
                  </button>
                )}
              </div>

              <div className="th-row-actions">
                <button
                  type="button"
                  className="th-btn th-btn-ghost th-btn-icon"
                  aria-label={`Move ${layer.name} up`}
                  title="Move layer up (higher Z-level)"
                  disabled={isTop}
                  onClick={() => moveLayerOrder(layer.id, 'up')}
                >
                  <ArrowUp size={13} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="th-btn th-btn-ghost th-btn-icon"
                  aria-label={`Move ${layer.name} down`}
                  title="Move layer down (lower Z-level)"
                  disabled={isBottom}
                  onClick={() => moveLayerOrder(layer.id, 'down')}
                >
                  <ArrowDown size={13} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="th-btn th-btn-ghost th-btn-icon"
                  aria-label={`Rename ${layer.name}`}
                  onClick={() => startRename(layer.id, layer.name)}
                >
                  <Pencil size={13} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="th-btn th-btn-ghost th-btn-icon"
                  aria-label={layer.visible ? `Hide ${layer.name}` : `Show ${layer.name}`}
                  aria-pressed={layer.visible}
                  onClick={() => toggleLayerVisibility(layer.id)}
                >
                  {layer.visible ? (
                    <Eye size={14} aria-hidden="true" />
                  ) : (
                    <EyeOff size={14} aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  className="th-btn th-btn-ghost th-btn-icon"
                  aria-label={layer.locked ? `Unlock ${layer.name}` : `Lock ${layer.name}`}
                  aria-pressed={layer.locked}
                  onClick={() => toggleLayerLock(layer.id)}
                >
                  {layer.locked ? (
                    <Lock size={14} aria-hidden="true" />
                  ) : (
                    <Unlock size={14} aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  className="th-btn th-btn-ghost th-btn-icon"
                  aria-label={`Delete ${layer.name}`}
                  disabled={layers.length <= 1}
                  onClick={() => deleteLayer(layer.id)}
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
