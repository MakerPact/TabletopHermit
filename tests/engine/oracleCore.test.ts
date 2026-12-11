import { describe, it, expect } from 'vitest';
import {
  clampChaosFactor,
  getFateThresholds,
  isDoublesRandomEvent,
  rollFateCheck,
  rollEventFocus,
  rollSceneCheck,
  rollSceneAdjustment,
  rollThreadDiscoveryCheck,
} from '../../src/engine/oracle';

describe('Mythic-style Oracle Core', () => {
  it('clamps Chaos Factor per ChaosMode and enforces valid doubles (never 100)', () => {
    expect(clampChaosFactor(9, 'mid')).toBe(6);
    expect(clampChaosFactor(1, 'low')).toBe(4);
    expect(clampChaosFactor(8, 'none')).toBe(5);
    expect(clampChaosFactor(0, 'standard')).toBe(1);
    expect(clampChaosFactor(12, 'standard')).toBe(9);

    expect(isDoublesRandomEvent(44, 5)).toBe(true);
    expect(isDoublesRandomEvent(66, 5)).toBe(false);
    expect(isDoublesRandomEvent(100, 9)).toBe(false);
    expect(isDoublesRandomEvent(11, 1)).toBe(true);
    expect(isDoublesRandomEvent(99, 9)).toBe(true);
  });

  it('supports Physical Dice Mode lookup with clamping and classifies Fate, Event Focus, and Scene Checks', () => {
    const t = getFateThresholds('50-50', 5);
    expect(t).toEqual({ exceptionalYes: 10, yes: 50, exceptionalNo: 91 });

    const fate = rollFateCheck('Guards nearby?', '50-50', 5, { physicalRoll: 33 });
    expect(fate).toMatchObject({ roll: 33, outcome: 'yes', randomEvent: true });

    const clampedHigh = rollFateCheck('Edge?', '50-50', 5, { physicalRoll: 999 });
    expect(clampedHigh.roll).toBe(100);
    expect(clampedHigh.outcome).toBe('exceptional-no');
    expect(clampedHigh.randomEvent).toBe(false);

    const clampedLow = rollFateCheck('Zero?', '50-50', 5, { physicalRoll: 0 });
    expect(clampedLow.roll).toBe(1);
    expect(clampedLow.outcome).toBe('exceptional-yes');

    const nanRoll = rollFateCheck('NaN?', '50-50', 5, { physicalRoll: Number.NaN, rng: () => 0.49 });
    expect(nanRoll.roll).toBe(50);
    expect(nanRoll.outcome).toBe('yes');

    expect(rollEventFocus({ physicalRoll: 15 }).focus).toBeTruthy();
    expect(rollEventFocus({ physicalRoll: 25 }).needsCharacter).toBe(true);
    expect(rollEventFocus({ physicalRoll: 55 }).needsThread).toBe(true);
    expect(rollSceneCheck(5, { physicalRoll: 3 })).toEqual({ roll: 3, outcome: 'altered' });
    expect(rollSceneCheck(5, { physicalRoll: 4 })).toEqual({ roll: 4, outcome: 'interrupt' });
    expect(rollSceneCheck(5, { physicalRoll: 8 })).toEqual({ roll: 8, outcome: 'expected' });
    expect(rollSceneAdjustment({ physicalRoll: 1 }).adjustment).toBeTruthy();

    const discovery = rollThreadDiscoveryCheck(6, { physicalRoll: 5 });
    expect(discovery.roll).toBe(5);
    expect(discovery.total).toBe(11);
    expect(discovery.result.length).toBeGreaterThan(0);
  });
});
