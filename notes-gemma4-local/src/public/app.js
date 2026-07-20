// ES Module structure for app.js
import { Editor } from 'https://esm.sh/@tiptap/core@2.6.6';
import StarterKit from 'https://esm.sh/@tiptap/starter-kit@2.6.6';

// --- Global State Management ---
const STATE = {
    currentNoteId: null,
    notesData: [], // Stores the full list of notes for filtering/display
    allTags: []   // Stores all available tags
};

// --- DOM Elements Cache ---
const DOMElements = {
    body: document.body,
    sidebar: document.getElementById('sidebar'),
    editorContainer: document.getElementById('editor-container'),
    noteTitleInput: document.getElementById('note-title'),
    editorContentDiv: document.getElementById('editor-content'),
    saveStatus: document.getElementById('save-status'),
    newNoteBtn: document.getElementById('new-note-btn'),
    saveBtn: document.getElementById('save-btn'),
    toggleSidebarBtn: document.getElementById('toggle-sidebar'),
    searchInput: document.getElementById('search-input'),
    tagFiltersContainer: document.getElementById('tag-filters'),
    currentTagsDiv: document.getElementById('current-tags'),
    deleteNoteBtn: document.getElementById('delete-note-btn'),
};

// --- Core Functions ---

/**
 * Handles the theme system initialization (Dark/Light mode).
 */
function initializeTheme() {
    const storedTheme = localStorage.getItem('theme') || 'dark';
    let prefersScheme = window.matchMedia('(prefers-color-scheme: dark)').matches;
    
    // Determine final default theme: System preference, or saved choice
    let finalTheme = storedTheme === 'light' ? 'light' : (storedTheme === 'dark' ? 'dark' : prefersScheme ? 'dark' : 'light');

    DOMElements.body.setAttribute('data-theme', finalTheme);

    // Apply initial theme and event listener for manual toggle
    const toggleButton = document.getElementById('theme-toggle-btn'); // Assuming a button is added later or handled by CSS/JS structure
    if (toggleButton) {
        toggleButton.addEventListener('click', () => {
            let newTheme = DOMElements.body.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
            DOMElements.body.setAttribute('data-theme', newTheme);
            localStorage.setItem('theme', newTheme);
        });
    }

    // (TODO: Add a visual toggle button to the header)
}


/**
 * Initializes TipTap editor instance and sets up change listeners for auto-save/manual save.
 */
function setupEditor() {
    const extensions = [StarterKit];

    // Initialize or reuse the Editor
    window.tiptapEditor = new Editor({ 
        element: DOMElements.editorContentDiv, 
        extensions: [...extensions],
        content: '<p>Start writing your first note...</p>' // Placeholder content
    });

    // --- Manual Save Only Logic ---
    const handleEditorChange = () => {
        // Simply update status indicator on change, but do NOT trigger auto-save.
        console.log("Note content changed. Remember to click 'Save' or press Ctrl/Cmd+S.");
        DOMElements.saveStatus.textContent = ''; // Clear temporary saving status
    };

    DOMElements.editorContentDiv.addEventListener('input', handleEditorChange);


    // --- Manual Save (Ctrl+S / Cmd+S) ---
    document.addEventListener('keydown', (e) => {
        if (e.ctrlKey || e.metaKey) { // Meta for Cmd on Mac
            if ((e.key === 's') && DOMElements.editorContentDiv.hasAttribute('contenteditable')) {
                e.preventDefault();
                saveNoteState(false); // Manual save
            }
        }
    });

    // Set up initial state and listeners for the editor title input
    DOMElements.noteTitleInput.addEventListener('input', () => {
        // Title change doesn't trigger a full re-save immediately, but is part of the save payload
    });
}


/**
 * Saves the current note data (title and content) to the backend API.
 * @param {boolean} isAutoSave - Whether this was triggered by auto-save timer.
 */
async function saveNoteState(isAutoSave = false) {
    const title = DOMElements.noteTitleInput.value.trim();
    // Get content as JSON string (TipTap's internal format)
    const contentJSON = window.tiptapEditor.getJSON(); 

    if (!title && !contentJSON) {
        DOMElements.saveStatus.textContent = 'Empty';
        DOMElements.saveStatus.className = 'status indicator error';
        return;
    }

    try {
        const apiEndpoint = DOMElements.editorContentDiv.getAttribute('data-note-id') 
            ? `/api/notes/${DOMElements.editorContentDiv.getAttribute('data-note-id')}` 
            : '/api/notes';
        
        const method = DOMElements.editorContentDiv.hasAttribute('data-note-id') ? 'PUT' : 'POST';

        const response = await fetch(apiEndpoint, {
            method: method,
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ title: title, content: contentJSON })
        });

        if (response.ok) {
            DOMElements.saveStatus.textContent = 'Saved';
            DOMElements.saveStatus.className = 'status indicator saved';
            STATE.currentNoteId = DOMElements.editorContentDiv.getAttribute('data-note-id'); // Ensure ID is set after save/create
        } else {
             throw new Error(`API Error: ${await response.text()}`);
        }

    } catch (error) {
        console.error("Failed to save note:", error);
        DOMElements.saveStatus.textContent = 'Error';
        DOMElements.saveStatus.className = 'status indicator error';
        alert(`Save failed: ${error.message}`);
    }

    // Reset status display after a short delay regardless of manual/auto save type
    setTimeout(() => {
        if (!isAutoSave) DOMElements.saveStatus.textContent = ''; // Clear status if manually saved and successful
    }, 3000);
}


/**
 * Renders the list of notes in the sidebar, applying active state based on filters/selection.
 */
function renderNoteList(notes, filterTagId) {
    const noteListDiv = document.getElementById('note-list');
    if (!noteListDiv) return;

    noteListDiv.innerHTML = ''; // Clear existing notes

    notes.forEach(note => {
        // Only show notes that match the current tag filter (unless 'all')
        if (filterTagId && note.tagIds && !note.tagIds.includes(parseInt(filterTagId))) {
            return; 
        }

        const article = document.createElement('article');
        article.className = 'note-preview';
        article.setAttribute('data-id', note.id);
        article.innerHTML = `
            <h3 class="note-title">${note.title || "Untitled Note"}</h3>
            <p class="note-preview-text">${extractPlaintext(note)}</p>
            <div class="note-meta">
                <span class="note-timestamp">${formatRelativeTime(note.updated_at)}</span>
                <div class="tags-badges">
                    ${note.tags.map(tag => `<span class="tag-badge tag-badge-${tag.name.toLowerCase()}">${tag.name}</span>`).join('')}
                </div>
            </div>
        `;
        // Attach click listener to load the note into the editor
        article.addEventListener('click', async () => {
             await loadNoteIntoEditor(note.id);
        });

        noteListDiv.appendChild(article);
    });
}


/**
 * Loads a specific note's data from API and populates the editor.
 * @param {number} id - The ID of the note to load.
 */
async function loadNoteIntoEditor(id) {
    STATE.currentNoteId = null; // Reset state until loaded
    DOMElements.editorContentDiv.removeAttribute('data-note-id');

    const response = await fetch(`/api/notes/${id}`);
    const data = await response.json();

    if (!data || !data.note) {
        console.error("Failed to load note:", data);
        return;
    }

    const note = data.note;
    
    // 1. Populate Editor Title and Data Attribute
    DOMElements.noteTitleInput.value = note.title;
    DOMElements.editorContentDiv.innerHTML = ''; // Clear current content
    DOMElements.editorContentDiv.setAttribute('data-note-id', note.id);
    window.tiptapEditor.setContent(JSON.stringify(note.content)); // Set editor content

    // 2. Update Status and Metadata
    document.getElementById('delete-note-btn').style.display = 'inline-block';
    DOMElements.saveStatus.textContent = 'Loaded';
    DOMElements.saveStatus.className = 'status indicator saved'; // Reusing 'saved' for "Ready" state

    // 3. Update Tags in the footer/UI
    updateNoteTags(data.tags);
}


/**
 * Handles filtering notes based on search query or tag selection.
 * @param {string} searchTerm - The text to search for.
 * @param {number} filterTagId - Optional ID of the selected tag.
 */
async function applyFilters() {
    const searchTerm = DOMElements.searchInput.value;
    const activeFilterButton = document.querySelector('.tag-item.active');
    let filterTagId = null;
    if (activeFilterButton && !activeFilterButton.hasAttribute('data-filter') || activeFilterButton.getAttribute('data-filter') !== 'all') {
        // This assumes the tag button clicked has the ID we want to filter by.
        // For simplicity here, we'll rely on manual selection logic later. 
    }


    // Fetch all notes and tags from the API using query parameters
    const url = `/api/notes?search=${encodeURIComponent(searchTerm)}&tag=${filterTagId || ''}`;

    try {
        const response = await fetch(url);
        const data = await response.json();
        STATE.notesData = data.notes;
        STATE.allTags = data.tags;
        renderNoteList(data.notes, filterTagId);
    } catch (error) {
        console.error("Error fetching notes during filtering:", error);
        DOMElements.noteListDiv.innerHTML = `<p style="padding: 10px;">Could not load notes.</p>`;
    }
}


/**
 * Manages the display and interaction of tags in both the sidebar and footer.
 */
function setupTagSystem() {
    // --- Tag Filter Initialization (Sidebar) ---
    DOMElements.tagFiltersContainer.addEventListener('click', (e) => {
        const target = e.target.closest('.tag-item');
        if (!target) return;

        document.querySelectorAll('.tag-item').forEach(btn => btn.classList.remove('active'));
        target.classList.add('active');

        let tagId = null;
        let filterType = target.dataset.filter;
        
        // If it's a tag item (not 'All Notes'), use its ID attribute
        if (!isNaN(parseInt(target.getAttribute('data-id')))) {
            tagId = parseInt(target.getAttribute('data-id'));
        }

        // Set active filter state and re-render list
        applyFilters(); 
    });


    // --- Tag Input Handling (Footer) ---
    const tagInput = document.getElementById('tag-input');
    let currentTags = new Set(); // Use a set to manage unique tags locally for the current note

    tagInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            const rawValue = tagInput.value.trim().toLowerCase();
            if (!rawValue) return;

            // Simple validation/sanitization needed here
            const newTag = rawValue.split(',').map(t => t.trim()).filter(Boolean);

            newTag.forEach(tag => {
                if (tag && !Array.from(currentTags).includes(tag)) {
                    currentTags.add(tag);
                    renderCurrentTags();
                }
            });

            tagInput.value = ''; // Clear input after adding tags
        }
    });

    // Logic for removing a tag from the footer (by clicking its × button)
    DOMElements.currentTagsDiv.addEventListener('click', (e) => {
        if (e.target.tagName === 'SPAN' && e.target.querySelector('×')) {
            const tagElement = e.target;
            const tagName = tagElement.getAttribute('data-tag');
            if(tagName) {
                currentTags.delete(tagName);
                renderCurrentTags();
            }
        }
    });
}

/**
 * Updates the visible tags in the note footer and saves this state temporarily.
 */
function updateNoteTags(tagsArray = []) {
    // Clear existing tag display
    DOMElements.currentTagsDiv.innerHTML = '';
    STATE.allTags = tagsArray; // Update global state with received list

    const tags = Array.isArray(tags) ? tags : [];
    
    if (tags.length === 0) {
        return;
    }

    // Re-populate tag badge buttons in the sidebar and footer simultaneously
    DOMElements.currentTagsDiv.innerHTML = tags.map(tag => `
        <span class="tag-badge" data-tag="${tag.name}">
            ${tag.name} 
            <span style="margin-left: 8px; cursor: pointer;">×</span>
        </span>
    `).join('');

    // Re-initialize tag filter buttons in sidebar (this requires fetching them separately, but for now, we'll rely on the initial fetch)
    console.log(`Successfully loaded ${tags.length} tags.`);
}


/**
 * Recursive function to extract plain text from TipTap JSON content structure.
 * @param {Object} json - The Tiptap JSON object.
 * @returns {string} Plain text representation.
 */
function extractPlaintext(json) {
    let text = '';
    function traverse(node) {
        if (!node || typeof node !== 'object') return;

        for (const key in node) {
            if (key === '_text' && typeof node[key] === 'string') {
                text += node[key] + ' ';
            } else if (Array.isArray(node[key])) {
                node[key].forEach(item => traverse(item));
            } else {
                traverse(node[key]);
            }
        }
    }
    traverse(json);
    return text.trim();
}


/**
 * Helper to format relative time (e.g., "5m ago").
 */
function formatRelativeTime(isoDate) {
    const past = new Date();
    const diffSeconds = Math.floor((past - new Date(isoDate)) / 1000);

    if (diffSeconds < 60 * 2) { // Less than 2 hours: minutes/hours ago
        const minutes = Math.floor(Math.abs(diffSeconds) / 60);
        return `${minutes}m ago`;
    } else if (diffSeconds < 24 * 3600) { // Less than 1 day: days ago
        const hours = Math.floor(Math.abs(diffSeconds) / 3600);
        const days = Math.ceil(hours / 24);
        return `${days}d ago`;
    } else if (diffSeconds < 60 * 60 * 24 * 7) { // Less than a week: weeks ago
        const weeks = Math.floor(Math.abs(diffSeconds) / (60 * 60 * 24 * 7));
        return `${weeks}w ago`;
    } else if (diffSeconds < 31536000) { // Less than a year: months ago
        const months = Math.floor(Math.abs(diffSeconds) / (30 * 24 * 3600));
        return `${months}m ago`;
    } else {
        return new Date(isoDate).toLocaleDateString();
    }
}

/**
 * Main initialization function called when the DOM is ready.
 */
async function initialize() {
    initializeTheme();
    setupEditor();
    setupTagSystem();

    // --- Event Listeners for Primary Actions ---

    // Save button click handler
    DOMElements.saveBtn.addEventListener('click', async () => {
        await saveNoteState(false);
    });

    // Hamburger toggle for sidebar
    DOMElements.toggleSidebarBtn.addEventListener('click', () => {
        if (window.innerWidth <= 1024) {
            DOMElements.sidebar.classList.toggle('open');
            DOMElements.body.classList.toggle('sidebar-open');
        } else {
            DOMElements.sidebar.classList.toggle('collapsed');
        }
    });

    DOMElements.newNoteBtn.addEventListener('click', async () => {
        if (confirm("Are you sure you want to create a new note? Unsaved changes will be lost.")) {
            const id = null; // Indicate new note
            STATE.currentNoteId = null;
            // Reset UI state for a brand new note
            DOMElements.noteTitleInput.value = '';
            window.tiptapEditor.commands.setContent('<h1>New Note</h1><p>Start writing your thoughts here...</p>'); // Set default content structure
            DOMElements.editorContentDiv.removeAttribute('data-note-id');
            document.getElementById('delete-note-btn').style.display = 'none';
            updateNoteTags([]);

            // Trigger save logic to clear status indicator if it was stuck on a previous note's save state
            DOMElements.saveStatus.textContent = ''; 
        }
    });


    // --- Initial Data Load ---
    console.log("Loading initial notes list...");
    await applyFilters(); // Fetch and render all notes on startup

    // Example: If we wanted to load a specific note by ID on app start (e.g., from URL parameter)
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('id')) {
        const initialId = parseInt(urlParams.get('id'));
        await loadNoteIntoEditor(initialId);
    }
}

// Run the application when all scripts are loaded
initialize();