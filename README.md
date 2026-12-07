# Link-up

Link-up is a local-first Progressive Web App (PWA) written in vanilla JavaScript,
being built to help gay men discover nearby profiles and communicate privately.
The browser is the PWA runtime. Bun installs dependencies, runs project tasks,
stages browser assets, and compiles the VPS-deployable application host.

## Prerequisites

- Bun 1.4.5 or newer.
- Node.js 24 LTS for the development-tool CLIs.

## Install dependencies

```bash
bun install --frozen-lockfile
bunx --no-install playwright install chromium
```

## Project commands

| Command | Description |
| --- | --- |
| `bun run unit` | Run Bun unit tests in `test/unit/`. |
| `bun run bdd` | Run Cucumber behavior tests in `test/features/`. |
| `bun run spec` | Validate OpenSpec specifications in `test/openspec/`. |
| `bun run build` | Clean and build the application. |
| `bun run acceptance` | Build and run Playwright browser tests in `test/acceptance/`. |
| `bun run clean` | Remove `dist/`. |

For other OpenSpec CLI commands, use `test/` as the working directory.

## Current implementation status

The current checkout contains public default and Profiles pages,
a web app manifest, service-worker registration, automated tests, and the
full-stack executable build pipeline. Build output is generated in `dist/`.
Authentication is not implemented; all current pages are publicly accessible.
Profiles displays synthetic sample profiles and an illustrative map, with
Map/Grid switching and grid column selection.

The service worker uses bundled Workbox precaching with content revisions.
Startup navigation to `/`, `/default`, and `/default.html` uses the network,
falling back to cached `/` if the request fails. Profiles is
precached and served cache-first; Home is excluded from precaching. See
[Service-Worker Configuration](docs/DESIGN.md#service-worker-configuration).

Profile creation, local persistence, geographic discovery, search, peer
networking, encryption, messaging, and notifications remain unimplemented.
The design keeps authoritative user data and essential logic on-device while
requiring network access for product functionality. The planned interaction-blocking
overlay for sustained network loss is not yet implemented.

## Project documentation

- [Design and architecture](docs/DESIGN.md)
