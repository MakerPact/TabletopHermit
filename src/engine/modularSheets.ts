import type {
  ModularCharacterSheet,
  SheetBlock,
} from '../types/campaign';

export type ModularTemplateId = 'osr-classic' | 'traveller' | 'ironsworn' | 'blank';

export interface ModularSheetTemplateMeta {
  id: ModularTemplateId;
  name: string;
  system: string;
  description: string;
}

export const MODULAR_SHEET_TEMPLATES: readonly ModularSheetTemplateMeta[] = [
  {
    id: 'osr-classic',
    name: 'Classic Fantasy / OSR / 5e',
    system: 'OSR / 5e',
    description: '6 core stats with #STAT roll links, HP/AC bars, death saves, skills, and gear.',
  },
  {
    id: 'traveller',
    name: 'Traveller / Sci-Fi (2d6)',
    system: 'Traveller',
    description: '6 UPP characteristics with 2d6+#STAT rolls, stamina/credits, skills, and gear.',
  },
  {
    id: 'ironsworn',
    name: 'Ironsworn / PbtA',
    system: 'Ironsworn',
    description: '5 stats (Edge, Heart, Iron, Shadow, Wits), Health/Spirit/Supply/Momentum, vows.',
  },
  {
    id: 'blank',
    name: 'Blank Custom Sheet',
    system: 'Custom',
    description: 'Empty modular sheet — add any stats, bars, pips, roll macros, inventory, or notes.',
  },
];

let blockIdSeq = 0;

export function createSheetUid(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${++blockIdSeq}`;
}

/**
 * Resolves `#VARIABLE` placeholders inside a roll formula against the sheet's
 * Stats (using explicit `modifier` if defined, else `value`) and Trackers (`current`).
 * Example: `"1d20+#STR+2"` with STR modifier `+3` -> `"1d20+3+2"`.
 */
export function resolveSheetFormula(
  formula: string,
  sheet: ModularCharacterSheet,
): string {
  const vars = new Map<string, number>();

  for (const block of sheet.blocks) {
    if (block.type === 'stats') {
      for (const stat of block.items) {
        const key = stat.key.trim().toUpperCase();
        if (!key) continue;
        vars.set(key, stat.modifier !== undefined ? stat.modifier : stat.value);
      }
    } else if (block.type === 'trackers') {
      for (const tracker of block.items) {
        const key = tracker.label.trim().toUpperCase().replace(/\s+/g, '_');
        if (key) vars.set(key, tracker.current);
      }
    }
  }

  const replaced = formula.replace(/#([A-Za-z0-9_]+)/g, (_match, rawKey: string) => {
    const val = vars.get(rawKey.toUpperCase());
    return val !== undefined ? String(val) : '0';
  });

  // Normalize sign sequences like "+-2", "--2", "++" so dice notation parses cleanly.
  return replaced
    .replace(/\s+/g, '')
    .replace(/\+-/g, '-')
    .replace(/-\+/g, '-')
    .replace(/--/g, '+')
    .replace(/\+\+/g, '+');
}

/** Create a starter block of the requested type. */
export function createEmptyBlock(type: SheetBlock['type']): SheetBlock {
  const id = createSheetUid('blk');
  switch (type) {
    case 'stats':
      return {
        id,
        type: 'stats',
        title: 'Attributes',
        items: [
          { id: createSheetUid('st'), key: 'STR', label: 'Strength', value: 10, modifier: 0, rollFormula: '1d20+#STR' },
          { id: createSheetUid('st'), key: 'DEX', label: 'Dexterity', value: 10, modifier: 0, rollFormula: '1d20+#DEX' },
        ],
      };
    case 'trackers':
      return {
        id,
        type: 'trackers',
        title: 'Resources',
        items: [
          { id: createSheetUid('tr'), label: 'HP', current: 10, max: 10, color: '#23a55a' },
        ],
      };
    case 'pips':
      return {
        id,
        type: 'pips',
        title: 'Pips & Conditions',
        items: [
          { id: createSheetUid('pip'), label: 'Stress', checked: 0, max: 5 },
        ],
      };
    case 'skills':
      return {
        id,
        type: 'skills',
        title: 'Skills & Roll Macros',
        items: [
          { id: createSheetUid('sk'), label: 'Check', bonus: '+0', formula: '1d20+0' },
        ],
      };
    case 'inventory':
      return {
        id,
        type: 'inventory',
        title: 'Inventory & Gear',
        items: [
          { id: createSheetUid('inv'), name: 'Torch', qty: 3, weight: 1, notes: '1 hour each' },
        ],
      };
    case 'notes':
      return {
        id,
        type: 'notes',
        title: 'Notes & Abilities',
        content: '',
      };
  }
}

/** Instantiate a complete configurable ModularCharacterSheet from a built-in template. */
export function createModularSheetFromTemplate(
  templateId: ModularTemplateId,
  customName?: string,
): ModularCharacterSheet {
  const now = Date.now();
  const id = createSheetUid('msheet');

  if (templateId === 'osr-classic') {
    return {
      id,
      name: customName?.trim() || 'Adventurer',
      system: 'OSR / 5e',
      subtitle: 'Level 1 Explorer',
      updatedAt: now,
      blocks: [
        {
          id: createSheetUid('blk'),
          type: 'trackers',
          title: 'Vitals',
          items: [
            { id: createSheetUid('tr'), label: 'HP', current: 12, max: 12, color: '#23a55a' },
            { id: createSheetUid('tr'), label: 'AC', current: 14, max: 20, color: '#5865f2' },
          ],
        },
        {
          id: createSheetUid('blk'),
          type: 'stats',
          title: 'Ability Scores',
          items: [
            { id: createSheetUid('st'), key: 'STR', label: 'Strength', value: 14, modifier: 2, rollFormula: '1d20+#STR' },
            { id: createSheetUid('st'), key: 'DEX', label: 'Dexterity', value: 12, modifier: 1, rollFormula: '1d20+#DEX' },
            { id: createSheetUid('st'), key: 'CON', label: 'Constitution', value: 13, modifier: 1, rollFormula: '1d20+#CON' },
            { id: createSheetUid('st'), key: 'INT', label: 'Intelligence', value: 10, modifier: 0, rollFormula: '1d20+#INT' },
            { id: createSheetUid('st'), key: 'WIS', label: 'Wisdom', value: 11, modifier: 0, rollFormula: '1d20+#WIS' },
            { id: createSheetUid('st'), key: 'CHA', label: 'Charisma', value: 9, modifier: -1, rollFormula: '1d20+#CHA' },
          ],
        },
        {
          id: createSheetUid('blk'),
          type: 'skills',
          title: 'Attacks & Skills',
          items: [
            { id: createSheetUid('sk'), label: 'Longsword Attack', bonus: 'STR', formula: '1d20+#STR' },
            { id: createSheetUid('sk'), label: 'Longsword Damage', bonus: '1d8+STR', formula: '1d8+#STR' },
            { id: createSheetUid('sk'), label: 'Stealth', bonus: 'DEX+2', formula: '1d20+#DEX+2' },
            { id: createSheetUid('sk'), label: 'Perception', bonus: 'WIS+2', formula: '1d20+#WIS+2' },
          ],
        },
        {
          id: createSheetUid('blk'),
          type: 'pips',
          title: 'Saves & Slots',
          items: [
            { id: createSheetUid('pip'), label: 'Death Saves', checked: 0, max: 3 },
            { id: createSheetUid('pip'), label: 'Rations / Torches', checked: 3, max: 6 },
          ],
        },
        {
          id: createSheetUid('blk'),
          type: 'inventory',
          title: 'Equipment',
          items: [
            { id: createSheetUid('inv'), name: 'Longsword', qty: 1, weight: 3, notes: '1d8 slashing' },
            { id: createSheetUid('inv'), name: 'Rope (50ft)', qty: 1, weight: 2, notes: 'Hemp' },
          ],
        },
        {
          id: createSheetUid('blk'),
          type: 'notes',
          title: 'Traits, Spells & Background',
          content: '',
        },
      ],
    };
  }

  if (templateId === 'traveller') {
    return {
      id,
      name: customName?.trim() || 'Free Trader',
      system: 'Traveller',
      subtitle: 'Scout / Merchant',
      updatedAt: now,
      blocks: [
        {
          id: createSheetUid('blk'),
          type: 'stats',
          title: 'Characteristics (UPP)',
          items: [
            { id: createSheetUid('st'), key: 'STR', label: 'Strength', value: 7, modifier: 0, rollFormula: '2d6+#STR' },
            { id: createSheetUid('st'), key: 'DEX', label: 'Dexterity', value: 9, modifier: 1, rollFormula: '2d6+#DEX' },
            { id: createSheetUid('st'), key: 'END', label: 'Endurance', value: 8, modifier: 0, rollFormula: '2d6+#END' },
            { id: createSheetUid('st'), key: 'INT', label: 'Intellect', value: 10, modifier: 1, rollFormula: '2d6+#INT' },
            { id: createSheetUid('st'), key: 'EDU', label: 'Education', value: 9, modifier: 1, rollFormula: '2d6+#EDU' },
            { id: createSheetUid('st'), key: 'SOC', label: 'Social', value: 6, modifier: 0, rollFormula: '2d6+#SOC' },
          ],
        },
        {
          id: createSheetUid('blk'),
          type: 'trackers',
          title: 'Status & Credits',
          items: [
            { id: createSheetUid('tr'), label: 'Stamina', current: 24, max: 24, color: '#23a55a' },
            { id: createSheetUid('tr'), label: 'Ammo / Power', current: 12, max: 12, color: '#f0b232' },
          ],
        },
        {
          id: createSheetUid('blk'),
          type: 'skills',
          title: 'Skills (2d6 + DM)',
          items: [
            { id: createSheetUid('sk'), label: 'Pilot (Spacecraft)', bonus: '+2', formula: '2d6+#DEX+2' },
            { id: createSheetUid('sk'), label: 'Astrogation', bonus: '+1', formula: '2d6+#EDU+1' },
            { id: createSheetUid('sk'), label: 'Gun Combat', bonus: '+1', formula: '2d6+#DEX+1' },
            { id: createSheetUid('sk'), label: 'Broker', bonus: '+1', formula: '2d6+#INT+1' },
          ],
        },
        {
          id: createSheetUid('blk'),
          type: 'inventory',
          title: 'Equipment & Ship Locker',
          items: [
            { id: createSheetUid('inv'), name: 'Vacc Suit (TL10)', qty: 1, weight: 8, notes: '6h air' },
            { id: createSheetUid('inv'), name: 'Laser Pistol', qty: 1, weight: 1, notes: '3d6' },
          ],
        },
        {
          id: createSheetUid('blk'),
          type: 'notes',
          title: 'Allies, Contacts & Ship Notes',
          content: '',
        },
      ],
    };
  }

  if (templateId === 'ironsworn') {
    return {
      id,
      name: customName?.trim() || 'Ironsworn',
      system: 'Ironsworn',
      subtitle: 'Oathbound Wanderer',
      updatedAt: now,
      blocks: [
        {
          id: createSheetUid('blk'),
          type: 'stats',
          title: 'Stats',
          items: [
            { id: createSheetUid('st'), key: 'EDGE', label: 'Edge', value: 2, rollFormula: '1d6+#EDGE' },
            { id: createSheetUid('st'), key: 'HEART', label: 'Heart', value: 3, rollFormula: '1d6+#HEART' },
            { id: createSheetUid('st'), key: 'IRON', label: 'Iron', value: 2, rollFormula: '1d6+#IRON' },
            { id: createSheetUid('st'), key: 'SHADOW', label: 'Shadow', value: 1, rollFormula: '1d6+#SHADOW' },
            { id: createSheetUid('st'), key: 'WITS', label: 'Wits', value: 1, rollFormula: '1d6+#WITS' },
          ],
        },
        {
          id: createSheetUid('blk'),
          type: 'trackers',
          title: 'Status Tracks',
          items: [
            { id: createSheetUid('tr'), label: 'Health', current: 5, max: 5, color: '#23a55a' },
            { id: createSheetUid('tr'), label: 'Spirit', current: 5, max: 5, color: '#5865f2' },
            { id: createSheetUid('tr'), label: 'Supply', current: 5, max: 5, color: '#f0b232' },
            { id: createSheetUid('tr'), label: 'Momentum', current: 2, max: 10, color: '#e04c7f' },
          ],
        },
        {
          id: createSheetUid('blk'),
          type: 'pips',
          title: 'Vows & Bonds',
          items: [
            { id: createSheetUid('pip'), label: 'Background Vow', checked: 0, max: 10 },
            { id: createSheetUid('pip'), label: 'Active Vow', checked: 0, max: 10 },
          ],
        },
        {
          id: createSheetUid('blk'),
          type: 'notes',
          title: 'Assets & Debilities',
          content: '',
        },
      ],
    };
  }

  return {
    id,
    name: customName?.trim() || 'Custom Character',
    system: 'Custom',
    subtitle: '',
    updatedAt: now,
    blocks: [createEmptyBlock('stats'), createEmptyBlock('trackers'), createEmptyBlock('notes')],
  };
}

export function exportModularSheetJson(sheet: ModularCharacterSheet): string {
  return JSON.stringify(sheet, null, 2);
}

export function parseModularSheetJson(raw: string): ModularCharacterSheet | null {
  try {
    const parsed = JSON.parse(raw) as Partial<ModularCharacterSheet>;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.name !== 'string' || !Array.isArray(parsed.blocks)) {
      return null;
    }
    return {
      id: createSheetUid('msheet'),
      name: parsed.name.trim() || 'Imported Sheet',
      system: typeof parsed.system === 'string' ? parsed.system : 'Custom',
      subtitle: typeof parsed.subtitle === 'string' ? parsed.subtitle : '',
      blocks: parsed.blocks,
      updatedAt: Date.now(),
    };
  } catch {
    return null;
  }
}
