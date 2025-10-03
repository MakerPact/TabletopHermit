/**
 * Parses a dice notation string (e.g., "2d6, d20+3") and returns the result.
 *
 * @param {string} notation - The dice notation. Can be a single expression or comma-separated.
 * @returns {{total: number, results: Array<{notation: string, total: number, rolls: number[], modifier: number}>, error: string|null}}
 *          An object containing the grand total, an array of results for each expression, and an optional error message.
 */
export function rollDice(notation) {
    const expressions = notation.split(',').map(s => s.trim()).filter(s => s.length > 0);

    if (expressions.length === 0) {
        return { total: 0, results: [], error: 'Empty notation provided.' };
    }

    let grandTotal = 0;
    const allResults = [];

    for (const expression of expressions) {
        const simplified = expression.toLowerCase().replace(/\s+/g, '');
        const match = simplified.match(/^(\d*)d(\d+)([+-]\d+)?$/);

        if (!match) {
            return { total: 0, results: [], error: `Invalid dice notation: "${expression}"` };
        }

        const [, numDiceStr, numSidesStr, modifierStr] = match;
        const numDice = numDiceStr ? parseInt(numDiceStr, 10) : 1;
        const numSides = parseInt(numSidesStr, 10);
        const modifier = modifierStr ? parseInt(modifierStr, 10) : 0;

        if (numSides === 0) {
            return { total: 0, results: [], error: `Cannot roll a 0-sided die: "${expression}"` };
        }

        if (numDice > 1000) {
            return { total: 0, results: [], error: 'Maximum number of dice per roll is 1000.' };
        }

        const rolls = [];
        let subTotal = 0;

        for (let i = 0; i < numDice; i++) {
            const roll = Math.floor(Math.random() * numSides) + 1;
            rolls.push(roll);
            subTotal += roll;
        }

        subTotal += modifier;
        grandTotal += subTotal;

        allResults.push({
            notation: expression,
            total: subTotal,
            rolls: rolls,
            modifier: modifier
        });
    }

    return { total: grandTotal, results: allResults, error: null };
}

const DICE_TYPES = [4, 6, 8, 10, 12, 20];

/**
 * Creates the graphical UI for the dice roller.
 * @param {HTMLElement} container - The container element to populate.
 */
export function createDiceUI(container) {
    container.innerHTML = ''; // Clear existing content
    DICE_TYPES.forEach(sides => {
        const dieEl = document.createElement('div');
        dieEl.className = 'die';
        dieEl.dataset.sides = sides;

        dieEl.innerHTML = `
            <div class="die-modifier">
                <button class="mod-down">-</button>
                <span class="mod-value">0</span>
                <button class="mod-up">+</button>
            </div>
            <div class="die-display">
                <span class="die-count">0</span>
                <div class="die-image-container">
                    <img src="images/dice/d${sides}.svg" alt="d${sides}" class="die-image">
                </div>
            </div>
            <div class="die-controls">
                <button class="count-down">-</button>
                <button class="count-up">+</button>
            </div>
        `;
        container.appendChild(dieEl);
    });
}

/**
 * Reads the state of the dice UI and generates a dice notation string.
 * @param {HTMLElement} container - The container element for the dice UI.
 * @returns {string} The generated dice notation string (e.g., "2d6+1, 1d20").
 */
export function updateDiceInputString(container) {
    const expressions = [];
    const diceElements = container.querySelectorAll('.die');

    diceElements.forEach(dieEl => {
        const count = parseInt(dieEl.querySelector('.die-count').textContent, 10);
        if (count === 0) return; // Skip dice that aren't being rolled

        const sides = dieEl.dataset.sides;
        const modifier = parseInt(dieEl.querySelector('.mod-value').textContent, 10);

        let expression = `${count}d${sides}`;
        if (modifier > 0) {
            expression += `+${modifier}`;
        } else if (modifier < 0) {
            expression += `${modifier}`; // e.g., -1
        }
        expressions.push(expression);
    });

    return expressions.join(', ');
}