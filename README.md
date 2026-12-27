# Study Engine

Study Engine is a free, shareable web app for passing IT certification exams, built once and filled with swappable exam packs. CKA ships first; Avi, VCF and the rest of the Golden Kubestronaut path follow as new packs, not new apps.

See [docs/SPEC.md](docs/SPEC.md) for the build plan.

## Development

Requires Node.js 22 or newer.

```bash
npm install
npm run dev      # compile packs, then start the web app
npm run build    # compile packs, then build the static app
npm test
npm run lint
```

Exam content lives in `packs/<id>/`. `tools/packc` checks it against `packs/schema` and writes `apps/web/public/packs/<id>.json` plus `index.json`. Those JSON files are build output.

## Cloudflare Pages

The app is fully static. In Cloudflare Pages, connect this repository and use:

- Build command: `npm run build`
- Output directory: `apps/web/dist`
- Environment variable: `NODE_VERSION=22`

`apps/web/public/_redirects` sends every path to `index.html` so client-side routes work on refresh.
