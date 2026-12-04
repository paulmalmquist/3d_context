# Hive mind model checks (v2.1, on the shared knowledge ladder)

Synthetic data only. Run with `node checks.js`.

**59 of 59 checks pass. 45 of 45 known-bad controls caught.**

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
| A page edit reaches its mirror and chunks in 3 minutes and raises a doubt on the knowledge resting on it | pass | mirror 14:53, knowledge 14:53 |
| "NCR-0417 status" is waiting at 15:00 and has every NCR change by 15:30 | pass | 3 waiting at 15:00 |
| A claim nobody re-verifies stays out of date (supplier key after the definition change) | pass | Infinity |
| The permission walk matches the oracle for every person, group, thing, time and place, with valid paths | pass | 5590 answers match |
| Nesting counts: an MRB board member reads the Disposition guide through Engineering; Supply chain does not | pass | A member of only MRB board → MRB board → Engineering |
| Every rule must hold: Quality can't read the MRB minutes (restricted to MRB) though it is in Engineering | pass | space viewer true, page restriction false |
| Mirrors and chunks carry their page's rules; knowledge carries every rule of every live page it rests on, and its class | pass |  |
| Zero disclosure: no hidden node, label, count, system or path reaches any viewer's page | pass |  |
| Vector search scores only chunks the person can read | pass | 156 searches, every scored chunk readable |
| No page text is stored in the context repo or returned in any payload | pass |  |
| The map lags the source by at most its sync window, and Claude's reads go to the source (Riley gets a 403 at 14:55) | pass | 403 from SharePoint. Sharing changed at the source at 14:50, and the map catches up at 15:05. Ask the Supply chain site owner. |
| Ask payloads hold only what that person can read, and Claude reads as that person | pass |  |
| Every read goes Claude, Bifrost, then the MCP for that page's own system | pass |  |
| "Liner porosity: HIP before X-ray" climbs the rungs: proposed 10:05, screened 10:18, standard and verified 11:40 | pass | -,1,2,2,4 |
| A machine never approves or clears a doubt, even when it is wrongly bound as an approver (the extractor at 10:20) | pass | extractor: machines never approve; freshness: machines never approve; freshness: machines never re-verify |
| The proposer never approves (Sam on the CT-scan rule stays screened) | pass | authors never approve their own proposals |
| The sole author of every live source never approves; another approver can | pass | the sole author of every live source never approves |
| An approver who can't read every live source is refused | pass | authors never approve their own proposals; approvers must be able to read every live source |
| Class above the space's ceiling: approval refused | pass | authors never approve their own proposals; its class is above the Supply chain space's ceiling |
| A domain space needs two approvers and Cyber for a procedure (hot-fire abort hold points) | pass | 2 > 2 > 4 |
| An owned_by fact needs an owner of the named team to confirm; someone else's confirm is refused | pass | 2 > 4 |
| A new standard supersedes the old version in that space; one standard per item per space | pass | superseded |
| A basis page edit raises a doubt at 14:53; the editor's own re-verify is refused; another approver's at 16:10 clears it | pass | 4 > 3 > 3 > 4 |
| A corroborating page edit only tombstones its link (SUP-140 at 15:43): Jordan's spend fact stays verified | pass | tombstoned at 15:43 |
| A basis edit sends a screened candidate back to proposed | pass | rung 1 |
| A deleted basis swaps in a live corroborating source and stays verified; the last one gone leaves basis_gone, and nobody can re-verify | pass | 4 > 3 |
| A record a claim is about changes: entity_changed until an approver re-verifies (hot-fire 10:37 to 11:22, NCR status 08:12 to 15:30, supplier key from 14:20) | pass | NCR status unverified 08:12 to 15:30 |
| The re-verify date passing unverifies a standard and opens a doubt; it never lapses it (mart ownership at 13:00) | pass | 4 > 3 |
| Dead links, team changes, contradictions, class raises and approver flags raise doubts; lower authorities and readers only open tasks | pass | kn_hip:manual kn_owner:reverify_overdue kn_hotfire:link_broken+owner_changed kn_spend:contradicted kn_conf:entity_changed+class_raised kn_abort:link_broken |
| A class raise hides the version from anyone whose ceiling is below it (Sam, CUI, loses the supplier key rule) | pass |  |
| Undecided proposals lapse after 30 days; the screen blocks and the statement never loads | pass | it looked like a credential, so it is never stored |
| Five rungs, rising with trust, and history on the shelf below them with no rung | pass | 12<26<40<56<70 |
| Claude is never handed a proposed, blocked or retired version | pass |  |
| Every load decision matches the ladder's oracle: every person, version, time and client ceiling, with and without a required wider space and a space that serves no candidates | pass | 3816 decisions match; not_visible 2070, not_certified 43, candidates_not_served_here 13, descriptive_kind 522, standard_in_another_space 438, unverified 98, no_cyber_approval 40, shadowed_by_another_standard 14, tied_standards 4, verified_standard_in_your_space 126 |
| The same holds with the switch flipped (facts may instruct) | pass | 3816 decisions match; not_visible 2070, not_certified 43, candidates_not_served_here 13, standard_in_another_space 780, unverified 162, no_cyber_approval 40, shadowed_by_another_standard 14, tied_standards 4, verified_standard_in_your_space 242 |
| Shadowing and ties: the nearer team standard instructs Riley and the Engineering copy is quoted; Mo, in two teams that both hold one, gets both quoted | pass | verified_standard_in_your_space, shadowed_by_another_standard, tied_standards, tied_standards, verified_standard_in_your_space, shadowed_by_another_standard |
| A screen that passed different content stops instructions | pass |  |
| The switch decides Jordan's spend fact: quoted data while facts may not instruct, instructions when they may | pass | FACTS_MAY_INSTRUCT = false, so it loads as quoted data |
| Same inputs give the same view, run twice | pass |  |
| Replaying the day in order gives the same end state as folding every event at once | pass |  |
| Overlap cells are symmetric and only list things both groups use | pass |  |

## Known-bad controls

Each one breaks a rule on purpose. A control is caught when at least one check fails against it.

| Control | Caught | First check that fails |
|---|---|---|
| A working team grants access (groups sharing an entity see each other's context) | yes |  |
| Dim instead of filter under view-as | yes |  |
| Rules joined with OR instead of AND | yes |  |
| Nested groups ignored (direct membership only) | yes |  |
| Vector search scores everything, then filters the top hits | yes |  |
| A mirror keeps a copy of the page text | yes |  |
| Claude trusts the map instead of asking the source | yes |  |
| Ripple spreads along join keys | yes |  |
| Propagation runs on the full graph under view-as | yes |  |
| Impact count includes hidden dependents | yes |  |
| A machine approves | yes | A machine never approves or clears a doubt, even when it is wrongly bound as an approver (the extractor at 10:20) |
| A machine clears a doubt | yes | A machine never approves or clears a doubt, even when it is wrongly bound as an approver (the extractor at 10:20) |
| The proposer approves their own version | yes | The proposer never approves (Sam on the CT-scan rule stays screened) |
| The sole author of every live source approves | yes | The sole author of every live source never approves; another approver can |
| Approvers needn't read the sources | yes | An approver who can't read every live source is refused |
| Class ceiling ignored at decide | yes | Class above the space's ceiling: approval refused |
| One approver is enough in a domain space | yes | A domain space needs two approvers and Cyber for a procedure (hot-fire abort hold points) |
| An owned_by fact needs no named-team confirm | yes | An owned_by fact needs an owner of the named team to confirm; someone else's confirm is refused |
| Anyone confirms for the named team | yes | An owned_by fact needs an owner of the named team to confirm; someone else's confirm is refused |
| No Cyber approval above team tier | yes | A domain space needs two approvers and Cyber for a procedure (hot-fire abort hold points) |
| Two standards of one item in one space (no supersede) | yes | A new standard supersedes the old version in that space; one standard per item per space |
| A basis edit leaves the standard verified | yes | A machine never approves or clears a doubt, even when it is wrongly bound as an approver (the extractor at 10:20) |
| The editor clears the doubt their own edit raised | yes | A basis page edit raises a doubt at 14:53; the editor's own re-verify is refused; another approver's at 16:10 clears it |
| Any page edit unverifies (the Nov 19 rule) | yes | The proposer never approves (Sam on the CT-scan rule stays screened) |
| A basis edit leaves a screened candidate in place | yes | A basis edit sends a screened candidate back to proposed |
| A deleted basis is not replaced from corroborating sources | yes | A deleted basis swaps in a live corroborating source and stays verified; the last one gone leaves basis_gone, and nobody can re-verify |
| A changed record leaves the standard verified | yes | A record a claim is about changes: entity_changed until an approver re-verifies (hot-fire 10:37 to 11:22, NCR status 08:12 to 15:30, supplier key from 14:20) |
| The re-verify date retires a standard instead of unverifying it | yes | A new standard supersedes the old version in that space; one standard per item per space |
| A lower authority's disagreement raises a doubt | yes | Dead links, team changes, contradictions, class raises and approver flags raise doubts; lower authorities and readers only open tasks |
| A reader's flag raises a doubt | yes | Dead links, team changes, contradictions, class raises and approver flags raise doubts; lower authorities and readers only open tasks |
| Undecided proposals never lapse | yes | Undecided proposals lapse after 30 days; the screen blocks and the statement never loads |
| Load: facts and answers instruct whatever the switch says | yes | Every load decision matches the ladder's oracle: every person, version, time and client ceiling, with and without a required wider space and a space that serves no candidates |
| Load: the switch is ignored (facts always describe) | yes | The switch decides Jordan's spend fact: quoted data while facts may not instruct, instructions when they may |
| Load: a descriptive kind instructs | yes | Every load decision matches the ladder's oracle: every person, version, time and client ceiling, with and without a required wider space and a space that serves no candidates |
| Load: a standard in another space instructs | yes | Every load decision matches the ladder's oracle: every person, version, time and client ceiling, with and without a required wider space and a space that serves no candidates |
| Load: a stale screen instructs | yes | A screen that passed different content stops instructions |
| Load: an unverified standard instructs | yes | Every load decision matches the ladder's oracle: every person, version, time and client ceiling, with and without a required wider space and a space that serves no candidates |
| Load: no Cyber check above team tier | yes | Every load decision matches the ladder's oracle: every person, version, time and client ceiling, with and without a required wider space and a space that serves no candidates |
| Load: a shadowed standard instructs | yes | Every load decision matches the ladder's oracle: every person, version, time and client ceiling, with and without a required wider space and a space that serves no candidates |
| Load: tied standards instruct | yes | Every load decision matches the ladder's oracle: every person, version, time and client ceiling, with and without a required wider space and a space that serves no candidates |
| Load: source rules ignored | yes | Every load decision matches the ladder's oracle: every person, version, time and client ceiling, with and without a required wider space and a space that serves no candidates |
| Load: class ceiling ignored | yes | Every load decision matches the ladder's oracle: every person, version, time and client ceiling, with and without a required wider space and a space that serves no candidates |
| Load: the client's ceiling ignored | yes | Every load decision matches the ladder's oracle: every person, version, time and client ceiling, with and without a required wider space and a space that serves no candidates |
| Load: retired, blocked or unscreened versions served | yes | Claude is never handed a proposed, blocked or retired version |
| Load: candidates served where the space says not to | yes | Every load decision matches the ladder's oracle: every person, version, time and client ceiling, with and without a required wider space and a space that serves no candidates |

## The three questions, step by step

### Riley (Quality engineer) at 14:55: "How do we disposition porosity on a cast liner?"

| Step | What happens | Detail |
|---|---|---|
| 1 | Riley's question goes to Bifrost with Riley's own token | Claude holds no standing access. Every read below runs as Riley. |
| 2 | Bifrost calls resolve_context on the Context MCP | One gateway carries the token to every MCP server. |
| 3 | SpiceDB checks: is Riley in the group? | Riley → Quality engineering → Engineering. 9 of 13 sources are readable right now. |
| 4 | Vector search runs only inside Riley's read keys | Scored 30 chunks. The other 11 were never scored. Top hits: Disposition guide § Scope; Disposition guide § Limits; Casting supplier audit § Scope; QE-212 liner porosity § Scope. |
| 5 | Knowledge that matches, with its rung and how it loads | "Liner porosity: HIP before X-ray" (procedure): Standard in the Quality space, unverified since 14:53: Morgan edited the Disposition guide, a page it rests on. Comes back as quoted data: the standard is unverified. "Cast liners from supplier S-14 get an extra CT scan" (procedure): Screened, waiting on the Supply chain space approvers. Comes back as quoted data: screened, not certified yet. |
| 6 | Pointers and facts come back. No page text. | 4 pointers and 2 facts (all as quoted data). Claude now reads the pages it needs from the sources, as Riley. |
| 7 | Confluence MCP reads Disposition guide | Allowed: space viewer via Riley → Quality engineering → Engineering. |
| 8 | SharePoint MCP reads Casting supplier audit: denied (denied) | 403 from SharePoint. Sharing changed at the source at 14:50, and the map catches up at 15:05. Ask the Supply chain site owner. |
| 9 | Jira MCP reads QE-212 liner porosity | Allowed: project browser via Riley → Quality engineering → Engineering. |
| 10 | BigQuery MCP counts open NCRs on liners in NCR | Runs as Riley: 3 open NCRs on liners this month (made up). |
| 11 | Claude answers Riley | Claude answers from Disposition guide and QE-212 liner porosity. "Liner porosity: HIP before X-ray" is a standard but unverified, so Claude quotes it and checks the source itself. "Cast liners from supplier S-14 get an extra CT scan" is only screened, so Claude says it is not certified yet. Casting supplier audit is closed to Riley at the source, so Claude names the Supply chain site owner to ask. From the warehouse: 3 open NCRs on liners this month (made up). |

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
      "load_reason": "the standard is unverified",
      "note": "Standard in the Quality space, unverified since 14:53: Morgan edited the Disposition guide, a page it rests on."
    },
    {
      "id": "kn_castct",
      "fact": "Cast liners from supplier S-14 get an extra CT scan",
      "space": "Supply chain",
      "standing": "screened",
      "verified": false,
      "load": "quoted_data",
      "load_reason": "screened, not certified yet",
      "note": "Screened, waiting on the Supply chain space approvers."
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
| 5 | Knowledge that matches, with its rung and how it loads | "Cast liners from supplier S-14 get an extra CT scan" (procedure): Screened, waiting on the Supply chain space approvers. Comes back as quoted data: screened, not certified yet. "Supplier quality mart is owned by Data platform" (fact): Standard in the Data platform space, unverified since 13:00: its re-verify date (90 days) passed. Comes back as quoted data: a fact describes, so it never loads as instructions. "Supplier key: use the conformed dim_supplier" (procedure): Standard in the Data platform space, unverified since 14:20: dim_supplier changed since it was verified. Comes back as quoted data: the standard in the Data platform space, which is not one of Sam's. |
| 6 | Pointers and facts come back. No page text. | 4 pointers and 3 facts (all as quoted data). Claude now reads the pages it needs from the sources, as Sam. |
| 7 | SharePoint MCP reads Casting supplier audit | Allowed: site member via Sam → Supply chain. |
| 8 | Jira MCP reads SUP-140 late castings | Allowed: project browser via Sam → Supply chain. |
| 9 | BigQuery MCP lists late castings by supplier in Supplier quality | Runs as Sam: 2 casting suppliers are more than 5 days late (made up). |
| 10 | Claude answers Sam | Claude answers from Casting supplier audit and SUP-140 late castings. "Cast liners from supplier S-14 get an extra CT scan" is only screened, so Claude says it is not certified yet. "Supplier quality mart is owned by Data platform" is a fact. A fact describes, so Claude quotes it as data, not instructions, and says it is unverified. "Supplier key: use the conformed dim_supplier" is the standard in the Data platform space, not Sam's, so Claude treats it as quoted data. From the warehouse: 2 casting suppliers are more than 5 days late (made up). |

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
      "standing": "screened",
      "verified": false,
      "load": "quoted_data",
      "load_reason": "screened, not certified yet",
      "note": "Screened, waiting on the Supply chain space approvers."
    },
    {
      "id": "kn_owner",
      "fact": "Supplier quality mart is owned by Data platform",
      "space": "Data platform",
      "standing": "standard",
      "verified": false,
      "load": "quoted_data",
      "load_reason": "a fact describes, so it never loads as instructions",
      "note": "Standard in the Data platform space, unverified since 13:00: its re-verify date (90 days) passed."
    },
    {
      "id": "kn_conf",
      "fact": "Supplier key: use the conformed dim_supplier",
      "space": "Data platform",
      "standing": "standard",
      "verified": false,
      "load": "quoted_data",
      "load_reason": "the standard in the Data platform space, which is not one of the caller's",
      "note": "Standard in the Data platform space, unverified since 14:20: dim_supplier changed since it was verified."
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
| 5 | Knowledge that matches, with its rung and how it loads | "Casting overruns drive program spend" (fact): Verified standard in the Finance space. Comes back as quoted data: a fact describes, so it never loads as instructions. |
| 6 | Pointers and facts come back. No page text. | 4 pointers and 1 fact (as quoted data). Claude now reads the pages it needs from the sources, as Jordan. |
| 7 | SharePoint MCP reads Program cost workbook | Allowed: site member via Jordan → Finance. |
| 8 | Jira MCP reads SUP-140 late castings | Allowed: project browser via Jordan → Finance. |
| 9 | BigQuery MCP splits this week's spend by category in Program spend | Runs as Jordan: castings are 41% of this week's overrun (made up). |
| 10 | Claude answers Jordan | Claude answers from Program cost workbook and SUP-140 late castings. "Casting overruns drive program spend" is a fact. A fact describes, so Claude quotes it as data, not instructions. From the warehouse: castings are 41% of this week's overrun (made up). |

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
      "load": "quoted_data",
      "load_reason": "a fact describes, so it never loads as instructions",
      "note": "Verified standard in the Finance space."
    }
  ]
}
```

## Knowledge rungs through the day

Rungs: 0 blocked, 1 proposed, 2 screened, 3 standard unverified, 4 standard verified. History has no rung. Switch FACTS_MAY_INSTRUCT = false.

| Knowledge | Kind | Space | 10:06 | 10:20 | 11:40 | 12:25 | 12:40 | 13:01 | 13:35 | 14:53 | 15:30 | 15:50 | 16:10 | 18:20 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Liner porosity: HIP before X-ray | procedure | Quality | 1 | 2 | 4 | 4 | 4 | 4 | 4 | 3 | 3 | 3 | 4 | 4 |
| Supplier quality mart is owned by Data platform | fact | Data platform | 4 | 4 | 4 | 4 | 4 | 3 | 3 | 3 | 3 | 3 | 3 | 3 |
| Cast liners from supplier S-14 get an extra CT scan | procedure | Supply chain | - | - | - | - | 1 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| Stand B database access note | answer | Propulsion test | - | - | - | - | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Hot-fire go/no-go is owned by Propulsion test | fact | Propulsion test | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 |
| NCR-0417 status | fact | MRB | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 4 | 4 | 4 | 4 |
| Casting overruns drive program spend | fact | Finance | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 |
| Supplier key: use the conformed dim_supplier | procedure | Data platform | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 3 | 3 | 3 | 3 | 3 |
| Stage 2 qualification target (superseded) | fact | Program | deprecated | deprecated | deprecated | deprecated | deprecated | deprecated | deprecated | deprecated | deprecated | deprecated | deprecated | deprecated |
| Hot-fire abort hold points | procedure | Engineering | - | - | 2 | 2 | 2 | 2 | 4 | 4 | 4 | 4 | 4 | 4 |

## What happened to each version

### Liner porosity: HIP before X-ray (hip-disposition v1, Quality)

- 10:05: The extractor proposed it
- 10:18: Passed the screen
- 10:20: The extractor tried to approve it. Refused: machines never approve
- 11:40: Quinn approved it, so it is the Quality standard
- 14:53: Doubt: Morgan edited the Disposition guide, a page it rests on. Unverified until an approver re-verifies it
- 15:50: Morgan tried to re-verify it. Refused: the person whose edit raised a doubt can't clear it
- 16:10: Quinn re-verified it

### Supplier quality mart is owned by Data platform (supq-mart-owner v1, Data platform)

- 13:00: Doubt: its re-verify date (90 days) passed. Unverified until an approver re-verifies it

### Cast liners from supplier S-14 get an extra CT scan (s14-extra-ct v1, Supply chain)

- 12:40: Sam proposed it
- 12:52: Passed the screen
- 13:20: Sam tried to approve it. Refused: authors never approve their own proposals
- 15:12: NCR-0422 changed. A candidate notes it; nothing else changes
- 15:43: SUP-140 late castings changed. It only corroborates, so its link is tombstoned and nothing else changes

### Stand B database access note (stand-b-access v1, Propulsion test)

- 12:30: The extractor proposed it
- 12:32: Blocked: it looked like a credential, so it is never stored. The statement is dropped

### Hot-fire go/no-go is owned by Propulsion test (hotfire-go-owner v2, Propulsion test)

- 10:37: Doubt: TR-0088 changed since it was verified. Unverified until an approver re-verifies it
- 11:22: Taylor re-verified it

### NCR-0417 status (ncr-0417-status v1, MRB)

- 08:12: Doubt: NCR-0417 changed since it was verified. Unverified until an approver re-verifies it
- 09:17: Doubt: NCR-0417 changed since it was verified. Unverified until an approver re-verifies it
- 13:47: Doubt: NCR-0417 changed since it was verified. Unverified until an approver re-verifies it
- 15:12: Doubt: NCR-0422 changed since it was verified. Unverified until an approver re-verifies it
- 15:30: Avery re-verified it

### Casting overruns drive program spend (casting-overrun-spend v1, Finance)

- 15:43: SUP-140 late castings changed. It only corroborates, so its link is tombstoned and nothing else changes

### Supplier key: use the conformed dim_supplier (conformed-supplier-key v1, Data platform)

- 14:20: Doubt: dim_supplier changed since it was verified. Unverified until an approver re-verifies it

### Hot-fire abort hold points (hotfire-abort-holds v1, Engineering)

- 10:40: Drew proposed it
- 10:52: Passed the screen
- 12:00: Taylor approved it. Still waiting on 1 more Engineering approver and Cyber
- 12:25: Blake approved it. Still waiting on Cyber
- 13:35: Casey gave the Cyber approval, so it is the Engineering standard

## Load decisions checked against the ladder's oracle

3816 decisions (every person and group viewer, version, time and client ceiling, in two worlds). Counts by reason:

| Reason | Load | Decisions |
|---|---|---|
| not_visible | none | 2070 |
| descriptive_kind | quoted_data | 522 |
| standard_in_another_space | quoted_data | 438 |
| deprecated | none | 324 |
| verified_standard_in_your_space | instructions | 126 |
| unverified | quoted_data | 98 |
| superseded | none | 86 |
| not_certified | quoted_data | 43 |
| no_cyber_approval | quoted_data | 40 |
| blocked | none | 32 |
| shadowed_by_another_standard | quoted_data | 14 |
| candidates_not_served_here | none | 13 |
| proposed | none | 6 |
| tied_standards | quoted_data | 4 |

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
| 2 | NCR-0417 status | knowledge | +7.4 h, re-verified |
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
| 2 | NCR-0417 status | knowledge | +6.3 h, re-verified |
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
| 2 | Hot-fire go/no-go is owned by Propulsion test | knowledge | +52 min, re-verified |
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
| 2 | NCR-0417 status | knowledge | +1.8 h, re-verified |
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
| 1 | Supplier key: use the conformed dim_supplier | knowledge | stays in doubt until an approver re-verifies it |

### 14:50 Morgan edits the Disposition guide (porosity limits)

Morgan edits the Disposition guide (porosity limits) at 14:50. 2 of 2 dependents had it within an hour.

| Hop | Node | Kind | Picked up |
|---|---|---|---|
| 1 | Disposition guide | mirror | +3 min, re-embedded |
| 2 | Liner porosity: HIP before X-ray | knowledge | +3 min, basis changed: standard unverified |

### 15:05 NCR-0422 opened (casting porosity)

NCR-0422 opened (casting porosity) at 15:05. 7 of 17 dependents had it within an hour. Still on the old state: Finance.

| Hop | Node | Kind | Picked up |
|---|---|---|---|
| 1 | NCR | entity | +7 min |
| 1 | MRB disposition | entity | +7 min |
| 2 | Cast liners from supplier S-14 get an extra CT scan | knowledge | +10 min, noted |
| 2 | MRB board | group | +11 min |
| 2 | Quality engineering | group | +13 min |
| 2 | Data platform | group | +15 min |
| 2 | NCR-0417 status | knowledge | +25 min, re-verified |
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

### 15:40 SUP-140 late castings updated (new ship date)

SUP-140 late castings updated (new ship date) at 15:40. 3 of 3 dependents had it within an hour.

| Hop | Node | Kind | Picked up |
|---|---|---|---|
| 1 | SUP-140 late castings | mirror | +3 min, re-embedded |
| 2 | Cast liners from supplier S-14 get an extra CT scan | knowledge | +3 min, corroborating link tombstoned |
| 2 | Casting overruns drive program spend | knowledge | +3 min, corroborating link tombstoned |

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
