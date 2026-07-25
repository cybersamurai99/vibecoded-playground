const STORAGE_KEY = 'lm_chat_state';

const DEFAULT_SETTINGS = {
  apiUrl: 'http://localhost:1234/v1',
  systemPrompt: 'You are a helpful assistant.',
  selectedModel: '',
  temperature: 0.7,
  maxTokens: 2048
};

const DEFAULT_STATE = {
  settings: { ...DEFAULT_SETTINGS },
  theme: 'auto',
  history: []
};

function loadState() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      return { ...DEFAULT_STATE };
    }
    const parsed = JSON.parse(stored);
    return {
      settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
      theme: parsed.theme || 'auto',
      history: parsed.history || []
    };
  } catch (e) {
    console.error('Failed to load state:', e);
    return { ...DEFAULT_STATE };
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error('Failed to save state:', e);
  }
}

function updateState(updates) {
  const state = loadState();
  const merged = {
    ...state,
    ...updates,
    settings: { ...state.settings, ...(updates.settings || {}) }
  };
  saveState(merged);
  return merged;
}

function clearHistory() {
  const state = loadState();
  state.history = [];
  saveState(state);
}

function getHistory() {
  return loadState().history;
}

function addMessage(role, content) {
  const state = loadState();
  state.history.push({ role, content });
  saveState(state);
}

function estimateTokens(text) {
  return Math.ceil(text.length / 4);
}

function trimHistory(messages, maxTokens = 8000) {
  if (!messages.length) return messages;

  const systemMsg = messages[0];
  let isSystem = false;
  let nonSystem = messages;

  if (systemMsg && systemMsg.role === 'system') {
    isSystem = true;
    nonSystem = messages.slice(1);
  }

  let totalTokens = isSystem ? estimateTokens(systemMsg.content) : 0;
  nonSystem.forEach(m => {
    totalTokens += estimateTokens(m.content);
  });

  if (totalTokens <= maxTokens) return messages;

  while (totalTokens > maxTokens && nonSystem.length > 0) {
    const removed = nonSystem.shift();
    totalTokens -= estimateTokens(removed.content);
  }

  return isSystem ? [systemMsg, ...nonSystem] : nonSystem;
}

window.addEventListener('storage', (e) => {
  if (e.key === STORAGE_KEY) {
    if (typeof window.onStateSync === 'function') {
      window.onStateSync(loadState());
    }
  }
});
