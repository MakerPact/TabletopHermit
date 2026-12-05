// js/cards.js

// This module will handle all logic related to card decks,
// including creation, shuffling, drawing, and managing deck state.

import { state, getDom } from './state.js';
import { makeDraggableAndResizable } from './assets.js';

let cardFaceInput, cardBackInput;

// State for the deck creation form
const deckCreator = {
    backFile: null,
    faceFiles: [],
};

/**
 * Initializes the card deck system.
 */
export function initDecks() {
    const dom = getDom();
    cardFaceInput = document.getElementById('deck-card-face-input');
    cardBackInput = document.getElementById('deck-card-back-input');

    dom.showDeckCreatorBtn.addEventListener('click', showDeckCreator);

    window.addEventListener('stateLoaded', reRenderDecksOnLoad);

    renderAllDecks();
    console.log("Card Decks Initialized.");
}

/**
 * Shows the deck creator form in the panel.
 */
function showDeckCreator() {
    const dom = getDom();
    dom.deckCreatorContainer.innerHTML = `
        <div class="deck-creator-form">
            <h4>Create New Deck</h4>
            <div class="form-row">
                <button id="creator-back-btn">Select Card Back (1)</button>
                <span id="creator-back-status">No file selected</span>
            </div>
            <div class="form-row">
                <button id="creator-faces-btn">Select Card Faces</button>
                <span id="creator-faces-status">0 files selected</span>
            </div>
            <div class="form-row">
                <button id="creator-finalize-btn" disabled>Create Deck</button>
                <button id="creator-cancel-btn">Cancel</button>
            </div>
        </div>
    `;

    // Add event listeners for the new form
    document.getElementById('creator-back-btn').addEventListener('click', () => cardBackInput.click());
    document.getElementById('creator-faces-btn').addEventListener('click', () => cardFaceInput.click());
    document.getElementById('creator-cancel-btn').addEventListener('click', hideDeckCreator);
    document.getElementById('creator-finalize-btn').addEventListener('click', finalizeDeck);

    cardBackInput.addEventListener('change', handleCreatorBackSelect);
    cardFaceInput.addEventListener('change', handleCreatorFacesSelect);

    getDom().showDeckCreatorBtn.style.display = 'none'; // Hide the "Add" button
}

/**
 * Hides the deck creator form and resets its state.
 */
function hideDeckCreator() {
    getDom().deckCreatorContainer.innerHTML = '';
    getDom().showDeckCreatorBtn.style.display = 'block'; // Show the "Add" button again
    // Reset creator state
    deckCreator.backFile = null;
    deckCreator.faceFiles = [];
    // Clean up event listeners to prevent memory leaks
    cardBackInput.removeEventListener('change', handleCreatorBackSelect);
    cardFaceInput.removeEventListener('change', handleCreatorFacesSelect);
    // Also reset the input values
    cardBackInput.value = '';
    cardFaceInput.value = '';
}

/**
 * Handles the file selection for the card back in the creator form.
 */
function handleCreatorBackSelect(e) {
    if (e.target.files.length > 0) {
        deckCreator.backFile = e.target.files[0];
        document.getElementById('creator-back-status').textContent = deckCreator.backFile.name;
        checkFinalizeButton();
    }
}

/**
 * Handles the file selection for the card faces in the creator form.
 */
function handleCreatorFacesSelect(e) {
    if (e.target.files.length > 0) {
        deckCreator.faceFiles = Array.from(e.target.files);
        document.getElementById('creator-faces-status').textContent = `${deckCreator.faceFiles.length} files selected`;
        checkFinalizeButton();
    }
}

/**
 * Enables the "Create Deck" button only if both back and faces have been selected.
 */
function checkFinalizeButton() {
    const finalizeBtn = document.getElementById('creator-finalize-btn');
    if (deckCreator.backFile && deckCreator.faceFiles.length > 0) {
        finalizeBtn.disabled = false;
    } else {
        finalizeBtn.disabled = true;
    }
}

/**
 * Creates the new deck from the creator form state.
 */
async function finalizeDeck() {
    if (!deckCreator.backFile || deckCreator.faceFiles.length === 0) {
        return;
    }

    const cardBackUrl = await readFileAsDataURL(deckCreator.backFile);
    const cardFaceUrls = await Promise.all(
        deckCreator.faceFiles.map(file => readFileAsDataURL(file))
    );

    const newDeck = {
        id: `deck-${Date.now()}`,
        name: `Deck ${state.decks.length + 1}`,
        cardBack: cardBackUrl,
        cards: cardFaceUrls,
        drawnCards: [], // Will store asset IDs of drawn cards
        x: 100, y: 100, width: 100, height: 150,
    };

    state.decks.push(newDeck);
    renderDeckPanel(newDeck);
    renderDeckOnTable(newDeck);

    // Clean up
    hideDeckCreator();
}


/**
 * Handles the stateLoaded event to re-render all decks from the newly loaded state.
 */
function reRenderDecksOnLoad() {
    const dom = getDom();

    // Clear existing deck UI
    dom.deckListContainer.innerHTML = '';
    const existingPiles = document.querySelectorAll('.deck-pile, .drawn-card');
    existingPiles.forEach(pile => pile.remove());

    // Re-render from the new state
    renderAllDecks();
    console.log("Decks re-rendered after state load.");
}

/**
 * Renders all decks from the state onto the panel and the tabletop.
 */
function renderAllDecks() {
    state.decks.forEach(deck => {
        renderDeckPanel(deck);
        renderDeckOnTable(deck);
    });
}

/**
 * Renders the controls for a single deck in the side panel.
 * @param {object} deck - The deck object from the state.
 */
function renderDeckPanel(deck) {
    const dom = getDom();
    const deckContainer = document.createElement('div');
    deckContainer.className = 'deck-container';
    deckContainer.dataset.deckId = deck.id;

    deckContainer.innerHTML = `
        <div class="deck-header">
            <input type="text" class="deck-name" value="${deck.name}">
            <div class="deck-buttons">
                <button class="shuffle-btn">Shuffle</button>
                <button class="recall-btn">Recall</button>
                <button class="delete-deck-btn">X</button>
            </div>
        </div>
        <div class="deck-info">
            <span>${deck.cards.length} cards</span>
        </div>
    `;

    dom.deckListContainer.appendChild(deckContainer);

    // Add event listeners for deck actions
    const nameInput = deckContainer.querySelector('.deck-name');
    nameInput.addEventListener('change', () => updateDeckName(deck.id, nameInput.value));
    nameInput.addEventListener('blur', () => updateDeckName(deck.id, nameInput.value));

    deckContainer.querySelector('.shuffle-btn').addEventListener('click', () => shuffleDeck(deck.id));
    deckContainer.querySelector('.recall-btn').addEventListener('click', () => recallCards(deck.id));
    deckContainer.querySelector('.delete-deck-btn').addEventListener('click', () => deleteDeck(deck.id));
}

/**
 * Updates the name of a deck in the state and on the tabletop.
 * @param {string} deckId - The ID of the deck to update.
 * @param {string} newName - The new name for the deck.
 */
function updateDeckName(deckId, newName) {
    const deck = state.decks.find(d => d.id === deckId);
    if (!deck || deck.name === newName) return;

    deck.name = newName;

    // Update the header of the deck pile on the tabletop
    const deckPile = document.querySelector(`.deck-pile[data-deck-id="${deckId}"] .header`);
    if (deckPile) {
        deckPile.textContent = newName;
    }
    console.log(`Deck ${deckId} renamed to ${newName}`);
}

/**
 * Shuffles the specified deck's card array.
 * @param {string} deckId - The ID of the deck to shuffle.
 */
function shuffleDeck(deckId) {
    const deck = state.decks.find(d => d.id === deckId);
    if (!deck) return;

    // Fisher-Yates Shuffle Algorithm
    let array = deck.cards;
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }

    flashDeckPanel(deckId);
    console.log(`Deck ${deck.name} shuffled.`);
}

/**
 * Recalls all drawn cards back to the specified deck.
 * @param {string} deckId - The ID of the deck to recall cards to.
 */
function recallCards(deckId) {
    const deck = state.decks.find(d => d.id === deckId);
    if (!deck || deck.drawnCards.length === 0) return;

    const assetIdsToRecall = new Set(deck.drawnCards);
    const assetsToKeep = [];

    for (const asset of state.assets) {
        if (assetIdsToRecall.has(asset.id)) {
            // This is a card to recall.
            // Put its URL back in the deck.
            deck.cards.push(asset.url);
            // Find and remove its DOM element.
            const cardEl = document.querySelector(`.drawn-card[data-asset-id="${asset.id}"]`);
            if (cardEl) cardEl.remove();
        } else {
            assetsToKeep.push(asset);
        }
    }

    // Replace the assets array with the filtered one.
    state.assets = assetsToKeep;

    // Clear the list of drawn cards for this deck.
    deck.drawnCards = [];

    updateDeckCardCount(deckId);
    flashDeckPanel(deckId);
    console.log(`Recalled all cards for deck ${deck.name}.`);
}

/**
 * Deletes a deck from the state and the UI.
 * @param {string} deckId - The ID of the deck to delete.
 */
function deleteDeck(deckId) {
    const deckToDelete = state.decks.find(d => d.id === deckId);
    if (!deckToDelete) return;

    const assetIdsToDelete = new Set(deckToDelete.drawnCards);

    // Remove drawn cards from the assets state and DOM
    state.assets = state.assets.filter(asset => {
        if (assetIdsToDelete.has(asset.id)) {
            const cardEl = document.querySelector(`.drawn-card[data-asset-id="${asset.id}"]`);
            if (cardEl) cardEl.remove();
            return false; // Remove from assets array
        }
        return true; // Keep in assets array
    });

    // Remove deck pile from tabletop
    const deckPile = document.querySelector(`.deck-pile[data-deck-id="${deckId}"]`);
    if (deckPile) deckPile.remove();

    // Remove deck panel from UI
    const deckPanel = document.querySelector(`.deck-container[data-deck-id="${deckId}"]`);
    if (deckPanel) deckPanel.remove();

    // Finally, remove the deck from the state
    state.decks = state.decks.filter(d => d.id !== deckId);

    console.log(`Deck ${deckId} deleted.`);
}

/**
 * Updates the displayed card count for a deck on the tabletop and in the panel.
 * @param {string} deckId
 */
function updateDeckCardCount(deckId) {
    const deck = state.decks.find(d => d.id === deckId);
    if (!deck) return;

    const cardCount = deck.cards.length;

    // Update tabletop pile
    const deckPile = document.querySelector(`.deck-pile[data-deck-id="${deckId}"] .deck-card-count`);
    if (deckPile) {
        deckPile.textContent = cardCount;
    }

    // Update panel info
    const panelInfo = document.querySelector(`.deck-container[data-deck-id="${deckId}"] .deck-info span`);
    if (panelInfo) {
        panelInfo.textContent = `${cardCount} cards`;
    }
}

/**
 * Renders a deck as a draggable/resizable element on the tabletop.
 * @param {object} deck - The deck object from the state.
 */
function renderDeckOnTable(deck) {
    const dom = getDom();
    const deckElement = document.createElement('div');
    deckElement.className = 'asset-window deck-pile';
    deckElement.dataset.deckId = deck.id;
    deckElement.style.left = `${deck.x}px`;
    deckElement.style.top = `${deck.y}px`;
    deckElement.style.width = `${deck.width}px`;
    deckElement.style.height = `${deck.height}px`;
    deckElement.style.backgroundImage = `url(${deck.cardBack})`;
    deckElement.style.backgroundSize = 'cover';
    deckElement.style.zIndex = state.maxZIndex++;

    const header = document.createElement('div');
    header.className = 'header';
    header.textContent = deck.name;

    const resizer = document.createElement('div');
    resizer.className = 'resize-handle';

    const cardCount = document.createElement('div');
    cardCount.className = 'deck-card-count';
    cardCount.textContent = deck.cards.length;

    deckElement.appendChild(header);
    deckElement.appendChild(resizer);
    deckElement.appendChild(cardCount);

    dom.assetLayer.appendChild(deckElement);
    makeDraggableAndResizable(deckElement, false); // Disable snap for decks

    // Use a capturing listener to intercept the mousedown before the draggable header does.
    deckElement.addEventListener('mousedown', (e) => startDrawingCard(e, deck.id), true);
}

/**
 * Initiates the process of drawing a card from a deck pile.
 * @param {MouseEvent} e - The mousedown event.
 * @param {string} deckId - The ID of the deck being drawn from.
 */
function startDrawingCard(e, deckId) {
    const deck = state.decks.find(d => d.id === deckId);
    if (!deck || deck.cards.length === 0 || e.button !== 0) {
        return; // Not a drawable deck or not a left click, let other listeners handle it.
    }

    // Use e.currentTarget to refer to the deck pile div the listener is attached to.
    const rect = e.currentTarget.getBoundingClientRect();
    const clickY = e.clientY - rect.top;

    // If the click is in the top third, we draw a card.
    if (clickY <= rect.height / 3) {
        // This is a draw action, so we stop the event from bubbling to the drag listener.
        e.preventDefault();
        e.stopPropagation();

        const cardUrl = deck.cards[deck.cards.length - 1]; // Peek at the top card

        // 2. Create a temporary element for dragging
        const dom = getDom();
        const tempCard = document.createElement('div');
        tempCard.className = 'asset-window drawn-card is-dragging';
        tempCard.style.width = `${deck.width}px`;
        tempCard.style.height = `${deck.height}px`;
        tempCard.style.backgroundImage = `url(${deck.cardBack})`;
        tempCard.style.backgroundSize = 'cover';
        tempCard.style.position = 'absolute';
        tempCard.style.zIndex = state.maxZIndex + 1000;

        const tableRect = dom.tableContainer.getBoundingClientRect();
        let initialX = (e.clientX - tableRect.left);
        let initialY = (e.clientY - tableRect.top);
        tempCard.style.left = `${initialX}px`;
        tempCard.style.top = `${initialY}px`;

        document.body.appendChild(tempCard);

        // 3. Set up drag and drop listeners
        function dragCard(moveEvent) {
            const newX = (moveEvent.clientX - tableRect.left);
            const newY = (moveEvent.clientY - tableRect.top);
            tempCard.style.left = `${newX}px`;
            tempCard.style.top = `${newY}px`;
        }

        function dropCard(upEvent) {
            document.removeEventListener('mousemove', dragCard);
            document.removeEventListener('mouseup', dropCard);
            document.body.removeChild(tempCard);

            // Now we commit the state change
            deck.cards.pop(); // Actually remove the card's URL from the deck
            updateDeckCardCount(deckId);

            const worldX = (upEvent.clientX - tableRect.left - state.view.x) / state.scale;
            const worldY = (upEvent.clientY - tableRect.top - state.view.y) / state.scale;

            const newAssetId = createCardAsset(deck, cardUrl, worldX, worldY);
            deck.drawnCards.push(newAssetId); // Store the new asset's ID
        }

        document.addEventListener('mousemove', dragCard);
        document.addEventListener('mouseup', dropCard);
    }
}

/**
 * Creates a permanent, draggable card asset on the tabletop.
 * @param {object} deck - The deck the card belongs to.
 * @param {string} cardUrl - The data URL for the card's face image.
 * @param {number} x - The world x-coordinate.
 * @param {number} y - The world y-coordinate.
 * @returns {string} The ID of the newly created asset.
 */
function createCardAsset(deck, cardUrl, x, y) {
    const dom = getDom();
    const cardAsset = document.createElement('div');
    const assetId = `card-${Date.now()}`;

    cardAsset.className = 'asset-window drawn-card';
    cardAsset.dataset.deckId = deck.id;
    cardAsset.dataset.assetId = assetId;
    cardAsset.style.left = `${x}px`;
    cardAsset.style.top = `${y}px`;
    cardAsset.style.width = `${deck.width}px`;
    cardAsset.style.height = `${deck.height}px`;
    cardAsset.style.backgroundImage = `url(${cardUrl})`;
    cardAsset.style.backgroundSize = 'cover';
    cardAsset.style.zIndex = state.maxZIndex++;

    const resizer = document.createElement('div');
    resizer.className = 'resize-handle';

    const header = document.createElement('div');
    header.className = 'header';
    header.innerHTML = '&nbsp;';

    cardAsset.appendChild(header);
    cardAsset.appendChild(resizer);

    dom.assetLayer.appendChild(cardAsset);
    makeDraggableAndResizable(cardAsset, true);

    state.assets.push({
        id: assetId,
        type: 'card',
        deckId: deck.id,
        url: cardUrl,
        x: x, y: y,
        width: deck.width, height: deck.height,
    });

    return assetId;
}

/**
 * Flashes the background of a deck's panel in the UI for feedback.
 * @param {string} deckId
 */
function flashDeckPanel(deckId) {
    const deckPanel = document.querySelector(`.deck-container[data-deck-id="${deckId}"]`);
    if (deckPanel) {
        deckPanel.classList.add('flash');
        setTimeout(() => {
            deckPanel.classList.remove('flash');
        }, 500); // Duration of the flash, matches CSS animation
    }
}

/**
 * Helper to read a file as a Data URL.
 * @param {File} file
 * @returns {Promise<string>}
 */
function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}