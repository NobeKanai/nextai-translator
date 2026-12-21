# Repository Guidelines

## Project Structure & Module Organization
- `src/browser-extension/` hosts extension surfaces (popup, options, content script, background) and manifest tooling.
- `src/common/` keeps shared components, hooks, stores, engines, and translator logic.
- `src-safari/` holds the Xcode wrapper project for the Safari Web Extension.
- Supporting content sits in `public/` (static assets), `scripts/` (release helper), `docs/` (guides), and `e2e/` (Playwright specs). Build outputs land in `dist/`.

## Build, Test, and Development Commands
Install dependencies with `pnpm install` (package manager is pinned in `package.json`).
- `pnpm dev-chromium` starts the Chromium extension in Vite with HMR; `pnpm dev-firefox` watches the Firefox extension build.
- `pnpm build-browser-extension` typechecks and builds distributable Chromium (`.zip`) and Firefox (`.xpi`) bundles; use `pnpm clean` to reset `dist/`.
- `pnpm test` runs Vitest suites and `pnpm test:e2e` executes Playwright specs in `e2e/`.
- `pnpm lint`, `pnpm lint:fix`, and `pnpm format` keep ESLint and Prettier satisfied across TS/JS/CSS/MD files.

## Coding Style & Naming Conventions
TypeScript + React 18 (with Styletron) is the primary stack. Keep 4-space indentation, single quotes, and trailing commas—Prettier enforces this, so format before pushing. Components stay in `PascalCase`, hooks/utilities in `camelCase`, and constants in `SCREAMING_SNAKE_CASE`. Reuse helpers from `src/common` instead of duplicating logic, and keep staged files lint-clean.

## Testing Guidelines
Unit tests live next to the code (`__tests__/foo.test.ts` or `foo.spec.ts`) and run with Vitest. Mock remote APIs and keep snapshots deterministic. Update Playwright specs in `e2e/*.spec.ts` when UI flows change.

## Commit & Pull Request Guidelines
Follow the lightweight conventional pattern (`fix:`, `feat:`, `chore:`, `refactor:`, `style:`) with concise, imperative summaries and optional scope. Never commit API keys or secrets.
