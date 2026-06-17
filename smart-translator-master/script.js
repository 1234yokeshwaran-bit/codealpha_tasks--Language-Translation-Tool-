// script.js

// Supported languages dictionary
const LANGUAGES = {
    "en": "English",
    "es": "Spanish",
    "fr": "French",
    "de": "German",
    "it": "Italian",
    "pt": "Portuguese",
    "zh-CN": "Chinese (Simplified)",
    "zh-TW": "Chinese (Traditional)",
    "ja": "Japanese",
    "ko": "Korean",
    "ru": "Russian",
    "hi": "Hindi",
    "ar": "Arabic",
    "nl": "Dutch",
    "el": "Greek",
    "he": "Hebrew",
    "tr": "Turkish",
    "sv": "Swedish",
    "vi": "Vietnamese",
    "pl": "Polish",
    "uk": "Ukrainian",
    "ta": "Tamil",
    "te": "Telugu",
    "th": "Thai",
    "id": "Indonesian"
};

// DOM Elements
const sourceLangSelect = document.getElementById('source-lang-select');
const targetLangSelect = document.getElementById('target-lang-select');
const sourceText = document.getElementById('source-text');
const translatedText = document.getElementById('translated-text');
const charCount = document.getElementById('char-count');
const clearTextBtn = document.getElementById('clear-text-btn');
const swapLanguagesBtn = document.getElementById('swap-languages-btn');
const themeToggle = document.getElementById('theme-toggle');
const targetLoading = document.getElementById('target-loading');

// Meta Buttons
const voiceInputBtn = document.getElementById('voice-input-btn');
const listenSourceBtn = document.getElementById('listen-source-btn');
const listenTargetBtn = document.getElementById('listen-target-btn');
const copyTargetBtn = document.getElementById('copy-target-btn');
const favoriteBtn = document.getElementById('favorite-btn');
const clearAllMetaBtn = document.getElementById('clear-all-meta');

// Tabs & Lists
const tabButtons = document.querySelectorAll('.tab-btn');
const tabContents = document.querySelectorAll('.tab-content');
const historyList = document.getElementById('history-list');
const bookmarksList = document.getElementById('bookmarks-list');
const historyEmpty = document.getElementById('history-empty');
const bookmarksEmpty = document.getElementById('bookmarks-empty');

// Toast Notification
const toast = document.getElementById('toast-notification');
const toastMessage = document.getElementById('toast-message');

// State Variables
let translationDebounceTimer;
let recognition = null;
let isListening = false;
let currentTranslationResult = '';
let activeTab = 'history';

// Initialize the Application
document.addEventListener('DOMContentLoaded', () => {
    populateLanguageSelects();
    loadTheme();
    loadHistory();
    loadBookmarks();
    setupEventListeners();
    setupSpeechRecognition();
});

// Populate Select Dropdowns
function populateLanguageSelects() {
    // Populate Source Select (contains Detect Language already)
    for (const [code, name] of Object.entries(LANGUAGES)) {
        const option = document.createElement('option');
        option.value = code;
        option.textContent = name;
        sourceLangSelect.appendChild(option);
    }

    // Populate Target Select (English target by default, or Spanish if source is English)
    for (const [code, name] of Object.entries(LANGUAGES)) {
        const option = document.createElement('option');
        option.value = code;
        option.textContent = name;
        if (code === 'es') {
            option.selected = true; // Default target is Spanish
        }
        targetLangSelect.appendChild(option);
    }
}

// Setup Event Listeners
function setupEventListeners() {
    // Text typing event (with debounce)
    sourceText.addEventListener('input', () => {
        const len = sourceText.value.length;
        charCount.textContent = len;
        
        if (len > 0) {
            clearTextBtn.style.opacity = '1';
            clearTextBtn.style.visibility = 'visible';
        } else {
            clearTextBtn.style.opacity = '0';
            clearTextBtn.style.visibility = 'hidden';
            translatedText.textContent = '';
            currentTranslationResult = '';
            favoriteBtn.querySelector('i').className = 'fa-regular fa-star';
            return;
        }

        clearTimeout(translationDebounceTimer);
        translationDebounceTimer = setTimeout(performTranslation, 600);
    });

    // Clear Source Text
    clearTextBtn.addEventListener('click', () => {
        sourceText.value = '';
        translatedText.textContent = '';
        currentTranslationResult = '';
        charCount.textContent = '0';
        clearTextBtn.style.opacity = '0';
        clearTextBtn.style.visibility = 'hidden';
        favoriteBtn.querySelector('i').className = 'fa-regular fa-star';
        if (isListening) stopSpeechRecognition();
    });

    // Select change events
    sourceLangSelect.addEventListener('change', performTranslation);
    targetLangSelect.addEventListener('change', performTranslation);

    // Swap Languages
    swapLanguagesBtn.addEventListener('click', () => {
        const srcVal = sourceLangSelect.value;
        const targetVal = targetLangSelect.value;

        if (srcVal === 'auto') {
            showToast('Cannot swap with "Detect Language"');
            return;
        }

        sourceLangSelect.value = targetVal;
        targetLangSelect.value = srcVal;

        const tempSrcText = sourceText.value;
        const tempTargetText = translatedText.textContent;

        sourceText.value = tempTargetText;
        translatedText.textContent = tempSrcText;
        currentTranslationResult = tempSrcText;

        charCount.textContent = sourceText.value.length;
        
        if (sourceText.value.length > 0) {
            clearTextBtn.style.opacity = '1';
            clearTextBtn.style.visibility = 'visible';
            performTranslation();
        }
    });

    // Theme Toggle
    themeToggle.addEventListener('click', () => {
        const isDark = document.body.classList.toggle('dark-mode');
        document.body.classList.toggle('light-mode', !isDark);
        themeToggle.innerHTML = isDark ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
        localStorage.setItem('theme', isDark ? 'dark' : 'light');
    });

    // Text to Speech Actions
    listenSourceBtn.addEventListener('click', () => {
        const text = sourceText.value.trim();
        if (!text) return;
        let lang = sourceLangSelect.value;
        if (lang === 'auto') lang = 'en-US'; // Fallback
        speak(text, lang);
    });

    listenTargetBtn.addEventListener('click', () => {
        const text = translatedText.textContent.trim();
        if (!text) return;
        const lang = targetLangSelect.value;
        speak(text, lang);
    });

    // Speech to Text Action
    voiceInputBtn.addEventListener('click', () => {
        if (!recognition) {
            showToast('Speech Recognition is not supported by your browser.');
            return;
        }
        if (isListening) {
            stopSpeechRecognition();
        } else {
            startSpeechRecognition();
        }
    });

    // Copy Translation Action
    copyTargetBtn.addEventListener('click', () => {
        const text = translatedText.textContent.trim();
        if (!text) return;
        navigator.clipboard.writeText(text).then(() => {
            showToast('Translation copied to clipboard!');
        }).catch(err => {
            console.error('Copy failed:', err);
        });
    });

    // Favorite/Bookmark Action
    favoriteBtn.addEventListener('click', () => {
        const src = sourceText.value.trim();
        const trans = translatedText.textContent.trim();
        if (!src || !trans) return;

        const srcLang = sourceLangSelect.value;
        const targetLang = targetLangSelect.value;

        toggleBookmark(src, trans, srcLang, targetLang);
    });

    // Meta Section Tab Buttons
    tabButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            tabButtons.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));

            btn.classList.add('active');
            const tabId = btn.getAttribute('data-tab');
            document.getElementById(`${tabId}-tab`).classList.add('active');
            activeTab = tabId;
        });
    });

    // Clear Meta List
    clearAllMetaBtn.addEventListener('click', () => {
        if (activeTab === 'history') {
            localStorage.setItem('translation_history', JSON.stringify([]));
            loadHistory();
            showToast('History cleared');
        } else {
            localStorage.setItem('translation_bookmarks', JSON.stringify([]));
            loadBookmarks();
            // Re-sync bookmark icon if target text matches
            checkIfBookmarkIconActive();
            showToast('Bookmarks cleared');
        }
    });
}

// Perform Translation calling Google Translate Free API
async function performTranslation() {
    const text = sourceText.value.trim();
    if (!text) {
        translatedText.textContent = '';
        currentTranslationResult = '';
        favoriteBtn.querySelector('i').className = 'fa-regular fa-star';
        return;
    }

    const sl = sourceLangSelect.value;
    const tl = targetLangSelect.value;

    translatedText.style.display = 'none';
    targetLoading.style.display = 'flex';

    try {
        const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&q=${encodeURIComponent(text)}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error('Network response not ok');
        
        const data = await res.json();
        const translation = data[0].map(item => item[0]).join('');
        
        targetLoading.style.display = 'none';
        translatedText.style.display = 'block';
        translatedText.textContent = translation;
        currentTranslationResult = translation;

        // Check if bookmarked
        checkIfBookmarkIconActive();

        // Add to history
        saveToHistory(text, translation, sl, tl);

    } catch (error) {
        console.error('Translation error:', error);
        targetLoading.style.display = 'none';
        translatedText.style.display = 'block';
        translatedText.innerHTML = `<span style="color: var(--danger)">Failed to translate. Please check your connection.</span>`;
    }
}

// Web Speech APIs: Speech Synthesis
function speak(text, lang) {
    window.speechSynthesis.cancel(); // Cancel ongoing voice
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    window.speechSynthesis.speak(utterance);
}

// Web Speech APIs: Speech Recognition
function setupSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
        recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = false;

        recognition.onstart = () => {
            isListening = true;
            voiceInputBtn.classList.add('active');
            voiceInputBtn.querySelector('i').className = 'fa-solid fa-microphone-lines-notch fa-spin';
            showToast('Listening... Speak now.');
        };

        recognition.onresult = (event) => {
            const resultText = event.results[0][0].transcript;
            sourceText.value = resultText;
            charCount.textContent = resultText.length;
            clearTextBtn.style.opacity = '1';
            clearTextBtn.style.visibility = 'visible';
            performTranslation();
        };

        recognition.onerror = (event) => {
            console.error('Speech recognition error:', event.error);
            stopSpeechRecognition();
            showToast('Voice input error. Try again.');
        };

        recognition.onend = () => {
            stopSpeechRecognition();
        };
    }
}

function startSpeechRecognition() {
    if (!recognition) return;
    let lang = sourceLangSelect.value;
    if (lang === 'auto') lang = 'en-US'; // Default
    recognition.lang = lang;
    recognition.start();
}

function stopSpeechRecognition() {
    if (!recognition) return;
    recognition.stop();
    isListening = false;
    voiceInputBtn.classList.remove('active');
    voiceInputBtn.querySelector('i').className = 'fa-solid fa-microphone';
}

// Toast System
function showToast(message) {
    toastMessage.textContent = message;
    toast.classList.add('show');
    setTimeout(() => {
        toast.classList.remove('show');
    }, 2500);
}

// Storage: Theme Management
function loadTheme() {
    const theme = localStorage.getItem('theme') || 'light';
    if (theme === 'dark') {
        document.body.className = 'dark-mode';
        themeToggle.innerHTML = '<i class="fa-solid fa-sun"></i>';
    } else {
        document.body.className = 'light-mode';
        themeToggle.innerHTML = '<i class="fa-solid fa-moon"></i>';
    }
}

// Storage: History Management
function saveToHistory(source, translated, srcLang, targetLang) {
    let history = JSON.parse(localStorage.getItem('translation_history')) || [];
    
    // Check if duplicate last entry, ignore
    if (history.length > 0 && history[0].source === source && history[0].translated === translated) {
        return;
    }

    const item = {
        id: Date.now().toString(),
        source,
        translated,
        srcLang,
        targetLang,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    // Keep only last 50 items
    history = [item, ...history].slice(0, 50);
    localStorage.setItem('translation_history', JSON.stringify(history));
    loadHistory();
}

function loadHistory() {
    const history = JSON.parse(localStorage.getItem('translation_history')) || [];
    historyList.innerHTML = '';

    if (history.length === 0) {
        historyEmpty.style.display = 'flex';
        return;
    }

    historyEmpty.style.display = 'none';

    history.forEach(item => {
        const li = document.createElement('li');
        li.className = 'meta-item';
        
        const srcName = item.srcLang === 'auto' ? 'Auto' : LANGUAGES[item.srcLang] || item.srcLang;
        const targetName = LANGUAGES[item.targetLang] || item.targetLang;

        li.innerHTML = `
            <div class="meta-item-content">
                <span class="meta-languages">${srcName} &rarr; ${targetName}</span>
                <div class="meta-texts">
                    <span class="meta-source">${escapeHTML(item.source)}</span>
                    <span class="meta-translated">${escapeHTML(item.translated)}</span>
                </div>
            </div>
            <div class="meta-item-actions">
                <button class="btn-tool" onclick="copyText('${escapeJS(item.translated)}')" title="Copy">
                    <i class="fa-regular fa-copy"></i>
                </button>
                <button class="btn-tool" onclick="deleteHistoryItem('${item.id}')" title="Delete">
                    <i class="fa-regular fa-trash-can"></i>
                </button>
            </div>
        `;

        li.querySelector('.meta-item-content').addEventListener('click', () => {
            sourceLangSelect.value = item.srcLang;
            targetLangSelect.value = item.targetLang;
            sourceText.value = item.source;
            charCount.textContent = item.source.length;
            clearTextBtn.style.opacity = '1';
            clearTextBtn.style.visibility = 'visible';
            translatedText.textContent = item.translated;
            currentTranslationResult = item.translated;
            checkIfBookmarkIconActive();
        });

        historyList.appendChild(li);
    });
}

function deleteHistoryItem(id) {
    let history = JSON.parse(localStorage.getItem('translation_history')) || [];
    history = history.filter(item => item.id !== id);
    localStorage.setItem('translation_history', JSON.stringify(history));
    loadHistory();
    showToast('Item deleted');
}

// Storage: Bookmarks Management
function toggleBookmark(source, translated, srcLang, targetLang) {
    let bookmarks = JSON.parse(localStorage.getItem('translation_bookmarks')) || [];
    const index = bookmarks.findIndex(b => b.source === source && b.translated === translated);

    if (index > -1) {
        // Remove from bookmark
        bookmarks.splice(index, 1);
        favoriteBtn.querySelector('i').className = 'fa-regular fa-star';
        showToast('Removed from bookmarks');
    } else {
        // Add to bookmark
        const item = {
            id: Date.now().toString(),
            source,
            translated,
            srcLang,
            targetLang
        };
        bookmarks.push(item);
        favoriteBtn.querySelector('i').className = 'fa-solid fa-star';
        showToast('Added to bookmarks');
    }

    localStorage.setItem('translation_bookmarks', JSON.stringify(bookmarks));
    loadBookmarks();
}

function loadBookmarks() {
    const bookmarks = JSON.parse(localStorage.getItem('translation_bookmarks')) || [];
    bookmarksList.innerHTML = '';

    if (bookmarks.length === 0) {
        bookmarksEmpty.style.display = 'flex';
        return;
    }

    bookmarksEmpty.style.display = 'none';

    bookmarks.forEach(item => {
        const li = document.createElement('li');
        li.className = 'meta-item';

        const srcName = item.srcLang === 'auto' ? 'Auto' : LANGUAGES[item.srcLang] || item.srcLang;
        const targetName = LANGUAGES[item.targetLang] || item.targetLang;

        li.innerHTML = `
            <div class="meta-item-content">
                <span class="meta-languages">${srcName} &rarr; ${targetName}</span>
                <div class="meta-texts">
                    <span class="meta-source">${escapeHTML(item.source)}</span>
                    <span class="meta-translated">${escapeHTML(item.translated)}</span>
                </div>
            </div>
            <div class="meta-item-actions">
                <button class="btn-tool" onclick="copyText('${escapeJS(item.translated)}')" title="Copy">
                    <i class="fa-regular fa-copy"></i>
                </button>
                <button class="btn-tool" onclick="removeBookmark('${item.id}')" title="Unfavorite">
                    <i class="fa-solid fa-star" style="color: #fbbf24"></i>
                </button>
            </div>
        `;

        li.querySelector('.meta-item-content').addEventListener('click', () => {
            sourceLangSelect.value = item.srcLang;
            targetLangSelect.value = item.targetLang;
            sourceText.value = item.source;
            charCount.textContent = item.source.length;
            clearTextBtn.style.opacity = '1';
            clearTextBtn.style.visibility = 'visible';
            translatedText.textContent = item.translated;
            currentTranslationResult = item.translated;
            checkIfBookmarkIconActive();
        });

        bookmarksList.appendChild(li);
    });
}

function removeBookmark(id) {
    let bookmarks = JSON.parse(localStorage.getItem('translation_bookmarks')) || [];
    bookmarks = bookmarks.filter(item => item.id !== id);
    localStorage.setItem('translation_bookmarks', JSON.stringify(bookmarks));
    loadBookmarks();
    checkIfBookmarkIconActive();
    showToast('Removed from bookmarks');
}

function checkIfBookmarkIconActive() {
    const src = sourceText.value.trim();
    const trans = translatedText.textContent.trim();
    if (!src || !trans) {
        favoriteBtn.querySelector('i').className = 'fa-regular fa-star';
        return;
    }

    const bookmarks = JSON.parse(localStorage.getItem('translation_bookmarks')) || [];
    const exists = bookmarks.some(b => b.source === src && b.translated === trans);
    
    favoriteBtn.querySelector('i').className = exists ? 'fa-solid fa-star' : 'fa-regular fa-star';
}

// Global functions for inline actions in history/bookmark items
window.copyText = function(text) {
    navigator.clipboard.writeText(text).then(() => {
        showToast('Copied to clipboard!');
    }).catch(err => {
        console.error('Copy failed:', err);
    });
};

window.deleteHistoryItem = function(id) {
    deleteHistoryItem(id);
};

window.removeBookmark = function(id) {
    removeBookmark(id);
};

// Utilities
function escapeHTML(str) {
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function escapeJS(str) {
    return str.replace(/'/g, "\\'").replace(/\n/g, "\\n").replace(/"/g, '\\"');
}
