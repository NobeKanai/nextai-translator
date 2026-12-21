# NextAI Translator

<p align="center">
    English | <a href="README-CN.md">中文</a>
</p>

Browser extension for AI-powered translation, polishing, and summarization across Chromium, Firefox, and Safari.

## Features

- Translation, polishing, summarization, grammar analysis, code explanation, and custom actions
- Streaming responses across 55+ languages
- Multiple LLM providers (OpenAI, Claude, Gemini, Azure, DeepSeek, Groq, Cerebras, OpenRouter, MiniMax, Moonshot, Cohere, Ollama, LiteLLM, etc.)
- Classic, clean UI with light/dark theme and RTL support
- WebDAV encrypted settings sync ([guide](docs/webdav-settings-sync.md))

## Development

Install dependencies:

```sh
pnpm install
```

Run in development mode:

```sh
pnpm dev-chromium   # Chromium extension with HMR
pnpm dev-firefox    # Firefox extension watch build
```

Build browser extension packages (`dist/browser-extension/chromium.zip` and `dist/browser-extension/firefox.zip`):

```sh
pnpm build-browser-extension
```

Run tests and linting:

```sh
pnpm test
pnpm lint
```

Safari extension project files are located in `src-safari/`.

## License

[AGPL-3.0](LICENSE)
