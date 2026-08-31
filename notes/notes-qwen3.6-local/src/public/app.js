import { Editor } from 'https://esm.sh/@tiptap/core@2.6.6';
import StarterKit from 'https://esm.sh/@tiptap/starter-kit@2.6.6';
import TaskList from 'https://esm.sh/@tiptap/extension-task-list@2.6.6';
import TaskItem from 'https://esm.sh/@tiptap/extension-task-item@2.6.6';
import Link from 'https://esm.sh/@tiptap/extension-link@2.6.6';

let editor = null;
let currentNoteId = null;
let saveTimeout = null;
let activeTagFilter = null;

const api = async (url, opts = {}) => {
  const defaults = {
    headers: { 'Content-Type': 'application/json' }
  };
  if (opts.body) {
    defaults.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(opts.body);
  }
  const res = await fetch(url, { ...defaults, ...opts });
  if (res.status === 204) return null;
  return res.json();
};

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

function extractText(node) {
  if (!node) return '';
  if (node.type === 'text') return node.text || '';
  if (node.content) {
    return node.content.map(extractText).join('');
  }
  return '';
}

function getPreview(content) {
  try {
    const parsed = JSON.parse(content);
    const text = extractText(parsed);
    return text.substring(0, 100);
  } catch {
    return '';
  }
}

function timeAgo(dateStr) {
  const now = new Date();
  const date = new Date(dateStr);
  const diff = Math.floor((now - date) / 1000);
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return date.toLocaleDateString();
}

function initTheme() {
  const saved = localStorage.getItem('theme');
  if (saved) {
    document.documentElement.setAttribute('data-theme', saved);
    return;
  }
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('theme', next);
}

function initEditor() {
  editor = new Editor({
    element: $('#editor'),
    extensions: [
      StarterKit,
      TaskList,
      TaskItem,
      Link.configure({ openLinks: true })
    ],
    content: ''
  });

  editor.on('update', () => {
    setSaveStatus('unsaved');
    debouncedSave();
  });

  $('#toolbar').innerHTML = `
    <button data-action="bold" title="Bold"><b>B</b></button>
    <button data-action="italic" title="Italic"><i>I</i></button>
    <button data-action="strike" title="Strikethrough"><s>S</s></button>
    <button data-action="code" title="Code"><code>&lt;&gt;</code></button>
    <button data-action="heading-1" title="Heading 1">H1</button>
    <button data-action="heading-2" title="Heading 2">H2</button>
    <button data-action="heading-3" title="Heading 3">H3</button>
    <button data-action="bulletList" title="Bullet List">• List</button>
    <button data-action="orderedList" title="Numbered List">1. List</button>
    <button data-action="taskList" title="Task List">☑ Tasks</button>
    <button data-action="blockquote" title="Blockquote">❝ Quote</button>
    <button data-action="codeBlock" title="Code Block">{ }</button>
    <button data-action="horizontalRule" title="Horizontal Rule">―</button>
    <button data-action="link" title="Link">🔗</button>
  `;

  $('#toolbar').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    switch (action) {
      case 'bold':
        editor.chain().focus().toggleBold().run();
        break;
      case 'italic':
        editor.chain().focus().toggleItalic().run();
        break;
      case 'strike':
        editor.chain().focus().toggleStrike().run();
        break;
      case 'code':
        editor.chain().focus().toggleCode().run();
        break;
      case 'heading-1':
        editor.chain().focus().toggleHeading({ level: 1 }).run();
        break;
      case 'heading-2':
        editor.chain().focus().toggleHeading({ level: 2 }).run();
        break;
      case 'heading-3':
        editor.chain().focus().toggleHeading({ level: 3 }).run();
        break;
      case 'bulletList':
        editor.chain().focus().toggleBulletList().run();
        break;
      case 'orderedList':
        editor.chain().focus().toggleOrderedList().run();
        break;
      case 'taskList':
        editor.chain().focus().toggleTaskList().run();
        break;
      case 'blockquote':
        editor.chain().focus().toggleBlockquote().run();
        break;
      case 'codeBlock':
        editor.chain().focus().toggleCodeBlock().run();
        break;
      case 'horizontalRule':
        editor.chain().focus().setHorizontalRule().run();
        break;
      case 'link':
        const url = prompt('Enter URL:');
        if (url) {
          editor.chain().focus().setLink({ href: url }).run();
        }
        break;
    }
  });
}

function setSaveStatus(status) {
  const el = $('#save-status');
  if (status === 'saving') {
    el.textContent = 'Saving...';
    el.style.color = 'var(--warning)';
  } else if (status === 'saved') {
    el.textContent = 'Saved';
    el.style.color = 'var(--success)';
  } else if (status === 'error') {
    el.textContent = 'Error saving';
    el.style.color = 'var(--error)';
  } else {
    el.textContent = '';
  }
}

function debouncedSave() {
  clearTimeout(saveTimeout);
  saveTimeout = setTimeout(() => saveNote(), 1000);
}

async function saveNote() {
  if (!currentNoteId) return;
  setSaveStatus('saving');
  try {
    const title = $('#note-title').value;
    const content = JSON.stringify(editor.getJSON());
    await api(`/api/notes/${currentNoteId}`, {
      method: 'PUT',
      body: { title, content }
    });
    setSaveStatus('saved');
    renderNotesList();
  } catch (e) {
    setSaveStatus('error');
  }
}

async function loadNote(id) {
  try {
    const note = await api(`/api/notes/${id}`);
    if (!note) return;
    currentNoteId = note.id;
    $('#note-title').value = note.title;
    editor.commands.setContent(note.content ? JSON.parse(note.content) : '');
    $('#delete-note').style.display = 'block';
    renderNoteTags(note.tags || []);
    highlightActiveNote(id);
  } catch (e) {
    console.error('Failed to load note:', e);
  }
}

function renderNoteTags(tags) {
  const container = $('#note-tags');
  container.innerHTML = tags.map(tag => `
    <span class="note-tag">
      ${tag.name}
      <span class="tag-remove" data-tag-id="${tag.id}">×</span>
    </span>
  `).join('');

  container.addEventListener('click', async (e) => {
    if (!e.target.classList.contains('tag-remove')) return;
    const tagId = Number(e.target.dataset.tagId);
    try {
      await api(`/api/notes/${currentNoteId}/tags/${tagId}`, { method: 'DELETE' });
      loadNote(currentNoteId);
      renderTags();
      renderNotesList();
    } catch (e) {
      console.error('Failed to remove tag:', e);
    }
  });
}

function highlightActiveNote(id) {
  $$('.note-item').forEach(el => {
    el.classList.toggle('active', Number(el.dataset.id) === id);
  });
}

async function createNote() {
  try {
    const note = await api('/api/notes', {
      method: 'POST',
      body: { title: '', content: '' }
    });
    if (note) {
      loadNote(note.id);
      renderNotesList();
      $('#note-title').focus();
    }
  } catch (e) {
    console.error('Failed to create note:', e);
  }
}

async function deleteNote(id) {
  if (!confirm('Are you sure you want to delete this note?')) return;
  try {
    await api(`/api/notes/${id}`, { method: 'DELETE' });
    currentNoteId = null;
    editor.commands.setContent('');
    $('#note-title').value = '';
    $('#delete-note').style.display = 'none';
    $('#note-tags').innerHTML = '';
    setSaveStatus('');
    renderNotesList();
    renderTags();
  } catch (e) {
    console.error('Failed to delete note:', e);
  }
}

async function addTag(tagName) {
  if (!currentNoteId || !tagName.trim()) return;
  try {
    await api(`/api/notes/${currentNoteId}/tags`, {
      method: 'POST',
      body: { tag: tagName.trim() }
    });
    loadNote(currentNoteId);
    renderTags();
    renderNotesList();
  } catch (e) {
    console.error('Failed to add tag:', e);
  }
}

async function renderNotesList() {
  try {
    const params = new URLSearchParams();
    const search = $('#search-input').value;
    if (search) params.set('search', search);
    if (activeTagFilter) params.set('tag', activeTagFilter);

    let url = '/api/notes';
    if (params.toString()) url += '?' + params.toString();

    const notes = await api(url);
    const container = $('#notes-list');
    container.innerHTML = notes.map(note => {
      const preview = getPreview(note.content);
      return `
        <div class="note-item" data-id="${note.id}">
          <div class="note-item-title">${note.title || 'Untitled'}</div>
          <div class="note-item-preview">${preview}</div>
          <div class="note-item-meta">
            <span>${timeAgo(note.updated_at)}</span>
            <div class="note-item-tags">
              ${(note.tags || []).map(t => `<span class="note-item-tag">${t.name}</span>`).join('')}
            </div>
          </div>
        </div>
      `;
    }).join('');

    container.addEventListener('click', (e) => {
      const noteItem = e.target.closest('.note-item');
      if (noteItem) {
        loadNote(Number(noteItem.dataset.id));
        closeSidebar();
      }
    });
  } catch (e) {
    console.error('Failed to load notes:', e);
  }
}

async function renderTags() {
  try {
    const tags = await api('/api/tags');
    const container = $('#tags-list');
    container.innerHTML = `
      <span class="tag-item ${!activeTagFilter ? 'active' : ''}" data-tag-filter="">
        All Notes
      </span>
      ${tags.map(tag => `
        <span class="tag-item ${activeTagFilter == tag.id ? 'active' : ''}" data-tag-filter="${tag.id}">
          ${tag.name}
          <span class="tag-count">(${tag.note_count})</span>
          <span class="tag-delete" data-tag-delete="${tag.id}">×</span>
        </span>
      `).join('')}
    `;

    container.addEventListener('click', async (e) => {
      const tagDelete = e.target.closest('[data-tag-delete]');
      if (tagDelete) {
        e.stopPropagation();
        const tagId = Number(tagDelete.dataset.tagDelete);
        if (!confirm('Delete this tag?')) return;
        try {
          await api(`/api/tags/${tagId}`, { method: 'DELETE' });
          renderTags();
          renderNotesList();
        } catch (err) {
          console.error('Failed to delete tag:', err);
        }
        return;
      }

      const tagFilter = e.target.closest('[data-tag-filter]');
      if (tagFilter) {
        activeTagFilter = tagFilter.dataset.tagFilter || null;
        $$('.tag-item').forEach(el => el.classList.remove('active'));
        $$('.tag-filter').forEach(el => el.classList.remove('active'));
        tagFilter.classList.add('active');
        renderNotesList();
      }
    });
  } catch (e) {
    console.error('Failed to load tags:', e);
  }
}

let sidebarOpen = window.innerWidth > 768;
let sidebarCollapsed = false;

function openSidebar() {
  if (window.innerWidth <= 768) {
    $('#sidebar').classList.add('open');
    $('#sidebar-backdrop').classList.add('show');
  } else {
    $('#sidebar').classList.remove('collapsed');
  }
  sidebarOpen = true;
  sidebarCollapsed = false;
}

function closeSidebar() {
  if (window.innerWidth <= 768) {
    $('#sidebar').classList.remove('open');
    $('#sidebar-backdrop').classList.remove('show');
  } else {
    $('#sidebar').classList.add('collapsed');
  }
  sidebarOpen = false;
  sidebarCollapsed = true;
}

function toggleSidebar() {
  if (sidebarOpen) {
    closeSidebar();
  } else {
    openSidebar();
  }
}

function init() {
  initTheme();
  initEditor();

  $('#theme-toggle').addEventListener('click', toggleTheme);
  $('#new-note').addEventListener('click', createNote);
  $('#delete-note').addEventListener('click', () => deleteNote(currentNoteId));
  $('#sidebar-toggle').addEventListener('click', toggleSidebar);
  $('#sidebar-backdrop').addEventListener('click', closeSidebar);

  let searchTimeout;
  $('#search-input').addEventListener('input', () => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => renderNotesList(), 300);
  });

  $('#tag-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      addTag(e.target.value);
      e.target.value = '';
    }
  });

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      saveNote();
    }
  });

  renderTags();
  renderNotesList();

  if (window.innerWidth <= 768) {
    closeSidebar();
  }
}

init();
