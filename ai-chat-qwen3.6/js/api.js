let currentAbortController = null;
let heartbeatInterval = null;
let isStreaming = false;

async function fetchModels(baseUrl) {
  try {
    const normalized = baseUrl.replace(/\/+$/, '');
    const response = await fetch(`${normalized}/models`, {
      signal: AbortSignal.timeout(5000)
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    return data.data || [];
  } catch (e) {
    if (e.name === 'TypeError' || e.message.includes('fetch')) {
      showCorsBanner();
    }
    throw e;
  }
}

async function testConnection(baseUrl) {
  try {
    const models = await fetchModels(baseUrl);
    return { success: true, count: models.length };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

async function sendMessage(messages, onChunk, onError, onComplete) {
  const state = loadState();
  const baseUrl = state.settings.apiUrl;

  if (currentAbortController) {
    currentAbortController.abort();
  }

  currentAbortController = new AbortController();
  isStreaming = true;
  setSendButtonState(true);

  const trimmed = trimHistory(messages);
  const systemPrompt = state.settings.systemPrompt;

  const payload = {
    model: state.settings.selectedModel || undefined,
    messages: systemPrompt ? [{ role: 'system', content: systemPrompt }, ...trimmed] : trimmed,
    temperature: state.settings.temperature,
    max_tokens: state.settings.maxTokens,
    stream: true,
    thinking: { type: 'disabled' },
    enable_thinking: false,
    reasoning_effort: 'none'
  };

  let fullContent = '';
  let bubbleEl = null;

  try {
    const normalized = baseUrl.replace(/\/+$/, '');
    const response = await fetch(`${normalized}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: currentAbortController.signal
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    bubbleEl = renderMessage('assistant', '', true);

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n\n');

      buffer = lines.pop();

      for (const chunk of lines) {
        if (!chunk.trim()) continue;

        const dataLines = chunk.split('\n').filter(line => line.startsWith('data: '));

        for (const dataLine of dataLines) {
          const jsonStr = dataLine.slice(6).trim();

          if (jsonStr === '[DONE]') {
            continue;
          }

          try {
            const json = JSON.parse(jsonStr);
            const content = json.choices?.[0]?.delta?.content;

            if (content) {
              fullContent += content;
              updateStreamingMessage(bubbleEl, fullContent);
              onChunk && onChunk(content);
            }
          } catch (parseError) {
            continue;
          }
        }
      }
    }

    if (fullContent) {
      addMessage('assistant', fullContent);
      highlightCode();
      addCopyButtons();
    }

    onComplete && onComplete(fullContent);
  } catch (e) {
    if (e.name === 'AbortError') {
      if (fullContent) {
        addMessage('assistant', fullContent);
        highlightCode();
        addCopyButtons();
      }
      showToast('Generation stopped.', 'info');
      onComplete && onComplete(fullContent);
    } else if (e.name === 'TypeError' || e.message.includes('fetch')) {
      showCorsBanner();
      onError && onError('Connection failed. Check CORS settings in LM Studio.');
    } else {
      onError && onError(e.message);
      if (bubbleEl && !fullContent) {
        bubbleEl.innerHTML = `<p style="color: var(--toast-error);">Error: ${DOMPurify.sanitize(e.message)}</p>`;
        const retryBtn = document.createElement('button');
        retryBtn.className = 'retry-btn';
        retryBtn.textContent = 'Retry';
        retryBtn.addEventListener('click', () => {
          bubbleEl.closest('.message').remove();
          const lastUserMsg = getHistory().filter(m => m.role === 'user').pop();
          if (lastUserMsg) {
            handleSendMessage(lastUserMsg.content);
          }
        });
        bubbleEl.appendChild(retryBtn);
      }
    }
  } finally {
    isStreaming = false;
    currentAbortController = null;
    setSendButtonState(false);
  }
}

function stopGeneration() {
  if (currentAbortController) {
    currentAbortController.abort();
  }
}

function startHeartbeat() {
  stopHeartbeat();

  const checkConnection = async () => {
    try {
      const state = loadState();
      await fetchModels(state.settings.apiUrl);
      updateStatusIndicator(true);
    } catch {
      updateStatusIndicator(false);
    }
  };

  checkConnection();
  heartbeatInterval = setInterval(checkConnection, 30000);
}

function stopHeartbeat() {
  if (heartbeatInterval) {
    clearInterval(heartbeatInterval);
    heartbeatInterval = null;
  }
}
