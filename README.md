# On the Level

Ayuda PH is an IS 201 ethics simulator for Philippine social assistance distribution. The simulator reads `records.json` from this repository.

## Test locally

From this folder, start a static server:

```bash
python -m http.server 5500
```

Open [http://127.0.0.1:5500](http://127.0.0.1:5500).

Serve the folder with a local server. The pages request `records.json` from the site, and that request does not succeed when an HTML file is opened directly from File Explorer.

## Deploy with GitHub Pages

Publish the `main` branch from the repository root:

1. Push `main` to GitHub.
2. Open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Select the `main` branch and the `/ (root)` folder, then save.

The published site is [https://onthelevel.github.io/IS201/](https://onthelevel.github.io/IS201/) when the repository is `onthelevel/IS201`.

To publish an updated model, replace `records.json`, then commit and push that file. GitHub Pages serves the new copy after the next deployment.
