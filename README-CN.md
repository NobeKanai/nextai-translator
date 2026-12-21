# NextAI Translator

<p align="center">
    <a href="README.md">English</a> | 中文
</p>

基于 AI 的浏览器翻译、润色与总结扩展，支持 Chromium、Firefox 和 Safari。

## 特性

- 支持翻译、润色、总结、语法分析、代码解释以及自定义操作
- 支持 55+ 种语言的流式输出
- 支持多种 LLM 服务商（OpenAI、Claude、Gemini、Azure、DeepSeek、Groq、Cerebras、OpenRouter、MiniMax、Moonshot、Cohere、Ollama、LiteLLM 等）
- 简洁经典的界面，支持浅色/深色主题与 RTL 布局
- 支持 WebDAV 加密同步设置（[配置指南](docs/webdav-settings-sync.md)）

## 开发

安装依赖：

```sh
pnpm install
```

开发调试：

```sh
pnpm dev-chromium   # Chromium 扩展（支持 HMR）
pnpm dev-firefox    # Firefox 扩展监听构建
```

构建浏览器扩展发布包（生成 `dist/browser-extension/chromium.zip` 和 `dist/browser-extension/firefox.zip`）：

```sh
pnpm build-browser-extension
```

运行测试与代码检查：

```sh
pnpm test
pnpm lint
```

Safari 扩展工程位于 `src-safari/` 目录。

## 许可证

[AGPL-3.0](LICENSE)
