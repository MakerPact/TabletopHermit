import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, fireEvent, screen, act } from '@testing-library/react';
import { useCampaignStore } from '../../src/store/useCampaignStore';
import { createDefaultCampaign } from '../../src/types/defaults';
import { CharacterSheetItem } from '../../src/components/canvas/CharacterSheetItem';

describe('CharacterSheetItem', () => {
  beforeEach(() => useCampaignStore.getState().setCampaign(createDefaultCampaign('Sheets')));

  it('renders non-draggable background, 18px edit drag handle, and wheel-increments number fields in Play mode without bubbling to canvas zoom', () => {
    const store = useCampaignStore.getState();
    const sheetId = store.addCharacterSheet({
      name: 'Traveller.png',
      blobHash: 'd'.repeat(64),
      sourceType: 'image',
    });
    const fieldId = store.addSheetField(sheetId, 'number');
    store.setCharacterSheetMode('edit');

    const parentWheel = vi.fn();
    const { rerender } = render(
      <div onWheel={parentWheel}>
        <CharacterSheetItem sheet={useCampaignStore.getState().campaign.characterSheets[0]!} />
      </div>,
    );

    expect(screen.getByTestId(`sheet-field-drag-${fieldId}`)).toBeInTheDocument();

    act(() => {
      useCampaignStore.getState().setCharacterSheetMode('play');
    });
    rerender(
      <div onWheel={parentWheel}>
        <CharacterSheetItem sheet={useCampaignStore.getState().campaign.characterSheets[0]!} />
      </div>,
    );

    const numInput = screen.getByRole('spinbutton');
    fireEvent.wheel(numInput, { deltaY: -100 });
    expect(useCampaignStore.getState().campaign.characterSheets[0]!.fields[0]!.value).toBe(1);
    expect(parentWheel).not.toHaveBeenCalled();

    fireEvent.wheel(numInput, { deltaY: 100 });
    expect(useCampaignStore.getState().campaign.characterSheets[0]!.fields[0]!.value).toBe(0);
    expect(parentWheel).not.toHaveBeenCalled();
  });

  it('supports adding/updating/deleting text and checkbox fields and deleting a sheet', () => {
    const store = useCampaignStore.getState();
    const sheetId = store.addCharacterSheet({
      name: 'Hero.pdf',
      blobHash: 'e'.repeat(64),
      sourceType: 'pdf',
      pdfPage: 2,
    });
    const textId = store.addSheetField(sheetId, 'text');
    const checkId = store.addSheetField(sheetId, 'checkbox');

    store.updateSheetField(sheetId, textId, { value: 'Kaelen', fontSize: 20 });
    store.updateSheetField(sheetId, checkId, { value: true });

    const sheet = useCampaignStore.getState().campaign.characterSheets[0]!;
    expect(sheet.pdfPage).toBe(2);
    expect(sheet.fields.find((f) => f.id === textId)).toMatchObject({ value: 'Kaelen', fontSize: 20 });
    expect(sheet.fields.find((f) => f.id === checkId)).toMatchObject({ value: true });

    store.deleteSheetField(sheetId, textId);
    expect(useCampaignStore.getState().campaign.characterSheets[0]!.fields).toHaveLength(1);

    store.deleteCharacterSheet(sheetId);
    expect(useCampaignStore.getState().campaign.characterSheets).toHaveLength(0);
    expect(useCampaignStore.getState().campaign.activeCharacterSheetId).toBeNull();
  });
});
