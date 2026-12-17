# Link-up

Link-up is a local-first Progressive Web App (PWA) written in vanilla JavaScript,
being built to help gay men discover nearby profiles and communicate privately.
The browser is the PWA runtime. Bun installs dependencies, runs project tasks,
stages browser assets, and compiles the VPS-deployable application host.

## Prerequisites

- Bun 1.4.5 or newer.
- Node.js 22, 24, or 26+ for Cucumber acceptance tests.

## Install dependencies

```bash
bun install --frozen-lockfile
```

## Project commands

| Command | Description |
| --- | --- |
| `bun run clean` | Remove `dist/`. |
| `bun run build` | Clean `dist/`, build `dist/link-up`, and update the build date in `package.json`. |
| `bun run test` | Run the unit tests with mocked resources. No build is required. |
| `bun run acceptance` | Build, run unit tests, check JavaScript types, then run Cucumber and write `logs/cucumber.html`. |
| `bun run deploy` | Run `acceptance`, then exit with an error because deployment is unimplemented. |

Each command stops at the first failure. The Cucumber scenarios are currently
pending, so `acceptance` exits with a nonzero status.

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
