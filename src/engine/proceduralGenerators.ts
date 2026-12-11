import { ALL_MEANING_TABLES } from '../data/meaningTables';
import { BUILTIN_COMBINERS, NAME_PART_TABLES } from '../data/nameTables';
import type { RollableTable } from '../types/campaign';
import { rollCombiner } from './combiners';
import { rollOnTable } from './meaningTables';

const MEANING_BY_ID = new Map<string, RollableTable>(
  ALL_MEANING_TABLES.map((t) => [t.id, t]),
);

function pickFrom(tableId: string, rng: () => number, fallback: string): string {
  const table = MEANING_BY_ID.get(tableId);
  if (!table) return fallback;
  return rollOnTable(table, { rng }).value;
}

function pickFromList(items: readonly string[], rng: () => number): string {
  const idx = Math.min(items.length - 1, Math.max(0, Math.floor(rng() * items.length)));
  return items[idx] ?? items[0]!;
}

const DUNGEON_ROOM_TYPES = [
  'Collapsed Guardroom',
  'Flooded Cistern',
  'Sunken Shrine',
  'Pillared Hall',
  'Ossuary Vault',
  'Alchemical Workshop',
  'Watchtower Landing',
  'Crumbling Library',
  'Prison Cellblock',
  'Ritual Chamber',
  'Smuggler Storeroom',
  'Forgotten Armory',
] as const;

const DUNGEON_EXITS = [
  '1 exit (heavy iron door)',
  '2 exits (north archway, east stairs)',
  '2 exits (unlocked door, concealed grate)',
  '3 exits (wide corridor, narrow crawlway, locked portcullis)',
  '3 exits (spiral stairs up, flooded tunnel, cracked masonry)',
  '4 exits (crossroads hall with soot-stained pillars)',
] as const;

const HEX_WEATHER = [
  'Clear & Crisp',
  'Low Drifting Fog',
  'Driving Cold Rain',
  'High Gusting Winds',
  'Overcast & Still',
  'Rolling Thunderheads',
  'Hazy Golden Sun',
  'Sleet & Sharp Chill',
] as const;

export interface QuickNpcResult {
  name: string;
  appearance: string;
  personality: string;
  motivation: string;
  conversation: string;
  summary: string;
}

export interface DungeonRoomResult {
  roomType: string;
  exits: string;
  feature: string;
  hazard: string;
  summary: string;
}

export interface HexRegionResult {
  terrain: string;
  weather: string;
  landmark: string;
  encounter: string;
  summary: string;
}

export interface PlotHookResult {
  patron: string;
  objective: string;
  complication: string;
  summary: string;
}

export function generateQuickNpc(rng: () => number = Math.random): QuickNpcResult {
  const fantasyCombiner = BUILTIN_COMBINERS[0]!;
  const name = rollCombiner(fantasyCombiner, NAME_PART_TABLES, { rng, separatorOverride: '' }).combined;
  const appearance = pickFrom('element-character-appearance', rng, 'Weathered');
  const personality = pickFrom('element-character-personality', rng, 'Guarded');
  const motivation = pickFrom('element-character-motivations', rng, 'Survival');
  const conversation = pickFrom('element-character-conversations', rng, 'Rumors');

  return {
    name,
    appearance,
    personality,
    motivation,
    conversation,
    summary: `${name} — ${appearance}, ${personality}. Motivation: ${motivation}. Topic: ${conversation}.`,
  };
}

export function generateDungeonRoom(rng: () => number = Math.random): DungeonRoomResult {
  const roomType = pickFromList(DUNGEON_ROOM_TYPES, rng);
  const exits = pickFromList(DUNGEON_EXITS, rng);
  const descriptor = pickFrom('element-dungeon-descriptors', rng, 'Damp');
  const sound = pickFrom('element-sounds', rng, 'Echoing');
  const feature = `${descriptor} (${sound})`;
  const hazard = pickFrom('element-dungeon-traps', rng, 'Loose Flagstone');

  return {
    roomType,
    exits,
    feature,
    hazard,
    summary: `${roomType} | Exits: ${exits} | Feature: ${feature} | Hazard: ${hazard}.`,
  };
}

export function generateHexRegion(rng: () => number = Math.random): HexRegionResult {
  const terrain = pickFrom('element-terrain-descriptors', rng, 'Craggy');
  const weather = pickFromList(HEX_WEATHER, rng);
  const landmark = pickFrom('element-locations', rng, 'Ruined Watchtower');
  const creature = pickFrom('element-creature-descriptors', rng, 'Restless');
  const action = pickFrom('meaning-actions-1', rng, 'Prowl');
  const encounter = `${creature} — ${action}`;

  return {
    terrain,
    weather,
    landmark,
    encounter,
    summary: `Terrain: ${terrain} (${weather}) | Landmark: ${landmark} | Encounter: ${encounter}.`,
  };
}

export function generatePlotHook(rng: () => number = Math.random): PlotHookResult {
  const identity = pickFrom('element-character-identity', rng, 'Envoy');
  const desc = pickFrom('element-character-descriptors', rng, 'Desperate');
  const patron = `${desc} ${identity}`;
  const act1 = pickFrom('meaning-actions-1', rng, 'Recover');
  const act2 = pickFrom('meaning-actions-2', rng, 'Secret');
  const objective = `${act1} ${act2}`;
  const complication = pickFrom('element-plot-twists', rng, 'Hidden Betrayal');

  return {
    patron,
    objective,
    complication,
    summary: `Patron: ${patron} | Objective: ${objective} | Complication: ${complication}.`,
  };
}
