# AI Chat Interface - LM Studio Client

## Overview
A high-performance, single-page AI chat interface that communicates with an LM Studio server via OpenAI-compatible API. Built with vanilla HTML5, CSS3, and Modern JavaScript (ES6+). Zero build tools, no NPM, no frameworks.

## Tech Stack
- **Frontend:** Vanilla HTML5, CSS3, JavaScript (ES6+)
- **Libraries:** Marked.js (Markdown), DOMPurify (XSS Protection), Highlight.js (Syntax Highlighting)
- **Deployment:** Static files served via Nginx
- **Containerization:** Docker + Docker Compose

## Features
- ✅ Blue-themed light/dark mode with auto-detection
- ✅ Mobile-responsive design (100dvh height, touch-friendly)
- ✅ Persistent chat history via localStorage
- ✅ Streaming responses with incremental rendering
- ✅ Configurable settings (API URL, model, temperature, max tokens, system prompt)
- ✅ Security-first rendering (XSS protection via DOMPurify)
- ✅ Context window management with token estimation
- ✅ Connection status monitoring
- ✅ Multi-tab synchronization
- ✅ CORS error detection and guidance

## File Structure
```
ai-chat-qwen3.6/
├── Dockerfile          # Nginx-based static file server
├── docker-compose.yml  # Docker Compose configuration
├── index.html          # Main HTML layout
├── css/
│   └── styles.css      # Blue-themed CSS with variables
└── js/
    ├── app.js          # Initialization and event routing
    ├── api.js          # API client with streaming support
    ├── state.js        # localStorage management
    └── ui.js           # UI rendering and theme management
```

## Architecture

### State Management
- **Storage:** localStorage with key `lm_chat_state`
- **Schema:**
  ```json
  {
    "settings": {
      "apiUrl": "http://localhost:1234/v1",
      "systemPrompt": "You are a helpful assistant.",
      "selectedModel": "",
      "temperature": 0.7,
      "maxTokens": 2048
    },
    "theme": "auto",
    "history": [
      { "role": "system" | "user" | "assistant", "content": "string" }
    ]
  }
  ```
- **Lifecycle:** Load → Merge with defaults → Apply to UI → Save on change
- **Sync:** `storage` event listener for multi-tab synchronization

### API Integration
- **Base Endpoint:** User-configurable (default: `http://localhost:1234/v1`)
- **Model Discovery:** `GET {base}/models`
- **Heartbeat:** Background connection check every 30s
- **Chat Request:** `POST {base}/chat/completions` with `stream: true`
- **Streaming:** Buffered parser using `TextDecoderStream` and `ReadableStreamDefaultReader`
- **Abort:** `AbortController` for "Stop" generation

### Security
- **Markdown Pipeline:** Raw text → Marked.js → DOMPurify → Highlight.js → DOM
- **XSS Protection:** All user input and AI responses sanitized
- **CORS Handling:** Detection and user-friendly error messages

### Context Management
- **Token Estimation:** Characters / 4 (heuristic)
- **Trimming:** Removes oldest user/assistant pairs when exceeding limit
- **Warning:** Non-blocking toast notification

## Development

### Prerequisites
- Docker and Docker Compose
- LM Studio running with OpenAI-compatible API enabled

### Running with Docker
```bash
docker-compose up --build
```
The app will be available at `http://localhost:3000`.

### Configuration
- Open settings modal (gear icon in header)
- Set API URL to your LM Studio instance (e.g., `http://host.docker.internal:1234/v1`)
- Select model, adjust temperature and max tokens
- Set system prompt
- Test connection before chatting

## Design System
- **Primary:** `#2563eb`
- **Accent:** `#3b82f6`
- **Theme Support:** Light, Dark, Auto (via `prefers-color-scheme`)
- **CSS Variables:** `--bg`, `--surface`, `--text`, `--primary`, `--border`, `--user-bubble`, `--ai-bubble`

## Keyboard Shortcuts
- `Enter`: Send message
- `Shift + Enter`: New line
- `Ctrl/Cmd + S`: Save settings

## Browser Support
- Modern browsers with ES6+ support
- Chrome, Firefox, Safari, Edge (latest versions)