/**
 * Parses a dice notation string and returns the result of the roll.
 *
 * @param {string} notation - The dice notation (e.g., "2d6", "d20+3", "1d4-1").
 * @returns {{total: number, rolls: number[], modifier: number, error?: string}} An object containing the total roll, an array of individual die rolls, the modifier, and an optional error message.
 */
export function rollDice(notation) {
    const simplified = notation.toLowerCase().replace(/\s+/g, '');
    const match = simplified.match(/^(\d*)d(\d+)([+-]\d+)?$/);

    if (!match) {
        return { total: 0, rolls: [], modifier: 0, error: 'Invalid dice notation' };
    }

    const [, numDiceStr, numSidesStr, modifierStr] = match;
    const numDice = numDiceStr ? parseInt(numDiceStr, 10) : 1;
    const numSides = parseInt(numSidesStr, 10);
    const modifier = modifierStr ? parseInt(modifierStr, 10) : 0;

    if (numSides === 0) {
        return { total: 0, rolls: [], modifier: 0, error: 'Cannot roll a 0-sided die' };
    }

    if (numDice > 1000) {
        return { total: 0, rolls: [], modifier: 0, error: 'Maximum number of dice is 1000' };
    }

    const rolls = [];
    let total = 0;

    for (let i = 0; i < numDice; i++) {
        const roll = Math.floor(Math.random() * numSides) + 1;
        rolls.push(roll);
        total += roll;
    }

    total += modifier;

    return { total, rolls, modifier };
}