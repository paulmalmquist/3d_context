# Company hive mind: prototype (version 2)

A clickable 3D view of how the company's shared context hangs together: where it comes from, who can read it, what Claude knows and how far to trust it, and how a change moves through it. Fully synthetic: every record, page, group and person is made up.

Spec: `../2026-12-04-hive-mind-graph.md`

## What it shows

- **Four fixed floors.** Sources at the bottom (data systems on the left: MES, PLM, ERP, Test stands; document systems on the right: Confluence, Jira, GitLab, SharePoint). Then the warehouse (mart entities and serving tables) beside the context repo (one mirror per page with its pgvector chunks). Then certified knowledge. Then groups and agents. Height always means the same thing.
- **The access tower.** Claude at the top, then Bifrost, the Context MCP and SpiceDB, then the BigQuery MCP and one MCP per document system, each reaching down to its own plate.
- **Five tabs:**
  - **Ask** plays three made-up questions down the tower, hop by hop: the person's token through Bifrost, SpiceDB's group check, vector search inside the person's read keys, matching knowledge, reads at each source as the person, and Claude's answer. Riley's question hits a SharePoint denial because sharing changed at the source before the map synced. Each matching fact says how it loads: only a verified, current standard in one of the person's own spaces loads as instructions, and everything else comes back as quoted data (Paul's Nov 19 promotion model).
  - **Access** answers "is this person in the group?" for any of 13 viewers and 42 things at any time: every rule, the group path that satisfies it, and whether the map and the source agree.
  - **Knowledge** shows facts moving up as they earn trust: proposed, screened, certified by the space owner, unverified when a page under them changes, deprecated. The author and machines can't certify.
  - **Changes** replays nine events on a log clock, with who picked each one up and when.
  - **Groups** shows what pairs of groups share, and draws up to three territories on the entity floor.
- **View as a person or group.** Everything they can't read is left out, not dimmed and not counted.
- **Time slider and Play day.** 07:00 to 19:00, including an ERP outage from 11:00 to 12:20.

## How to read it

One shape and one colour job per kind; the legend on the right shows each with its line icon.

| Kind | Shape | Colour |
|---|---|---|
| Data source object | cylinder with a cap | cobalt |
| Page or file | card with a band | pale with a cobalt band |
| Mart entity | sphere with a ring | teal |
| Serving table | flat box | light teal |
| Mirror | glass slab | teal |
| Chunk | stacked discs | mint |
| Knowledge | crystal, higher when more trusted | gold when certified, lilac when unverified, grey when deprecated, red when blocked |
| Group | torus | pale; Engineering is a wide ring around its member groups |
| Agent | icosahedron | violet |
| Claude, Bifrost, Context MCP, SpiceDB, other MCPs | glowing sphere, arch, gold hexagon, padlock, hex discs | |

Pink glow: picked up a change recently. Lilac dashed ring: waiting on a change, or certified but unverified. Red: denied, blocked or down.

## Files

| File | What it is |
|---|---|
| `index.html` | The page: layout, styles, tabs, legend |
| `model.js` | Synthetic graph, permission walk, retrieval, knowledge ladder, lag rules, propagation, ask replay, zero-disclosure view model. Runs in the browser and in Node |
| `app.js` | Three.js scene, shapes, icons, tower, territories, labels, replays, interaction |
| `checks.js` | 42 checks and 13 known-bad controls against independent oracles. `node checks.js` writes `results/checks-log.md` |
| `smoke.js` | Runs `app.js` headless with a fake DOM and real Three.js (renderer stubbed), and again with WebGL off: every question and step, the access grid, the knowledge ladder, every event, every view-as option, play, search, cameras and pointer sweeps |
| `results/checks-log.md` | Latest check output: results, each question's steps and Context MCP payload, knowledge standings, ripple tables |
| `results/smoke-log.txt` | Latest smoke output |

## Run it

```
node checks.js
THREE_DIR=path/to/three/package node smoke.js
NOGL=1 node smoke.js
npx http-server . -p 8080
```

Then open http://localhost:8080. The page loads Three.js 0.147.0 and its OrbitControls from jsDelivr. Inside the company network, vendor both files (MIT licence) and change the two script tags in `index.html` to local paths, so nothing is fetched from outside.

## What each piece stands in for

| Prototype | Production, inside the ITAR boundary |
|---|---|
| `sources`, `entities`, `serving`, `lineage` in `model.js` | dbt `manifest.json` (nodes, semantic models, `parent_map`, `child_map`, `group_map`, exposures) |
| Docs, mirrors, chunks | The context repo's Postgres with pgvector: mirror metadata and read keys, one embedding row per chunk, no page text |
| Tag overlap as similarity | Cosine similarity on embeddings computed inside the boundary, filtered by read keys in the same query |
| `knowledge` and `kevents` | A `knowledge` table with its promotion history; an extractor agent, the front door and the Slack FAQ converter as proposers; a screen job; owner certification |
| Read rules (`acl`, `acl0`) and nesting | SpiceDB relationships, synced from each source's sharing and restrictions; nesting through subject relations |
| `check()` | SpiceDB `CheckPermission` with the path explained, as the Context MCP tool `explain_access` |
| The tower | Bifrost's MCP registry |
| `askView()` | The Context MCP's retrieval tool, then each system's MCP reading as the person |
| `events` | The event backbone's event catalog and raw event table |
| `uses` edges | Group-level usage from BigQuery job logs with a minimum group size, or declared dbt exposures; never per person |
| Cadences | Each consumer's real schedule: dbt runs, dashboard refresh, agent triggers, re-embedding |
| `viewModel()` in the browser | The same function behind the context repo's API, so hidden things never reach the browser |
