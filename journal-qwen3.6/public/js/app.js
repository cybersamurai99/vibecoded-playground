(function () {
  // State
  let currentEntry = null;
  let saveTimeout = null;
  let hasChanges = false;
  let allTags = [];
  let activeTagFilters = [];
  let dreamFilter = false;
  let searchQuery = '';
  let saveInFlight = false;
  let saveQueued = false;

  // API base path (from EJS template)
  const apiBase = typeof SUBPATH !== 'undefined' ? SUBPATH : '';

  // Escape untrusted strings before injecting into innerHTML (XSS protection)
  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Parse entry timestamps. New rows are ISO-8601 UTC ("...Z"); older rows
  // may be naive UTC ("YYYY-MM-DD HH:MM:SS") — treat those as UTC too.
  function parseEntryDate(value) {
    if (typeof value !== 'string') return new Date(value);
    const normalized = value.trim().replace(' ', 'T');
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(normalized)) {
      return new Date(normalized + 'Z');
    }
    return new Date(normalized);
  }

  // Consistent human-friendly formatting for datetimes
  function formatDateTime(value) {
    const date = parseEntryDate(value);
    if (isNaN(date.getTime())) return String(value || '');
    return date.toLocaleString('default', {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  }

  // DOM elements
  const sidebar = document.getElementById('sidebar');
  const hamburgerBtn = document.getElementById('hamburgerBtn');
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const searchInput = document.getElementById('searchInput');
  const tagsBtn = document.getElementById('tagsBtn');
  const dreamToggle = document.getElementById('dreamToggle');
  const tagsFilterPanel = document.getElementById('tagsFilterPanel');
  const closeTagsFilter = document.getElementById('closeTagsFilter');
  const tagsFilterList = document.getElementById('tagsFilterList');
  const applyTagsFilter = document.getElementById('applyTagsFilter');
  const activeFilters = document.getElementById('activeFilters');
  const activeFilterTags = document.getElementById('activeFilterTags');
  const clearFilters = document.getElementById('clearFilters');
  const entryList = document.getElementById('entryList');
  const emptyState = document.getElementById('emptyState');
  const newEntryBtn = document.getElementById('newEntryBtn');
  const editor = document.getElementById('editor');
  const closeEditorBtn = document.getElementById('closeEditorBtn');
  const titleInput = document.getElementById('titleInput');
  const dateTimeDisplay = document.getElementById('dateTimeDisplay');
  const entryTypeToggle = document.getElementById('entryTypeToggle');
  const contentArea = document.getElementById('contentArea');
  const saveBtn = document.getElementById('saveBtn');
  const deleteBtn = document.getElementById('deleteBtn');
  const savedIndicator = document.getElementById('savedIndicator');

  // Sidebar toggle
  hamburgerBtn.addEventListener('click', () => {
    sidebar.classList.toggle('collapsed');
    updateMobileMenuBtn();
  });

  mobileMenuBtn.addEventListener('click', () => {
    sidebar.classList.remove('collapsed');
    updateMobileMenuBtn();
  });

  function updateMobileMenuBtn() {
    mobileMenuBtn.classList.toggle('hidden', !sidebar.classList.contains('collapsed'));
  }

  // Tags filter panel
  tagsBtn.addEventListener('click', async () => {
    await loadAllTags();
    renderTagsFilterList();
    tagsFilterPanel.style.display = tagsFilterPanel.style.display === 'none' ? 'block' : 'none';
  });

  closeTagsFilter.addEventListener('click', () => {
    tagsFilterPanel.style.display = 'none';
  });

  applyTagsFilter.addEventListener('click', () => {
    const checkboxes = tagsFilterList.querySelectorAll('input[type="checkbox"]');
    activeTagFilters = [];
    checkboxes.forEach((cb) => {
      if (cb.checked) {
        activeTagFilters.push(cb.value);
      }
    });
    updateActiveFiltersDisplay();
    tagsFilterPanel.style.display = 'none';
    loadEntries();
  });

  clearFilters.addEventListener('click', () => {
    activeTagFilters = [];
    updateActiveFiltersDisplay();
    loadEntries();
  });

  function updateActiveFiltersDisplay() {
    if (activeTagFilters.length > 0) {
      activeFilters.style.display = 'flex';
      activeFilterTags.innerHTML = activeTagFilters.map((t) => `<span class="active-filter-tag">#${escapeHtml(t)}</span>`).join('');
    } else {
      activeFilters.style.display = 'none';
    }
  }

  // Dream toggle filter
  dreamToggle.addEventListener('change', () => {
    dreamFilter = dreamToggle.checked;
    loadEntries();
  });

  // Search
  let searchDebounce = null;
  searchInput.addEventListener('input', () => {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => {
      searchQuery = searchInput.value.trim();
      loadEntries();
    }, 300);
  });

  // New entry
  newEntryBtn.addEventListener('click', () => {
    createNewEntry();
  });

  // Close editor
  closeEditorBtn.addEventListener('click', () => {
    closeEditor();
  });

  // Close editor. Previously, cancelling the confirm stranded the user with
  // no way to close; now Cancel explicitly means "discard changes".
  async function closeEditor() {
    if (hasChanges) {
      const saveFirst = confirm('You have unsaved changes. OK = save and close, Cancel = discard changes.');
      if (saveFirst) {
        await saveEntry();
        // If the save failed, keep the editor open so nothing is lost.
        if (hasChanges) return;
      }
    }
    currentEntry = null;
    editor.style.display = 'none';
    emptyState.style.display = 'flex';
    entryList.querySelectorAll('.entry-item').forEach((item) => {
      item.classList.remove('active');
    });
  }

  // Manual save
  saveBtn.addEventListener('click', () => {
    manualSave();
  });

  // Delete
  deleteBtn.addEventListener('click', () => {
    deleteCurrentEntry();
  });

  // Entry type toggle
  entryTypeToggle.addEventListener('change', () => {
    markChanged();
  });

  // Content autosave
  contentArea.addEventListener('input', () => {
    markChanged();
    clearTimeout(saveTimeout);
    saveTimeout = setTimeout(() => {
      autosave();
    }, 2000);
  });

  // Title change
  titleInput.addEventListener('input', () => {
    markChanged();
    clearTimeout(saveTimeout);
    saveTimeout = setTimeout(() => {
      autosave();
    }, 2000);
  });

  // Load entries on start
  loadEntries();

  async function loadAllTags() {
    try {
      const res = await fetch(apiBase + '/api/tags');
      allTags = await res.json();
    } catch (e) {
      console.error('Failed to load tags', e);
    }
  }

  function renderTagsFilterList() {
    tagsFilterList.innerHTML = allTags.map((tag) => {
      const checked = activeTagFilters.includes(tag) ? 'checked' : '';
      const safeTag = escapeHtml(tag);
      return `<label class="tag-checkbox"><input type="checkbox" value="${safeTag}" ${checked}> ${safeTag}</label>`;
    }).join('');
  }

  async function loadEntries() {
    const params = new URLSearchParams();
    if (dreamFilter) params.set('entry_type', 'dream');
    if (searchQuery) params.set('search', searchQuery);
    if (activeTagFilters.length > 0) params.set('tags', JSON.stringify(activeTagFilters));

    try {
      const res = await fetch(apiBase + `/api/entries?${params}`);
      const entries = await res.json();
      renderEntryList(entries);
    } catch (e) {
      console.error('Failed to load entries', e);
    }
  }

  function renderEntryList(entries) {
    const grouped = {};
    entries.forEach((entry) => {
      const date = parseEntryDate(entry.created_at);
      const year = date.getFullYear();
      const month = date.toLocaleString('default', { month: 'long' });
      const key = `${year}-${month}`;
      if (!grouped[key]) {
        grouped[key] = { year, month, entries: [] };
      }
      grouped[key].entries.push(entry);
    });

    const sortedKeys = Object.keys(grouped).sort().reverse();

    if (sortedKeys.length === 0) {
      entryList.innerHTML = '<div style="padding:20px;text-align:center;color:var(--text-secondary);">No entries found</div>';
      return;
    }

    entryList.innerHTML = sortedKeys.map((key) => {
      const group = grouped[key];
      const entriesHtml = group.entries.map((entry) => {
        const date = parseEntryDate(entry.created_at);
        const dateStr = date.toLocaleDateString('default', { month: 'short', day: 'numeric' });
        const timeStr = date.toLocaleTimeString('default', { hour: '2-digit', minute: '2-digit' });
        const isActive = currentEntry && currentEntry.id === entry.id ? 'active' : '';
        const dreamClass = entry.entry_type === 'dream' ? 'dream' : '';
        const title = entry.title
          ? escapeHtml(entry.title)
          : '<span class="entry-item-placeholder">Untitled</span>';
        return `
          <div class="entry-item ${isActive} ${dreamClass}" data-id="${entry.id}">
            <div class="entry-item-datetime">${dateStr} ${timeStr}</div>
            <div class="entry-item-title">${title}</div>
          </div>
        `;
      }).join('');

      return `
        <div class="entry-group-year">${group.year}</div>
        <div class="entry-group-month">${group.month}</div>
        ${entriesHtml}
      `;
    }).join('');

    // Click handlers
    entryList.querySelectorAll('.entry-item').forEach((item) => {
      item.addEventListener('click', () => {
        const id = parseInt(item.dataset.id);
        loadEntry(id);
      });
    });
  }

  async function loadEntry(id) {
    try {
      const res = await fetch(apiBase + `/api/entries/${id}`);
      const entry = await res.json();
      openEditor(entry);
    } catch (e) {
      console.error('Failed to load entry', e);
    }
  }

  function createNewEntry() {
    currentEntry = {
      id: null,
      title: '',
      content: '',
      entry_type: 'journal',
      created_at: new Date().toISOString(),
      tags: [],
    };
    openEditor(currentEntry);
  }

  function openEditor(entry) {
    currentEntry = entry;
    emptyState.style.display = 'none';
    editor.style.display = 'flex';

    titleInput.value = entry.title || '';
    dateTimeDisplay.textContent = formatDateTime(entry.created_at);
    entryTypeToggle.checked = entry.entry_type === 'dream';
    contentArea.value = entry.content || '';

    hasChanges = false;
    updateSaveButton();
    hideSavedIndicator();

    // Highlight active entry in sidebar
    entryList.querySelectorAll('.entry-item').forEach((item) => {
      item.classList.remove('active');
      if (entry.id && parseInt(item.dataset.id) === entry.id) {
        item.classList.add('active');
      }
    });

    // On mobile, collapse sidebar
    if (window.innerWidth <= 768) {
      sidebar.classList.add('collapsed');
      updateMobileMenuBtn();
    }
  }

  function markChanged() {
    hasChanges = true;
    updateSaveButton();
  }

  function updateSaveButton() {
    if (hasChanges) {
      saveBtn.classList.add('has-changes');
      saveBtn.classList.remove('saved');
    } else {
      saveBtn.classList.remove('has-changes');
    }
  }

  function showSavedIndicator() {
    savedIndicator.classList.add('show');
    setTimeout(() => {
      hideSavedIndicator();
    }, 2000);
  }

  function hideSavedIndicator() {
    savedIndicator.classList.remove('show');
  }

  function parseTags(content) {
    const regex = /#([a-zA-Z0-9_]+)/g;
    const tags = new Set();
    let match;
    while ((match = regex.exec(content)) !== null) {
      tags.add(match[1].toLowerCase());
    }
    return Array.from(tags);
  }

  async function saveEntry() {
    if (!currentEntry) return;
    // Guard against overlapping saves (e.g. autosave firing while a manual
    // save is still in flight).
    if (saveInFlight) {
      saveQueued = true;
      return;
    }
    saveInFlight = true;

    const content = contentArea.value;
    const tags = parseTags(content);
    const entry_type = entryTypeToggle.checked ? 'dream' : 'journal';
    const title = titleInput.value.trim() || null;

    const payload = {
      title,
      content,
      entry_type,
      tags,
    };

    try {
      let res;
      if (currentEntry.id) {
        res = await fetch(apiBase + `/api/entries/${currentEntry.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      } else {
        res = await fetch(apiBase + '/api/entries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      }

      const saved = await res.json();
      if (!res.ok) {
        throw new Error(saved.error || `Save failed with status ${res.status}`);
      }
      currentEntry = saved;
      hasChanges = false;
      updateSaveButton();
      saveBtn.classList.add('saved');
      showSavedIndicator();

      // Reload entry list in background
      loadEntries();
    } catch (e) {
      console.error('Failed to save entry', e);
    } finally {
      saveInFlight = false;
      // If edits happened while a save was in flight, save again.
      if (saveQueued) {
        saveQueued = false;
        if (hasChanges) saveEntry();
      }
    }
  }

  function autosave() {
    if (hasChanges) {
      saveEntry();
    }
  }

  function manualSave() {
    saveEntry();
  }

  async function deleteCurrentEntry() {
    if (!currentEntry || !currentEntry.id) return;

    const confirmed = confirm('Are you sure you want to delete this entry? This cannot be undone.');
    if (!confirmed) return;

    try {
      await fetch(apiBase + `/api/entries/${currentEntry.id}`, { method: 'DELETE' });
      closeEditor();
      loadEntries();
    } catch (e) {
      console.error('Failed to delete entry', e);
    }
  }

  // Mobile overlay. It must be inserted directly after the sidebar so the
  // `.sidebar:not(.collapsed) + .sidebar-overlay` CSS selector matches;
  // appending it to the container put it after <main> and it never showed.
  const overlay = document.createElement('div');
  overlay.className = 'sidebar-overlay';
  sidebar.insertAdjacentElement('afterend', overlay);
  overlay.addEventListener('click', () => {
    sidebar.classList.add('collapsed');
    updateMobileMenuBtn();
  });

  // Initial sidebar state on mobile
  if (window.innerWidth <= 768) {
    sidebar.classList.add('collapsed');
  }
  updateMobileMenuBtn();
})();
