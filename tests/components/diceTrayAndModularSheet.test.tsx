import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { DiceTray, layoutTrayDice } from '../../src/components/DiceTray';
import { ModularSheetBuilder } from '../../src/components/panels/ModularSheetBuilder';
import {
  createEmptyBlock,
  createModularSheetFromTemplate,
  exportModularSheetJson,
  parseModularSheetJson,
  resolveSheetFormula,
} from '../../src/engine/modularSheets';
import { exportCampaignArchive, importCampaignArchive } from '../../src/storage/archive';
import { deleteCampaign, loadCampaign, saveCampaign } from '../../src/storage/blobStore';
import { useCampaignStore } from '../../src/store/useCampaignStore';
import { createDefaultCampaign } from '../../src/types/defaults';

describe('3D Dice Tray & Configurable Modular Character Sheets', () => {
  beforeEach(() => {
    useCampaignStore.getState().setCampaign(createDefaultCampaign('Tray & Sheet Test'));
  });

  it('lays out and renders polyhedral dice in the felt 3D Dice Tray with crit highlights', () => {
    const laidOut = layoutTrayDice(
      [
        { sides: 20, value: 20 },
        { sides: 20, value: 1 },
        { sides: 'F', value: -1 },
      ],
      () => 0.5,
    );
    expect(laidOut).toHaveLength(3);
    expect(laidOut[0]!.isCritMax).toBe(true);
    expect(laidOut[1]!.isCritMin).toBe(true);
    expect(laidOut[2]!.display).toBe('−');

    render(
      <DiceTray
        rollId="roll-1"
        dice={[
          { sides: 20, value: 18 },
          { sides: 6, value: 4 },
        ]}
        total={22}
        notation="1d20+1d6"
      />,
    );

    expect(screen.getByTestId('dice-tray')).toBeInTheDocument();
    expect(screen.getAllByTestId('tray-die')).toHaveLength(2);
    expect(screen.getByText('22')).toBeInTheDocument();
  });

  it('resolves #VARIABLE roll formulas cleanly and round-trips modular sheet JSON templates', () => {
    const sheet = createModularSheetFromTemplate('osr-classic', 'Lyra');
    expect(resolveSheetFormula('1d20+#STR', sheet)).toBe('1d20+2');
    expect(resolveSheetFormula('1d20+#CHA', sheet)).toBe('1d20-1');
    expect(resolveSheetFormula('1d6+#HP', sheet)).toBe('1d6+12');

    const json = exportModularSheetJson(sheet);
    const parsed = parseModularSheetJson(json);
    expect(parsed).not.toBeNull();
    expect(parsed!.name).toBe('Lyra');
    expect(parsed!.blocks.length).toBe(sheet.blocks.length);
  });

  it('creates, edits, rolls from, and saves modular character sheets inside .hermit archives', async () => {
    render(<ModularSheetBuilder />);

    // Create a new OSR sheet from template
    fireEvent.click(screen.getByRole('button', { name: /New Sheet/i }));
    expect(useCampaignStore.getState().campaign.modularSheets).toHaveLength(1);

    // Roll from a stat/skill button on the sheet -> feeds campaign dice history
    const rollButtons = screen.getAllByRole('button', { name: /Roll/i });
    fireEvent.click(rollButtons[0]!);
    expect(useCampaignStore.getState().campaign.dice.history).toHaveLength(1);
    expect(screen.getByTestId('sheet-roll-banner')).toBeInTheDocument();

    // Edit Layout -> add a new Notes block
    fireEvent.click(screen.getByRole('button', { name: /Edit Layout/i }));
    const initialBlockCount = useCampaignStore.getState().campaign.modularSheets![0]!.blocks.length;
    fireEvent.click(screen.getByRole('button', { name: '+ Notes' }));
    expect(useCampaignStore.getState().campaign.modularSheets![0]!.blocks.length).toBe(
      initialBlockCount + 1,
    );

    // Store block add/move/delete + .hermit archive round-trip
    const sheetId = useCampaignStore.getState().campaign.modularSheets![0]!.id;
    const customBlock = createEmptyBlock('pips');
    useCampaignStore.getState().addModularBlock(sheetId, customBlock);
    useCampaignStore.getState().moveModularBlock(sheetId, customBlock.id, 'up');

    const doc = useCampaignStore.getState().campaign;
    await saveCampaign(doc);
    const zipBytes = await exportCampaignArchive(doc);
    await deleteCampaign(doc.id);
    expect(await loadCampaign(doc.id)).toBeNull();

    const restored = await importCampaignArchive(zipBytes);
    expect(restored.modularSheets).toHaveLength(1);
    expect(restored.modularSheets![0]!.blocks.some((b) => b.id === customBlock.id)).toBe(true);
  });

  it('edits stat scores/modifiers, adds a single stat, and removes a single stat in edit mode', () => {
    render(<ModularSheetBuilder />);
    fireEvent.click(screen.getByRole('button', { name: /New Sheet/i }));
    fireEvent.click(screen.getByRole('button', { name: /Edit Layout/i }));

    // Edit STR score by typing a new number
    const strScore = screen.getByLabelText('STR score') as HTMLInputElement;
    fireEvent.focus(strScore);
    fireEvent.change(strScore, { target: { value: '18' } });
    fireEvent.blur(strScore);

    // Edit STR modifier with a negative number (typing '-' first, then '-2')
    const strMod = screen.getByLabelText('STR modifier') as HTMLInputElement;
    fireEvent.focus(strMod);
    fireEvent.change(strMod, { target: { value: '-' } });
    fireEvent.change(strMod, { target: { value: '-2' } });
    fireEvent.blur(strMod);

    const getStatsBlock = () => {
      const sheet = useCampaignStore.getState().campaign.modularSheets![0]!;
      const block = sheet.blocks.find((b) => b.type === 'stats');
      if (!block || block.type !== 'stats') throw new Error('Expected stats block');
      return block;
    };

    const strItem = getStatsBlock().items.find((it) => it.key === 'STR');
    expect(strItem?.value).toBe(18);
    expect(strItem?.modifier).toBe(-2);

    // Add a single attribute
    const countBeforeAdd = getStatsBlock().items.length;
    fireEvent.click(screen.getByRole('button', { name: '+ Add Stat' }));
    expect(getStatsBlock().items.length).toBe(countBeforeAdd + 1);

    // Remove a single attribute (STR)
    fireEvent.click(screen.getByRole('button', { name: 'Remove STR' }));
    expect(getStatsBlock().items.length).toBe(countBeforeAdd);
    expect(getStatsBlock().items.some((it) => it.key === 'STR')).toBe(false);
  });
});
