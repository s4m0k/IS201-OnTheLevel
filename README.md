# On the Level

Ayuda PH (AyudaSim PH) is an IS 201 ethics simulator for Philippine social assistance distribution.

## How records load

The site requests fresh model records from `/api/v1/is201/data` on `https://onthelevel.brtly.ph` (or `https://is201-api.brtly.ph/api/v1/is201/data` from other hosts) and caches the last valid model in `localStorage`. If both the API and `localStorage` are unavailable (for example when offline or if the proxy server is down), the site falls back to the bundled snapshot at `data/records-snapshot.json`.

## Test locally

From this folder, start a static server:

```bash
python -m http.server 5500
```

Open [http://127.0.0.1:5500](http://127.0.0.1:5500).

Serve the folder with a local server. Opening HTML files directly from File Explorer blocks loading `data/records-snapshot.json`.

### Run tests and record checks (requires Node.js)

```bash
node --test tests/*.cjs
node scripts/check-records.mjs data/records-snapshot.json
```

To check the live API directly:

```bash
node scripts/check-records.mjs
```

## Deploy with GitHub Pages

Publish the `main` branch from the repository root:

1. Push `main` to the public GitHub repository.
2. Open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Select the `main` branch and the `/ (root)` folder, then save.

Published address:
- `https://onthelevel.github.io/IS201/`

Before submission, refresh `data/records-snapshot.json` from the live API so the bundled fallback matches the final modeler records:

```bash
curl -s https://is201-api.brtly.ph/api/v1/is201/data -o data/records-snapshot.json
```
