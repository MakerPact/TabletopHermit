// js/dice.js

// This module contains the core logic for all dice rolling calculations.
// It is designed to be modular and independent of the UI.

import { state, getDom } from './state.js';
import { showNotification } from './ui.js';

/**
 * Rolls a single die of a given number of sides.
 * @param {number} sides - The number of sides on the die.
 * @returns {number} The result of the roll.
 */
function rollDie(sides) {
    return Math.floor(Math.random() * sides) + 1;
}

/**
 * Performs a complete dice roll based on the current state, including advanced rules.
 * @returns {object} An object containing the total result and a detailed breakdown.
 */
export function performRoll() {
    const { dice, modifier, isExploding, keepDropRule, rollMode, targetNumber } = state.diceRoller;
    let allRolls = [];
    let breakdown = [];

    // 1. Perform initial rolls for all selected dice
    for (const dieType in dice) {
        const count = dice[dieType];
        if (count > 0) {
            const sides = parseInt(dieType.substring(1));
            for (let i = 0; i < count; i++) {
                let currentRolls = [];
                let singleDieRoll = rollDie(sides);
                currentRolls.push(singleDieRoll);

                // Handle exploding dice
                if (isExploding) {
                    let explosionCount = 0;
                    while (singleDieRoll === sides && explosionCount < 10) { // Safety break
                        singleDieRoll = rollDie(sides);
                        currentRolls.push(singleDieRoll);
                        explosionCount++;
                    }
                }
                allRolls.push({ sides, rolls: currentRolls, initialValue: currentRolls[0] });
            }
        }
    }

    // 2. Apply Keep/Drop rules
    let processedRolls = [...allRolls.map(r => r.rolls.reduce((a, b) => a + b, 0))];
    let keptRolls = applyKeepDrop(processedRolls, keepDropRule);
    breakdown.push(`Initial Rolls: [${processedRolls.join(', ')}]`);
    if (keepDropRule !== 'none') {
        breakdown.push(`After Keep/Drop: [${keptRolls.join(', ')}]`);
    }

    // 3. Calculate final result based on roll mode
    let finalResult;
    if (rollMode === 'sum') {
        const sum = keptRolls.reduce((total, roll) => total + roll, 0);
        finalResult = sum + modifier;
        breakdown.push(`Sum: ${sum}, Modifier: ${modifier}`);
    } else { // 'success'
        const successes = keptRolls.filter(roll => roll >= targetNumber).length;
        finalResult = successes;
        breakdown.push(`Successes (>=${targetNumber}): ${successes}`);
    }

    return {
        total: finalResult,
        breakdown: breakdown.join(' | ')
    };
}

/**
 * Applies a keep or drop rule to a set of dice rolls.
 * @param {number[]} rolls - An array of dice roll results.
 * @param {string} rule - The keep/drop rule to apply (e.g., 'kh1', 'dl1').
 * @returns {number[]} The array of rolls after applying the rule.
 */
function applyKeepDrop(rolls, rule) {
    if (rule === 'none' || rolls.length === 0) {
        return rolls;
    }

    const sortedRolls = [...rolls].sort((a, b) => a - b);
    const ruleType = rule.substring(0, 2);
    const ruleCount = parseInt(rule.substring(2));

    if (ruleType === 'kh') { // Keep Highest
        return sortedRolls.slice(-ruleCount);
    }
    if (ruleType === 'dl') { // Drop Lowest
        return sortedRolls.slice(ruleCount);
    }
    return rolls;
}

// --- UI Interaction Logic ---

/**
 * Updates the quantity for a given die type in the state.
 * @param {string} die - The type of die (e.g., 'd6').
 * @param {number} change - The amount to change the quantity by (+1 or -1).
 */
function updateDiceQuantity(die, change) {
    state.diceRoller.dice[die] = Math.max(0, state.diceRoller.dice[die] + change);
    updateDisplay();
}

/**
 * Updates the roll modifier in the state.
 * @param {number} change - The amount to change the modifier by.
 */
function updateModifier(change) {
    state.diceRoller.modifier += change;
    updateDisplay();
}

/**
 * Resets the entire dice roller UI and state to default values.
 */
function clearRoll() {
    for (const die in state.diceRoller.dice) {
        state.diceRoller.dice[die] = 0;
    }
    state.diceRoller.modifier = 0;
    state.diceRoller.isExploding = false;
    state.diceRoller.keepDropRule = 'none';
    state.diceRoller.rollMode = 'sum';
    state.diceRoller.targetNumber = 4;

    const dom = getDom();
    dom.diceRollTotalValue.textContent = '0';
    dom.diceRollBreakdown.textContent = '';
    dom.diceRollBreakdown.style.display = 'none';
    dom.diceExplodeToggle.checked = false;
    dom.diceKeepDropRule.value = 'none';
    document.querySelector('input[name="roll-mode"][value="sum"]').checked = true;
    dom.diceSuccessTargetContainer.style.display = 'none';


    updateDisplay();
}

/**
 * Executes a roll, updates the state, and displays the results.
 */
function executeAndDisplayRoll() {
    const result = performRoll();
    const dom = getDom();

    dom.diceRollTotalValue.textContent = result.total;
    dom.diceRollBreakdown.textContent = result.breakdown;

    // Add to history
    const historyEntry = { ...state.diceRoller, result };
    state.diceRoller.history.unshift(historyEntry);
    if (state.diceRoller.history.length > 20) { // Keep last 20 rolls
        state.diceRoller.history.pop();
    }

    updateDisplay();
}

/**
 * Updates the entire Dice Roller UI to reflect the current state.
 */
function updateDisplay() {
    const dom = getDom();
    const { dice, modifier, history } = state.diceRoller;

    // Update dice quantities
    for (const dieType in dice) {
        const quantityEl = document.getElementById(`dice-quantity-${dieType}`);
        if (quantityEl) {
            quantityEl.textContent = dice[dieType];
        }
    }

    // Update modifier
    dom.diceModifierValue.textContent = modifier >= 0 ? `+${modifier}` : modifier;

    // Update history
    dom.diceHistoryList.innerHTML = history.map(entry => {
        // Create a summary of the roll for the history display
        const diceParts = Object.entries(entry.dice)
            .filter(([, count]) => count > 0)
            .map(([type, count]) => `${count}${type}`)
            .join(', ');
        const mod = entry.modifier ? ` ${entry.modifier >= 0 ? '+' : ''}${entry.modifier}` : '';
        return `<div>${diceParts}${mod} = ${entry.result.total}</div>`;
    }).join('');
}


/**
 * Creates the initial UI for the dice selectors.
 */
function createDiceSelectors() {
    const dom = getDom();
    const diceArea = dom.diceSelectionArea;
    diceArea.innerHTML = ''; // Clear existing
    const diceTypes = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100'];

    diceTypes.forEach(die => {
        const selector = document.createElement('div');
        selector.className = 'dice-selector';
        selector.innerHTML = `
            <button class="die-button" data-die="${die}">${die.toUpperCase()}</button>
            <div class="dice-quantity-controls">
                <button class="quantity-btn" data-die="${die}" data-change="-1">-</button>
                <span class="dice-quantity" id="dice-quantity-${die}">0</span>
                <button class="quantity-btn" data-die="${die}" data-change="1">+</button>
            </div>
        `;
        diceArea.appendChild(selector);
    });
}

/**
 * Initializes all event listeners for the dice roller panel.
 */
export function initDiceRoller() {
    const dom = getDom();
    createDiceSelectors();

    // Event delegation for dice buttons
    dom.diceSelectionArea.addEventListener('click', (e) => {
        const target = e.target;
        if (target.matches('.die-button')) {
            updateDiceQuantity(target.dataset.die, 1);
        } else if (target.matches('.quantity-btn')) {
            updateDiceQuantity(target.dataset.die, parseInt(target.dataset.change));
        }
    });

    // Modifier buttons
    dom.diceModifierDown.addEventListener('click', () => updateModifier(-1));
    dom.diceModifierUp.addEventListener('click', () => updateModifier(1));

    // Advanced settings
    dom.diceExplodeToggle.addEventListener('change', (e) => {
        state.diceRoller.isExploding = e.target.checked;
    });
    dom.diceKeepDropRule.addEventListener('change', (e) => {
        state.diceRoller.keepDropRule = e.target.value;
    });

    // Roll mode
    document.querySelectorAll('input[name="roll-mode"]').forEach(radio => {
        radio.addEventListener('change', (e) => {
            state.diceRoller.rollMode = e.target.value;
            dom.diceSuccessTargetContainer.style.display = e.target.value === 'success' ? 'block' : 'none';
        });
    });
    dom.diceSuccessTarget.addEventListener('input', (e) => {
        state.diceRoller.targetNumber = parseInt(e.target.value) || 4;
    });

    // Main action buttons
    dom.diceRollBtn.addEventListener('click', executeAndDisplayRoll);
    dom.diceClearBtn.addEventListener('click', clearRoll);

    // Results breakdown toggle
    dom.diceRollTotal.addEventListener('click', () => {
        const breakdown = dom.diceRollBreakdown;
        breakdown.style.display = breakdown.style.display === 'none' ? 'block' : 'none';
    });

    // Initialize panel collapsing
    const panel = dom.diceRollerPanel;
    const dragger = panel.querySelector('.panel-dragger');
    if (localStorage.getItem(`${panel.id}-collapsed`) === 'true') {
        panel.classList.add('collapsed');
    }
    dragger.addEventListener('click', () => {
        panel.classList.toggle('collapsed');
        localStorage.setItem(`${panel.id}-collapsed`, panel.classList.contains('collapsed'));
    });

    // Memory slots
    dom.diceMemorySlots.addEventListener('click', (e) => {
        if (e.target.matches('.memory-slot')) {
            const slot = e.target.dataset.slot;
            if (e.shiftKey) {
                saveToMemory(slot);
            } else {
                loadFromMemory(slot);
            }
        }
    });

    updateDisplay(); // Set initial UI state
}

/**
 * Saves the current dice roller configuration to a memory slot.
 * @param {string} slot - The memory slot number ('1', '2', etc.).
 */
function saveToMemory(slot) {
    const { dice, modifier, isExploding, keepDropRule, rollMode, targetNumber } = state.diceRoller;
    state.diceRoller.memory[slot] = {
        dice: { ...dice },
        modifier,
        isExploding,
        keepDropRule,
        rollMode,
        targetNumber
    };
    // Add a visual indicator that the slot is saved
    const dom = getDom();
    const slotButton = dom.diceMemorySlots.querySelector(`[data-slot="${slot}"]`);
    slotButton.style.fontWeight = 'bold';
    showNotification(`Configuration saved to memory slot ${slot}.`, 1500);
}

/**
 * Loads a dice roller configuration from a memory slot.
 * @param {string} slot - The memory slot number to load from.
 */
function loadFromMemory(slot) {
    const savedState = state.diceRoller.memory[slot];
    if (savedState) {
        const { dice, modifier, isExploding, keepDropRule, rollMode, targetNumber } = savedState;
        state.diceRoller.dice = { ...dice };
        state.diceRoller.modifier = modifier;
        state.diceRoller.isExploding = isExploding;
        state.diceRoller.keepDropRule = keepDropRule;
        state.diceRoller.rollMode = rollMode;
        state.diceRoller.targetNumber = targetNumber;

        // Update UI to reflect loaded state
        const dom = getDom();
        dom.diceExplodeToggle.checked = isExploding;
        dom.diceKeepDropRule.value = keepDropRule;
        document.querySelector(`input[name="roll-mode"][value="${rollMode}"]`).checked = true;
        dom.diceSuccessTargetContainer.style.display = rollMode === 'success' ? 'block' : 'none';
        dom.diceSuccessTarget.value = targetNumber;

        updateDisplay();
        showNotification(`Configuration loaded from memory slot ${slot}.`, 1500);
    } else {
        showNotification(`No configuration saved in memory slot ${slot}.`, 1500);
    }
}