# Donovan Kore — Professional Portfolio

A cinematic editorial portfolio and decision-intelligence platform built with React, TypeScript, GSAP and browser-native analytical tools.

**Live site:** [donovankore.github.io](https://donovankore.github.io/)

## Local development

```bash
npm install
npm run dev
```

The default local URL is printed by Vite, normally `http://127.0.0.1:5173/`.

## Production build

```bash
npm run build
npm run preview
```

The `dist/` directory is a complete static build. Hash-based routing keeps deep project links compatible with GitHub Pages and other static hosts without rewrite rules.

For direct offline opening, double-click `dist/OUVRIR-PORTFOLIO.html`. The normal `dist/index.html` requires a local web server and may otherwise display a blank page.

## Deployment

GitHub Actions validates every pull request and every update to `main` with the complete automated test and production-build suite. A successful update to `main` is then deployed to GitHub Pages. Failed validation never reaches production.

The production build is a static application. Dataset contents used in the Decision Intelligence Studio remain inside the active browser session and are not sent to this repository or to a portfolio backend.

## Adding future work

Run `npm run portfolio:sync`, then follow [PORTFOLIO-WORKFLOW.md](./PORTFOLIO-WORKFLOW.md). Verified long-form content lives in `content/projects.json`; presentation components remain in `src/main.tsx`. The command produces `reports/portfolio-sync-report.json` and a production build without overwriting curated content.

Research entries use `content/research.json`. The schema supports genuine papers, versions, datasets, software and downloadable documents while leaving nonexistent fields absent.

## Current content boundary

Nine public professional projects are represented. Profile infrastructure and private repositories are excluded from public discovery. KOVA is labeled active development; Supply Chain and FP&A are labeled synthetic; exploratory Amazon findings are not presented as causal; the BRVM negative validation result remains visible.
