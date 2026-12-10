# Static deployment

## Local production preview

Run:

    npm install
    npm run check
    npm run preview -- --port 4173

Open http://127.0.0.1:4173/#/lab.

## Build output

npm run build creates the static site in dist/. Deploy the contents of that directory to any static host. The Studio uses hash routing, so no SPA fallback or server-side application is required.

The supported production target is GitHub Pages. GitHub Actions runs `npm run check`, packages `dist/`, and deploys only after successful validation.

The current DuckDB-WASM bundles are larger than Cloudflare's 25 MiB per-static-asset limit, so Cloudflare Pages is not a supported direct-upload target without moving those bundles to separate object storage.

Recommended production headers:

    Content-Security-Policy: default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'
    Referrer-Policy: strict-origin-when-cross-origin
    X-Content-Type-Options: nosniff
    Permissions-Policy: camera=(), microphone=(), geolocation=()

Recommended caching:

    index.html: Cache-Control: no-cache
    assets/*: Cache-Control: public, max-age=31536000, immutable

The generated asset filenames are content-hashed, so long-lived caching is safe for
`assets/*`. The HTML entry point should be revalidated on every visit (or use a very
short TTL); otherwise a browser can temporarily request a removed JavaScript bundle
immediately after a new release and show a blank page.

DuckDB-WASM and the spreadsheet worker are emitted as content-hashed, same-origin
assets. Preserve `worker-src 'self' blob:` and `script-src 'wasm-unsafe-eval'` when
deploying with a strict CSP. The larger WASM files benefit from immutable caching.

The current implementation does not require a backend, database, environment secret, or paid service. Do not add an upload endpoint unless the privacy copy and architecture are revised accordingly.
