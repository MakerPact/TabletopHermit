// js/settings.js

export function initializeTheme() {
    const savedTheme = localStorage.getItem('theme') || 'default';
    applyTheme(savedTheme);

    const themeRadios = document.querySelectorAll('input[name="theme"]');
    themeRadios.forEach(radio => {
        radio.addEventListener('change', (event) => {
            const selectedTheme = event.target.value;
            applyTheme(selectedTheme);
            localStorage.setItem('theme', selectedTheme);
        });
        if (radio.value === savedTheme) {
            radio.checked = true;
        }
    });
}

function applyTheme(themeName) {
    document.body.className = ''; // Clear existing theme classes
    if (themeName !== 'default') {
        document.body.classList.add(`theme-${themeName}`);
    }
}