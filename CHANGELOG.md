# Changelog

All notable changes to this project are documented here. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versioning: [SemVer](https://semver.org/).

## [1.3.0] - 2026-12-01

### Added
- "Fabbrica" at `/fabbrica/`: a two-minute 3D game (Italian), wire the machines to the ERP before the queues fill up. Best score kept in `localStorage` only. three.js r128 vendored in `site/vendor/`, fonts self-hosted, same CSP as the home.
- Entry points on the home: one line in "Work in progress" (IT and EN) and the terminal command `fabbrica` (aliases `gioca`, `play`).
- `/fabbrica/` in `sitemap.xml` and in CI (`frontend-fabbrica`: axe and Lighthouse, no performance budget because WebGL scores about 0.4 on CI runners); the deploy stamps its version too (R-002).

### Fixed
- Saved English preference no longer sets `lang="en"` on the Italian-only pages (privacy, 404).

### Changed
- Cache-busting query bumped to `v=11`.

## [1.2.3] - 2026-12-02

### Fixed
- About section: the degree is stated as such ("laurea magistrale in Ingegneria Informatica" / "MSc in Computer Engineering") instead of the professional title, and the start year is 2017.

## [1.2.2] - 2026-11-27

### Fixed
- `mw.css` re-synced with the MW design system: light-theme `--text-label` is now `#6e6e6e` (5.1:1 on white, was 3.1:1). Dark theme unchanged.

### Changed
- Cache-busting query bumped to `v=10`.

## [1.2.1] - 2026-11-27

CI and repository hygiene, plus two accessibility fixes found by the new axe check.

### Added
- CI on pull requests and pushes (`ci.yml`): pre-commit hooks, gitleaks, Conventional Commits, VERSION/CHANGELOG check on PRs to `prod`, axe and Lighthouse mobile budgets on `index.html`, `privacy.html` and `404.html`. Okapi workflows vendored as `okapi-*.yml` because the repository is public.
- Pre-commit configuration, Dependabot for GitHub Actions, pull request template, gitleaks config.
- Public repository guard: private notes, the bridge and `CoworkOS/` are ignored and refused by a pre-commit hook, also in CI.

### Changed
- GitHub Pages deploy job renamed to `deploy-prod` (behaviour unchanged).
- Cache-busting query bumped to `v=9`.

### Fixed
- Contrast: command line, terminal prompt and photo caption use `--text-dim` instead of `--text-label` (3.1:1 on the light theme, below WCAG AA).
- Language button: its accessible name now starts with the visible text (`EN` / `IT`).

## [1.2.0] - 2026-11-26

Alignment with the MW rules workbook.

### Added
- Environment band (R-001): violet `DEV` on `localhost` and `*.dev.marcoweger.it`, magenta `TEST` on test hosts, nothing in prod. Set by `boot.js` from the host name.
- Version and short commit in the footer (R-002), stamped by the deploy workflow from `VERSION` and the commit SHA.

### Changed
- Portrait in colour instead of black and white, with the "connetti" / "plug in" easter egg (hover, tap or terminal command); shipped on 2026-10-14 without a version bump, recorded here.
- Touch targets of at least 44 px (R-024): header buttons, copy buttons, terminal close button, hit area of the profile and footer links (no visual change for the links).
- Cache-busting query bumped to `v=8`.

## [1.1.0] - 2026-10-13

Code review: no copy or design changes, only quality, accessibility, performance and security.

### Added
- `boot.js` in `<head>`: saved language and theme are applied before the first paint (no more flash of the wrong one). Privacy and 404 now honour the saved theme too.
- Terminal: command history (Up/Down) and Tab completion; `aria-expanded` on the `>_` button, focus goes back to it on close.
- Content Security Policy (`script-src 'self'`, nothing third-party) and referrer policy on index and privacy.
- schema.org `Person` structured data; `lang="en"` on every English block.
- Font preload for the hero, lazy-loaded photo, cross-page view transitions, `text-wrap: pretty`.

### Changed
- Icon-only controls (theme, terminal, close) get labels in the active language.
- "stacca" flash slowed to under 3 flashes per second (WCAG 2.3.1).
- Matrix rain drawn at device pixel ratio (sharp on retina screens).
- Header paints the iOS notch area instead of leaving a gap; footer respects the home-indicator area.
- `~` hint hidden on touch devices; Cmd/Ctrl+` no longer opens the terminal.
- GitHub Actions bumped to the Node 24 majors (checkout v7, configure-pages v6, upload-pages-artifact v5, deploy-pages v5).

### Removed
- Inline `<style>`/`style=""` in privacy and 404 (moved to `styles.css`), unused `.org` rule.

## [1.0.0] - 2026-10-13

### Added
- One-page portfolio, Italian by default with English switch, light/dark theme.
- Hero with rotating "Entro in azienda e ..." line, "Work in progress" section, about, contact with copy-to-clipboard.
- Code-themed motion: name decode, typed shell commands per section, scroll "build" meter. Off with `prefers-reduced-motion`.
- Hidden terminal (`>_` button or `~`): help, whoami, ls, matrix, hal, stacca, 42, fuori-orario, exit and more.
- Self-hosted fonts (no third-party requests, no cookies), privacy page, themed 404, Open Graph image, favicons, robots.txt, sitemap.xml.
- GitHub Pages deploy from the `prod` branch.
