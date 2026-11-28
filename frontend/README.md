# Frontend

Personal bookshelf built with React, TypeScript, Vite, Tailwind CSS, and TanStack Query. Supports adding, listing, filtering, updating reading status, and deleting books.

## Start

Start the backend in `../backend`:

```bash
uv run fastapi dev src/backend/main.py
```

Then, from this directory:

```bash
npm install
npm run dev
```

Open the URL printed by Vite. The development server proxies `/api/books` to
`http://127.0.0.1:8000/books`. The frontend preserves the backend's order:
reading, want to read, finished; then `updated_at DESC` and `id DESC`.

The screen handles loading, empty results, and request failures with manual retry.
Previously loaded books remain visible during background refreshes.

Production hosting MUST route `/api/*` to the backend with the `/api` prefix
removed. The Vite development proxy is not included in the built static files.

## Checks

```bash
npm test
npm run build
npm run typecheck
npm run lint
npm run lint:css
npm run format:check
```
