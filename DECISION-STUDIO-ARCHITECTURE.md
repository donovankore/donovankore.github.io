# Decision Intelligence Studio — Architecture

The Studio is a client-side React/TypeScript application inside the existing Vite portfolio. Its routes are hash-based, so it works on static hosts without server rewrites:

- #/lab — Studio landing page
- #/lab/data — Data Intelligence workspace
- #/lab/finance — Financial Intelligence workspace
- #/lab/scenarios — preserved original portfolio scenario lab

## Processing and state

CSV and XLSX files are read with browser APIs. Dataset contents are never sent by the application to a server, analytics product, or third-party API. Active data and transformation history live in React memory and disappear when the tab reloads or the user clears the workspace. Data state is shared between the Data and Finance workspaces only for the current page session.

The engines are plain TypeScript modules:

- dataEngine.ts parses, infers types, profiles, aggregates, cleans, exports, and computes descriptive statistics.
- sqlEngine.ts implements a deliberately small, read-only SQL subset.
- financialEngine.ts computes baseline economics, scenarios, projections, and sensitivity matrices.

Workspace pages are lazy-loaded. The portfolio home does not download the analytical UI or XLSX reader until the Lab is opened.

## Security and privacy controls

- Accepted formats: CSV and XLSX only.
- Browser guardrails: 10 MB, 100,000 rows, and 250 columns.
- XLSX formulas are never executed; only cached values available in the workbook can be read.
- SQL accepts only SELECT and caps output at 1,000 rows.
- CSV exports prefix values beginning with =, +, -, or @ to reduce formula-injection risk.
- Imported text is rendered through React, not inserted as raw HTML.
- No account, upload endpoint, persistent storage, trackers, or external data API is used.

## Analytical definitions

Numeric variance and standard deviation are sample measures (n − 1). Quartiles use linear interpolation on sorted observations. Missing values include blank, null, n/a, na, and undefined. Potential outliers use the 1.5× IQR rule and are only flagged. Correlations use pairwise complete numeric observations. Regression is ordinary least squares with one predictor and an intercept.

Financial outputs are deterministic consequences of user inputs. They are scenarios, not probabilities, statistically validated forecasts, investment advice, or guarantees.

## Known limitations

- The SQL surface is intentionally not a full SQL database.
- No direct PDF or PNG renderer is bundled. Charts export as SVG; reports export as print-ready HTML that the browser can save as PDF.
- XLS, XLSM, password-protected workbooks, macros, pivots, and workbook recalculation are not supported.
- Very large valid files below the hard limits can still be slow on memory-constrained mobile devices.
- Processing currently runs on the main browser thread. A Web Worker is the next scaling step if larger supported files become a requirement.
