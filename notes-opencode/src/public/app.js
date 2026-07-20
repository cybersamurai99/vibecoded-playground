import { Editor } from 'https://esm.sh/@tiptap/core@2.6.6';
import StarterKit from 'https://esm.sh/@tiptap/starter-kit@2.6.6';
import Placeholder from 'https://esm.sh/@tiptap/extension-placeholder@2.6.6';
import Link from 'https://esm.sh/@tiptap/extension-link@2.6.6';
import TaskList from 'https://esm.sh/@tiptap/extension-task-list@2.6.6';
import TaskItem from 'https://esm.sh/@tiptap/extension-task-item@2.6.6';

const API = '/api';

let editor = null;
let currentNoteId = null;
let currentTag = '';
let saveTimeout = null;
let searchTimeout = null;

const elements = {
  sidebar: document.getElementById('sidebar'),
  sidebarToggle: document.getElementById('sidebarToggle'),
  sidebarOverlay: document.getElementById('sidebarOverlay'),
  noteList: document.getElementById('noteList'),
  tagList: document.getElementById('tagList'),
  emptyState: document.getElementById('emptyState'),
  editorContainer: document.getElementById('editorContainer'),
  editor: document.getElementById('editor'),
  toolbar: document.getElementById('toolbar'),
  noteTitle: document.getElementById('noteTitle'),
  noteTags: document.getElementById('noteTags'),
  tagInput: document.getElementById('tagInput'),
  saveStatus: document.getElementById('saveStatus'),
  searchInput: document.getElementById('searchInput'),
  newNoteBtn: document.getElementById('newNoteBtn'),
  themeToggle: document.getElementById('themeToggle'),
  deleteNoteBtn: document.getElementById('deleteNoteBtn'),
};

// Theme
function initTheme() {
  const saved = localStorage.getItem('theme');
  if (saved) {
    document.documentElement.setAttribute('data-theme', saved);
  } else if (window.matchMedia('(prefers-color-scheme: light)').matches) {
    document.documentElement.setAttribute('data-theme', 'light');
  }
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('theme', next);
}

// Sidebar
function closeSidebar() {
  elements.sidebar.classList.remove('open');
  elements.sidebarOverlay.classList.remove('visible');
}

function openSidebar() {
  elements.sidebar.classList.add('open');
  elements.sidebarOverlay.classList.add('visible');
}

// API helpers
async function api(path, opts = {}) {
  const res = await fetch(API + path, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

// Notes
async function loadNotes() {
  const params = new URLSearchParams();
  const q = elements.searchInput.value.trim();
  if (q) params.set('search', q);
  if (currentTag) params.set('tag', currentTag);

  const notes = await api('/notes?' + params.toString());
  renderNoteList(notes);
}

function renderNoteList(notes) {
  if (notes.length === 0) {
    elements.noteList.innerHTML = '<div style="padding:12px;color:var(--text-muted);font-size:13px;text-align:center">No notes found</div>';
    return;
  }
  elements.noteList.innerHTML = notes.map(n => {
    const preview = extractText(n.content).substring(0, 120);
    const date = formatDate(n.updated_at);
    const tags = (n.tags || []).map(t =>
      `<span class="note-card-tag">${escapeHtml(typeof t === 'string' ? t : t.name)}</span>`
    ).join('');
    const active = n.id === currentNoteId ? ' active' : '';
    return `
      <div class="note-card${active}" data-id="${n.id}">
        <div class="note-card-title">${escapeHtml(n.title) || 'Untitled'}</div>
        <div class="note-card-preview">${escapeHtml(preview) || 'Empty note'}</div>
        <div class="note-card-meta">${date}</div>
        ${tags ? `<div class="note-card-tags">${tags}</div>` : ''}
      </div>
    `;
  }).join('');

  elements.noteList.querySelectorAll('.note-card').forEach(card => {
    card.addEventListener('click', () => {
      const id = parseInt(card.dataset.id);
      selectNote(id);
      closeSidebar();
    });
  });
}

async function selectNote(id) {
  try {
    const note = await api('/notes/' + id);
    currentNoteId = note.id;
    elements.emptyState.style.display = 'none';
    elements.editorContainer.style.display = 'flex';
    elements.noteTitle.value = note.title || '';
    if (editor) {
      editor.commands.setContent(note.content ? JSON.parse(note.content) : '');
    }
    renderNoteTags(note.tags || []);
    loadNotes();
    updateSaveStatus('saved');
  } catch (err) {
    console.error('Failed to select note:', err);
  }
}

async function createNote() {
  try {
    const note = await api('/notes', {
      method: 'POST',
      body: { title: '', content: '' },
    });
    await loadNotes();
    await selectNote(note.id);
    elements.noteTitle.focus();
  } catch (err) {
    console.error('Failed to create note:', err);
  }
}

async function saveNote() {
  if (!currentNoteId || !editor) return;
  updateSaveStatus('saving');
  try {
    const content = JSON.stringify(editor.getJSON());
    await api('/notes/' + currentNoteId, {
      method: 'PUT',
      body: {
        title: elements.noteTitle.value,
        content,
      },
    });
    updateSaveStatus('saved');
    loadNotes();
  } catch (err) {
    updateSaveStatus('error');
  }
}

function debouncedSave() {
  clearTimeout(saveTimeout);
  saveTimeout = setTimeout(saveNote, 1000);
}

function updateSaveStatus(status) {
  const el = elements.saveStatus;
  if (status === 'saving') {
    el.className = 'save-status saving';
    el.innerHTML = '<span class="dot"></span>Saving...';
  } else if (status === 'saved') {
    el.className = 'save-status';
    el.innerHTML = '<span class="dot"></span>Saved';
  } else if (status === 'error') {
    el.className = 'save-status error';
    el.innerHTML = '<span class="dot"></span>Error saving';
  }
}

// Tags
async function loadTags() {
  const tags = await api('/tags');
  renderTagList(tags);
}

function renderTagList(tags) {
  elements.tagList.innerHTML = tags.map(t => {
    const active = t.name === currentTag ? ' active' : '';
    return `
      <div class="tag-item${active}" data-tag="${escapeHtml(t.name)}" data-tag-id="${t.id}">
        <span>${escapeHtml(t.name)}</span>
        <div class="tag-item-right">
          <span class="tag-count">${t.note_count}</span>
          <button class="tag-delete-btn" data-tag-id="${t.id}" data-tag-name="${escapeHtml(t.name)}" title="Delete tag">&times;</button>
        </div>
      </div>
    `;
  }).join('');

  elements.tagList.querySelectorAll('.tag-item').forEach(item => {
    item.addEventListener('click', (e) => {
      if (e.target.closest('.tag-delete-btn')) return;
      currentTag = item.dataset.tag;
      document.querySelectorAll('.tag-filter').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tag-item').forEach(b => b.classList.remove('active'));
      item.classList.add('active');
      loadNotes();
    });
  });

  elements.tagList.querySelectorAll('.tag-delete-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const tagId = btn.dataset.tagId;
      const tagName = btn.dataset.tagName;
      await api(`/tags/${tagId}`, { method: 'DELETE' });
      if (currentTag === tagName) {
        currentTag = '';
        document.querySelectorAll('.tag-filter').forEach(b => b.classList.remove('active'));
        document.querySelector('.tag-filter[data-tag=""]').classList.add('active');
      }
      loadTags();
      loadNotes();
    });
  });
}

function renderNoteTags(tags) {
  elements.noteTags.innerHTML = tags.map(t => {
    const id = typeof t === 'object' ? t.id : '';
    const name = typeof t === 'object' ? t.name : t;
    return `
      <span class="note-tag" data-tag-id="${id}">
        ${escapeHtml(name)}
        <button class="note-tag-remove" data-id="${id}">&times;</button>
      </span>
    `;
  }).join('');

  elements.noteTags.querySelectorAll('.note-tag-remove').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!currentNoteId || !btn.dataset.id) return;
      const note = await api(`/notes/${currentNoteId}/tags/${btn.dataset.id}`, {
        method: 'DELETE',
      });
      renderNoteTags(note.tags || []);
      loadTags();
      loadNotes();
    });
  });
}

async function addTag(name) {
  if (!currentNoteId || !name.trim()) return;
  const note = await api(`/notes/${currentNoteId}/tags`, {
    method: 'POST',
    body: { tag: name.trim() },
  });
  renderNoteTags(note.tags || []);
  loadTags();
  loadNotes();
}

// Delete
function confirmDelete() {
  const overlay = document.createElement('div');
  overlay.className = 'dialog-overlay';
  overlay.innerHTML = `
    <div class="dialog">
      <h3>Delete note?</h3>
      <p>This action cannot be undone.</p>
      <div class="dialog-actions">
        <button class="dialog-btn" id="cancelDelete">Cancel</button>
        <button class="dialog-btn danger" id="confirmDelete">Delete</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  overlay.querySelector('#cancelDelete').onclick = () => overlay.remove();
  overlay.querySelector('#confirmDelete').onclick = async () => {
    overlay.remove();
    if (!currentNoteId) return;
    await api('/notes/' + currentNoteId, { method: 'DELETE' });
    currentNoteId = null;
    elements.editorContainer.style.display = 'none';
    elements.emptyState.style.display = 'flex';
    loadNotes();
    loadTags();
  };
  overlay.addEventListener('click', e => {
    if (e.target === overlay) overlay.remove();
  });
}

// TipTap
function initEditor() {
  editor = new Editor({
    element: elements.editor,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Placeholder.configure({
        placeholder: 'Start writing...',
      }),
      Link.configure({
        openOnClick: true,
        HTMLAttributes: { class: 'editor-link' },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
    ],
    content: '',
    editorProps: {
      attributes: {
        class: 'tiptap',
      },
    },
    onUpdate: () => {
      debouncedSave();
    },
  });

  renderToolbar();
}

function renderToolbar() {
  const buttons = [
    { action: () => editor.chain().focus().toggleBold().run(), label: 'B', title: 'Bold' },
    { action: () => editor.chain().focus().toggleItalic().run(), label: 'I', title: 'Italic', style: 'font-style:italic' },
    { action: () => editor.chain().focus().toggleStrike().run(), label: 'S', title: 'Strikethrough', style: 'text-decoration:line-through' },
    { action: () => editor.chain().focus().toggleCode().run(), label: '&lt;&gt;', title: 'Code' },
    'sep',
    { action: () => editor.chain().focus().toggleHeading({ level: 1 }).run(), label: 'H1', title: 'Heading 1' },
    { action: () => editor.chain().focus().toggleHeading({ level: 2 }).run(), label: 'H2', title: 'Heading 2' },
    { action: () => editor.chain().focus().toggleHeading({ level: 3 }).run(), label: 'H3', title: 'Heading 3' },
    'sep',
    { action: () => editor.chain().focus().toggleBulletList().run(), label: '\u2022', title: 'Bullet list' },
    { action: () => editor.chain().focus().toggleOrderedList().run(), label: '1.', title: 'Numbered list' },
    { action: () => editor.chain().focus().toggleTaskList().run(), label: '\u2611', title: 'Task list' },
    'sep',
    { action: () => editor.chain().focus().toggleBlockquote().run(), label: '\u201c', title: 'Quote' },
    { action: () => editor.chain().focus().toggleCodeBlock().run(), label: '{}', title: 'Code block' },
    { action: () => editor.chain().focus().setHorizontalRule().run(), label: '\u2014', title: 'Horizontal rule' },
    'sep',
    { action: () => {
      const url = window.prompt('URL:');
      if (url) editor.chain().focus().setLink({ href: url }).run();
    }, label: '\ud83d\udd17', title: 'Link' },
  ];

  elements.toolbar.innerHTML = buttons.map(b => {
    if (b === 'sep') return '<div class="toolbar-separator"></div>';
    return `<button class="toolbar-btn" title="${b.title}" style="${b.style || ''}">${b.label}</button>`;
  }).join('');

  const btnEls = elements.toolbar.querySelectorAll('.toolbar-btn');
  let idx = 0;
  buttons.forEach(b => {
    if (b === 'sep') return;
    const el = btnEls[idx];
    el.addEventListener('click', b.action);
    idx++;
  });

  editor.on('selectionUpdate', updateToolbarState);
}

function updateToolbarState() {
  const btns = elements.toolbar.querySelectorAll('.toolbar-btn');
  const checks = ['bold', 'italic', 'strike', 'code', 'heading', 'heading', 'heading',
    'bulletList', 'orderedList', 'taskList', 'blockquote', 'codeBlock', null, null];
  let idx = 0;
  btns.forEach(btn => {
    const check = checks[idx];
    if (check) {
      btn.classList.toggle('active', editor.isActive(check));
    }
    idx++;
  });
}

// Utilities
function extractText(content) {
  if (!content) return '';
  try {
    const json = typeof content === 'string' ? JSON.parse(content) : content;
    if (json.type === 'text') return json.text || '';
    if (json.content && Array.isArray(json.content)) {
      return json.content.map(extractText).join('');
    }
    return '';
  } catch {
    return content;
  }
}

function stripHtml(html) {
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  return tmp.textContent || tmp.innerText || '';
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function formatDate(dateStr) {
  const d = new Date(dateStr + 'Z');
  const now = new Date();
  const diff = now - d;
  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return Math.floor(diff / 60000) + 'm ago';
  if (diff < 86400000) return Math.floor(diff / 3600000) + 'h ago';
  if (diff < 604800000) return Math.floor(diff / 86400000) + 'd ago';
  return d.toLocaleDateString();
}

// Events
function bindEvents() {
  elements.themeToggle.addEventListener('click', toggleTheme);
  elements.newNoteBtn.addEventListener('click', createNote);
  elements.deleteNoteBtn.addEventListener('click', confirmDelete);

  elements.sidebarToggle.addEventListener('click', () => {
    if (window.innerWidth <= 768) {
      elements.sidebar.classList.contains('open') ? closeSidebar() : openSidebar();
    } else {
      elements.sidebar.classList.toggle('collapsed');
    }
  });
  elements.sidebarOverlay.addEventListener('click', closeSidebar);

  elements.searchInput.addEventListener('input', () => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(loadNotes, 300);
  });

  elements.noteTitle.addEventListener('input', debouncedSave);

  elements.tagInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      addTag(elements.tagInput.value);
      elements.tagInput.value = '';
    }
  });

  document.querySelector('.tag-filter[data-tag=""]').addEventListener('click', () => {
    currentTag = '';
    document.querySelectorAll('.tag-filter').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tag-item').forEach(b => b.classList.remove('active'));
    document.querySelector('.tag-filter[data-tag=""]').classList.add('active');
    loadNotes();
  });

  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      saveNote();
    }
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth > 768) {
      elements.sidebar.classList.remove('open');
      elements.sidebarOverlay.classList.remove('visible');
    } else {
      elements.sidebar.classList.remove('collapsed');
    }
  });
}

// Init
initTheme();
try { initEditor(); } catch (e) { console.error('Editor init failed:', e); }
bindEvents();
loadNotes();
loadTags();
