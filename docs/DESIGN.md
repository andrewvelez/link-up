# Link-up Design

Updated: December 3, 2026

## 1. Overview

Link-up is a local-first, mobile-first Progressive Web App (PWA) that helps people discover nearby profiles and message them privately, primarily in the gay dating space. It runs in any modern browser, on desktop or mobile, and installs where supported.

**Principles**

- **Local authority.** Business logic runs on the device. The device holds the definitive copy of user-owned data, encrypted.
- **Privacy by default.** Private data stays private unless its owner permits sharing.
- **Free communication.** Messaging costs users nothing always, in the spirit of the [Zen of Reticulum](https://reticulum.network/zenofreticulum.html).
- **$0 launch cost.** Any later costs must be small enough for limited ad revenue to cover. Ad delivery is deferred. Servers for distribution, connections, relays, and permitted backup are acceptable if they preserve local authority.
- **Network required.** All features need network access, including local search. Cached assets let the interface load during an outage, but the app does not work offline. See Connectivity (section 7).

**Goal.** Eventually match the functionality of Sniffies. Version 1 covers geographic discovery, searchable profiles, and basic private messaging.

## 2. Scope and Status

This document owns design and architecture. Related documents:

- README describes the implemented baseline.
- ROADMAP.md owns story acceptance, dependencies, gates, and estimates. It is an early draft; a story's presence is not an implementation commitment.
- Speed Sprint selects the beta stories.
- `docs/archived/` holds historical material.

### Delivery targets (proposed)

| Target | Scope | Stories |
| --- | --- | --- |
| **Beta** (text-search demo) | Encrypted owner-profile editing and unlock; local name/bio search over synthetic summaries; accessible results page. No photos, geolocation, H3, peer networking, snapshots, messaging, or notifications. | E1-S1, E1-S2, E2-S1, E5-S6, E9-S4, E12-S1, E13-S5 |
| **Version 1** | Everything in the roadmap through E13-S4, after full acceptance and release-readiness checks. | E1–E13 |
| **MVP** | Undecided. | — |

The beta ends at E13-S5. There is no separate two-device prototype (E13-S1 is retired). Story IDs are stable; execution follows the roadmap's beta-first order.

### Current implementation

Implemented:

- Public Default and Profiles pages, with a disabled login component.
- Synthetic sample profiles, an illustrative map, Map/Grid switching, and grid column selection.
- Shared initialization that registers the service worker and enables the share button where supported.
- A Workbox-precached build that produces the Bun executable `dist/link-up`.

Not implemented: authentication, profile editing, persistence, encryption, location processing, search, networking, messaging, notifications, and the offline overlay.

The H3 and Dexie packages are installed but unused. granthdb, Orama, and Converse are neither installed nor integrated.

The SHELL-001 spec covers only default-page loading and login visibility.

## 3. Profiles and Data

Users create and edit profiles stored on their device, choose what to share, and view profiles shared with them. The initial profile is a display name and bio; further fields are undecided. E2-S2 adds one encrypted photo, kept separate from any version approved for discovery. Photos do not gate text search or publication.

### Publication

New profiles are excluded from search. Explicit opt-in publishes a permitted summary to intended recipients; it does not grant access to details.

- E2-S3 versions outgoing updates and distinguishes local saves from publication awaiting delivery.
- E2-S4 stops publication and issues withdrawals that older updates cannot reverse.

### Data levels

| Level | Contents | Source |
| --- | --- | --- |
| Discovery | Minimal data to find relevant users, possibly only a network identifier in a geographic index | Geographic index |
| Summary | Permitted properties needed to display and filter results | Regional search system |
| Detail | Full profile | Owner's node, with explicit permission (E9-S2) |

Rules:

- Replicate discovery and summary data only within the geographic scope each node needs.
- Keep details out of distributed indexes.
- Show "unavailable" when the owner cannot be reached. Richer behavior is open.
- Store media separately and reference it from the profile. Enforce sharing permission separately from ownership.
- Put only data intended for a recipient into a distributed document or index. Omitting a field from a search index does not stop its replication as part of a stored document.
- Treat shared indexes as sensitive and control access to them.
- Recipients may search authorized data decrypted in memory. Withdrawal cannot erase copies they retained.

E7 delivers summaries to a configured regional builder, orders lifecycle events, converges after movement or reconnect, scopes replication, releases caches, and propagates permitted backup and deletion. Remote copies follow the same lifecycle rules and are never authoritative. Protocols, acknowledgements, retention, conflict resolution, and backup coverage are undefined.

### Beta record shape

A persisted profile text record holds a stable ID, display name, bio, ownership, and revision. Encrypted owner records stay separate from synthetic demo summaries.

## 4. Locality

Location must stay useful for discovery while revealing only the precision the user permits.

- **Initial mode:** city-level disclosure.
- **Later mode:** explicit precise disclosure, possibly within a few meters (a few yards) (E3-S5).
- **Rule:** no shared representation reveals more than the chosen mode allows.

Location processing is later Version 1 work.

### Cost constraint

Geographic infrastructure must cost $0 to use. Commercial free tiers fail this test, because location usage grows with app activity. Essential paths use device coordinates, local computation, and downloaded reference data. Public government APIs are optional fallbacks only.

Commercial providers with free quotas are excluded because exceeding a quota creates a billing dependency. The public OpenStreetMap Nominatim service is excluded as a production dependency because of its rate limit, autocomplete and caching restrictions, and revocable access. The standard OSM tile service is best-effort and unsuitable for bulk or offline use. Check any provider's current terms before integrating.

Local reference data removes mandatory geographic API calls. It does not lift the network-required policy.

### Geocells

A **geocell** is the smallest discovery region with enough visible active users to feel immediately local without becoming noisy. It approximates the first page of a nearby grid. Geocells serve rendezvous, discovery, caching, routing hints, abuse detection, and network organization.

```text
coordinate → base geocell → effective geocell → neighborhood → city → metro
```

The base geocell is the spatial index. The effective geocell adapts to user density: a few blocks in a dense city, miles in a rural area. Discovery broadens from the current geocell to adjacent geocells, then neighborhood, city, and metro.

Labels such as "in your area," "nearby," "same neighborhood," and "across town" replace exact distances such as "437 feet away." City-level mode must not reveal a smaller area through membership, labels, or result ordering.

### Responsibilities

The client does as much location work as possible: it reads device coordinates, converts them to a geocell, and joins the discovery space. Exact coordinates stay private.

Servers may assist with rendezvous, validation, abuse controls, rate limits, and fallback delivery. They do not need exact coordinates.

In city-level mode, private coordinates and fine H3 membership must not leak through shared records, routing identifiers, indexes, or map rendering. Broader H3 parents alone do not guarantee city-level privacy, because grid cells and administrative boundaries differ.

### Components

Only h3-js is installed. The rest are proposals.

| Need | Component |
| --- | --- |
| Device coordinates | Browser `navigator.geolocation` |
| Hierarchical grid | [h3-js](https://h3geo.org/docs/) |
| Distance and geometry | [Turf.js](https://turfjs.org/) |
| U.S. boundaries | [Census TIGER/Line](https://www.census.gov/geographies/mapping-files/time-series/geo/tiger-line-file.html) |
| Place names | [Census Gazetteer](https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.html) and [USGS GNIS](https://www.usgs.gov/us-board-on-geographic-names/download-gnis-data) |
| Optional lookup fallback | [Census Geocoder](https://geocoding.geo.census.gov/geocoder/Geocoding_Services_API.html) |
| Optional boundary fallback | [TIGERweb REST](https://tigerweb.geo.census.gov/tigerwebmain/TIGERweb_restmapservice.html) |
| Optional map rendering | [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/) or [Leaflet](https://leafletjs.com/) (neither supplies tiles) |

Locality resolution and search must work without the optional services. When resolution is uncertain, show "unavailable" rather than publish a finer position (E3-S2). Choosing a map library does not settle tile supply, which is a separate decision.

### H3 indexing

Index users at a fine resolution and broaden through parent cells. Disclosure precision is a separate policy. Neighborhood, city, and metro are not interchangeable with H3 parents; Census boundaries supply human-readable labels.

Approximate average cell areas, for sizing only (no resolution is chosen):

| H3 resolution | Average area |
| --: | --: |
| 6 | 36.1 km² (≈13.9 mi²) |
| 7 | 5.16 km² (≈1.99 mi²) |
| 8 | 0.74 km² (≈0.29 mi²) |
| 9 | 0.105 km² (≈0.0405 mi²) |

### Live location records

Each active user has an ephemeral private record:

| Field | Purpose |
| --- | --- |
| `userId` | Owner of the record |
| `latitude`, `longitude` | Position for calculations, subject to privacy policy |
| `cell` | Indexed H3 cell |
| `updatedAt` | Freshness and expiry |

This is a computation record, not a shared schema. Encrypt persisted coordinates. Derive a separate discovery record from the chosen disclosure mode. Distance calculations use only the precision a candidate permits the viewer to see.

**Search sequence**

1. Receive a position update.
2. Convert it to an H3 cell.
3. Compare with the indexed record and apply the update rules below.
4. Update the record if needed. Moving a user changes index membership; it does not rebuild reference data.
5. Query the current and neighboring cells, broadening as needed.
6. Compute exact or approximate distances with Turf or a great-circle formula.
7. Filter and order results.

**Update rules**

- Ignore movement consistent with GPS jitter.
- Update after crossing an H3 boundary or moving a minimum distance.
- Refresh periodically so unchanged positions do not go stale.
- Raise the movement threshold at driving speed.
- Expire records not refreshed within the accepted window.

The search origin may change more often than the locality label, which needs recomputing only when the relevant area changes.

### Reference data and caching

Reference data changes slowly. Ship it statically; if too large, segment it by locality and cache on demand.

1. A separate maintenance process downloads Census boundary and Gazetteer files, plus GNIS names. The current build does not do this.
2. Convert the data to a compact spatial index, possibly partitioned by state or region.
3. Resolve coordinates against the local index.
4. Cache `H3 cell → locality` mappings. Users in one cell usually share a label, but the source proposal sets no universal one-label-per-cell rule.
5. Call the Census Geocoder only for missing or ambiguous cases.

Locality resolution is then an occasional cache fill, not a request per GPS update.

### Locality flow

See the locality diagram. After browser geolocation converts coordinates to an H3 cell, the flow branches:

- **Nearby users:** query users in nearby cells, then calculate distances.
- **Locality label:** check the cache. On a hit, return the label. On a miss, look up local Census data and return the result.

The diagram omits the cache write after a miss, the filtering and ordering steps, and the optional fallbacks.

## 5. Search

Search runs on data already on the device. Geographic routing narrows the dataset to relevant regions; local text, structured, and geographic queries then select results.

### Concepts

A **document** holds the fields supplied to the engine. An **inverted index** maps terms to the IDs of matching documents. For example:

```json
// documents
[{ "id": 1, "text": "red bicycle" },
 { "id": 2, "text": "blue bicycle" },
 { "id": 3, "text": "red car" }]

// index
{ "red": [1, 3], "blue": [2], "bicycle": [1, 2], "car": [3] }
```

"red bicycle" matches the ID in both lists: 1. Real engines use compact formats and may store positions or frequencies. A searchable field need not be retrievable.

### Storage boundaries

granthdb holds encrypted owner records. Orama's index is derived and rebuildable from stored summaries. Persisted owner-derived summaries and search artifacts are encrypted; authorized queries may use decrypted data in memory.

For later regional discovery, Orama may retain permitted shared summaries and snapshots without a duplicate database, unless a specific storage need arises. Keeping documents in memory does not survive a reload, and persisting an engine does not provide distribution or backup.

### Beta text search (E5-S6)

Use Orama to match synthetic display names and bios from the persisted store. The story defines:

- Matching rules and empty-query behavior.
- Stable result ordering.
- Insert, update, and delete handling.
- Index reopen or rebuild from stored summaries after reload.

Private owner records are excluded unless a local-only demo dataset includes them. The story resolves any failed validation. H3 and shared-index validation do not block it.

The results page needs labeled controls, keyboard-accessible navigation to profile editing, and loading, empty, and failure states. Results must identify demo data and imply no real presence or location. The beta needs no map data or tiles.

### Geographic queries (E5-S1 to E5-S5)

- **E5-S1:** radius filtering and nearest-first ordering by disclosed distance. These are separate capabilities; a text index provides neither. Distance must respect the disclosure policy, so fine cell centers cannot expose an unpermitted position.
- **E5-S2:** include neighboring cells near boundaries; deduplicate by profile identity and accepted version. Distinguish missing coverage from an empty result.
- **E5-S3:** agreed structured filters.
- **E5-S4:** density-adaptive discovery and supported locality definitions.
- **E5-S5:** freshness. Search a usable local index while updates and missing regions load in the background. Show coverage and freshness. Failed refreshes keep usable data; expired and withdrawn profiles stay excluded.

Prefetching neighboring regions is a possible optimization. Background refresh obeys the connectivity policy.

### Engine choice: Orama

Orama is the preferred candidate, not an installed dependency. An October 30 documentation and source review found:

- Browser execution, retained documents, full-text search, typed fields, structured filters, and geographic search.
- An Apache-2.0 license, with no need for the hosted Orama service.
- Save/load support for documents, indexes, internal IDs, sorting, pinning, and language. This is a foundation for regional snapshots, but compatibility and persistence need validation.

Three capabilities are distinct:

1. Loading a complete prebuilt index.
2. Updating local documents and rebuilding affected entries.
3. Applying transferred index changes without re-indexing.

Save/load was checked in source, not in an application. Efficient index deltas, nearest-first ordering, snapshot load cost, memory use, and phone performance are unverified. Orama provides no P2P distribution, replication, or owner-node retrieval. Sources: [repository](https://github.com/oramasearch/orama), [serialization code](https://github.com/oramasearch/orama/blob/main/packages/orama/src/methods/serialization.ts).

### Alternatives considered

The October review predates the shared-index requirement. It is not a final selection, exhaustive inventory, or benchmark. MiniSearch with a geographic index was the main alternative.

| Candidate | Assessment | Concern |
| --- | --- | --- |
| Orama | Integrated browser engine with typed filters, text search, and geographic radius/polygon filtering | Distance ordering is separate from filtering; incremental shared-index delivery unverified |
| MiniSearch + KDBush/geokdbush | Text search plus a nearest-neighbor index | Two indexes to integrate and distribute; KDBush is static |
| FlexSearch + geographic index | Document store, workers, IndexedDB adapters | Geographic component and index updates unvalidated |
| search-index + geographic index | Persistent search with raw documents | No verified geographic search or index-delta distribution |
| Typesense, Meilisearch | Server engines with geographic support | Not embedded in the browser; do not implement geographic P2P placement |
| Solr/Lucene, Elasticsearch, OpenSearch | Mature server engines | Server-cluster model differs from browser peers |
| Bleve | Embedded text and geographic library | Go, not browser JavaScript |
| SQLite WASM + FTS5 + R-tree | Possible browser storage and search | Extra geographic and shared-index work |
| Fuse.js, uFuzzy, fuzzysort | Text matching | Not geographic document engines |
| Pagefind, Lunr | Static-index search | Poor fit for changing profiles |

An optional optimization indexes distinct cell centers once, with a separate cell-to-profile mapping. It is a proposal, not a decision.

## 6. Regional Distribution

Building an index and searching it are separate jobs:

1. A regional builder constructs and maintains an index of current, permitted summaries.
2. Peers distribute compatible snapshots.
3. Phones load snapshots and search locally.
4. Updates arrive while the current index stays searchable.

Shared snapshots spare each phone from repeating the indexing work, but loading still costs bandwidth, memory, and processing. E5-S1 sets transfer and phone-resource budgets, to be verified before distributed-index work.

### Regions and routing

Each node holds only the geographic scope and permitted data it needs. H3 groups summaries into regional datasets; a San Francisco search need not load Atlanta. A region may span many cells, and the serving device's location need not define its coverage.

Routing options:

- A locality-aware distributed hash table (DHT).
- An ordinary DHT mapping `regional H3 cell → peers serving that region`.

Kademlia keys are hashed, so H3 identifiers as keys are not geographically local. Server-cluster routing differs from routing among browser peers. No routing design is chosen.

October examples included snapshots covering Atlanta and communities within 25 miles, or San Francisco within 15 miles. These are illustrations, not chosen boundaries. Region size must fit profile counts, transfer size, phone resources, and the minimum-scope rule.

Boundary searches may need neighboring regions; deduplicate overlaps by profile ID and accepted version. Smaller H3 segments might reduce transfer and overlap, but merging is unverified. H3 parent relationships are exact in the hierarchy; geographic containment across resolutions is approximate. Administrative boundaries are separate.

- **E7-S4:** regional routing and replication, after the configured-region path works.
- **E7-S5:** follow movement; release unneeded subscriptions and caches under retention rules, preserving owner data and usable searches.

### Snapshot lifecycle

| Stage | Responsibility | Story |
| --- | --- | --- |
| Initial build | A fixed builder creates a full snapshot with coverage, compatibility, and update position | E8-S1 |
| Client load | Validate and retain a working copy; reject unusable ones; measure phone costs | E8-S2 |
| Initial refresh | Validate full replacement snapshots before activation; keep usable state on failure; exclude expired data | E8-S3 |
| Version 1 updates | Choose an update strategy within measured budgets, with failure recovery | E8-S4 |
| Builder qualification | Verify authorized builders and artifacts within resource limits | E8-S5 |
| Failure and handoff | Resume from compatible saved state without full rebuild | E8-S6 |

Earlier proposals planned a full build followed by incremental deltas that avoid re-indexing on every phone. That optimization needs validation. E8-S3 starts with full replacement snapshots, and E8-S4 picks the Version 1 strategy from evidence.

Index format and rules must stay compatible across software versions, and a compatible release need not force a rebuild. A successor builder loads a compatible index and continues from its recorded update position. Clients keep a usable index when refreshes, builders, or versions fail, subject to expiry, withdrawal, and connectivity rules.

### Builders

Builder candidates should have sustained uptime, stable connectivity, spare CPU and memory, external power, unmetered networking, regional data access, and successful builds. Other peers may serve downloads independently. The proposal calls for one active builder with standbys; a pool of ten is an illustration. Rotation is unnecessary while a reliable node serves well, and small ranking changes should not force a handoff.

Election, qualification, verification, failover, and handoff are unresolved. The roadmap begins with one fixed builder. A secure connection does not prove a snapshot holds correct, authorized data. Builder and standby coverage must fit the minimum-scope rule and the budget.

## 7. Connectivity

```text
Online → sustained loss → blocking offline overlay → connectivity restored → overlay removed
```

The app needs network access for all functionality. "Local-first" refers to data authority and execution, not offline use.

The planned overlay shades the current page, blocks interaction, and states "The app is offline." The page stays in place beneath it. Brief interruptions (a ten-second drop, for example) should not trigger it. It disappears when connectivity returns. The policy applies at startup and after connection loss. E12-S1 defines timing and criteria; ten seconds is an example, not a threshold. An unreachable profile owner is a separate condition. The overlay is unimplemented.

## 8. Networking

No peer transport or P2P database is chosen. The assessments below are from October 30 documentation and source review, not integration tests. Revalidate capabilities, licenses, and browser limits in the story that needs them.

**Transport.** JavaScript libp2p leads. It offers peer identities, secure connections, discovery, publish/subscribe, and browser WebRTC. Direct WebRTC is an alternative if the chosen database already handles replication and connections. Signaling and relays need a deployment and cost plan.

Iroh's browser build relays all connections, raising relay dependence. Pear requires an installed runtime, which violates the browser-only requirement.

**Replication candidates**

| Candidate | Strengths | Open questions |
| --- | --- | --- |
| Peerbit (first to investigate) | libp2p base; browser WebRTC; searchable distributed documents; sharding and replication ranges | Mapping replication to geography; browser resource use; distributing Orama artifacts without redundant indexing |
| RxDB | Local structured queries; WebRTC and backend replication | Geographic scoping through the P2P plugin; paid features; overlap with Orama |
| OrbitDB | Browser and Node; eventual consistency; libp2p sync | Geographic partitioning; efficient search; document queries iterate records |

With Orama handling search, built-in search matters less.

Notes:

- Peerbit's query authorization does not by itself ensure confidentiality against replication or direct block access.
- RxDB's partial-sync documentation describes scoped *server* replication. Document-level geographic scoping through its WebRTC plugin is unverified, and a shared topic selects peers, not a subset of their documents.
- RxDB's free tier caps open collections at 13 and reserves full-text search and WebCrypto encryption for paid plans. Check limits during implementation.

Sources: [libp2p](https://docs.libp2p.io/guides/webrtc-browser-connectivity/), [Peerbit](https://github.com/dao-xyz/peerbit), [Peerbit documents](https://github.com/dao-xyz/peerbit/tree/master/packages/programs/data/document/document), [RxDB WebRTC](https://rxdb.info/replication-webrtc.html), [RxDB partial sync](https://rxdb.info/partial-sync.html), [RxDB licensing](https://rxdb.info/premium/), [OrbitDB](https://github.com/orbitdb/orbitdb), [Iroh](https://docs.iroh.computer/languages/wasm-browser).

### Connection layer

The layer must support automatic connection, signaling and NAT traversal, relays when direct links fail, bounded reconnects, and automatic regional entry. E6 starts with configured, authenticated peers and grows to automatic regional discovery. Secure public hosting is part of that work; the loopback-only Bun host provides neither public hosting nor TLS.

Direct versus relay-only connection is a privacy and cost choice, because direct links expose peer IP addresses. Network identities bind to authenticated local accounts, and requests need authorization before data exchange. Measure infrastructure limits against the launch budget.

### Backup

A persistent server peer may retain permitted replicated data. Backup is not a master copy and not a beta prerequisite. E7-S6 covers permitted server backup, recovery, removals, and reconnect convergence; coverage, retention, implementation, and cost are open. Remote backup cannot replace encrypted owner data or recover data it never held.

## 9. Messaging

Users exchange private one-to-one text and keep encrypted history locally. [Converse](https://conversejs.org/docs/) over XMPP is the planned browser library. It is neither installed nor integrated. E10-S1 and E10-S4 must resolve:

- Its relationship to the peer layer.
- XMPP server and connection configuration.
- Account-bound messaging identity.
- End-to-end encryption. Transport encryption alone does not make content private.
- Persistence in granthdb.

Version 1 offers basic messaging with eventual consistency.

- **E10-S2:** the sender's device retains undelivered messages, encrypted, and retries after reconnect or reload without duplicate entries. The conversation view shows local history, send and retry controls, and delivery status.
- **E10-S4:** decide whether intermediary storage is needed and set retention.
- **E10-S5:** verify history identity and ordering under delayed, repeated, or reordered delivery.
- **E10-S6:** permission handling and platform notifications while the browser or PWA can receive them, honoring blocking and private-content preferences. Handle denied permission and unsupported platforms clearly. Closed-app push is unresolved or deferred.

Library capabilities do not widen the Version 1 scope. Richer messaging waits for version 2.

## 10. Accounts, Blocking, and Abuse Controls

**Access.** The shell and synthetic beta browsing are public. A local demo-account unlock suffices for beta encrypted owner records. E1-S6 defines account creation, sign-in and sign-out, local unlock, and binding identity to encryption keys and later peer and messaging identities. The disabled email/password mockup sets no authentication or recovery design. Public demo access grants no access to private features.

Anonymous publication, private owner-detail access, and messaging are excluded. E1-S6 must decide, before E9-S1, whether unauthenticated users may read real opted-in summaries.

**Blocking (E11-S1).** A local, account-scoped block list applies across discovery, profile access, and messaging. Clients filter results, so regional snapshots need not vary per viewer. That is a display mechanism; it does not stop a blocked recipient from holding a summary distributed earlier. Owner-detail and message authorization are separate checks, and blocking cannot erase retained copies.

**Abuse controls**

- **E11-S2:** validate untrusted input at feature boundaries, and validate each transport before accepting traffic.
- **E11-S3:** actionable reporting, consent over shared evidence, moderation responsibilities, report progress, and evidence retention.
- **E11-S4:** verify authorization and resource limits across the whole network.

## 11. Excluded and Deferred Features

| Feature | Status |
| --- | --- |
| Anonymous publication, private owner-detail access, anonymous messaging | Excluded |
| Read receipts, typing indicators | Excluded |
| Remote-region browsing, travel mode | Deferred |
| Advanced delivery, background notifications, attachments, structured sharing | Not committed for launch |
| Groups, events, group messaging | Deferred |
| Regional public posts | Deferred |
| Shared place listings, check-ins, activity counts | Deferred |
| Live audio and video | Deferred |
| Device linking, identity recovery | Deferred |
| Ad delivery and measurement | Deferred |

## 12. Architecture

### Local authority

Link-up is strictly local-first. Business logic runs locally, and the user controls authoritative data. User-owned data, including profiles and images, has its definitive copy encrypted on the device. It may be replicated elsewhere for sharing or search without displacing that copy. Other application data is also stored locally first and synchronized with a backend unless shipped as static data.

### Runtime

Link-up runs in supported browsers and as an installed PWA, within the browser security model, and must account for platform differences.

Peer-to-peer exchange is preferred where practical. Remote services may provide signaling, relays, discovery, synchronization, and notification delivery. They may replicate data but never become its authoritative home.

Bun provides build tooling and the executable host. The host embeds the completed PWA assets and serves them over HTTP.

### Code organization

- The browser application owns the interface, local state, and essential logic, in plain JavaScript, HTML, and standard browser and PWA APIs. Open Props tokens and application-owned CSS style it.
- **Language:** JavaScript only, without TypeScript, including JSDoc annotations.
- **Separation:** keep markup, styles, and scripts apart. Feature logic, persistence, networking, and page behavior live in separate modules, initialized through the shared entry point.
- **Components:** web components encapsulate reusable elements such as the login form. Each lives in one folder under `src/components/` with its script, HTML, and CSS. Components use the regular DOM; htmx loads their markup, and Shadow DOM is not used.
- **Server:** serves application assets and may provide supporting network capabilities. It uses Bun's native HTTP APIs. Evaluate any server framework independently of browser libraries; adding middleware does not move logic or authoritative data off the device.

| Responsibility | Browser | Server |
| --- | --- | --- |
| Routing | Page navigation, client-side routes | Match HTTP requests to page, asset, or API handlers |
| Requests | Make requests, process results, intercept in the service worker | Receive requests, return responses |
| Shared processing | Initialization, browser events, service-worker hooks | Middleware: authentication, validation, logging |
| UI and data | Render the interface, manage local state, keep authoritative data | Serve assets, provide supporting network capabilities |

### Local storage

Local data uses [granthdb](https://granthlabs.github.io/) on SQLite/WASM, with OPFS persistence and an IndexedDB fallback. Neither granthdb nor Orama is installed. Installed Dexie is not an implemented persistence layer and does not replace this proposal.

```text
Link-up PWA ↔ granthdb ↔ SQLite/WASM ↔ OPFS (IndexedDB fallback)
```

Rules:

- Use versioned, account-scoped records and encryption keys.
- Define the unlock and key lifecycle, account isolation, and clear failures, with no plaintext fallback (E1-S1, E1-S2).
- Migrations and failed writes must preserve recoverable data. Give honest guidance on browser eviction and unavailable keys (E1-S3, E12-S4).
- User-controlled export (E1-S4) and local deletion or withdrawal (E1-S5) are separate work.
- How Converse's message persistence integrates with application storage is open (E10-S1, E10-S4).

Validate granthdb's SQLite/WASM, OPFS, and fallback path in E1-S1, and basic Orama text search in E5-S6. Geographic search and shared-index compatibility are later validations (E5-S1, E8), not beta prerequisites.

### Peer connection boundary

```text
Link-up peer ↔ untrusted network and signaling/relay infrastructure ↔ Link-up peer
```

The transport is unselected. Resolve direct-connection privacy and any relay-only requirement before peer networking ships.

### Hosting and packaging

The deployment artifact is `dist/link-up`, a full-stack executable for VPS deployment. It embeds the PWA assets and serves them over local HTTP routes. It currently listens on `127.0.0.1` on an OS-assigned port (`port: 0`) and logs the URL at startup. Public proxy and TLS arrangements come in E6-S1 and E13-S2.

All shipped source lives under `src/`. The build copies browser assets into `dist/` and stages third-party assets from `node_modules/` into `dist/external/`, preserving asset URLs. `dist/` is generated and never edited directly.

### Browser initialization

`src/appInit.js` is the shared entry point for Default and Profiles. It enables the share button where the Web Share API is supported, and registers `./sw.min.js` on window `load` where service workers are supported. Default loads the login component from `src/components/login/login.js`. Profiles loads `src/profiles/profiles.js` for Map/Grid switching and column selection.

```text
Page loads → shared listeners configured → window load → service-worker registration
```

### Service worker

The build injects Workbox's asset manifest into the worker and bundles it as `dist/sw.min.js`. The worker calls `precacheAndRoute(self.__WB_MANIFEST, { directoryIndex: "" })`.

- The build maps `default.html` to `/` in the manifest.
- Navigation to `/`, `/default`, and `/default.html` uses a network-only route, falling back to the precached `/`.
- Other precached requests use cache-first, falling back to the network if an entry is missing.
- All other requests use the network.
- On install, Workbox downloads new or changed resources and reuses unchanged ones. On activation, it removes entries absent from the current manifest.

```text
First visit → install and precache → activate → controlled page requests
Changed build → new worker installs → activates when the browser allows
```

The first visit loads over the network while the worker installs. Afterward, controlled pages load cached resources, and the entry page tries the network first. Cached resources let the interface load during an outage; the connectivity policy restricts interaction.

**Versioning.** The `version` in `package.json` is the authoritative version, formatted `MAJOR_VERSION.YYYYMMDD`. GitHub Actions updates the date after branch pushes, using the push date in `America/New_York`. The major number changes by hand. Workbox manages cache identity through generated asset revisions.

### Page flow

```text
Entry (/) → Default (login component) → Explore → Profiles (Map and Grid) → Sign in → Default
```

The manifest's single start URL, `/`, serves Default. The login component is a placeholder; authentication and post-sign-in navigation are unimplemented.

The beta adds navigation to profile editing and working text search, with a local demo unlock instead of remote sign-in. E1-S6 later defines authentication and whether unauthenticated users may browse real opted-in summaries.

### Recovery

- **E12-S2:** coordinate application updates with stored-data and index compatibility, leaving recoverable state after failed or interrupted updates.
- **E12-S3:** restore publication, discovery, and conversations after reconnection, preserving owner data.
- **E12-S4:** explain unavailable storage or keys, and supply supported recovery procedures.

Disposable caches cannot substitute for owner-data recovery.

### Distribution

The app downloads from a central server and needs integrity verification, which hosting alone does not provide. E13-S2 establishes authentic distribution and recoverable updates for the Bun executable and the PWA, including manual deployment, public HTTPS hosting, and rollback.

The build only bundles the application. Acceptance testing is a separate command that builds first. The Version 1 release gate requires specification, unit, behavior, and browser acceptance checks, plus successful production bundling, before the release artifact is kept. Deployment is separate and not automated.

## 13. Open Decisions

Resolve each decision in the story that needs it. This list adds no gates. Finish the text-search beta before requiring geographic or distributed-search validation.

| Area | Open decisions | Stories |
| --- | --- | --- |
| Storage and beta search | granthdb persistence and fallback; key lifecycle; matching and reload behavior; derived-index handling | E1-S1, E1-S2, E2-S1, E5-S6, E9-S4 |
| Accounts and access | Authentication; identity and key binding; network entry; unauthenticated viewing of real summaries | E1-S6, E6, E9-S1 |
| Profile schema | Remaining fields; discovery and summary records; acknowledgements; expiry; withdrawal; deletion; version ordering | E2, E7 |
| Locality policy | Base H3 resolution; visible-user target; expansion rules; neighborhood and metro definitions; ambiguous mappings; shared precision | E3, E4, E5-S4 |
| Position updates | Jitter and movement thresholds; driving-speed adaptation; refresh interval; expiry window | E3-S3, E3-S4 |
| Geographic search | Radius; nearest-first ordering and tie-breaking; filters; coverage; privacy; phone costs | E5-S1 to E5-S5 |
| Maps and reference data | Reference-data preparation; map rendering; tile supply within cost and provider terms | E4, E9-S5 |
| Network and replication | libp2p validation; Peerbit versus RxDB and OrbitDB; regional scoping; reconnect convergence; owner retrieval; direct versus relay privacy | E6, E7-S4, E9-S2 |
| Shared search artifacts | Orama snapshot loading and compatibility; segment merging; transfer, memory, and CPU budgets; whether deltas avoid re-indexing | E5-S1, E8-S1 to E8-S4 |
| Builders and backups | Selection and verification; failover; update position; retention; deletion propagation; recovery; cost | E7-S6, E8-S5, E8-S6 |
| Messaging | Converse integration; end-to-end encryption; identities; persistence; delivery and retention; notifications | E10 |
| Abuse controls | Blocking enforcement; input validation; moderation; resource limits | E11 |
| Recovery and distribution | Overlay timing; migrations; update integrity; rollback; public hosting; key-failure guidance | E12, E13-S2 |

Operating cost and device-resource needs cannot yet be assessed. Measure regional loading and updates on phones, and the cost of builders, backups, signaling and relays, XMPP, and central distribution, as each is built. Resolve failed validations and budget gaps before dependent launch work. The $0 launch target stands. MVP scope and acceptance remain open.

## 14. Decision History

Git history shows how the design evolved. Newer entries supersede broader earlier assumptions. Earlier sources are the network requirements and regional search discussion.

| Date | Change |
| --- | --- |
| Oct 9–12, 2026 | Regional search reasoning and first engine comparisons. Examples fix no boundaries or pool sizes. |
| Oct 30–31 | Network and library synthesis; minimum replication scope; client-side blocking. Library notes are dated assessments. |
| Nov 16 | Separated local authority, browser and host duties, storage proposal, and untrusted peer boundary. |
| Nov 22 | Beta-first delivery; separate encrypted owner records and summaries; staged Orama validation; city-level disclosure; authenticated private-feature access; two-device prototype retired. |
| Nov 24–Dec 1 | Default page moved into `src/`; Open Props replaced Milligram; separate build, spec, unit, behavior, and browser commands. |

Consequences:

- Complete profiles and master backups from early examples do not replace encrypted owner storage and permitted summaries.
- Fine H3 indexing does not establish city-level disclosure.
- Index deltas and builder pool sizes are not assumed capabilities. The roadmap begins with a fixed builder and full replacement snapshots.

**Current directions:** granthdb for owner storage (E1-S1); H3 for geographic indexing (E3-S1); Orama for search (E5-S6, E5-S1, E8); Converse and XMPP for messaging (E10-S1, E10-S4). Peer transport, replication framework, index update format, and builder coordination are unselected.

## 15. Build

| Command | Description |
| --- | --- |
| `bun run unit` | Run the Bun test suite |
| `bun run bdd` | Run Cucumber behavior tests |
| `bun run spec` | Validate OpenSpec specifications |
| `bun run build` | Clean and build the application (runs no tests) |
| `bun run acceptance` | Build, then run Playwright browser tests |
| `bun run clean` | Remove `dist/` |

`build.js` performs these steps:

1. Clean `dist/`.
2. Stage pages, components, global assets, and third-party browser dependencies.
3. Remove copied HTML comments.
4. Inject the Workbox manifest and bundle `sw.min.js`.
5. Compile the route-embedded host as `dist/link-up`.

Single-tool scripts invoke their CLIs directly; composed work runs through `build.js`.

The spec, behavior, and browser tests cover only the shell pilot. Passing structural spec validation with zero Cucumber scenarios shows no beta feature coverage. Run checks that match the implemented behavior and the roadmap gate being completed.

## 16. File Structure

```text
.
├── build.js
├── bun.lock
├── cucumber.mjs
├── playwright.config.js
├── jsconfig.json
├── package.json
├── openspec/
│   ├── config.yaml
│   └── specs/default-page/spec.md
├── docs/
│   ├── DESIGN.md
│   ├── ROADMAP.md
│   ├── Speed_Sprint_Detailed.md
│   └── archived/
│       └── locality-diagram.png
├── src/
│   ├── components/
│   │   └── login/            login.js, login.html, login.css
│   ├── home/default.html
│   ├── images/
│   ├── profiles/             profiles.html, profiles.js
│   ├── appInit.js
│   ├── global.css
│   ├── manifest.json
│   ├── routes.js
│   ├── server.js
│   └── sw.js
├── test/
│   ├── acceptance/default-page.acceptance.js
│   ├── app.test.js
│   ├── build.test.js
│   └── sw.test.js
└── dist/                     generated
    ├── external/             htmx.min.js, open-props.min.css
    └── link-up               VPS deployment executable
```
