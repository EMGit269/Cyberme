# CYBERME Mock Server

## Run

1. Copy `.env.example` to `.env`
2. Fill `DEEPSEEK_API_KEY`
3. Start the local server:

Preferred on Windows:

```bat
start-3000.bat
```

Or run on port `3001`:

```bat
start-3001.bat
```

Recommended if you want a dedicated window that stays open:

```bat
run-3001.cmd
```

Manual start:

```bash
node server.js
```

4. Open `http://localhost:3000`

If you use `start-3001.bat`, open `http://localhost:3001`.
If you use `run-3001.cmd`, keep that window open while using the app.

## Environment Variables

- `DEEPSEEK_API_KEY`: required
- `DEEPSEEK_MODEL`: optional, defaults to `deepseek-v4-flash`
- `DEEPSEEK_BASE_URL`: optional, defaults to `https://api.deepseek.com`
- `AMAP_WEB_API_KEY`: optional, used for real route planning; when omitted the app falls back to local mock planning
- `AMAP_JS_API_KEY`: optional, used by the independent map page to render the AMap JS map
- `AMAP_JS_SECURITY_CODE`: optional, used with `AMAP_JS_API_KEY` for AMap JS API security

## Context Files

The chat agent now reads extra context from local files and injects them into the model `system` prompt.

- `data/context/map_browse/<friendId>.json`
  Used for persona map browsing data. Falls back to `data/context/map_browse/default.json`.
- `data/context/persona_traits/<friendId>.md`
  Used for persona traits. Falls back to `data/context/persona_traits/default.md`.
- `data/context/user/long_term_memory.md`
  Used for user long-term memory summary.
- `data/context/user/preferences.json`
  Used for user favorites and preference data.

Example:

- A friend created with ID `12345678` will read:
  - `data/context/map_browse/12345678.json`
  - `data/context/persona_traits/12345678.md`
- If those files do not exist, the default files are used.

## Travel Planner

The app now includes a `游览规划` view for each virtual persona.

- Frontend view switch: `对话` / `游览规划`
- Backend route endpoint:
  - `GET /api/conversations/:id/travel-plan`
  - `POST /api/conversations/:id/travel-plan`
- Route source:
  - If `AMAP_WEB_API_KEY` is configured, the backend will call AMap route planning.
  - If not configured, the backend will generate a local mock route from `map_browse` coordinates.
