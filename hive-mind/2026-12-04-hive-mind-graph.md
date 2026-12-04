# Company hive mind: a layered 3D map of shared context, who can read it, and how change moves through it

Proposal, December 4, 2026, version 2. Prepared for Paul Malmquist. Synthetic data only: every record, page, group and person in the prototype is made up.

Prototype page (private to you): https://claude.ai/artifact/PS8rbkta8pwdk9DwtvyENq
Prototype source: `proposals/hive-mind/` (index.html, model.js, app.js, checks.js, smoke.js, README.md)

**Where it lives: a view in the Context UI, the context repo's front end** (your call, December 4). It reads the context graph, the dbt manifest and OpenMetadata lineage through the context repo's API, and is not an app of its own.

## What changed in version 2

Your notes on version 1 asked for distinct shapes and icons, a work-of-art finish, mirrored sources as embedded context in Postgres with pgvector, proposals that move up, certified knowledge, the permission check, and the path from Claude to the Context MCP, the other MCPs and the sources (SharePoint among them). Version 2 adds all of that:

- **A fourth floor.** Sources, then the warehouse and the context repo side by side, then certified knowledge, then groups and agents. Height still always means the same thing.
- **The context repo on the map.** Every page or file has a mirror (metadata and read keys, never its text) and a stack of pgvector chunks. Vector search scores only the chunks the person can read.
- **Knowledge that earns its height.** Facts are proposed, screened, then certified by the space owner. The higher a crystal floats, the more it is trusted. A page edit drops a certified fact to unverified until the owner looks again.
- **The access tower.** Claude at the top, then Bifrost, the Context MCP and SpiceDB, then one MCP per system reaching down to its own plate. The Ask tab follows three made-up questions down the tower, hop by hop.
- **"Is this person in the group?"** The Access tab walks the permission check for any person or group and any thing, showing every rule, the group path that satisfies it, and whether the map and the source agree.
- **Art direction.** One shape and one line icon per kind, a fixed palette with a job for every colour, lit materials, a night sky. Section 11.
- **Load, per your promotion model (added December 4).** Every fact the Context MCP returns carries a derived `load`: `instructions` only when it is the certified standard in one of the caller's own spaces, screened, verified and up to date; `quoted_data` for everything else the caller can see. The Ask panel shows it on each question.
- **Checks.** 42 of 42 pass and 13 of 13 known-bad controls are caught (version 1: 23 and 5).

## 1. What it's for

One picture that answers five questions people ask every week and today answer by asking around:

1. **What does this thing feed?** If NCR-0417 moves to MRB review, or someone changes the definition of supplier in dbt, who picks it up, in what order, and who is still looking at the old state?
2. **What do groups share?** Which mart entities do Quality and Supply chain both lean on, so a change to one is a conversation with both?
3. **Where does context come from?** Which source system, which mirrored Confluence, Jira, GitLab or SharePoint page, which agent.
4. **Who can read this, and why?** Which rule lets a person in or keeps them out, through which group, and is the map up to date with the source?
5. **What does Claude know, and how far can it be trusted?** Which facts are certified, which are only proposed, and which went stale when a page changed.

The mart layer is still the spine of the data side. It declares the entities (part, NCR, supplier, work order, test run). The context repo is the spine of the document side. Both sit on the same floor, with sources below and the groups, agents and Claude that use them above.

It belongs in the Context UI because the context graph already holds most of it: mirrored pages, spaces and groups, with SpiceDB deciding who sees what. This view adds the mart floor, the knowledge floor, the access path and time. Lineage from tables to reports comes from OpenMetadata, the same source your AIM constellation prompt (September 29) scoped, so it is reused rather than rebuilt.

## 2. Your idea, refined: what stays and what changes

| Your idea | Keep, change or drop | Why |
|---|---|---|
| 3D network graph | **Keep, with fixed floors.** Sources at the bottom, warehouse and context repo next, certified knowledge above, groups and agents on top | Free 3D layouts are hard to read. Fixed floors give height a meaning, so the third dimension does work instead of decoration (Munzner's "no unjustified 3D"). Rotation gives depth (Ware and Mitchell) |
| "More dimensions" | **Change.** Time, freshness and trust are the extra dimensions. Time is a slider and a replay; freshness is glow and rings; trust is height within the knowledge floor | Nobody can read a fourth spatial axis. Time and trust are what people actually ask about |
| Group shared context as clouds | **Keep, as territories on the entity floor, up to three at once,** plus a 2D overlap matrix | Floating 3D clouds hide what's behind them. Isocontours drawn on the floor (Bubble Sets) show membership without blocking |
| Change ripples to related nodes | **Keep, but ripple only along dependency edges, timed by each consumer's real cadence** | Join keys relate entities but don't carry a change. Time, not hop count, is the honest measure |
| Source systems mirrored | **Keep** as plates on the bottom floor, data systems on the left and document systems on the right, outlined by freshness | It shows why a change hasn't arrived: the source is down or only ships nightly |
| Mirrored sources as embedded context (pgvector) | **Keep, with no page text in the repo.** A mirror holds metadata and read keys; its chunks hold embeddings with the page's rules. Claude reads the page itself from the source, as the person | The source stays the last word on what a person can read and on what the page says today. Section 8 |
| Proposals that move up, certification | **Keep, with three rules:** the author never certifies their own proposal, machines never certify, and only the space owner does | A fact Claude repeats to the whole company needs an accountable human. Section 9 |
| Show the permissioning ("are you in the group?") | **Keep, as a walk you can click through,** not a yes or no | People trust an answer they can trace: rule by rule, group by group, map against source. Section 10 |
| Claude to the Context MCP, the other MCPs, then sources | **Keep, as a tower beside the floors,** with every hop drawn and every read made as the person | It shows that Claude holds no standing access and that each system checks for itself |
| Distinct icons and shapes, a work of art | **Keep, under one rule:** one shape and one colour job per kind, never decoration for its own sake | A shape you learn once reads at a glance from any angle. Section 11 |
| View as a group | **Filter, never dim.** What a group can't read is left out of the view model, not drawn faintly, and not counted | A dimmed node still discloses that it exists, its title and its links |

The 3D view is the overview. Every answer also comes as a list beside it (who, hop, when; rule, group, result), because a list is what people act on.

## 3. What the research says

- **3D helps only with motion and depth cues.** With motion and stereo on a very high-resolution display, viewers traced paths in graphs of several hundred nodes with under 10% error, roughly ten times what 2D allowed (Ware and Mitchell, 2005). We have rotation but no stereo, so budget well below that.
- **Unjustified 3D costs more than it gives** (occlusion, perspective distortion, navigation). Use it where one axis carries meaning (Munzner). The floors are that meaning.
- **Animate in stages, about a second per stage** (Heer and Robertson, 2007). The replay runs on a log clock: the first minute takes one real second, the first hour six, four hours eight.
- **Show sets as isocontours over the existing layout** (Collins, Penn and Carpendale, Bubble Sets, 2009).
- **Large graphs: search, show context, expand on demand** (van Ham and Perer, 2009). That is the zoom model in section 12.
- **Lineage products default to one hop and a list** (DataHub impact analysis; Dataplex stops at 20 levels and 10,000 links and keeps lineage 30 days).
- **Filtering inside pgvector needs care.** With an approximate index (HNSW or IVFFlat), a WHERE filter applied after the index scan can return fewer rows than asked for. pgvector 0.8.0 calls this overfiltering and adds iterative index scans (`hnsw.iterative_scan`, bounded by `hnsw.max_scan_tuples`). Where a person's readable set is small, an exact scan of just those rows is better still: full recall.
- **Embeddings are not anonymous.** A multi-step inversion method recovered 92% of 32-token inputs exactly from their embeddings, including full names from clinical notes (Morris et al., 2023). So chunks carry their page's read rules and stay inside the ITAR boundary like the page itself.
- **SpiceDB expresses group-of-group membership with subject relations** (for example `team:engineering#member`), so nesting is native and the permission walk can show the path it took.

## 4. Data model

### 4.1 Nodes

| Kind | Floor | Key fields | Shape | Prototype count |
|---|---|---|---|---|
| `system` | plate on 0 | id, label, side (data or docs), freshness state over time, outage windows | flat plate, outlined by freshness | 8 (MES, PLM, ERP, Test stands; Confluence, Jira, GitLab, SharePoint) |
| `source` object | 0 | id, system, label, read rules | cylinder with a cobalt cap | 13 |
| `doc` (page or file) | 0 | id, system, label, owner, tags, read rules over time | card with a cobalt band | 13 |
| `entity` | 1, warehouse side | dbt unique_id, semantic entity name and type, domain (dbt group), read rules | sphere with a ring, size by how many groups use it | 16 |
| `serving` table (`mart_`) | 1, lifted | dbt unique_id, built only from the star | flat box | 4 |
| `mirror` | 1, context repo side | page id, system, read keys as synced, last sync time. **No page text** | translucent slab | 13 |
| `chunk` | 1, stacked over its mirror | page id, section, embedding, read keys (the page's) | stacked discs | 41 |
| `knowledge` | 2 | space, owner group, pages it rests on, entities it claims about, standing, screen result, verified, author; `load` derived per caller, never stored | octahedron crystal; height and finish by standing | 9 |
| `group` | 3 | SpiceDB group id, label, cadence, member-of (nesting) | torus | 9 |
| nested parent group | 3, raised | SpiceDB group whose members are groups | wide ring around its members | 1 (Engineering) |
| `agent` | 3 | agent id, trigger (event type or on ask) | icosahedron | 3 |
| tower pieces | beside the floors | Claude, Bifrost, Context MCP, SpiceDB, one MCP per system | see section 10 | 9 |
| `report` (Power BI, Grafana, Dreamcatcher) | 3, collapsed per platform | OpenMetadata canonical id, platform, owner, refresh schedule | not in the prototype | 0 |

People are never nodes. Three made-up people (Riley in Quality engineering, Sam in Supply chain, Jordan in Finance) exist only to ask the three demo questions and to be checked against in the Access tab.

Every node has a fixed position computed once from its domain, system or space, so the map stays where people learned it.

### 4.2 Edges

| Type | From → to | Carries a change? | Pickup rule in the prototype |
|---|---|---|---|
| `lineage` | source object → entity | yes | Live: next 5-minute micro-batch. ERP: next hour. Batch: next day 06:00. Outage: held until reconcile |
| `derives` | entity → serving table | yes | next hourly build |
| `uses` | entity or serving → group or agent | yes | the consumer's cadence |
| `triggers` | source object → agent | yes, for matching event types only | about 1 minute on the event bus |
| `mirrors` | page → mirror (and its chunks) | yes: a page edit re-mirrors and re-embeds | 3 minutes |
| `supports` | page → knowledge | yes: a page edit unverifies a certified fact | as soon as the mirror updates |
| `about` | entity → knowledge | only if the fact claims something about that entity | the fact's own refresh, or flagged out of date until re-verified |
| `owns` | group → knowledge | no (who may certify) | none |
| `member` | group → nested parent group | no (membership, used by the permission walk) | none |
| `route` | tower hop → tower hop | no (the path a question takes) | none |
| `feeds` | table or column → report | yes | the report's refresh schedule (production only) |
| `fk` | entity → entity | **never** | none. Shown only on request |

The prototype has 131 nodes and 163 edges.

### 4.3 Groups and permissions

- A group is a SpiceDB subject set. Visibility comes only from SpiceDB.
- **Read rules are clauses.** Every clause must hold (AND). Within a clause, any one listed group is enough (OR). The MRB minutes need "space viewer" (Engineering or Data platform) **and** "page restriction" (MRB board), so Quality engineering can't read them even though it is in Engineering.
- **Nesting counts.** A member of MRB board reads the Disposition guide through MRB board → Engineering. The walk shows that path.
- **Working teams are metadata only and never grant access.** Two groups that share an entity do not see each other's context because of it.
- **Derived things carry every rule behind them.** A mirror and its chunks carry their page's rules. A knowledge fact carries every clause of every page it rests on.
- "Uses" is measured per group, never per person.

### 4.4 Events

- Record and page events use the event backbone's CloudEvents envelope (id, source, type, time) plus `recordedat`, `dataclass`, `objectrefs`, `partitionkey`. The prototype has 9 across one day, including a page edit to the Disposition guide.
- Knowledge events: propose, screen (pass or block), approve, reverify, and read-rule changes at a source with the time the context repo syncs them. The prototype has 10.
- Metadata events count too: `EntityDefinitionChanged` from a dbt merge ripples like a record change.

## 5. Where each piece comes from, inside the ITAR boundary

| Piece | Source | Notes |
|---|---|---|
| Entities, serving tables, lineage between models | dbt `manifest.json`: `nodes`, `parent_map`, `child_map`, `group_map`, `groups`, `exposures`; semantic models | Read the artifact from the dbt job's output bucket. Read-only |
| Source objects and systems | dbt `sources` in the manifest, plus the event catalog's producers | |
| Record changes and pickups | Event backbone: event catalog and raw event table; dbt run results; dashboard refresh logs; agent traces | Pub/Sub with customer-managed keys under ITAR |
| Freshness | The event backbone's freshness ledger (SYNTHETIC, AWAITING TRANSFER, LIVE, UNAVAILABLE) | |
| Mirrors and chunks | The context repo's Postgres with pgvector: one mirror row per page, one embedding row per chunk, each with the page's read keys | No page text stored (section 8). Embeddings computed inside the boundary |
| Knowledge | A `knowledge` table in the same Postgres: fact, space, owner group, supporting pages, entities, standing, screen result, verified, author, history | Proposals from an extractor agent, from people through the front door, and from the Slack FAQ converter's promoted answers |
| Visibility | SpiceDB, server-side, as the viewer. `LookupResources` for the readable set; `CheckBulkPermissions` past about 10,000 results | View-as a group = what the viewer can read **and** what the group can read |
| Read keys at each source | Confluence space and page restrictions, Jira project and security levels, GitLab repo membership, SharePoint site and item sharing, synced into SpiceDB | The sync window is a design number (prototype: 15 minutes). Section 10 |
| The tower | Bifrost's MCP registry: which MCP servers exist, which system each reaches | Drawn from the registry, not hard-coded |
| Group usage (`uses` edges) | BigQuery `INFORMATION_SCHEMA.JOBS` aggregated to group level with a minimum group size, or declared dbt exposures only | Never stored per person. Needs Cyber's and Legal's okay before job logs are read |
| Reports and their lineage | OpenMetadata through one server-side adapter, shared with AIM's constellation | Collapsed per platform at company zoom |
| Lineage outside dbt and OpenMetadata (optional cross-check) | Dataplex data lineage | 30-day retention, so never the system of record |

BigQuery datasets used for this stay in a single region, since ITAR compliance isn't guaranteed for US multi-region datasets.

## 6. Visibility: view-as and zero disclosure

The rule is the context graph's, applied to a picture:

1. The view model is computed on the server as the viewer. Hidden things never reach the browser.
2. A node is visible only if the viewer can read it. A derived node (serving table, mirror, chunk, knowledge) is visible only if every rule behind it holds.
3. Edges show only when both ends are visible.
4. The ripple is computed on the visible subgraph, so its count, order and "still on the old state" line can't hint at hidden dependents.
5. Territories and the overlap matrix use only visible `uses` edges.
6. Nothing is dimmed to stand in for "you can't see this".
7. Vector search scores only chunks the viewer can read. A hidden chunk is never scored, so its score can't leak through ranking.

Riley (Quality engineering) can read 9 of 13 pages and 30 of 41 chunks at 14:55. Sam (Supply chain) can read 6 and 18; Jordan (Finance) 6 and 17.

## 7. How change moves

- **Earliest-arrival search.** For each event, pickup time is the earliest time each node could see the change along propagating edges, given each hop's lag rule.
- **Measured, not modeled, in production.** The real system records observed pickups (dbt run finished, dashboard refreshed, page re-embedded, agent trace started) and shows predicted and observed side by side until they agree.
- **What people see.** A pink glow means a node picked up a change recently and fades over about an hour. A lilac dashed ring means a change upstream hasn't reached it yet, or a certified fact is unverified. Pickups that won't happen until tomorrow park in lilac during a replay.

Two examples from the prototype:

- **NCR-0417 moves to MRB review at 09:12.** The NCR evidence agent has it in 1 minute (from the bus), the NCR and MRB entities in 5, Quality engineering in 6, MRB board and Data platform in 8, the serving tables and the front door agent in 56, Propulsion test in 58, Additive manufacturing in 1.1 hours, Supply chain in 1.3, Program management in 1.8, the "NCR-0417 status" fact at its 15:30 refresh, and Finance at 05:00 tomorrow. 11 of 16 dependents had it within an hour.
- **The Disposition guide is edited at 14:50.** Its mirror is re-embedded at 14:53, and the certified fact "Liner porosity: HIP before X-ray" drops to unverified at the same moment. Riley's question at 14:55 gets that fact flagged, so Claude quotes the page instead. The Quality space owner re-verifies it at 16:10.

## 8. The context repo: mirrored sources as embedded context

The document side of floor 1 is the context repo, drawn as one slab per mirrored page with its chunks stacked above it.

- **A mirror is metadata, not a copy.** It holds the page's id, system, title, owner, tags, read keys as last synced, and when it last synced. It never holds the page's text. The check "no page text is stored in the context repo or returned in any payload" runs over every mirror, chunk and answer; the control "a mirror keeps a copy of the page text" is caught.
- **Chunks are embeddings with the page's rules.** Each section of a page is one row in Postgres with pgvector: the embedding plus the page's read keys. The prototype uses tag overlap as a stand-in for cosine similarity.
- **Filter, then score.** Retrieval first narrows to the chunks whose read keys hold for the person, then scores only those. It returns the top 4, at most 2 per page. The control "score everything, then filter the top hits" is caught, because ranking alone can leak that a hidden page matched.
- **Pointers out, never text.** The Context MCP returns pointers (page, system, section, score) and matching knowledge, each fact with its load decision (section 9). Claude then reads the pages it needs from the source, through that system's MCP, as the person. The source has the last word on access and on what the page says today.
- **Re-embedding is a ripple.** A page edit reaches its mirror and chunks in about 3 minutes (prototype number) and unverifies any certified fact resting on the page.

In production with pgvector: put the read-key filter in the same query as the vector search, and turn on iterative index scans (pgvector 0.8.0 or later) so a strict filter still returns enough rows. For people whose readable set is small, an exact scan of just those rows gives full recall and is often fast enough.

Why no text: keeping chunk text would make answers faster, but it copies every page and its rules into a second store that can drift from the source. Keeping pointers only means one extra read per answer and one fewer place for controlled data to sit. This is your call (section 19, question 9).

## 9. Knowledge: proposals move up, owners certify

Knowledge nodes are short facts distilled from pages, such as "Liner porosity: HIP before X-ray". Each sits in a space, has an owner group, rests on one or more pages, and may claim something about mart entities.

**The ladder.** Height on the knowledge floor rises with trust, so you can read standing from across the room:

| Standing | Height | Look | Served to Claude? |
|---|---|---|---|
| Blocked by the screen | lowest | small, solid red | Never. Its text is not stored |
| Candidate, not screened yet | low | pale wireframe only | Never |
| Screened, waiting on the owner | middle | half-solid pale gold inside a wireframe | Yes, flagged "not certified yet" |
| Deprecated | above screened | half-solid grey | Never. Kept for history |
| Certified | top | solid glowing gold inside a wireframe halo | Yes |
| Certified but unverified (a page under it changed) | top | lilac ghost inside a lilac wireframe | Yes, flagged, so Claude quotes the page itself |
| Certified, claim out of date (an entity it describes changed) | top | gold, with the lilac dashed "waiting" ring | Yes, flagged, so Claude checks the warehouse |

**Three promotion rules, all checked:**

1. **Only the space owner certifies.** The Quality space owner certifies Quality facts; another space's owner is refused.
2. **The author never certifies their own proposal.** In the demo, Sam proposes "Cast liners from supplier S-14 get an extra CT scan" at 12:40 and tries to approve it at 13:20; the approval is refused.
3. **Machines never certify.** The extractor proposes and the screen can only pass or block. The screen blocks the "Stand B database access note" at 12:32 because it looked like a credential, so it is never stored or served.

Injected events that break these rules (a machine approving, the author approving, the wrong owner, approving something unscreened or blocked) are all refused by the model and caught by the checks.

**What Claude gets.** Certified facts, with unverified or out-of-date ones flagged; and screened candidates, flagged as not certified. Never an unscreened, blocked or deprecated fact. A check asks a made-up test engineer's question at six times across the day and confirms that.

**How each fact loads.** Your promotion model (November 19) separates who can see a version, whether it is the standard, and what may enter a prompt as instructions. The map follows it. Load is derived per caller, never set by anyone:

- **`instructions`** only when the fact is certified as the standard in a space the caller belongs to (nesting counts), the screen passed it, and in this prototype it is also verified and its claim is up to date.
- **`quoted_data`** for everything else the caller can see: candidates, facts certified in someone else's space, and certified facts that went unverified or out of date. These come back in a labelled tool result, never framed as directives.

The Ask panel shows the decision on the knowledge step of every question. Riley's two facts both come back as quoted data (the HIP fact went unverified at 14:53; the CT-scan fact is a candidate). Sam's three are all quoted data (one candidate, two certified in the Data platform space, which isn't Sam's). Jordan's spend fact is the Finance space's standard and Jordan is in Finance, so it loads as instructions. Class ceilings and the Cyber approval your model asks for at domain and company scope are not modelled here.

**Where proposals come from in production:** an extractor agent reading newly mirrored pages; people through the front door ("remember that…"); and the Slack FAQ converter, whose promoted answers become proposals here rather than going straight into the repo. The Knowledge tab is where owners certify, and it doubles as their review queue.

**The demo day:** the extractor proposes the HIP fact at 10:05, the screen passes it at 10:18, the Quality owner certifies it at 11:40. The Disposition guide is edited at 14:50, which unverifies it at 14:53. The owner re-verifies it at 16:10.

## 10. The access tower: from Claude to the sources

Beside the floors stands a tower that shows how a question travels. Top to bottom:

| Piece | Shape | Job |
|---|---|---|
| Claude | warm glowing sphere | Answers as the person asking. Holds no standing access |
| Bifrost | arch | The MCP gateway. Carries the person's own token to every MCP server |
| Context MCP | gold hexagon | `resolve_context`: filtered vector search plus matching knowledge. Returns pointers and facts |
| SpiceDB | padlock | "Is this person in the group?" for every read key |
| BigQuery MCP | teal hex disc | Queries the warehouse as the person |
| Confluence, Jira, GitLab and SharePoint MCPs | hex discs at the foot of the tower | Each reads its own system as the person. An arm runs from each to its system's plate |

**The Ask tab** plays three made-up questions down the tower, hop by hop, with a glowing path: gold through the person's groups, red where a read is denied.

- **Riley, 14:55, "How do we disposition porosity on a cast liner?"** 11 steps. SpiceDB walks Riley → Quality engineering → Engineering. Vector search scores 30 chunks and never scores the other 11. Two facts come back, both as quoted data: the HIP fact (certified but unverified since 14:53) and the S-14 CT-scan fact (screened, not certified). Confluence and Jira reads succeed. **The SharePoint read of the Casting supplier audit is denied:** its sharing was narrowed to Supply chain at 14:50, and the context repo only syncs that at 15:05. Claude names the Supply chain site owner to ask. BigQuery adds a made-up count of open NCRs on liners.
- **Sam, 16:40, "Which casting suppliers are running late?"** 10 steps, no denials. Three facts, all quoted data: one candidate and two certified in the Data platform space, one of them also out of date after the supplier definition change.
- **Jordan, 17:40, "What is driving program spend this week?"** 10 steps, no denials. One fact, the Finance space's standard, which loads as instructions because Jordan is in Finance.

**The Access tab** answers "can this person or group read this thing, and why?" for any of 13 viewers and 42 things, at any time of day. It lists every rule, which group satisfied it and by what path, and a tick or cross per rule. It shows the answer twice, **in the map** (read keys as synced to the context repo) and **at the source**, and says when they disagree.

**The map can lag the source; the source wins.** Read keys are synced from each system into SpiceDB on a window (15 minutes in the prototype). In that window the map may still say yes. Because Claude reads the page from the source as the person, the read is refused at the source, and nothing from the page reaches the answer. The pointer itself (title and section) can still appear during the window; section 18 covers that risk.

## 11. Art direction

The brief to myself: treat it like a work of art, but let every mark carry a meaning. A shape you learn once should read from any angle, and a colour should always do the same job.

**The scene.** A night sky in deep navy (`#0b1433`) with a faint starfield, in both light and dark themes; the side panels follow the theme. Four translucent floors, each edged in its own colour: cobalt for sources, teal for the warehouse and context repo, gold for knowledge, pale blue-white for groups and agents. Lit, slightly metallic materials under a sky light, a key light, a rim light and a warm point light on Claude, so shapes read as objects rather than icons pasted in space. The tower stands on a hexagonal pad, wrapped in a faint lattice.

**One colour, one job.**

| Colour | Job |
|---|---|
| Cobalt `#3b4fd8` | Sources and their caps and bands |
| Teal `#4fc1c6` | The warehouse, mirrors and chunks; a live source outline |
| Gold `#f7e463` | Certified knowledge, the Context MCP, the gold path through a person's groups |
| Pale `#dfe6ff` | Groups, the nested Engineering ring, candidates |
| Violet `#a98bff` | Agents |
| Warm white `#fff4e0` | Claude and a question's path |
| Pink `#ff9fc6` | A change rippling, and event triggers |
| Lilac `#c9b8ff` | Waiting: upstream change not here yet, or a certified fact that's unverified |
| Red `#e8452c` | Denied, blocked, or a source that's down |

Territories use their own three hues (blue, orange, green) so they never collide with the jobs above.

**One shape per kind,** listed in section 4.1 and section 10: cylinders for data sources, banded cards for pages, ringed spheres for entities, boxes for serving tables, glass slabs for mirrors, disc stacks for chunks, crystals for knowledge, tori for groups, icosahedra for agents, a glowing sphere for Claude, an arch for Bifrost, a padlock for SpiceDB, a gold hexagon for the Context MCP and hex discs for the other MCPs.

**Line icons.** Each kind also has a small line icon that matches its 3D shape. The icons appear in the legend, the lists and the detail panel, so the 2D views and the 3D scene share one vocabulary. No product logos: the icons describe what a thing is, not whose it is.

**Motion.** Crystals turn slowly. A ripple travels as pink light along edges and parks in lilac when it won't arrive today. A question travels down the tower as warm light, turning gold through the person's groups and red where a read is refused.

**What I'd still tune at work:** label density at real scale, and contrast of the floor labels on a projector. Both need a look in a real browser on real screens; I couldn't check the 3D rendering in a browser from here.

## 12. What to show at each zoom

| Zoom | Shows | Hidden until you zoom in |
|---|---|---|
| **Company** | System plates with freshness, mart domains and context spaces as one node each, the knowledge floor as counts by standing, groups, agents and the tower | Individual entities, pages, mirrors, chunks |
| **Domain or space** | One domain's entities and serving tables, or one space's pages, mirrors and knowledge, with the groups and agents that use them | Other domains and spaces collapse to single nodes at the edge |
| **Thing** | One entity, page or fact, its upstream, its consumers to the chosen hop depth (default 1), the facts resting on it | Everything outside the degree-of-interest neighbourhood |
| **Change** | One event's ripple, replayed, with the impact list | Nodes the change doesn't reach fade back but stay in place |
| **Question** | One question's path down the tower, with each permission check and read | The rest of the map dims to context, without hiding anything the person can read |

Search is the main way in: type an entity, page, fact, group or record and the map flies to it.

## 13. Scale limits

- **Per view: about 300 nodes and 1,000 edges.** Beyond that, aggregate to the next zoom out.
- **Chunks: never all at once.** At real scale there will be orders of magnitude more chunks than pages. Show chunk stacks only at thing zoom, and only for pages in the current answer or search.
- **Labels: about 40 at once,** placed by priority with collision culling.
- **Territories: three at once.**
- **Real counts are unknown:** dbt models, semantic entities, mirrored pages, groups and active agents at work. If entities exceed about 150, company zoom needs domain bundling on day one.
- **Rendering:** at thousands of objects, switch to instanced meshes.
- **SpiceDB:** `LookupResources` gets costly past about 10,000 results; post-filter with `CheckBulkPermissions` there.

## 14. Architecture

- **Home: a "Map" view in the Context UI.** No new app, login or deployment.
- **View model: an endpoint in the context repo's API,** computed as the caller behind Bifrost, so SpiceDB filtering happens in the retrieval layer that already does it for search.
- **Context MCP tools,** so agents and the front door get the same answers as the picture: `impact_of(change)` (who picks this up, when) and `explain_access(viewer, thing)` (the rule-by-rule walk, map and source). Both run as the caller. Asking `explain_access` about anyone but yourself is limited to groups you belong to, or to admins, because the answer reveals group membership.
- **Load decision in the tier read.** The Context MCP returns each fact's load separately from its visibility, as your promotion model asks of the tier read, and wraps quoted data with its source, space and standing and a line saying it is data, not instructions.
- **Knowledge workflow:** the `knowledge` table, a screen job (credential and secret patterns, supporting pages readable by the space's audience), and owner certification in the Knowledge tab. Every transition is an event with who and when.
- **Inputs:** dbt manifest snapshot per merge; the context graph's nodes and edges; the context repo's mirrors and chunk metadata (never embeddings in the browser); Bifrost's MCP registry; OpenMetadata lineage through the shared adapter; the event backbone's tables and freshness ledger.
- **Positions** are computed once per manifest and space version, and cached.
- **Front end:** Three.js and OrbitControls vendored into the Context UI (MIT licence), no CDN. A 2D mode (impact list, access walk, knowledge ladder, overlap matrix) works without WebGL and is the default on small screens.
- **AIM stays the data catalog view.** Both read the same OpenMetadata adapter.

## 15. Phased plan

| Phase | What ships | Gate |
|---|---|---|
| 0 (done) | Synthetic prototype v2, checks, smoke test | 42/42 checks, 13/13 controls |
| 1 | Read-only Map view from the real dbt manifest, the context repo's mirror metadata and Bifrost's registry. No events, no usage, no chunks. Data platform as the only audience | Impact sets match the manifest oracle for every entity |
| 2 | Access tab and `explain_access` against SpiceDB with a read-only permissions account, groups first, then the caller themselves | Permission walk matches SpiceDB for every group and a sample of things; zero-leak suite at zero |
| 3 | Knowledge ladder: `knowledge` table, screen, owner certification, derived load in the tier read; Slack FAQ converter proposals land here | The promotion-rule and load checks pass on real events; nothing unscreened ever reaches the Context MCP's answer; nothing outside the caller's own standards loads as instructions |
| 4 | Event replay from the event backbone's synthetic NCR pilot, page edits re-embedding, freshness ledger | Replay fold equals final state; predicted vs observed pickups logged |
| 5 | Ask replay for the caller's own questions, from front door traces: hops, checks and pointers only, no prompt or page text | Shown only to the person who asked |
| 6 | Reports from OpenMetadata; group usage edges; territories on real groups | Report lineage matches AIM's; Cyber and Legal okay if job logs are used |
| 7 | Live events | Task test passed (section 16) |

## 16. Eval suite and fitness functions

Register a `hive-mind` suite in the eval ledger.

| Check | Oracle | Gate |
|---|---|---|
| Zero leak | SpiceDB as each group and sampled users: the view model holds nothing they can't read, and no count, title, label, system or path hints at it | Hard gate, zero |
| Permission walk | An independent walk of clauses and nesting from the raw read rules, for every viewer, thing and time | Exact match, with valid paths |
| AND and nesting | Fixed cases: MRB board reads through Engineering; Quality can't read MRB minutes | Exact |
| Filter before scoring | Every scored chunk is readable by the asker | Hard gate, zero |
| No page text | Scan every mirror, chunk and payload | Hard gate, zero |
| Source is authoritative | Reads go to the source as the person; map lag never exceeds the sync window | Exact; window set by you |
| Promotion rules | Injected bad events: machine, author, wrong owner, unscreened, blocked | All refused |
| Never serve untrusted facts | Asks across the day | Zero unscreened, blocked or deprecated facts served |
| Load decision | An independent rule over every person, time and fact: instructions only for a screened, verified, up-to-date standard in one of the caller's own spaces | Hard gate, exact |
| Impact correctness | Closure of `child_map` plus `uses`, `triggers`, `mirrors`, `supports` on the visible subgraph | Exact |
| No ripple on join keys | FK edges never appear in a ripple | Exact |
| Pickup accuracy | Observed pickup times | Median error under one cadence interval (placeholder) |
| Determinism and replay fold | Same inputs, same view; replaying a day equals folding it | Exact |
| Performance | View model under 500 ms; 30 fps at 300 nodes on a standard work laptop (placeholders) | Budget |
| Known-bad controls | The 13 in section 17 | All caught |
| Task test | 6 to 8 people, four tasks (who does this change affect; can this person read this and why; what does Claude know about X and is it certified; what do these two groups share), 3D map vs the 2D views alone | Ship 3D only if it ties or wins on accuracy and people prefer it |

## 17. Prototype results

- **Data:** 131 nodes and 163 edges: 8 system plates, 13 data source objects, 13 pages and files (3 in SharePoint), 13 mirrors, 41 chunks, 16 entities, 4 serving tables, 9 knowledge facts, 9 groups plus Engineering as a nested parent, 3 agents and 9 tower pieces. 9 record and page events and 10 knowledge events across one day, including an ERP outage from 11:00 to 12:20, a dbt definition change to supplier, a page edit and a SharePoint sharing change.
- **Checks:** 42 of 42 pass (`results/checks-log.md`). It includes the step table and Context MCP payload for each demo question, the knowledge standings through the day, and the ripple table for every event. The permission walk alone compares 5,460 answers against an independent oracle, and the load check compares 431 fact loads (76 as instructions, 355 as quoted data) across six people and six times of day.
- **Known-bad controls, all 13 caught:** a working team grants access; dim instead of filter; rules joined with OR instead of AND; nesting ignored; score everything then filter; a mirror keeps page text; Claude trusts the map instead of the source; the author may certify; the screen may certify; any certified fact loads as instructions whatever its space; ripple along join keys; propagation on the full graph under view-as; counts include hidden dependents.
- **Smoke test:** `smoke.js` runs the page script headless with real Three.js and a stubbed renderer, and again with WebGL off. It plays all three questions step by step, fills the access grid (13 viewers by 42 things: 372 can, 174 cannot), checks the SharePoint audit at 15:00 by source and by map, walks the knowledge ladder at three times, replays all nine events, switches every view-as option, plays the day, toggles layers, searches, flies the camera and sweeps the pointer. No errors.
- **Not checked:** how the 3D scene renders in a real browser. I couldn't run one from here.

## 18. Risks

| Risk | Mitigation |
|---|---|
| It becomes a screensaver: impressive, not used | Task test gate; a 2D list beside every view; search as the main entry |
| Leaks through shapes, counts, edges or ranking | Server-side view model; filter before scoring; zero-leak suite as a hard gate; derived-node rule |
| **Pointer leak during the sync window.** When sharing narrows at a source, the context repo can still return a pointer (title and section, never text) until the next sync | Event-driven sync from each source's webhooks where they exist, a short window as the gate, and an option to have the Context MCP check pointers to recently changed pages at the source before returning them. Your call on the window |
| Embeddings can be partly inverted back to text | Chunks carry the page's read rules, live inside the boundary, and are never sent to the browser |
| Shared text framed as directives for people outside its space | Load is derived per caller: only the caller's own spaces' standards load as instructions, and everything else comes back as quoted, labelled data |
| A wrong fact gets certified and Claude repeats it | Only the space owner certifies; the author and machines can't; any page edit unverifies; Claude cites the page for anything unverified |
| Owners become a bottleneck and the queue rots | Screened facts are still served, flagged as not certified; the Knowledge tab shows each owner their queue; stale candidates expire (a number for you to set) |
| Reads as surveillance | Groups only, never people; Ask replay shown only to the person who asked; usage aggregated with a minimum group size |
| `explain_access` reveals who is in which group | Limited to your own groups or admins |
| Predicted pickup times are wrong | Predicted and observed side by side; the pickup-accuracy gate |
| Hairball at real scale | Zoom levels, domain and space bundling, chunks only at thing zoom, 300-node budget |
| Events aren't live yet | Phases 1 to 3 need no events |
| Two lineage stacks, AIM's and this one | One OpenMetadata adapter, called by both |
| SharePoint isn't reachable inside the boundary today | The tower is drawn from Bifrost's registry, so a missing MCP simply doesn't appear; nothing is assumed |

## 19. Open questions only you can answer

1. **Who looks first:** data platform engineers checking impact, or leaders seeing how context flows? It sets the default zoom.
2. **What a group is:** SpiceDB groups, directory groups, or org-chart departments?
3. **Usage source:** group-level usage from BigQuery job logs (aggregated, with Cyber and Legal's okay), or declared dbt exposures only?
4. **First real change:** the NCR status-change pilot, or a dbt definition change?
5. **Context UI today:** a running app this view can join, or would the Map be its first screen?
6. **Who certifies:** the space admin in each system, or a named owner group per space in the context repo?
7. **SharePoint:** is there a SharePoint MCP behind Bifrost today, which tenant does it reach, and is SharePoint content in scope for the context repo at all?
8. **Sync window:** how stale may read keys in the map be? The prototype uses 15 minutes.
9. **Page text in the repo:** keep pointers only (the prototype), or store chunk text for speed and accept a second copy of controlled data?
10. **Unverified standards:** your promotion model loads a space's standard as instructions. The prototype adds that it must also be verified and up to date. Keep that stricter rule, or let an unverified standard still load?

## 20. Build prompt

Paste into Claude Code at work.

```
You are building phase 1 of the "company hive mind" Map: a read-only, layered 3D view inside the
Context UI (the context repo's front end). It shows source systems, mart entities, the context
repo's mirrored pages, certified knowledge, groups and agents, and the access path from Claude
through Bifrost, the Context MCP and SpiceDB to each system's MCP. Start from the prototype in
proposals/hive-mind/ (index.html, model.js, app.js, checks.js, smoke.js, README.md) and the spec
proposals/2026-12-04-hive-mind-graph.md (version 2). Read both fully first.

Inventory before building
- Find the context repo, its API, the Context UI and the Context MCP as they actually exist:
  framework, routing, sign-in, detail panel, how SpiceDB filtering is applied, how Bifrost serves
  the MCP servers, and the Context MCP's retrieval tool (the prototype calls it resolve_context).
  Report what exists before writing code. If the Context UI does not exist yet, stop and report;
  do not scaffold a new app.
- Find the context repo's Postgres schema: mirrors, chunks (pgvector), read keys, and any
  knowledge or claims table. Report whether page text is stored anywhere. Do not change it.
- List the MCP servers registered in Bifrost and which system each reaches. Report whether a
  SharePoint MCP exists.
- Find AIM's constellation and any server-side OpenMetadata adapter. If one exists, plan to call
  it; do not build a second lineage integration.

Hard rules
- Read-only everywhere. Never write to dbt, BigQuery, SpiceDB, OpenMetadata, the context repo,
  Bifrost or any source system.
- Synthetic data first. Run every check against the prototype data before touching real metadata.
- Everything stays inside the company's ITAR GCP boundary. No new SaaS vendors, no external APIs,
  no CDN: vendor three@0.147.0 build/three.min.js and examples/js/controls/OrbitControls.js into
  the Context UI and load the local copies.
- Never draw or store anything per person. Groups only.
- The view model is computed server-side as the caller, in the retrieval layer that already
  applies SpiceDB for the Context MCP. Hidden nodes never reach the browser. View-as filters; it
  never dims, and counts never include hidden items.
- Never send embeddings or page text to the browser.
- Load is derived, never stored or set: a fact loads as instructions only when it is the screened,
  verified, up-to-date standard in one of the caller's own spaces. Everything else the caller can see
  comes back as quoted, labelled data. Follow paul-os-retrieval/context-promotion-alternative-model.md.

Steps
1. Port model.js into the context repo's API language with the same functions (build, check, retrieve,
   visibleSet, lag, propagate, stateAt, knowledgeAt, loadDecision, askView, viewModel). Port checks.js
   too and keep all 42 checks passing and all 13 known-bad controls caught against the prototype data.
2. Write loaders that emit nodes and edges in the spec's data model (section 4): from a dbt
   manifest.json snapshot (entities, serving tables, sources, domains from dbt groups, FK edges
   that never propagate); from the context repo (mirror metadata and read keys, no text, no
   embeddings); and from Bifrost's registry (the tower).
3. Compute fixed positions per manifest and space version: floors at 0, 65, 135, 205; data
   plates left, document plates right; the tower beside the floors. Deterministic and cached.
4. Add an impact oracle (closure of child_map plus mirrors and supports) and check every ripple
   against it.
5. Add /map?zoom=company|domain|thing&focus=<id> under the 300-node budget, and Context MCP tools
   impact_of and explain_access that return the same answers as JSON. explain_access about anyone
   but the caller is limited to the caller's own groups, or to admins.
6. Add the Map view to the Context UI with the prototype's scene, shapes, icons, palette and tabs
   (Ask, Access, Knowledge, Changes, Groups), inside the Context UI's shell and detail panel. In
   phase 1 the Ask tab shows only the synthetic demo questions. Keep the 2D lists, and make 2D the
   default on small screens.
7. Register a "hive-mind" suite in the eval ledger with the checks from spec section 16. Leave the
   zero-leak and permission-walk suites pending until a read-only permissions account exists.
8. Write results to proposals/hive-mind/results/ and stop. Do not deploy.

Ask before: reading BigQuery job logs, calling OpenMetadata, connecting to SpiceDB with a real
account, reading the context repo's chunk table, reading front door traces, or reading any source
system.
```

## 21. Sources

- Ware and Mitchell, Reevaluating stereo and motion cues for visualizing graphs in three dimensions (2005): https://scholars.unh.edu/ccom/355
- Munzner, rules of thumb including "no unjustified 3D": https://www.cs.ubc.ca/~tmm/courses/436V-20/slides/rulesofthumb.pdf
- Heer and Robertson, Animated Transitions in Statistical Data Graphics (2007): https://idl.uw.edu/papers/animated-transitions
- Collins, Penn and Carpendale, Bubble Sets (2009): https://innovis.cpsc.ucalgary.ca/Research/BubbleSets
- van Ham and Perer, Search, Show Context, Expand on Demand (2009): https://dig.cmu.edu/publications/2009-doigraphs.html
- DataHub impact analysis: https://docs.datahub.com/docs/act-on-metadata/impact-analysis
- Dataplex data lineage: https://docs.cloud.google.com/dataplex/docs/about-data-lineage
- Dataplex quotas: https://docs.cloud.google.com/dataplex/docs/quotas
- Assured Workloads supported products: https://docs.cloud.google.com/assured-workloads/docs/supported-products
- ITAR restrictions and limitations: https://docs.cloud.google.com/assured-workloads/docs/itar-restrictions-limitations
- dbt manifest.json: https://docs.getdbt.com/reference/artifacts/manifest-json
- dbt entities: https://docs.getdbt.com/docs/build/entities
- SpiceDB querying data: https://authzed.com/docs/spicedb/concepts/querying-data
- SpiceDB relationships and subject relations: https://authzed.com/docs/spicedb/concepts/relationships
- pgvector 0.8.0 release (iterative index scans, overfiltering): https://www.postgresql.org/about/news/pgvector-080-released-2952
- Morris et al., Text Embeddings Reveal (Almost) As Much As Text (2023): https://arxiv.org/abs/2310.06816v1
- Your promotion model: `paul-os-retrieval/context-promotion-alternative-model.md` (November 19)
- Earlier specs this builds on: `proposals/2026-12-02-live-data-event-backbone.md`, `data-mart-shape/data-mart-shape-decision-brief.md`, `context-graph-rebac/context-graph-architecture-one-page.md`, the Slack FAQ converter spec
