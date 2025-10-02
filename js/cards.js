// js/cards.js

// This module will handle the creation, interaction, and management of card decks.

import { state, getDom } from './state.js';
import { makeDraggableAndResizable } from './assets.js';

/**
 * Reads a file and returns its content as a data URL.
 * @param {File} file - The file to read.
 * @returns {Promise<string>} A promise that resolves with the data URL.
 */
function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

/**
 * Creates a new deck from the user's input in the modal.
 */
async function handleCreateDeckFromModal() {
    const dom = getDom();
    const deckName = dom.deckNameInput.value || 'Untitled Deck';
    const cardFaceFiles = Array.from(dom.cardFacesInput.files);
    const cardBackFile = dom.cardBackInput.files[0];

    if (!cardFaceFiles.length || !cardBackFile) {
        alert('Please select card faces and a card back.');
        return;
    }

    const cardFaceUrls = await Promise.all(cardFaceFiles.map(readFileAsDataURL));
    const cardBackUrl = await readFileAsDataURL(cardBackFile);
    const cardFaceFilenames = cardFaceFiles.map(file => file.name);

    createDeck(deckName, cardFaceUrls, cardBackUrl, cardFaceFilenames, cardBackFile.name);

    // Close the modal
    dom.deckCreationModal.style.display = 'none';
    dom.cardFacesInput.value = '';
    dom.cardBackInput.value = '';
}

/**
 * Creates a new deck object, adds it to the state, and renders it.
 * This is the core, reusable function for deck creation.
 * @param {string} name - The name of the deck.
 * @param {string[]} faceUrls - An array of data URLs for the card faces.
 * @param {string} backUrl - The data URL for the card back.
 * @param {string[]} faceFilenames - An array of original filenames for the faces.
 * @param {string} backFilename - The original filename for the back.
 * @returns {object} The newly created deck object.
 */
export function createDeck(name, faceUrls, backUrl, faceFilenames, backFilename) {
    const newDeck = {
        id: `deck-${Date.now()}`,
        name: name,
        cardFaceFilenames: faceFilenames,
        cardBackFilename: backFilename,
        cards: faceUrls.map((url, index) => ({
            id: `card-${Date.now()}-${index}`,
            faceUrl: url,
            backUrl: backUrl,
            isFaceUp: false,
        })),
        pile: [...Array(faceUrls.length).keys()], // Array of indices
        discardPile: [],
        x: 100, // Initial position
        y: 100,
        width: 100, // Initial size
        height: 150,
    };

    state.decks.push(newDeck);
    renderDeck(newDeck);
    return newDeck;
}

/**
 * Renders a deck object on the tabletop.
 * @param {object} deck - The deck object to render.
 */
function renderDeck(deck) {
    const dom = getDom();
    const deckElement = document.createElement('div');
    deckElement.className = 'asset-window deck';
    deckElement.style.left = `${deck.x}px`;
    deckElement.style.top = `${deck.y}px`;
    deckElement.style.width = `${deck.width}px`;
    deckElement.style.height = `${deck.height}px`;
    deckElement.style.zIndex = state.maxZIndex++;
    deckElement.dataset.deckId = deck.id;

    const header = document.createElement('div');
    header.className = 'header';
    header.textContent = `${deck.name} (${deck.pile.length} cards)`;

    const content = document.createElement('div');
    content.className = 'content';

    const img = document.createElement('img');
    const cardBack = deck.cards.length > 0 ? deck.cards[0].backUrl : '';
    img.src = cardBack;
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = 'contain';

    content.appendChild(img);

    const resizer = document.createElement('div');
    resizer.className = 'resize-handle';

    deckElement.appendChild(header);
    deckElement.appendChild(content);
    deckElement.appendChild(resizer);

    // makeDraggableAndResizable(deckElement); // This needs to be adapted for decks
    makeDraggableAndResizable(deckElement);


    deckElement.addEventListener('click', (e) => {
        e.stopPropagation();
        selectDeck(deck.id);
    });

    dom.assetLayer.appendChild(deckElement);
}

/**
 * Handles selecting a deck.
 * @param {string} deckId The ID of the deck to select.
 */
function selectDeck(deckId) {
    const dom = getDom();
    state.selectedDeckId = deckId;

    // Highlight the selected deck
    document.querySelectorAll('.deck').forEach(el => el.classList.remove('selected'));
    const deckElement = document.querySelector(`.deck[data-deck-id="${deckId}"]`);
    if (deckElement) {
        deckElement.classList.add('selected');
    }

    // Show the deck controls
    dom.deckControls.style.display = 'flex';
}

/**
 * Shuffles the pile of a given deck.
 * @param {string} deckId - The ID of the deck to shuffle.
 */
function shuffleDeck(deckId) {
    const deck = state.decks.find(d => d.id === deckId);
    if (!deck) return;

    // Standard Fisher-Yates shuffle algorithm
    for (let i = deck.pile.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck.pile[i], deck.pile[j]] = [deck.pile[j], deck.pile[i]];
    }

    console.log(`Deck ${deck.name} shuffled.`);
    // Here you might want to update the UI to show the deck was shuffled
}

/**
 * Draws a card from a deck and places it on the table.
 * @param {string} deckId - The ID of the deck to draw from.
 */
function drawCard(deckId) {
    const deck = state.decks.find(d => d.id === deckId);
    if (!deck || deck.pile.length === 0) return;

    const cardIndex = deck.pile.pop();
    const cardData = deck.cards[cardIndex];

    // Create the card element on the table
    createCardElement(cardData, deck.x + deck.width + 20, deck.y);

    // Update the deck header count
    const deckElement = document.querySelector(`.deck[data-deck-id="${deckId}"]`);
    if (deckElement) {
        deckElement.querySelector('.header').textContent = `${deck.name} (${deck.pile.length} cards)`;
    }
}

/**
 * Creates a draggable, resizable card element on the tabletop.
 * @param {object} cardData - The data for the card to create.
 * @param {number} x - The initial x-coordinate.
 * @param {number} y - The initial y-coordinate.
 * @returns {HTMLElement} The created card element.
 */
export function createCardElement(cardData, x, y) {
    const dom = getDom();
    const cardElement = document.createElement('div');
    cardElement.className = 'asset-window card';
    cardElement.style.left = `${x}px`;
    cardElement.style.top = `${y}px`;
    cardElement.style.width = `100px`;
    cardElement.style.height = `150px`;
    cardElement.style.zIndex = state.maxZIndex++;
    cardElement.dataset.cardId = cardData.id;

    const header = document.createElement('div');
    header.className = 'header';

    const content = document.createElement('div');
    content.className = 'content';

    const img = document.createElement('img');
    img.src = cardData.isFaceUp ? cardData.faceUrl : cardData.backUrl;
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = 'contain';
    content.appendChild(img);

    const resizer = document.createElement('div');
    resizer.className = 'resize-handle';

    cardElement.appendChild(header);
    cardElement.appendChild(content);
    cardElement.appendChild(resizer);

    makeDraggableAndResizable(cardElement);

    dom.assetLayer.appendChild(cardElement);
}

/**
 * Flips the currently selected card.
 */
export function flipSelectedCard() {
    if (!state.selectedAsset || !state.selectedAsset.classList.contains('card')) {
        return; // Only flip selected cards
    }

    const cardElement = state.selectedAsset;
    const cardId = cardElement.dataset.cardId;

    let cardData;
    for (const deck of state.decks) {
        const found = deck.cards.find(c => c.id === cardId);
        if (found) {
            cardData = found;
            break;
        }
    }

    if (cardData) {
        cardData.isFaceUp = !cardData.isFaceUp;
        const img = cardElement.querySelector('.content img');
        img.src = cardData.isFaceUp ? cardData.faceUrl : cardData.backUrl;
    }
}

/**
 * Shows the deck creation modal.
 */
export function showDeckCreationModal() {
    const dom = getDom();
    dom.deckCreationModal.style.display = 'flex';
}

/**
 * Initializes all event listeners related to card decks.
 */
export function initCardListeners() {
    console.log("... attaching card listeners.");
    const dom = getDom();

    // Modal Listeners
    dom.closeDeckModalBtn.addEventListener('click', () => {
        dom.deckCreationModal.style.display = 'none';
    });

    dom.cancelDeckBtn.addEventListener('click', () => {
        dom.deckCreationModal.style.display = 'none';
    });

    dom.createDeckBtn.addEventListener('click', handleCreateDeckFromModal);

    // Deck Control Listeners
    dom.shuffleDeckBtn.addEventListener('click', () => {
        if (state.selectedDeckId) {
            shuffleDeck(state.selectedDeckId);
        }
    });

    dom.drawCardBtn.addEventListener('click', () => {
        if (state.selectedDeckId) {
            drawCard(state.selectedDeckId);
        }
    });

    dom.recallAllBtn.addEventListener('click', () => {
        if (state.selectedDeckId) {
            recallAll(state.selectedDeckId);
        }
    });

    dom.discardCardBtn.addEventListener('click', () => {
        discardSelectedCard();
    });

    dom.changeBackBtn.addEventListener('click', () => {
        // This will be implemented later
        console.log("Change back functionality to be implemented.");
    });
}

/**
 * Discards the currently selected card.
 */
function discardSelectedCard() {
    if (!state.selectedAsset || !state.selectedAsset.classList.contains('card')) {
        console.log("No card selected to discard.");
        return;
    }

    const cardElement = state.selectedAsset;
    const cardId = cardElement.dataset.cardId;

    let deck;
    let cardDataIndex;

    for (const d of state.decks) {
        const index = d.cards.findIndex(c => c.id === cardId);
        if (index !== -1) {
            deck = d;
            cardDataIndex = index;
            break;
        }
    }

    if (deck) {
        deck.discardPile.push(cardDataIndex);

        const pileIndex = deck.pile.indexOf(cardDataIndex);
        if (pileIndex > -1) {
            deck.pile.splice(pileIndex, 1);
        }

        cardElement.remove();
        state.selectedAsset = null;

        console.log(`Card ${cardId} discarded to deck ${deck.name}.`);
    } else {
        console.log(`Could not find a deck for card ${cardId}.`);
    }
}

/**
 * Recalls all drawn and discarded cards back to the deck.
 * @param {string} deckId The ID of the deck.
 */
function recallAll(deckId) {
    const deck = state.decks.find(d => d.id === deckId);
    if (!deck) return;

    // Find all card elements on the table that belong to this deck
    const drawnCardIds = new Set(deck.cards.map(c => c.id));
    const cardElements = document.querySelectorAll('.card');

    cardElements.forEach(el => {
        if (drawnCardIds.has(el.dataset.cardId)) {
            el.remove();
        }
    });

    // Reset the piles
    deck.pile = [...Array(deck.cards.length).keys()];
    deck.discardPile = [];

    // Update the deck header count
    const deckElement = document.querySelector(`.deck[data-deck-id="${deckId}"]`);
    if (deckElement) {
        deckElement.querySelector('.header').textContent = `${deck.name} (${deck.pile.length} cards)`;
    }

    console.log(`All cards recalled to deck ${deck.name}.`);
}