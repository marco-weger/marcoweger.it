# marcoweger.it

Personal site of Marco Weger, integration engineer and IT consultant. Static HTML/CSS/JS, no build step, published on GitHub Pages at https://marcoweger.it.

**This repository is public.** Never commit private notes (`claude.md`, `CLAUDE.md`, `CLAUDE.local.md`, `memory.md`), the Cowork bridge (`_bridge/`) or anything from `CoworkOS/`: `.gitignore` excludes them and the `no-private-files` pre-commit hook, also run in CI, refuses them.

## Layout

| Path | What |
| --- | --- |
| `site/index.html` | The home (IT + EN in the same file, `lang-it` / `lang-en` classes) |
| `site/home.css`, `site/home.js` | Home layout and the 3D hero (three.js, starts on the first gesture; static hero without WebGL or with reduced motion) |
| `site/su-di-me/` | "Su di me" page |
| `site/vendor/three.min.js` | three.js r128, vendored unchanged (MIT) |
| `site/styles.css` | Layout of the 404 page |
| `site/mw.css` | MW design tokens and components, copy of `MW/Stile grafico/mw.css`. Regenerate from there, never edit colours by hand |
| `site/boot.js` | Runs in `<head>`: restores saved language/theme before first paint, sets `html.anim` when motion is allowed |
| `site/script.js` | Language switch, copy button, method reveal, hidden terminal (home and su-di-me) |
| `site/fonts.css`, `site/fonts/` | Space Grotesk and JetBrains Mono, self-hosted (SIL OFL 1.1) |
| `site/privacy.html`, `site/404.html` | Privacy notice and themed 404 |
| `site/og.png`, `site/favicon*`, `site/apple-touch-icon.png` | Share preview and icons |
| `site/CNAME`, `site/robots.txt`, `site/sitemap.xml` | Domain and indexing |
| `.github/workflows/pages.yml` | Job `deploy-prod`: deploys `site/` to GitHub Pages on push to `prod` |
| `.github/workflows/ci.yml` | pre-commit, gitleaks, Conventional Commits, version check; axe + Lighthouse mobile on PRs to `prod`. `okapi-*.yml` are vendored from Okapi (re-sync by hand) |
| `.pre-commit-config.yaml` | Local hooks, same as CI: `uvx pre-commit install --install-hooks` |

## Branches

- `dev`: day-to-day work.
- `prod`: what is live. Merge `dev` into `prod` to publish.

No `test` branch: preview locally with `python3 -m http.server 4173 -d site`.

## Adding a terminal command

In `site/script.js`, add an entry to the `cmds` object (`'name': function () { print('...'); }`) and list it in `help`. Tab completion picks it up automatically.

## Security

`index.html` and `privacy.html` carry a Content Security Policy in a `<meta>` tag (GitHub Pages cannot set headers): only same-origin scripts, styles, fonts and images. Keep it that way: no inline `<script>` or `style=""` attributes, put code in `boot.js` / `script.js` and rules in `styles.css`. JSON-LD blocks are data, not scripts, and are allowed.

When a CSS/JS file changes, bump the `?v=` query on every page that links it (cache busting).

## DNS (Aruba)

- `marcoweger.it` A records: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
- `www` CNAME: `marco-weger.github.io`
- Mail records (MX, SPF, DKIM) untouched.

## Release

1. Update `VERSION` and `CHANGELOG.md`.
2. Merge into `prod` and tag `vX.Y.Z`.

## Credits

- Stack logos on the home: [Simple Icons](https://simpleicons.org/) (CC0), inlined as SVG; the SQL Server icon comes from simple-icons v9 (removed in later versions); OPC UA, Modbus and Loki are plain text badges, not their logos. The marks belong to their respective owners.
- three.js r128 (MIT), Space Grotesk, JetBrains Mono and Caveat (SIL OFL), all self-hosted.
