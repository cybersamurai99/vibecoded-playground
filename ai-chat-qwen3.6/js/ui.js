function applyTheme(theme) {
  const html = document.documentElement;
  if (theme === 'auto') {
    html.removeAttribute('data-theme');
  } else {
    html.setAttribute('data-theme', theme);
  }
}

function initTheme() {
  const state = loadState();
  applyTheme(state.theme);
}

function renderMessage(role, content, isStreaming = false) {
  const messagesEl = document.getElementById('messages');
  const welcomeScreen = document.getElementById('welcome-screen');

  if (welcomeScreen) {
    welcomeScreen.style.display = 'none';
  }

  const messageEl = document.createElement('div');
  messageEl.className = `message ${role}`;

  const avatar = document.createElement('div');
  avatar.className = 'message-avatar';
  avatar.textContent = role === 'user' ? 'You' : 'AI';

  const bubble = document.createElement('div');
  bubble.className = 'message-bubble';
  bubble.id = `message-${Date.now()}`;

  if (role === 'user') {
    bubble.textContent = content;
  } else {
    bubble.innerHTML = renderMarkdown(content);
  }

  messageEl.appendChild(avatar);
  messageEl.appendChild(bubble);
  messagesEl.appendChild(messageEl);

  scrollToBottom();
  return bubble;
}

function renderMarkdown(text) {
  if (!text) return '';
  const rawHtml = marked.parse(text);
  const cleanHtml = DOMPurify.sanitize(rawHtml);
  return cleanHtml;
}

function updateStreamingMessage(bubbleEl, newText) {
  bubbleEl.innerHTML = renderMarkdown(newText);
  highlightCode();
  scrollToBottom();
}

function highlightCode() {
  document.querySelectorAll('.message-bubble pre code').forEach((block) => {
    if (!block.classList.contains('hljs')) {
      hljs.highlightElement(block);
    }
  });
}

function addCopyButtons() {
  document.querySelectorAll('.message-bubble pre').forEach((pre) => {
    if (pre.querySelector('.copy-code-btn')) return;
    const btn = document.createElement('button');
    btn.className = 'copy-code-btn';
    btn.textContent = 'Copy';
    btn.addEventListener('click', () => {
      const code = pre.querySelector('code');
      if (code) {
        navigator.clipboard.writeText(code.textContent).then(() => {
          btn.textContent = 'Copied!';
          setTimeout(() => { btn.textContent = 'Copy'; }, 2000);
        });
      }
    });
    pre.style.position = 'relative';
    pre.appendChild(btn);
  });
}

function scrollToBottom() {
  const container = document.getElementById('chat-container');
  requestAnimationFrame(() => {
    container.scrollTop = container.scrollHeight;
  });
}

function showToast(message, type = 'info', duration = 4000) {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = 'slideOut 0.3s ease forwards';
    setTimeout(() => {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }, 300);
  }, duration);
}

function setSendButtonState(isStreaming) {
  const sendBtn = document.getElementById('send-btn');
  const sendIcon = sendBtn.querySelector('.send-icon');
  const stopIcon = sendBtn.querySelector('.stop-icon');

  if (isStreaming) {
    sendBtn.classList.add('streaming');
    sendIcon.classList.add('hidden');
    stopIcon.classList.remove('hidden');
    sendBtn.setAttribute('aria-label', 'Stop generation');
  } else {
    sendBtn.classList.remove('streaming');
    sendIcon.classList.remove('hidden');
    stopIcon.classList.add('hidden');
    sendBtn.setAttribute('aria-label', 'Send message');
  }
}

function updateStatusIndicator(connected) {
  const dot = document.getElementById('status-dot');
  const text = document.getElementById('status-text');

  if (connected) {
    dot.classList.add('connected');
    dot.title = 'Connected';
    text.textContent = 'Connected';
  } else {
    dot.classList.remove('connected');
    dot.title = 'Disconnected';
    text.textContent = 'Disconnected';
  }
}

function showCorsBanner() {
  const banner = document.getElementById('cors-banner');
  banner.classList.remove('hidden');
}

function hideCorsBanner() {
  const banner = document.getElementById('cors-banner');
  banner.classList.add('hidden');
}

function openSettingsModal() {
  const modal = document.getElementById('settings-modal');
  modal.classList.remove('hidden');

  const state = loadState();
  document.getElementById('api-url').value = state.settings.apiUrl;
  document.getElementById('system-prompt').value = state.settings.systemPrompt;
  document.getElementById('model-select').value = state.settings.selectedModel;
  document.getElementById('temperature').value = state.settings.temperature;
  document.getElementById('temperature-value').textContent = state.settings.temperature;
  document.getElementById('max-tokens').value = state.settings.maxTokens;
  document.getElementById('max-tokens-value').textContent = state.settings.maxTokens;
  document.getElementById('theme-select').value = state.theme;
}

function closeSettingsModal() {
  const modal = document.getElementById('settings-modal');
  modal.classList.add('hidden');
}

function populateModelDropdown(models) {
  const select = document.getElementById('model-select');
  const current = select.value;
  select.innerHTML = '<option value="">Auto-detect on connect</option>';

  models.forEach(model => {
    const option = document.createElement('option');
    option.value = model.id;
    option.textContent = model.id;
    select.appendChild(option);
  });

  if (models.find(m => m.id === current)) {
    select.value = current;
  }
}

function renderAllMessages(history) {
  const messagesEl = document.getElementById('messages');
  messagesEl.innerHTML = '';

  const welcomeScreen = document.getElementById('welcome-screen');
  if (history.length === 0) {
    welcomeScreen.style.display = 'flex';
    return;
  }
  welcomeScreen.style.display = 'none';

  history.forEach(msg => {
    if (msg.role === 'system') return;
    renderMessage(msg.role, msg.content);
  });

  highlightCode();
  addCopyButtons();
  scrollToBottom();
}
