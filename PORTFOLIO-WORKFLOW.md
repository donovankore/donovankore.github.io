# Portfolio synchronization workflow

Run `npm run portfolio:sync` from this project directory. The command inventories public GitHub repositories, compares them with `content/projects.json`, records current commit references and README hashes, caches public READMEs under the ignored `.portfolio-cache/` directory, writes `reports/portfolio-sync-report.json`, and runs the production build.

The command is idempotent and never overwrites curated case-study content. A new public repository appears as a review candidate. A changed repository appears with its registered and current commit references.

## Adding an eligible project

1. Review the README, documentation, source definitions, analytical code, tests, charts and limitations.
2. Exclude profile repositories, infrastructure, private work, experiments and incomplete projects.
3. Add a curated record to `content/projects.json`, including a verified commit SHA and explicit limitations.
4. Add its presentation summary to `src/main.tsx`; reuse the case-study components.
5. Copy only relevant public visual evidence into `public/assets/`, document provenance, and optimize large files.
6. Add genuine resource links and category/search metadata.
7. Run `npm run portfolio:sync`, then Playwright route, interaction, mobile and console checks.
8. Do not publish automatically. Prepare a reviewable build and request deployment approval.

Optional runtime credentials may be supplied through `GH_TOKEN` or `GITHUB_TOKEN`. They are never written to reports, registries, assets or frontend code.
