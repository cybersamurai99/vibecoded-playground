# Agent Instructions

## Browser Automation & Testing
Use the Playwright MCP server for browser interaction, UI testing, screenshot capture, selector validation, and bug reproduction.
- Prefer Playwright MCP over manual code analysis.
- Inspect pages and validate selectors before generating test code.
- Capture screenshots when investigating UI issues.
- Test UI input (typing, search) and mouse actions (clicking buttons).

## Local HTML Inspection
Do not open local files directly from the filesystem.
1. Serve files locally via Python: `python3 -m http.server 8000`
2. Open page via Playwright MCP → Validate/test → Stop HTTP server → Resume tasks.

## Development Rules
- Run tests before submitting changes.
- Use TypeScript strict mode.
- Follow existing linting rules.