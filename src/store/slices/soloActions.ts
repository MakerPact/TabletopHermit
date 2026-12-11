import type { DiceRollEntry } from '../../types/campaign';
import type { StoreHelpers } from '../useCampaignStore';

const MAX_DICE_HISTORY = 100;

let soloIdSeq = 0;

export function createSoloId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${++soloIdSeq}`;
}

export interface SoloActions {
  recordDiceRoll: (entry: DiceRollEntry) => void;
  clearDiceHistory: () => void;
  addDicePreset: (name: string, notation: string) => void;
  deleteDicePreset: (id: string) => void;
}

/**
 * Zustand action slice for solo GM-emulation tools (Dice, Mythic Oracle, Meaning Tables).
 */
export function createSoloActions(helpers: StoreHelpers): SoloActions {
  const { mutateCampaign } = helpers;

  return {
    recordDiceRoll: (entry) => {
      mutateCampaign(
        (draft) => {
          draft.dice.history.unshift(structuredClone(entry));
          if (draft.dice.history.length > MAX_DICE_HISTORY) {
            draft.dice.history.length = MAX_DICE_HISTORY;
          }
        },
        { recordHistory: false },
      );
    },

    clearDiceHistory: () => {
      mutateCampaign(
        (draft) => {
          draft.dice.history = [];
        },
        { recordHistory: false },
      );
    },

    addDicePreset: (name, notation) => {
      const cleanName = name.trim();
      const cleanNotation = notation.trim();
      if (!cleanName || !cleanNotation) return;
      mutateCampaign((draft) => {
        draft.dice.presets.push({
          id: createSoloId('preset'),
          name: cleanName,
          notation: cleanNotation,
        });
      });
    },

    deleteDicePreset: (id) => {
      mutateCampaign((draft) => {
        draft.dice.presets = draft.dice.presets.filter((p) => p.id !== id);
      });
    },
  };
}
