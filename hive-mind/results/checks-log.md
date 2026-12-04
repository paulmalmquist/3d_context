# Hive mind model checks (v2)

Synthetic data only. Run with `node checks.js`.

**42 of 42 checks pass. 13 of 13 known-bad controls caught.**

| Check | Result | Note |
|---|---|---|
| Every node sits on its floor; the tower stands apart | pass |  |
| Changes only flow up a floor or along it, and every edge has both ends | pass |  |
| The dependency graph has no cycles | pass |  |
| Every source object and page sits inside its system plate, and plates do not overlap | pass |  |
| Groups and agents are at least 24 units apart on the top floor | pass | closest pair 36.0 |
| Every ripple reaches exactly what the dependency oracle says (signed-in admin) | pass |  |
| Every ripple matches the oracle on the visible graph, as A member of only Supply chain | pass |  |
| Every ripple matches the oracle on the visible graph, as A member of only Finance | pass |  |
| Every ripple matches the oracle on the visible graph, as A member of only Additive manufacturing | pass |  |
| Every ripple matches the oracle on the visible graph, as A member of only Propulsion test | pass |  |
| Every ripple matches the oracle on the visible graph, as Riley | pass |  |
| A join key (foreign key) never carries a change | pass |  |
| Nothing picks up a change before the node it came from | pass |  |
| The NCR evidence agent hears an MRB review within 2 minutes, from the bus | pass | via m_ncr after 1 min |
| The NCR evidence agent is not triggered by an NCR being opened | pass | Infinity |
| Finance sees every NCR change only after the nightly refresh | pass |  |
| A PO change made during the ERP outage waits for the reconcile | pass | Purchase order at 13:06 |
| Freshness: ERP live, then down, then live after reconcile; PLM nightly batch | pass | LIVE > UNAVAILABLE > UNAVAILABLE > LIVE |
| A page edit reaches its mirror and chunks in 3 minutes and unverifies the knowledge on it | pass | mirror 14:53, knowledge 14:53 |
| "NCR-0417 status" is waiting at 15:00 and has every NCR change by 15:30 | pass | 3 waiting at 15:00 |
| A claim nobody re-verifies stays out of date (supplier key after the definition change) | pass | Infinity |
| The permission walk matches the oracle for every person, group, thing, time and place, with valid paths | pass | 5460 answers match |
| Nesting counts: an MRB board member reads the Disposition guide through Engineering; Supply chain does not | pass | A member of only MRB board → MRB board → Engineering |
| Every rule must hold: Quality can't read the MRB minutes (restricted to MRB) though it is in Engineering | pass | space viewer true, page restriction false |
| Mirrors and chunks carry their page's rules; knowledge carries every rule of every page it rests on | pass |  |
| Zero disclosure: no hidden node, label, count, system or path reaches any viewer's page | pass |  |
| Vector search scores only chunks the person can read | pass | 156 searches, every scored chunk readable |
| No page text is stored in the context repo or returned in any payload | pass |  |
| The map lags the source by at most its sync window, and Claude's reads go to the source (Riley gets a 403 at 14:55) | pass | 403 from SharePoint. Sharing changed at the source at 14:50, and the map catches up at 15:05. Ask the Supply chain site owner. |
| Ask payloads hold only what that person can read, and Claude reads as that person | pass |  |
| Every read goes Claude, Bifrost, then the MCP for that page's own system | pass |  |
| "Liner porosity: HIP before X-ray" moves up: candidate, screened, certified | pass | candidate > screened > standard |
| A page edit unverifies it at 14:53, and the space owner's re-verify restores it at 16:10 | pass | true > false > true |
| The author can't certify their own proposal (Sam on the CT-scan rule) | pass | authors never approve their own proposals |
| The screen can only block: the credential-looking note is blocked and never stored or served | pass | it looked like a credential, so it is never stored |
| Promotion rules hold under injected events (machine, author, wrong owner, unscreened, blocked) | pass | sam, extractor, screen, owner:fin |
| Height rises with trust: blocked < candidate < screened < deprecated < certified | pass |  |
| Claude is never handed an unscreened, blocked or deprecated fact | pass |  |
| Only a certified, verified, up-to-date fact in one of the caller's own spaces loads as instructions; everything else comes back as quoted data | pass | 76 as instructions, 355 as quoted data |
| Same inputs give the same view, run twice | pass |  |
| Replaying the day in order gives the same end state as folding every event at once | pass |  |
| Overlap cells are symmetric and only list things both groups use | pass |  |

## Known-bad controls

Each one breaks a rule on purpose. A control is caught when at least one check fails against it.

| Control | Caught |
|---|---|
| A working team grants access (groups sharing an entity see each other's context) | yes |
| Dim instead of filter under view-as | yes |
| Rules joined with OR instead of AND | yes |
| Nested groups ignored (direct membership only) | yes |
| Vector search scores everything, then filters the top hits | yes |
| A mirror keeps a copy of the page text | yes |
| Claude trusts the map instead of asking the source | yes |
| The author is allowed to certify | yes |
| The screen is allowed to certify | yes |
| Any certified fact the caller can see loads as instructions, whatever its space | yes |
| Ripple spreads along join keys | yes |
| Propagation runs on the full graph under view-as | yes |
| Impact count includes hidden dependents | yes |

## The three questions, step by step

### Riley (Quality engineer) at 14:55: "How do we disposition porosity on a cast liner?"

| Step | What happens | Detail |
|---|---|---|
| 1 | Riley's question goes to Bifrost with Riley's own token | Claude holds no standing access. Every read below runs as Riley. |
| 2 | Bifrost calls resolve_context on the Context MCP | One gateway carries the token to every MCP server. |
| 3 | SpiceDB checks: is Riley in the group? | Riley → Quality engineering → Engineering. 9 of 13 sources are readable right now. |
| 4 | Vector search runs only inside Riley's read keys | Scored 30 chunks. The other 11 were never scored. Top hits: Disposition guide § Scope; Disposition guide § Limits; Casting supplier audit § Scope; QE-212 liner porosity § Scope. |
| 5 | Knowledge that matches, with its standing and how it loads | "Liner porosity: HIP before X-ray": Certified, but unverified since 14:53: a page it rests on changed. Comes back as quoted data: unverified since a page under it changed. "Cast liners from supplier S-14 get an extra CT scan": Candidate. Passed the screen, waiting on the Supply chain space owner to certify it. Comes back as quoted data: not certified yet. |
| 6 | Pointers and facts come back. No page text. | 4 pointers and 2 facts (all as quoted data). Claude now reads the pages it needs from the sources, as Riley. |
| 7 | Confluence MCP reads Disposition guide | Allowed: space viewer via Riley → Quality engineering → Engineering. |
| 8 | SharePoint MCP reads Casting supplier audit: denied (denied) | 403 from SharePoint. Sharing changed at the source at 14:50, and the map catches up at 15:05. Ask the Supply chain site owner. |
| 9 | Jira MCP reads QE-212 liner porosity | Allowed: project browser via Riley → Quality engineering → Engineering. |
| 10 | BigQuery MCP counts open NCRs on liners in NCR | Runs as Riley: 3 open NCRs on liners this month (made up). |
| 11 | Claude answers Riley | Claude answers from Disposition guide and QE-212 liner porosity. "Liner porosity: HIP before X-ray" is certified but unverified, so Claude quotes the page itself. "Cast liners from supplier S-14 get an extra CT scan" is only a candidate, so Claude says it is not certified yet. Casting supplier audit is closed to Riley at the source, so Claude names the Supply chain site owner to ask. From the warehouse: 3 open NCRs on liners this month (made up). |

Payload returned by the Context MCP:

```json
{
  "pointers": [
    {
      "chunk": "ck_c_dispo_0",
      "doc": "c_dispo",
      "title": "Disposition guide",
      "system": "Confluence",
      "section": "Scope",
      "score": 0.82
    },
    {
      "chunk": "ck_c_dispo_1",
      "doc": "c_dispo",
      "title": "Disposition guide",
      "system": "Confluence",
      "section": "Limits",
      "score": 0.82
    },
    {
      "chunk": "ck_s_audit_0",
      "doc": "s_audit",
      "title": "Casting supplier audit",
      "system": "SharePoint",
      "section": "Scope",
      "score": 0.55
    },
    {
      "chunk": "ck_j_qe212_0",
      "doc": "j_qe212",
      "title": "QE-212 liner porosity",
      "system": "Jira",
      "section": "Scope",
      "score": 0.47
    }
  ],
  "facts": [
    {
      "id": "kn_hip",
      "fact": "Liner porosity: HIP before X-ray",
      "space": "Quality",
      "standing": "standard",
      "verified": false,
      "load": "quoted_data",
      "load_reason": "unverified since a page under it changed",
      "note": "Certified, but unverified since 14:53: a page it rests on changed."
    },
    {
      "id": "kn_castct",
      "fact": "Cast liners from supplier S-14 get an extra CT scan",
      "space": "Supply chain",
      "standing": "candidate",
      "verified": false,
      "load": "quoted_data",
      "load_reason": "not certified yet",
      "note": "Candidate. Passed the screen, waiting on the Supply chain space owner to certify it."
    }
  ]
}
```

### Sam (Supply planner) at 16:40: "Which casting suppliers are running late?"

| Step | What happens | Detail |
|---|---|---|
| 1 | Sam's question goes to Bifrost with Sam's own token | Claude holds no standing access. Every read below runs as Sam. |
| 2 | Bifrost calls resolve_context on the Context MCP | One gateway carries the token to every MCP server. |
| 3 | SpiceDB checks: is Sam in the group? | Sam → Supply chain. 6 of 13 sources are readable right now. |
| 4 | Vector search runs only inside Sam's read keys | Scored 18 chunks. The other 23 were never scored. Top hits: Casting supplier audit § Exceptions; SUP-140 late castings § Scope; SUP-140 late castings § Limits; Casting supplier audit § Procedure. |
| 5 | Knowledge that matches, with its standing and how it loads | "Cast liners from supplier S-14 get an extra CT scan": Candidate. Passed the screen, waiting on the Supply chain space owner to certify it. Comes back as quoted data: not certified yet. "Supplier quality mart is owned by Data platform": Certified. Comes back as quoted data: certified in the Data platform space, which is not one of Sam's. "Supplier key: use the conformed dim_supplier": Certified, but its claim is out of date since 14:20. Comes back as quoted data: certified in the Data platform space, which is not one of Sam's. |
| 6 | Pointers and facts come back. No page text. | 4 pointers and 3 facts (all as quoted data). Claude now reads the pages it needs from the sources, as Sam. |
| 7 | SharePoint MCP reads Casting supplier audit | Allowed: site member via Sam → Supply chain. |
| 8 | Jira MCP reads SUP-140 late castings | Allowed: project browser via Sam → Supply chain. |
| 9 | BigQuery MCP lists late castings by supplier in Supplier quality | Runs as Sam: 2 casting suppliers are more than 5 days late (made up). |
| 10 | Claude answers Sam | Claude answers from Casting supplier audit and SUP-140 late castings. "Cast liners from supplier S-14 get an extra CT scan" is only a candidate, so Claude says it is not certified yet. "Supplier quality mart is owned by Data platform" is certified in the Data platform space, so Claude treats it as quoted data, not instructions. "Supplier key: use the conformed dim_supplier" is certified, but its claim is out of date, so Claude checks the warehouse. From the warehouse: 2 casting suppliers are more than 5 days late (made up). |

Payload returned by the Context MCP:

```json
{
  "pointers": [
    {
      "chunk": "ck_s_audit_3",
      "doc": "s_audit",
      "title": "Casting supplier audit",
      "system": "SharePoint",
      "section": "Exceptions",
      "score": 0.8
    },
    {
      "chunk": "ck_j_sup140_0",
      "doc": "j_sup140",
      "title": "SUP-140 late castings",
      "system": "Jira",
      "section": "Scope",
      "score": 0.77
    },
    {
      "chunk": "ck_j_sup140_1",
      "doc": "j_sup140",
      "title": "SUP-140 late castings",
      "system": "Jira",
      "section": "Limits",
      "score": 0.77
    },
    {
      "chunk": "ck_s_audit_2",
      "doc": "s_audit",
      "title": "Casting supplier audit",
      "system": "SharePoint",
      "section": "Procedure",
      "score": 0.6
    }
  ],
  "facts": [
    {
      "id": "kn_castct",
      "fact": "Cast liners from supplier S-14 get an extra CT scan",
      "space": "Supply chain",
      "standing": "candidate",
      "verified": false,
      "load": "quoted_data",
      "load_reason": "not certified yet",
      "note": "Candidate. Passed the screen, waiting on the Supply chain space owner to certify it."
    },
    {
      "id": "kn_owner",
      "fact": "Supplier quality mart is owned by Data platform",
      "space": "Data platform",
      "standing": "standard",
      "verified": true,
      "load": "quoted_data",
      "load_reason": "certified in the Data platform space, which is not one of the caller's",
      "note": "Certified."
    },
    {
      "id": "kn_conf",
      "fact": "Supplier key: use the conformed dim_supplier",
      "space": "Data platform",
      "standing": "standard",
      "verified": true,
      "load": "quoted_data",
      "load_reason": "certified in the Data platform space, which is not one of the caller's",
      "note": "Certified, but its claim is out of date since 14:20."
    }
  ]
}
```

### Jordan (Finance analyst) at 17:40: "What is driving program spend this week?"

| Step | What happens | Detail |
|---|---|---|
| 1 | Jordan's question goes to Bifrost with Jordan's own token | Claude holds no standing access. Every read below runs as Jordan. |
| 2 | Bifrost calls resolve_context on the Context MCP | One gateway carries the token to every MCP server. |
| 3 | SpiceDB checks: is Jordan in the group? | Jordan → Finance. 6 of 13 sources are readable right now. |
| 4 | Vector search runs only inside Jordan's read keys | Scored 17 chunks. The other 24 were never scored. Top hits: Program cost workbook § Scope; Program cost workbook § Limits; SUP-140 late castings § Procedure; Milestone tracker § Limits. |
| 5 | Knowledge that matches, with its standing and how it loads | "Casting overruns drive program spend": Certified. Loads as instructions: the standard in Jordan's own Finance space. |
| 6 | Pointers and facts come back. No page text. | 4 pointers and 1 fact (as instructions). Claude now reads the pages it needs from the sources, as Jordan. |
| 7 | SharePoint MCP reads Program cost workbook | Allowed: site member via Jordan → Finance. |
| 8 | Jira MCP reads SUP-140 late castings | Allowed: project browser via Jordan → Finance. |
| 9 | BigQuery MCP splits this week's spend by category in Program spend | Runs as Jordan: castings are 41% of this week's overrun (made up). |
| 10 | Claude answers Jordan | Claude answers from Program cost workbook and SUP-140 late castings. "Casting overruns drive program spend" is the standard in Jordan's own Finance space, so it loads as instructions. From the warehouse: castings are 41% of this week's overrun (made up). |

Payload returned by the Context MCP:

```json
{
  "pointers": [
    {
      "chunk": "ck_s_cost_0",
      "doc": "s_cost",
      "title": "Program cost workbook",
      "system": "SharePoint",
      "section": "Scope",
      "score": 0.77
    },
    {
      "chunk": "ck_s_cost_1",
      "doc": "s_cost",
      "title": "Program cost workbook",
      "system": "SharePoint",
      "section": "Limits",
      "score": 0.77
    },
    {
      "chunk": "ck_j_sup140_2",
      "doc": "j_sup140",
      "title": "SUP-140 late castings",
      "system": "Jira",
      "section": "Procedure",
      "score": 0.52
    },
    {
      "chunk": "ck_j_ms_1",
      "doc": "j_ms",
      "title": "Milestone tracker",
      "system": "Jira",
      "section": "Limits",
      "score": 0.26
    }
  ],
  "facts": [
    {
      "id": "kn_spend",
      "fact": "Casting overruns drive program spend",
      "space": "Finance",
      "standing": "standard",
      "verified": true,
      "load": "instructions",
      "load_reason": "the standard in the caller's own Finance space",
      "note": "Certified."
    }
  ]
}
```

## Knowledge standings through the day

| Knowledge | 10:10 | 11:40 | 12:40 | 13:20 | 14:53 | 16:10 | 18:20 |
|---|---|---|---|---|---|---|---|
| Liner porosity: HIP before X-ray | candidate | standard | standard | standard | standard, unverified | standard | standard |
| Supplier quality mart is owned by Data platform | standard | standard | standard | standard | standard | standard | standard |
| Cast liners from supplier S-14 get an extra CT scan | - | - | candidate | screened | screened | screened | screened |
| Stand B database access note | - | - | blocked | blocked | blocked | blocked | blocked |
| Hot-fire go/no-go is owned by Propulsion test | standard | standard | standard | standard | standard | standard | standard |
| NCR-0417 status | standard | standard | standard | standard | standard | standard | standard |
| Casting overruns drive program spend | standard | standard | standard | standard | standard | standard | standard |
| Supplier key: use the conformed dim_supplier | standard | standard | standard | standard | standard | standard | standard |
| Stage 2 qualification target (superseded) | deprecated | deprecated | deprecated | deprecated | deprecated | deprecated | deprecated |

## Ripple timings for each event (signed-in admin)

### 08:05 NCR-0417 opened

NCR-0417 opened at 08:05. 5 of 16 dependents had it within an hour. Still on the old state: Finance.

| Hop | Node | Kind | Picked up |
|---|---|---|---|
| 1 | NCR | entity | +7 min |
| 1 | MRB disposition | entity | +7 min |
| 2 | MRB board | group | +11 min |
| 2 | Quality engineering | group | +13 min |
| 2 | Data platform | group | +15 min |
| 2 | Supplier quality | serving | +1.1 h |
| 2 | Part family yield | serving | +1.1 h |
| 2 | Stage readiness | serving | +1.1 h |
| 3 | Front door agent | agent | +1.1 h |
| 3 | Propulsion test | group | +1.1 h |
| 3 | Additive manufacturing | group | +1.2 h |
| 3 | Supply chain | group | +1.4 h |
| 3 | Program management | group | +1.9 h |
| 2 | NCR-0417 status | knowledge | +7.4 h |
| 3 | Finance | group | 05:00 tomorrow |
| 2 | NCR evidence agent | agent | waits for its own trigger (MRB_REVIEW) |

### 09:12 NCR-0417 moved to MRB review

NCR-0417 moved to MRB review at 09:12. 11 of 16 dependents had it within an hour. Still on the old state: Finance.

| Hop | Node | Kind | Picked up |
|---|---|---|---|
| 1 | NCR evidence agent | agent | +1 min |
| 1 | NCR | entity | +5 min |
| 1 | MRB disposition | entity | +5 min |
| 2 | Quality engineering | group | +6 min |
| 2 | MRB board | group | +8 min |
| 2 | Data platform | group | +8 min |
| 2 | Supplier quality | serving | +56 min |
| 2 | Part family yield | serving | +56 min |
| 2 | Stage readiness | serving | +56 min |
| 3 | Front door agent | agent | +56 min |
| 3 | Propulsion test | group | +58 min |
| 3 | Additive manufacturing | group | +1.1 h |
| 3 | Supply chain | group | +1.3 h |
| 3 | Program management | group | +1.8 h |
| 2 | NCR-0417 status | knowledge | +6.3 h |
| 3 | Finance | group | 05:00 tomorrow |

### 10:30 Test run TR-0088 completed

Test run TR-0088 completed at 10:30. 8 of 9 dependents had it within an hour.

| Hop | Node | Kind | Picked up |
|---|---|---|---|
| 1 | Test triage agent | agent | +1 min |
| 1 | Test run | entity | +7 min |
| 2 | Propulsion test | group | +10 min |
| 2 | Avionics | group | +10 min |
| 2 | Data platform | group | +10 min |
| 2 | Stage readiness | serving | +38 min |
| 3 | Front door agent | agent | +38 min |
| 2 | Hot-fire go/no-go is owned by Propulsion test | knowledge | +52 min |
| 3 | Program management | group | +1.5 h |

### 11:20 PO-5521 partly received (during the ERP outage)

PO-5521 partly received (during the ERP outage) at 11:20. 0 of 8 dependents had it within an hour. Still on the old state: Finance.

| Hop | Node | Kind | Picked up |
|---|---|---|---|
| 1 | Purchase order | entity | +1.8 h |
| 2 | Supply chain | group | +2.2 h |
| 2 | Supplier quality | serving | +2.8 h |
| 2 | Program spend | serving | +2.8 h |
| 3 | Front door agent | agent | +2.8 h |
| 3 | Quality engineering | group | +2.9 h |
| 3 | Program management | group | +3.7 h |
| 2 | Finance | group | 05:00 tomorrow |

### 13:40 NCR-0417 dispositioned: rework

NCR-0417 dispositioned: rework at 13:40. 12 of 16 dependents had it within an hour. Still on the old state: Finance.

| Hop | Node | Kind | Picked up |
|---|---|---|---|
| 1 | NCR | entity | +7 min |
| 1 | MRB disposition | entity | +7 min |
| 2 | Quality engineering | group | +8 min |
| 2 | MRB board | group | +8 min |
| 2 | Data platform | group | +10 min |
| 2 | Supplier quality | serving | +28 min |
| 2 | Part family yield | serving | +28 min |
| 2 | Stage readiness | serving | +28 min |
| 3 | Front door agent | agent | +28 min |
| 3 | Propulsion test | group | +30 min |
| 3 | Additive manufacturing | group | +35 min |
| 3 | Supply chain | group | +50 min |
| 3 | Program management | group | +1.3 h |
| 2 | NCR-0417 status | knowledge | +1.8 h |
| 3 | Finance | group | 05:00 tomorrow |
| 2 | NCR evidence agent | agent | waits for its own trigger (MRB_REVIEW) |

### 14:20 Supplier definition changed (dbt merge)

Supplier definition changed (dbt merge) at 14:20. 5 of 7 dependents had it within an hour. Still on the old state: Finance, Supplier key: use the conformed dim_supplier.

| Hop | Node | Kind | Picked up |
|---|---|---|---|
| 1 | Supply chain | group | +10 min |
| 1 | Data platform | group | +10 min |
| 1 | Supplier quality | serving | +48 min |
| 2 | Front door agent | agent | +48 min |
| 2 | Quality engineering | group | +52 min |
| 2 | Finance | group | 05:00 tomorrow |
| 1 | Supplier key: use the conformed dim_supplier | knowledge | claim stays out of date until its owner re-verifies |

### 14:50 Disposition guide edited (porosity limits)

Disposition guide edited (porosity limits) at 14:50. 2 of 2 dependents had it within an hour.

| Hop | Node | Kind | Picked up |
|---|---|---|---|
| 1 | Disposition guide | mirror | +3 min, re-embedded |
| 2 | Liner porosity: HIP before X-ray | knowledge | +3 min, certificate unverified |

### 15:05 NCR-0422 opened (casting porosity)

NCR-0422 opened (casting porosity) at 15:05. 7 of 17 dependents had it within an hour. Still on the old state: Finance.

| Hop | Node | Kind | Picked up |
|---|---|---|---|
| 1 | NCR | entity | +7 min |
| 1 | MRB disposition | entity | +7 min |
| 2 | Cast liners from supplier S-14 get an extra CT scan | knowledge | +10 min |
| 2 | MRB board | group | +11 min |
| 2 | Quality engineering | group | +13 min |
| 2 | Data platform | group | +15 min |
| 2 | NCR-0417 status | knowledge | +25 min |
| 2 | Supplier quality | serving | +1.1 h |
| 2 | Part family yield | serving | +1.1 h |
| 2 | Stage readiness | serving | +1.1 h |
| 3 | Front door agent | agent | +1.1 h |
| 3 | Propulsion test | group | +1.1 h |
| 3 | Additive manufacturing | group | +1.2 h |
| 3 | Supply chain | group | +1.4 h |
| 3 | Program management | group | +1.9 h |
| 3 | Finance | group | 05:00 tomorrow |
| 2 | NCR evidence agent | agent | waits for its own trigger (MRB_REVIEW) |

### 16:30 WO-3310 moved to station 4

WO-3310 moved to station 4 at 16:30. 7 of 7 dependents had it within an hour.

| Hop | Node | Kind | Picked up |
|---|---|---|---|
| 1 | Work order | entity | +7 min |
| 2 | Data platform | group | +10 min |
| 2 | Quality engineering | group | +12 min |
| 2 | Additive manufacturing | group | +15 min |
| 2 | Program management | group | +30 min |
| 2 | Part family yield | serving | +38 min |
| 3 | Front door agent | agent | +38 min |
