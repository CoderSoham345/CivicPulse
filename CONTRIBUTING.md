# Contributing to CivicPulse

Thanks for helping improve CivicPulse. We welcome focused bug fixes, accessibility improvements, documentation, and features that make civic reports easier to understand and act on.

## Find and claim an issue

1. Browse [open issues](https://github.com/CoderSoham345/CivicPulse/issues) and choose one that is still available.
2. Read the issue's scope and acceptance criteria. If you want to work on it, comment `/claim` and wait for the maintainer to confirm or assign it before beginning.
3. If you found a bug that has no issue, open one with the bug report template and wait for discussion before starting a larger change.

## Set up locally

You need Node.js and npm.

```bash
git clone https://github.com/<your-github-name>/CivicPulse.git
cd CivicPulse
npm install
npm run dev
```

Vite serves the app at `http://localhost:3000`. The app falls back to free CARTO dark map tiles if `VITE_MAP_API_KEY` is not set. To use MapTiler tiles, create a local `.env` file and add your key:

```dotenv
VITE_MAP_API_KEY=your_maptiler_key
```

Do not commit `.env` or share a private key in an issue or pull request.

## Make and verify a change

1. Create a focused branch from `main`, for example `fix/map-filter-keyboard-focus` or `feat/issue-search`.
2. Keep one issue's change in each pull request.
3. Before opening the pull request, run:

```bash
npm run lint
npm run build
```

For UI changes, include a screenshot or short screen recording that shows the result. If you cannot run a check, say so in the pull request.

## Open a pull request

- Open the pull request from your fork and link the issue with `Closes #<issue-number>`.
- Describe the user-visible change and how you checked it.
- Include screenshots or a recording for visual changes.
- Keep generated files, unrelated formatting, and secrets out of the change.

## Commit messages

Use a short, descriptive message. Conventional prefixes are encouraged:

```text
fix: keep category filters keyboard accessible
feat: add map area search
docs: explain local setup
```

## AI-assisted contributions

AI tools can help, but review every line and verify the behavior yourself. Disclose meaningful AI assistance in the pull request and be ready to explain the change.
