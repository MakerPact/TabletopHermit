import { describe, it, expect } from 'vitest';
import { evaluateDiceNotation, formatDicePool } from '../../src/engine/dice';

describe('evaluateDiceNotation', () => {
  const seq = (vals: number[]) => {
    let i = 0;
    return () => vals[i++ % vals.length]!;
  };

  it('evaluates d4-d100, dF, keep/drop, exploding, modifiers, and comma-separated pools', () => {
    expect(evaluateDiceNotation('2d20kh1', seq([4 / 20, 17 / 20])).total).toBe(18);
    expect(evaluateDiceNotation('2d20kl1', seq([4 / 20, 17 / 20])).total).toBe(5);
    expect(evaluateDiceNotation('4d6dl1', seq([1 / 6, 5 / 6, 3 / 6, 4 / 6])).total).toBe(15);
    expect(evaluateDiceNotation('4d6dh1', seq([1 / 6, 5 / 6, 3 / 6, 4 / 6])).total).toBe(11);
    expect(evaluateDiceNotation('4dF', seq([0.1, 0.5, 0.9, 0.9])).total).toBe(1);
    expect(evaluateDiceNotation('1d6!', seq([5 / 6, 2 / 6])).total).toBe(9);
    const multi = evaluateDiceNotation('1d100, 2d6+3', seq([0.41, 0.0, 0.5]));
    expect(multi.error).toBeNull();
    expect(multi.breakdown.map((b) => b.total)).toEqual([42, 8]);
    expect(multi.total).toBe(50);
  });

  it('supports default count 1, negative modifiers, and caps explosions at 50 per die', () => {
    const res = evaluateDiceNotation('d20-2', seq([9 / 20]));
    expect(res.error).toBeNull();
    expect(res.total).toBe(8);

    const alwaysMax = evaluateDiceNotation('1d6!', () => 0.9999);
    expect(alwaysMax.error).toBeNull();
    // 1 initial roll + 50 explosions = 51 rolls of 6
    expect(alwaysMax.breakdown[0]?.rolls).toHaveLength(51);
    expect(alwaysMax.total).toBe(51 * 6);
  });

  it('rejects infinite 1d1! explosions, 0-sided dice, empty input, and counts over 1000', () => {
    expect(evaluateDiceNotation('1d1!').error).toMatch(/cannot explode/i);
    expect(evaluateDiceNotation('2d0').error).toMatch(/invalid/i);
    expect(evaluateDiceNotation('1001d6').error).toMatch(/maximum/i);
    expect(evaluateDiceNotation('').error).toMatch(/empty|invalid/i);
    expect(evaluateDiceNotation('not-dice').error).toMatch(/invalid/i);
  });

  it('formats a graphical dice pool into valid dice notation', () => {
    expect(
      formatDicePool({
        d20: { count: 1, mod: 5 },
        d6: { count: 2, mod: -1 },
        d8: { count: 0, mod: 2 },
        dF: { count: 4, mod: 0 },
      }),
    ).toBe('1d20+5, 2d6-1, 4dF');
    expect(formatDicePool({ d6: { count: 0, mod: 0 } })).toBe('');
  });
});
