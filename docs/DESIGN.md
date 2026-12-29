# Design & Architecture for Link-Up

## 1. Overview

Link-up is a local-first, mobile-first Progressive Web App (PWA) that helps people discover nearby profiles and message them privately, primarily in the gay dating space. It runs in any modern browser, on desktop or mobile, and installs where supported. It operates within the browser security model and must account for platform differences.

**Principles**

- **Local authority.** Business logic runs on the device. The user controls the definitive copy of user-owned data, including profiles and images, encrypted on the device. Replication for sharing or search never displaces that copy. Conversations are the exception: both participants own them jointly (section 9).
- **Privacy by default.** Private data stays private unless its owner permits sharing.
- **Free communication.** Messaging costs users nothing always, in the spirit of the [Zen of Reticulum](https://reticulum.network/zenofreticulum.html).
- **Operating cost as close to $0 as possible.** Ongoing costs must be small enough for limited ad revenue to cover. Ad delivery is outside the current design scope. Servers for distribution, connections, relays, and permitted backup are acceptable if they preserve local authority.
- **Network required.** All features need network access, including local search. Cached assets let the interface load during an outage, but the app does not work offline. See Connectivity (section 7).

**Goal.** Match the functionality of Sniffies/Grindr and remain free. The design covers geographic discovery, searchable profiles with photos, and basic private messaging. The initial audience is adults (18+) in the United States; this is a working assumption.

## 2. Scope and Status

This document owns design and architecture. Related documents:

- README describes the implemented baseline.
- `docs/archived/` holds historical material.

### Current implementation

Implemented:

- Public Default and Profiles pages, with a disabled login component.
- Synthetic sample profiles, an illustrative map, Map/Grid switching, and grid column selection.
- Shared initialization that registers the service worker and enables the share button where supported.
- A Workbox-precached build that produces the Bun executable `bin/link-up`.

Not implemented: authentication, profile editing, persistence, encryption, location processing, search, networking, messaging, notifications, and the offline overlay.

The H3 and Dexie packages are installed but unused. granthdb, Orama, and Converse are neither installed nor integrated.

The SHELL-001 spec covers only default-page loading and login visibility.

### Browser initialization

`src/appInit.js` is the shared entry point for Default and Profiles. It enables the share button where the Web Share API is supported, and registers `./sw.min.js` on window `load` where service workers are supported. Default loads the login component from `src/components/login/login.js`. Profiles loads `src/profiles/profiles.js` for Map/Grid switching and column selection.

```text
Page loads → shared listeners configured → window load → service-worker registration
```

### Page flow

```text
Entry (/) → Default (login component) → Explore → Profiles (Map and Grid) → Sign in → Default
```

The manifest's single start URL, `/`, serves Default. The login component is a placeholder; authentication and post-sign-in navigation are unimplemented.

## 3. Profiles and Data

Users create and edit profiles stored on their device, choose what to share, and view profiles shared with them. Photos and most other profile elements are core to the product. The profile text fields are a display name and bio; further fields are still to be listed. The photo proposal allows one encrypted photo, kept separate from any version approved for discovery; the number of photos and the content rules for them are open. Text search and publication do not require photos.

### Local storage

For local data, we use [granthdb](https://granthlabs.github.io/) on SQLite/WASM, with OPFS persistence and an IndexedDB fallback. Other application data is also stored locally first and synchronized with a backend unless shipped as static data.

```text
Link-up PWA ↔ granthdb ↔ SQLite/WASM ↔ OPFS (IndexedDB fallback)
```

Explain unavailable storage or keys and supply supported recovery procedures. Disposable caches cannot substitute for owner-data recovery.

### Publication

New profiles are excluded from search. Explicit opt-in publishes a permitted summary to intended recipients; it does not grant access to details.

- Version outgoing updates and distinguish local saves from publication awaiting delivery.
- Stopping publication issues withdrawals that older updates cannot reverse.

### Data levels

| Level | Contents | Source |
| --- | --- | --- |
| Discovery | Minimal data to find relevant users, possibly only a network identifier in a geographic index | Geographic index |
| Summary | Permitted properties needed to display and filter results | Regional search system |
| Detail | Full profile | Owner's node, with explicit permission |

Rules:

- Replicate discovery and summary data only within the geographic scope each node needs.
- Keep details out of distributed indexes.
- Show "unavailable" when the owner cannot be reached. Richer behavior is open.
- Store media separately and reference it from the profile. Enforce sharing permission separately from ownership.
- Put only data intended for a recipient into a distributed document or index. Omitting a field from a search index does not stop its replication as part of a stored document.
- Treat shared indexes as sensitive and control access to them.
- Recipients may search authorized data decrypted in memory. Withdrawal cannot erase copies they retained.

Regional replication delivers summaries to a configured regional builder, orders lifecycle events, converges after movement or reconnect, scopes replication, releases caches, and propagates permitted backup and deletion. Remote copies follow the same lifecycle rules and are never authoritative. Protocols, acknowledgements, retention, conflict resolution, and backup coverage are undefined.

### Profile text record

A persisted profile text record holds a stable ID, display name, bio, ownership, and revision. Encrypted owner records stay separate from synthetic demo summaries.

## 4. Locality

Location must stay useful for discovery while revealing only the precision the user permits.

- **City level:** the starting position for unregistered users, set approximately from the IP address. IP-derived position is never presented as more precise than a city. Registered users may also choose this level, and it applies when device location is unavailable.
- **Geocell level (default for registered users):** finer than a city and coarser than precise. Registration gently guides users to enable GPS or a similar device source, mobile first. The geocell levels and the default among them are open.
- **Precise (opt-in):** explicit precise disclosure, possibly within a few meters (a few yards).
- **Rule:** no shared representation reveals more than the chosen level allows.

The aim is location that feels accurate without being too accurate. The source and cost of IP-to-city lookup are open.

### Cost constraint

Geographic infrastructure should cost as close to $0 as possible. Location usage grows with app activity, so essential paths use device coordinates, local computation, and downloaded reference data. Public government APIs are optional fallbacks only.

Avoid depending on commercial free quotas, because exceeding one creates a billing dependency. The public OpenStreetMap Nominatim service is excluded as a production dependency because of its rate limit, autocomplete and caching restrictions, and revocable access. The standard OSM tile service is best-effort and unsuitable for bulk or offline use. Check any provider's current terms before integrating.

Local reference data removes mandatory geographic API calls. It does not lift the network-required policy.

### Geocells

A **geocell** is the smallest discovery region with enough visible active users to feel immediately local without becoming noisy. It approximates the first page of a nearby grid. Geocells serve rendezvous, discovery, caching, routing hints, abuse detection, and network organization.

```text
coordinate → base geocell → effective geocell → neighborhood → city → metro
```

The base geocell is the spatial index. The effective geocell adapts to user density: a few blocks in a dense city, miles in a rural area. Discovery broadens from the current geocell to adjacent geocells, then neighborhood, city, and metro.

Labels such as "in your area," "nearby," "same neighborhood," and "across town" replace exact distances such as "437 feet away." No level may reveal a smaller area than it permits through membership, labels, or result ordering.

### Responsibilities

The client does as much location work as possible: it reads device coordinates, converts them to a geocell, and joins the discovery space. Exact coordinates stay private.

Servers may assist with rendezvous, validation, abuse controls, rate limits, and fallback delivery. They do not need exact coordinates.

In city and geocell levels, private coordinates and H3 membership finer than the chosen level must not leak through shared records, routing identifiers, indexes, or map rendering. Broader H3 parents alone do not guarantee city-level privacy, because grid cells and administrative boundaries differ.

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

Locality resolution and search must work without the optional services. When resolution is uncertain, show "unavailable" rather than publish a finer position. Choosing a map library does not settle tile supply, which is a separate decision.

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

granthdb holds encrypted owner records. Orama's index is derived and rebuildable from stored summaries. Persisted owner-derived summaries and search artifacts are encrypted; authorized queries may use decrypted data in memory. A permitted backup of published profile data may be kept in R2; it is never authoritative.

For regional discovery, Orama may retain permitted shared summaries and snapshots without a duplicate database, unless a specific storage need arises. Keeping documents in memory does not survive a reload, and persisting an engine does not provide distribution or backup.

### Text search

Use Orama to match synthetic display names and bios from the persisted store. Open questions include:

- Matching rules and empty-query behavior.
- Stable result ordering.
- Insert, update, and delete handling.
- Index reopen or rebuild from stored summaries after reload.

Private owner records are excluded unless a local-only demo dataset includes them. Text matching is independent of geographic search and shared-index validation.

The results page needs labeled controls, keyboard-accessible navigation to profile editing, and loading, empty, and failure states. Results must identify demo data and imply no real presence or location. Text search needs no map data or tiles.

### Geographic queries

- **Distance:** radius filtering and nearest-first ordering by disclosed distance. These are separate capabilities; a text index provides neither. Distance must respect the disclosure policy, so fine cell centers cannot expose an unpermitted position.
- **Boundaries:** include neighboring cells near boundaries; deduplicate by profile identity and accepted version. Distinguish missing coverage from an empty result.
- **Filters:** agreed structured filters.
- **Locality:** density-adaptive discovery and supported locality definitions.
- **Freshness:** search a usable local index while updates and missing regions load in the background. Show coverage and freshness. Failed refreshes keep usable data; expired and withdrawn profiles stay excluded.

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

Shared snapshots spare each phone from repeating the indexing work, but loading still costs bandwidth, memory, and processing. Transfer and phone-resource budgets remain undefined.

### Regions and routing

Each node holds only the geographic scope and permitted data it needs. H3 groups summaries into regional datasets; a San Francisco search need not load Atlanta. A region may span many cells, and the serving device's location need not define its coverage.

Routing options:

- A locality-aware distributed hash table (DHT).
- An ordinary DHT mapping `regional H3 cell → peers serving that region`.

Kademlia keys are hashed, so H3 identifiers as keys are not geographically local. Server-cluster routing differs from routing among browser peers. No routing design is chosen.

October examples included snapshots covering Atlanta and communities within 25 miles, or San Francisco within 15 miles. These are illustrations, not chosen boundaries. Region size must fit profile counts, transfer size, phone resources, and the minimum-scope rule.

Boundary searches may need neighboring regions; deduplicate overlaps by profile ID and accepted version. Smaller H3 segments might reduce transfer and overlap, but merging is unverified. H3 parent relationships are exact in the hierarchy; geographic containment across resolutions is approximate. Administrative boundaries are separate.

- Regional routing and replication must respect the configured geographic scope.
- Follow movement; release unneeded subscriptions and caches under retention rules, preserving owner data and usable searches.

### Snapshot lifecycle

| Stage | Responsibility |
| --- | --- |
| Snapshot creation | A fixed builder creates a full snapshot with coverage, compatibility, and update position |
| Client load | Validate and retain a working copy; reject unusable ones; measure phone costs |
| Refresh | Validate full replacement snapshots before activation; keep usable state on failure; exclude expired data |
| Update strategy | Fit measured budgets and support failure recovery; strategy remains open |
| Builder qualification | Verify authorized builders and artifacts within resource limits |
| Failure and handoff | Resume from compatible saved state without full rebuild |

Full replacement snapshots are the baseline proposal. Incremental deltas that avoid re-indexing on every phone are an unvalidated optimization; the update strategy remains open.

Index format and rules must stay compatible across software versions, and a compatible release need not force a rebuild. A successor builder loads a compatible index and continues from its recorded update position. Clients keep a usable index when refreshes, builders, or versions fail, subject to expiry, withdrawal, and connectivity rules.

### Builders

Builder candidates should have sustained uptime, stable connectivity, spare CPU and memory, external power, unmetered networking, regional data access, and successful builds. Other peers may serve downloads independently. The proposal calls for one active builder with standbys; a pool of ten is an illustration. Rotation is unnecessary while a reliable node serves well, and small ranking changes should not force a handoff.

Election, qualification, verification, failover, and handoff are unresolved. A fixed builder is the baseline proposal. A secure connection does not prove a snapshot holds correct, authorized data. Builder and standby coverage must fit the minimum-scope rule and the budget.

## 7. Connectivity

```text
Online → sustained loss → blocking offline overlay → connectivity restored → overlay removed
```

The app needs network access for all functionality. "Local-first" refers to data authority and execution, not offline use.

The proposed overlay shades the current page, blocks interaction, and states "The app is offline." The page stays in place beneath it. Brief interruptions (a ten-second drop, for example) should not trigger it. It disappears when connectivity returns. The policy applies at startup and after connection loss. Timing and criteria are open; ten seconds is an example, not a threshold. An unreachable profile owner is a separate condition. The overlay is unimplemented.

Reconnection must restore publication, discovery, and conversations while preserving owner data.

### Service worker

The build bundles the worker in memory with a Workbox precache manifest and embeds it at `/sw.min.js`. The worker calls `precacheAndRoute(self.__WB_MANIFEST, { directoryIndex: "" })`.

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

## 8. Networking

Peer-to-peer exchange is preferred where practical. Remote services may provide signaling, relays, discovery, synchronization, and notification delivery. They may replicate data but never become its authoritative home.

No peer transport or P2P database is chosen. The assessments below are from October 30 documentation and source review, not integration tests. Capabilities, licenses, and browser limits need validation for the intended use.

**Transport.** JavaScript libp2p leads. It offers peer identities, secure connections, discovery, publish/subscribe, and browser WebRTC. Direct WebRTC is an alternative if the chosen database already handles replication and connections. Signaling and relay deployment requirements and costs remain open.

Iroh's browser build relays all connections, raising relay dependence. Pear requires an installed runtime, which violates the browser-only requirement.

**Replication candidates**

| Candidate | Strengths | Open questions |
| --- | --- | --- |
| Peerbit | libp2p base; browser WebRTC; searchable distributed documents; sharding and replication ranges | Mapping replication to geography; browser resource use; distributing Orama artifacts without redundant indexing |
| RxDB | Local structured queries; WebRTC and backend replication | Geographic scoping through the P2P plugin; paid features; overlap with Orama |
| OrbitDB | Browser and Node; eventual consistency; libp2p sync | Geographic partitioning; efficient search; document queries iterate records |

With Orama handling search, built-in search matters less.

Notes:

- Peerbit's query authorization does not by itself ensure confidentiality against replication or direct block access.
- RxDB's partial-sync documentation describes scoped *server* replication. Document-level geographic scoping through its WebRTC plugin is unverified, and a shared topic selects peers, not a subset of their documents.
- RxDB's free tier caps open collections at 13 and reserves full-text search and WebCrypto encryption for paid plans. Check limits during implementation.

Sources: [libp2p](https://docs.libp2p.io/guides/webrtc-browser-connectivity/), [Peerbit](https://github.com/dao-xyz/peerbit), [Peerbit documents](https://github.com/dao-xyz/peerbit/tree/master/packages/programs/data/document/document), [RxDB WebRTC](https://rxdb.info/replication-webrtc.html), [RxDB partial sync](https://rxdb.info/partial-sync.html), [RxDB licensing](https://rxdb.info/premium/), [OrbitDB](https://github.com/orbitdb/orbitdb), [Iroh](https://docs.iroh.computer/languages/wasm-browser).

### Connection layer

```text
Link-up peer ↔ js-libp2p WebRTC using STUN/TURN ↔ Link-up peer
```

The layer must support automatic connection, signaling and NAT traversal, relays when direct links fail, bounded reconnects, and automatic regional entry. Configured, authenticated peers and automatic regional discovery are design options. The loopback-only Bun host provides neither public hosting nor TLS.

Direct versus relay-only connection is a privacy and cost choice, because direct links expose peer IP addresses. Network identities bind to authenticated local accounts, and requests need authorization before data exchange. Infrastructure limits must fit the cost constraint.

### Backup

A persistent server peer may retain permitted replicated data. Backup is not a master copy. Permitted server backup, recovery, removals, and reconnect convergence are design considerations; coverage, retention, implementation, and cost are open. Remote backup cannot replace encrypted owner data or recover data it never held.

## 9. Messaging

Users exchange private one-to-one text and keep history locally, encrypted on the device. [Converse](https://conversejs.org/docs/) over XMPP is a candidate browser library. It is neither installed nor integrated. The message transport is undecided. Open questions include:

- Its relationship to the peer layer.
- XMPP server and connection configuration.
- Account-bound messaging identity.
- Whether to provide end-to-end encryption. It is desirable, not a requirement. Transport encryption is required, but without end-to-end encryption the operator of any server holding messages can read them.
- Persistence in granthdb.

R2 is a candidate for storing chat history, to preserve messages when both participants clear their browser history. Whether to do this is open. If the history is encrypted with keys held only in the browser, clearing storage also loses the keys, so recovery needs a way to restore keys through the account. Stored history follows the deletion rules below.

### Ownership and deletion

A conversation is shared data, owned jointly by both participants. Either may delete any message in it, or the whole conversation, and the deletion applies to both.

- Deletion covers both devices and any server copy, to the extent the law allows. A device that is offline applies it on reconnect.
- A delayed or repeated delivery must not restore deleted content.
- Deletion cannot erase screenshots or copies made outside the app.
- Easy deletion can be abused to destroy evidence of harassment. Proposed safeguard, not yet decided: retain deleted messages for a limited period, hidden from both participants, available only for an abuse report.

The messaging design uses eventual consistency.

- **Delivery:** the sender's device retains undelivered messages, encrypted, and retries after reconnect or reload without duplicate entries. The conversation view shows local history, send and retry controls, and delivery status.
- **Intermediary storage:** decide whether intermediary storage is needed and set retention.
- **History:** verify history identity and ordering under delayed, repeated, or reordered delivery.
- **Notifications:** kept minimal. Permission handling and platform notifications while the browser or PWA can receive them, honoring blocking. Handle denied permission and unsupported platforms clearly. Closed-app push is unresolved.

Library capabilities do not determine the application's messaging scope. Richer messaging is outside the current design scope.

## 10. Accounts, Blocking, and Abuse Controls

**Access.** The shell and synthetic profile browsing are public. The direction is toward anonymous accounts: users need not show a real identity to others. Identity management is to be provided by a third party where possible, with [Passport.js](https://www.passportjs.org/) tentatively chosen. Passport is server-side authentication middleware for Node.js, not an identity provider: the provider is chosen through a Passport strategy, and its fit with the Bun server needs validation. Which providers, how much they learn about users, sign-out, local unlock, and binding identity to encryption keys and peer and messaging identities remain open. The disabled email/password mockup sets no authentication or recovery design. Public demo access grants no access to private features.

Publication, private owner-detail access, and messaging require an account. Whether signed-out users may read real opted-in summaries is open.

**Blocking.** A local, account-scoped block list applies across discovery, profile access, and messaging. Clients filter results, so regional snapshots need not vary per viewer. That is a display mechanism; it does not stop a blocked recipient from holding a summary distributed earlier. Owner-detail and message authorization are separate checks, and blocking cannot erase retained copies.

**Abuse controls**

- **Validation:** validate untrusted input at feature boundaries, and validate each transport before accepting traffic.
- **Reporting:** actionable reporting, consent over shared evidence, moderation responsibilities, report progress, and evidence retention.
- **Network limits:** verify authorization and resource limits across the whole network.

Trust and Agreement (proposed)

Peers are untrusted, and the design needs no region-wide consensus. Each record has one writer (its owner), and each region has one publisher (its builder). Agreement is needed only for a short list of administrative facts, listed below.

Principle. Receivers verify, and the sender's software is never trusted. Every message passes schema, version, state, size, and rate checks, and every record passes signature and expiry checks. These checks show a message is well-formed and authentic, not that its sender is honest. Anything that must hold regardless of client behavior is limited by what peers are given, by cost, and by rate.

Records
Each summary carries the owner's signature, a monotonic version, and an expiry.
The highest valid version per owner wins. No vote is involved.
Withdrawal is a signed tombstone with a higher version, so older updates cannot reverse it.
A publisher can withhold a tombstone but cannot forge one. The exposure lasts until the record's expiry, so the expiry window sets the bound.
Snapshots
The builder signs a manifest listing region, coverage, compatibility version, update position, content hash, and the previous manifest's hash.
Clients verify the signature and hash chain before activating a snapshot, and keep the current one on failure.
A successor builder continues from the recorded update position, and the chain lets clients confirm it did.
A builder can withhold or delay records. It cannot forge them.
Regional authority
Each region's builder public key is pinned in the app release. A compromised host could ship a different key, so authentic distribution protects this whole scheme.
The proposal uses one key per region. Two or three operators could alternatively co-sign (threshold signing) without changing client verification.
Key rotation is a manifest signed by the outgoing key.
Authority covers only the current builder, region membership, region moves, and the regional blocklist.
Region moves

The builder accepts only the latest signed move record, so an identity is active in one region at a time. The handoff rule between regions with different builders is open.

Identity cost (open)

Signatures prove authorship, not that a person is real. If accounts are free, one person can hold many identities across regions. Low-cost candidates:

Invite codes
Proof-of-work at registration
Builder-enforced per-identity rate limits

Phone verification and payment are excluded for now on cost and data-collection grounds. This decision is more important than any consensus choice.

Member-only reads (open)

Regional snapshots would be encrypted to members, which requires key issuance and key rotation when a member is removed. This raises the cost of bulk collection. It does not prevent it, because any member can copy data or share a key. That is consistent with treating public profiles as advertisements.

Moderation

Reports go to a regional operator. A signed regional blocklist is published with the snapshot and applied by clients alongside personal blocks.

Out of scope

Raft, Paxos, and Byzantine fault-tolerant consensus. Browser peers are too intermittent and numerous to act as voters, and consensus does not solve fake identities.

## 11. Features Outside the Current Design Scope

| Feature | Status |
| --- | --- |
| Signed-out publication, private owner-detail access, and messaging | Excluded |
| Read receipts, typing indicators | Excluded |
| Remote-region browsing, travel mode | Outside current scope |
| Advanced delivery, background notifications, attachments, structured sharing | Outside current scope |
| Groups, events, group messaging | Outside current scope |
| Regional public posts | Outside current scope |
| Shared place listings, check-ins, activity counts | Outside current scope |
| Live audio and video | Outside current scope |
| Device linking, identity recovery | Outside current scope |
| Ad delivery and measurement | Outside current scope |

## 12. Build and Project Structure

### Code organization

- The browser application owns the interface, local state, and essential logic, in plain JavaScript, HTML, and standard browser and PWA APIs. Open Props tokens and application-owned CSS style it.
- **Language:** JavaScript only, without TypeScript, including JSDoc annotations.
- **Separation:** keep markup, styles, and scripts apart. Feature logic, persistence, networking, and page behavior live in separate modules, initialized through the shared entry point.
- **Components:** web components encapsulate reusable elements such as the login form. Each lives in one folder under `src/components/` with its HTML, CSS, and any script it needs. Components use the regular DOM. The build inserts the login form into the home page so the first response includes it.
- **Server:** serves application assets and may provide supporting network capabilities. It uses Bun's native HTTP APIs. Evaluate any server framework independently of browser libraries; adding middleware does not move logic or authoritative data off the device.

| Responsibility | Browser | Server |
| --- | --- | --- |
| Routing | Page navigation, client-side routes | Match HTTP requests to page, asset, or API handlers |
| Requests | Make requests, process results, intercept in the service worker | Receive requests, return responses |
| Shared processing | Initialization, browser events, service-worker hooks | Middleware: authentication, validation, logging |
| UI and data | Render the interface, manage local state, keep authoritative data | Serve assets, provide supporting network capabilities |

### Build

The [project commands](../README.md#project-commands) use `config/build.js`.
Each command runs the preceding stages in order and stops on failure.

```text
clean → build → test → acceptance → deploy (unimplemented)
```

`bun run build` performs the following steps without running tests.

1. Remove the previous `bin/link-up` executable.
2. Assemble the pages and strip HTML comments in memory.
3. Compute content revisions and bundle the service worker with the Workbox manifest.
4. Compile the server and embed the assets and worker in `bin/link-up`.
5. Update the build date in `package.json`.

`test` rebuilds the executable and runs `bun test ./test`.
`acceptance` then checks JavaScript types and runs Cucumber with
`config/cucumber.json`, which configures the summary and `logs/cucumber.html` report.

### Hosting and distribution

Bun provides build tooling and the executable host.

The deployment artifact is `bin/link-up`, a full-stack executable for VPS deployment. It embeds the PWA assets and serves them over local HTTP routes. It currently listens on `127.0.0.1` on an OS-assigned port (`port: 0`) and logs the URL at startup. Public proxy and TLS arrangements are unresolved.

Bun embeds static files directly from their source paths using `compile.assets`. The two processed pages and the bundled service worker use the file loader with in-memory entry points. The worker is served at `/sw.min.js`.

**Versioning.** `config/build.js` preserves the base version in `package.json` and replaces the build metadata with the current date in `America/New_York`, producing `MAJOR.MINOR.PATCH+YYYYMMDD`. Workbox uses the content revisions supplied by the build.

Coordinate application updates with stored-data and index compatibility, leaving recoverable state after failed or interrupted updates.

The app downloads from a central server and needs integrity verification, which hosting alone does not provide. Authentic distribution and recoverable updates for the Bun executable and the PWA, including manual deployment, public HTTPS hosting, and rollback, remain design requirements.

If acceptance passes, `deploy` raises an error without publishing anything.

### Main folders

```text
.
├── config/                   build and test tooling
│   ├── env/                  encrypted environment files and local keys
│   └── jsconfig/             JavaScript type-checking configurations
├── docs/
│   └── archived/
├── src/
│   ├── components/
│   ├── home/
│   ├── images/
│   └── profiles/
├── test/
└── bin/
    └── link-up               generated executable
```
