document.addEventListener('DOMContentLoaded', () => {
  initApp();
});

function initApp() {
  const state = loadState();
  initTheme();
  renderAllMessages(state.history);

  bindEvents();
  startHeartbeat();
}

function bindEvents() {
  const messageInput = document.getElementById('message-input');
  const sendBtn = document.getElementById('send-btn');
  const settingsBtn = document.getElementById('settings-btn');
  const closeModalBtn = document.getElementById('close-modal');
  const modalBackdrop = document.querySelector('.modal-backdrop');
  const saveSettingsBtn = document.getElementById('save-settings');
  const testConnectionBtn = document.getElementById('test-connection');
  const clearChatBtn = document.getElementById('clear-chat-btn');
  const corsDismissBtn = document.getElementById('cors-dismiss');
  const temperatureSlider = document.getElementById('temperature');
  const maxTokensSlider = document.getElementById('max-tokens');
  const starterPrompts = document.querySelectorAll('.starter-prompt');

  messageInput.addEventListener('input', () => {
    autoResizeTextarea(messageInput);
    sendBtn.disabled = messageInput.value.trim() === '';
  });

  messageInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (messageInput.value.trim()) {
        handleSendMessage(messageInput.value.trim());
      }
    }
  });

  sendBtn.addEventListener('click', () => {
    if (isStreaming) {
      stopGeneration();
    } else if (messageInput.value.trim()) {
      handleSendMessage(messageInput.value.trim());
    }
  });

  settingsBtn.addEventListener('click', openSettingsModal);
  closeModalBtn.addEventListener('click', closeSettingsModal);
  modalBackdrop.addEventListener('click', closeSettingsModal);

  saveSettingsBtn.addEventListener('click', () => {
    const newSettings = {
      apiUrl: document.getElementById('api-url').value.trim() || DEFAULT_SETTINGS.apiUrl,
      systemPrompt: document.getElementById('system-prompt').value.trim(),
      selectedModel: document.getElementById('model-select').value,
      temperature: parseFloat(document.getElementById('temperature').value),
      maxTokens: parseInt(document.getElementById('max-tokens').value, 10)
    };

    const newTheme = document.getElementById('theme-select').value;

    updateState({ settings: newSettings, theme: newTheme });
    applyTheme(newTheme);
    closeSettingsModal();
    showToast('Settings saved!', 'success');
    startHeartbeat();
  });

  testConnectionBtn.addEventListener('click', async () => {
    const apiUrl = document.getElementById('api-url').value.trim();
    if (!apiUrl) {
      showToast('Please enter an API URL.', 'warning');
      return;
    }

    testConnectionBtn.disabled = true;
    testConnectionBtn.textContent = 'Testing...';

    const result = await testConnection(apiUrl);

    testConnectionBtn.disabled = false;
    testConnectionBtn.textContent = 'Test Connection';

    if (result.success) {
      showToast(`Connected! Found ${result.count} model(s).`, 'success');
      try {
        const models = await fetchModels(apiUrl);
        populateModelDropdown(models);
      } catch (e) {
        console.error('Failed to populate models:', e);
      }
    } else {
      showToast(`Connection failed: ${result.error}`, 'error');
    }
  });

  clearChatBtn.addEventListener('click', () => {
    if (confirm('Clear all chat history?')) {
      clearHistory();
      renderAllMessages([]);
      showToast('Chat history cleared.', 'info');
    }
  });

  corsDismissBtn.addEventListener('click', hideCorsBanner);

  temperatureSlider.addEventListener('input', () => {
    document.getElementById('temperature-value').textContent = temperatureSlider.value;
  });

  maxTokensSlider.addEventListener('input', () => {
    document.getElementById('max-tokens-value').textContent = maxTokensSlider.value;
  });

  starterPrompts.forEach(btn => {
    btn.addEventListener('click', () => {
      const prompt = btn.getAttribute('data-prompt');
      messageInput.value = prompt;
      messageInput.dispatchEvent(new Event('input'));
      handleSendMessage(prompt);
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const modal = document.getElementById('settings-modal');
      if (!modal.classList.contains('hidden')) {
        closeSettingsModal();
      }
    }
  });
}

async function handleSendMessage(content) {
  const messageInput = document.getElementById('message-input');

  renderMessage('user', content);
  addMessage('user', content);

  messageInput.value = '';
  messageInput.style.height = 'auto';
  document.getElementById('send-btn').disabled = true;

  const history = getHistory();
  const messages = history.filter(m => m.role !== 'system');

  await sendMessage(
    messages,
    null,
    (error) => {
      showToast(error, 'error');
    },
    () => {
      renderAllMessages(getHistory());
    }
  );
}

function autoResizeTextarea(textarea) {
  textarea.style.height = 'auto';
  textarea.style.height = Math.min(textarea.scrollHeight, 150) + 'px';
}

window.onStateSync = (newState) => {
  applyTheme(newState.theme);
  renderAllMessages(newState.history);
};
