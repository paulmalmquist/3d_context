#!/usr/bin/env node
/* Checks for the hive mind model, v2. Run: node checks.js
   Writes results/checks-log.md and exits non-zero if any check fails or any known-bad control is missed.
   Each control breaks one rule on purpose; the checks must catch it. All data is synthetic. */
'use strict';
const fs = require('fs');
const path = require('path');
const HM = require('./model.js');

const results = [];
function check(name, fn) {
  let ok = false, note = '';
  try { const r = fn(); ok = r === true || !!(r && r.ok); note = r && r.note ? r.note : ''; } catch (e) { note = 'threw: ' + e.message; }
  results.push({ name, ok, note });
  return ok;
}
const g = HM.build();
const TIMES = [HM.DAY_START, 605, 700, 751, 753, 800, 890, 893, 895, 900, 905, 930, 970, 1000, 1060, HM.DAY_END];
const GROUPS = g.nodes.filter(n => n.kind === 'group').map(n => n.id);
const VIEWERS = g.personas.map(p => p.id).concat(GROUPS.map(id => 'g:' + id), ['g:eng']);
const GUARDED = g.nodes.filter(n => ['doc', 'knowledge', 'entity', 'serving', 'source', 'mirror', 'chunk'].includes(n.kind));

// ---------- Independent oracles ----------
// Groups a viewer holds: their own, plus every nested group that contains one of them, repeated until nothing changes.
function oracleGroups(viewer) {
  if (!viewer) return null;
  const s = new Set(viewer.startsWith('g:') ? [viewer.slice(2)] : g.personas.find(p => p.id === viewer).groups);
  for (let again = true; again;) { again = false; for (const [pid, , members] of g.nested) if (!s.has(pid) && members.some(m => s.has(m))) { s.add(pid); again = true; } }
  return s;
}
// Read rules written out again from the raw data, so a mistake in the model's own rule code shows up.
function oracleClauses(n, t, where) {
  const docRules = d => { let acl = g.byId[d].acl0; for (const e of g.kevents) if (e.kind === 'acl' && e.doc === d && (where === 'source' ? e.t : e.syncAt) <= t) acl = e.to; return acl; };
  if (n.kind === 'doc') return docRules(n.id);
  if (n.kind === 'mirror' || n.kind === 'chunk') return docRules(n.doc);
  if (n.kind === 'knowledge') return [].concat(...HM.knowledgeAt(g, t)[n.id].live.map(docRules));   // every live source, tombstoned links dropped
  return n.acl;
}
function oracleCanRead(viewer, n, t, where) {
  const eff = oracleGroups(viewer); if (!eff) return true;
  return oracleClauses(n, t, where || 'context').every(c => c.any.includes(HM.ALL) || c.any.some(x => eff.has(x)));
}
// Knowledge also has a class: a version above the viewer's clearance ceiling is never shown, whatever the read rules say.
const CLS = ['general', 'cui', 'itar'];
function oracleCeilingOk(viewer, n, t) {
  if (n.kind !== 'knowledge' || !viewer || viewer.startsWith('g:')) return true;
  return CLS.indexOf(HM.knowledgeAt(g, t)[n.id].cls) <= CLS.indexOf(g.personas.find(p => p.id === viewer).ceiling);
}
function oracleVisible(viewer, t) {
  const k = HM.knowledgeAt(g, t), s = new Set();
  for (const n of g.nodes) { if (n.kind === 'knowledge' && !k[n.id].exists) continue; if (oracleCanRead(viewer, n, t) && oracleCeilingOk(viewer, n, t)) s.add(n.id); }
  return s;
}
// Which nodes should a change reach? Plain reachability over dependency edges with the rules spelled out.
function oracleReach(gg, ev, vis) {
  const k = HM.knowledgeAt(gg, ev.t), seen = new Set([ev.origin]), q = [ev.origin];
  while (q.length) {
    const id = q.shift();
    for (const e of gg.edges) {
      if (e.a !== id || seen.has(e.b)) continue;
      if (vis && !(vis.has(e.a) && vis.has(e.b))) continue;
      const b = gg.byId[e.b]; let ok = false;
      if (e.type === 'lineage' || e.type === 'derives' || e.type === 'uses' || e.type === 'mirrors') ok = true;
      // A page change reaches knowledge resting on it unless the version is blocked or history, or that link was already tombstoned.
      const kb = k[b.id], live = kb && kb.exists && kb.rung !== 0 && !kb.history;
      if (e.type === 'supports') ok = live && !(kb.tomb[gg.byId[e.a].doc] < ev.t);
      // A record change reaches a standard (it waits for a person to re-verify) and only those candidates that note it.
      if (e.type === 'about') ok = b.claims.includes(ev.object) && live && (kb.standing === 'standard' || (b.opt || {}).lag != null);
      if (e.type === 'triggers') { const c = gg.cadence[b.id]; ok = ev.to === c.trigger || ev.type.startsWith(c.trigger); }
      if (ok) { seen.add(e.b); q.push(e.b); }
    }
  }
  return seen;
}

// ---------- Rule checks, written so a control can swap in a broken function ----------
const FLOOR = { source: 0, doc: 0, entity: 1, serving: 1, mirror: 1, chunk: 1, knowledge: 2, group: 3, agent: 3, nest: 3, tower: 'T' };
function layersOk() { const bad = g.nodes.filter(n => FLOOR[n.kind] !== n.layer); return { ok: !bad.length, note: bad.map(n => n.id).join(', ') }; }
function edgesUpward() {
  const bad = g.edges.filter(e => HM.PROPAGATES.has(e.type) && !(g.byId[e.a].layer <= g.byId[e.b].layer));
  const missing = g.edges.filter(e => !g.byId[e.a] || !g.byId[e.b]);
  return { ok: !bad.length && !missing.length, note: bad.concat(missing).map(e => e.a + '>' + e.b).join(', ') };
}
function acyclic() {
  const adj = {}; for (const e of g.edges) if (HM.PROPAGATES.has(e.type)) (adj[e.a] = adj[e.a] || []).push(e.b);
  const st = {}; let cyc = false;
  const dfs = id => { st[id] = 1; for (const b of adj[id] || []) { if (st[b] === 1) cyc = true; else if (!st[b]) dfs(b); } st[id] = 2; };
  for (const n of g.nodes) if (!st[n.id]) dfs(n.id);
  return !cyc;
}
function platesOk() {
  const bad = [];
  for (const s of g.systems) {
    const [x0, z0, x1, z1] = s.box;
    for (const n of g.nodes.filter(n => n.sys === s.id)) if (n.x < x0 || n.x > x1 || n.z < z0 || n.z > z1) bad.push(n.id);
    for (const t of g.systems) if (t !== s) { const [a0, b0, a1, b1] = t.box; if (x0 < a1 && a0 < x1 && z0 < b1 && b0 < z1) bad.push(s.id + '/' + t.id); }
  }
  return { ok: !bad.length, note: [...new Set(bad)].join(', ') };
}
function topSpread() {
  const top = g.nodes.filter(n => n.kind === 'group' || n.kind === 'agent'); let min = Infinity;
  for (const a of top) for (const b of top) if (a !== b) min = Math.min(min, Math.hypot(a.x - b.x, a.z - b.z));
  return { ok: min >= 24, note: 'closest pair ' + min.toFixed(1) };
}
function impactMatchesOracle(propagate, viewer) {
  const vis = viewer ? HM.visibleSet(g, viewer, HM.DAY_END) : null, bad = [];
  for (const ev of g.events) {
    const got = new Set(Object.keys(propagate(g, ev, vis)));
    const want = vis && !vis.has(ev.origin) ? new Set() : oracleReach(g, ev, vis);
    const extra = [...got].filter(x => !want.has(x)), miss = [...want].filter(x => !got.has(x));
    if (extra.length || miss.length) bad.push(ev.id + ' extra[' + extra + '] missing[' + miss + ']');
  }
  return { ok: !bad.length, note: bad.join('; ') };
}
function fkNeverCarries(propagate) {
  const p = propagate(g, g.events.find(e => e.id === 'ev2'));
  const leaked = ['e_part', 'e_wo', 'e_sup', 'e_pfam'].filter(id => p[id]);
  return { ok: !leaked.length, note: leaked.join(', ') };
}
function monotone(propagate) {
  const bad = [];
  for (const ev of g.events) { const p = propagate(g, ev); for (const [id, r] of Object.entries(p)) if (r.via && !(r.t >= p[r.via].t)) bad.push(ev.id + ':' + id); }
  return { ok: !bad.length, note: bad.join(', ') };
}
// The permission walk: the model's answer and its explanation, against the oracle, for every viewer, thing, time and place.
function walkMatches(checkFn) {
  const bad = []; let n = 0;
  for (const viewer of VIEWERS) for (const node of g.nodes.filter(x => ['doc', 'knowledge', 'entity', 'serving'].includes(x.kind)))
    for (const t of [700, 895, 900, 905, 1000]) for (const where of ['context', 'source']) {
      n++;
      const r = checkFn(g, viewer, node.id, t, where), want = oracleCanRead(viewer, node, t, where);
      if (r.ok !== want) { bad.push(viewer + ' ' + node.id + ' @' + t + ' ' + where + ': got ' + r.ok); continue; }
      const direct = viewer.startsWith('g:') ? [viewer.slice(2)] : g.personas.find(p => p.id === viewer).groups;
      for (const c of r.clauses) if (c.ok && c.via !== HM.ALL) {
        const p = c.path || [];
        const valid = p.length && direct.includes(p[0]) && c.any.includes(p[p.length - 1]) &&
          p.every((x, i) => i === 0 || g.nested.some(([pid, , m]) => pid === x && m.includes(p[i - 1])));
        if (!valid) bad.push(viewer + ' ' + node.id + ' path ' + p.join('>'));
      }
    }
  return { ok: !bad.length, note: bad.length ? bad.slice(0, 4).join('; ') : n + ' answers match' };
}
// Nothing outside the oracle's read set appears anywhere in what the page receives.
function zeroLeak(viewModel, viewers, times) {
  const bad = [];
  const word = s => new RegExp('(^|[^A-Za-z0-9])' + s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^A-Za-z0-9])');
  for (const viewer of viewers || VIEWERS) for (const t of times || [HM.DAY_START, 700, 895, 900, 905, 1000, HM.DAY_END]) {
    // Read rights decide what may reach the page. The day's timeline lists knowledge events before the knowledge exists,
    // so existence is checked separately below: no knowledge node is drawn before it is proposed.
    const allowed = new Set(g.nodes.filter(n => oracleCanRead(viewer, n, t) && oracleCeilingOk(viewer, n, t)).map(n => n.id)), exists = oracleVisible(viewer, t);
    const hidden = g.nodes.filter(n => !allowed.has(n.id));
    const labels = new Set(g.nodes.filter(n => allowed.has(n.id)).map(n => n.label));
    for (const ev of g.events.concat([{ id: null }])) {
      const vm = viewModel(g, viewer, t, { eventId: ev.id }), json = JSON.stringify(vm);
      for (const h of hidden) {
        if (json.includes('"' + h.id + '"') || json.includes('"mr_' + h.id + '"')) bad.push(viewer + ' gets ' + h.id + ' @' + t);
        else if (!labels.has(h.label) && word(h.label).test(json)) bad.push(viewer + ' gets label of ' + h.id + ' @' + t);
      }
      for (const n of vm.nodes) if (!exists.has(n.id)) bad.push(viewer + ' draws ' + n.id + ' before it exists @' + t);
      if (vm.impact) {
        if (!vm.impact.rows.every(r => allowed.has(r.id) && (!r.via || allowed.has(r.via)))) bad.push(viewer + ' impact row outside read set');
        const m = vm.impact.summary.match(/of (\d+) dependents/);
        if (m && Number(m[1]) !== vm.impact.rows.length) bad.push(viewer + ' impact count includes hidden rows');
      }
      const eff = oracleGroups(viewer);
      for (const s of g.systems) if (eff && !s.acl.every(c => c.any.includes(HM.ALL) || c.any.some(x => eff.has(x))) && vm.systems.some(x => x.id === s.id)) bad.push(viewer + ' gets system ' + s.id);
    }
  }
  return { ok: !bad.length, note: [...new Set(bad)].slice(0, 5).join('; ') };
}
function scoredReadable(retrieve) {
  const bad = []; let runs = 0;
  for (const viewer of VIEWERS) for (const a of g.asks) for (const t of [700, 895, 905, 1000]) {
    runs++;
    const r = retrieve(g, viewer, t, a.tags, {});
    for (const id of r.scoredIds.concat(r.top.map(x => x.id))) if (!oracleCanRead(viewer, g.byId[id], t)) bad.push(viewer + ' scored ' + id + ' @' + t);
  }
  return { ok: !bad.length, note: bad.length ? [...new Set(bad)].slice(0, 4).join('; ') : runs + ' searches, every scored chunk readable' };
}
function noBodyText(viewModel) {
  const bad = [];
  for (const n of g.nodes.filter(n => n.kind === 'mirror' || n.kind === 'chunk')) if (JSON.stringify(n).includes('BODY<')) bad.push(n.id);
  for (const viewer of [null].concat(VIEWERS)) for (const t of [700, 900, HM.DAY_END]) if (JSON.stringify(viewModel(g, viewer, t, {})).includes('BODY<')) bad.push('view ' + viewer + ' @' + t);
  for (const a of g.asks) { const d = HM.askView(g, a.id); if (JSON.stringify(d).includes('BODY<')) bad.push('ask ' + a.id); }
  return { ok: !bad.length, note: bad.slice(0, 4).join(', ') };
}
function auditDenied(where) {
  // Sharing on the casting supplier audit is narrowed at the source at 14:50; the map catches up at 15:05.
  const a1 = HM.askView(g, 'a1'), r = a1.reads.find(x => x.doc === 's_audit');
  const gotAt = r ? HM.check(g, 'riley', 's_audit', 895, where).ok : null;
  const ok = !!r && r.ok === false && gotAt === false && !HM.visibleSet(g, 'riley', 905).has('s_audit') && HM.visibleSet(g, 'riley', 900).has('s_audit');
  return { ok, note: r ? r.detail : 'Riley did not try to read it' };
}

// ---------- Run ----------
check('Every node sits on its floor; the tower stands apart', layersOk);
check('Changes only flow up a floor or along it, and every edge has both ends', edgesUpward);
check('The dependency graph has no cycles', acyclic);
check('Every source object and page sits inside its system plate, and plates do not overlap', platesOk);
check('Groups and agents are at least 24 units apart on the top floor', topSpread);
check('Every ripple reaches exactly what the dependency oracle says (signed-in admin)', () => impactMatchesOracle(HM.propagate, null));
for (const v of ['g:sc', 'g:fin', 'g:am', 'g:prop', 'riley']) check('Every ripple matches the oracle on the visible graph, as ' + HM.viewerLabel(g, v), () => impactMatchesOracle(HM.propagate, v));
check('A join key (foreign key) never carries a change', () => fkNeverCarries(HM.propagate));
check('Nothing picks up a change before the node it came from', () => monotone(HM.propagate));
check('The NCR evidence agent hears an MRB review within 2 minutes, from the bus', () => {
  const p = HM.propagate(g, g.events.find(e => e.id === 'ev2'));
  return { ok: p.ag_ncr.t - 552 <= 2 && p.ag_ncr.via === 'm_ncr', note: 'via ' + p.ag_ncr.via + ' after ' + (p.ag_ncr.t - 552) + ' min' };
});
check('The NCR evidence agent is not triggered by an NCR being opened', () => { const p = HM.propagate(g, g.events.find(e => e.id === 'ev1')); return { ok: p.ag_ncr.t === Infinity, note: String(p.ag_ncr.t) }; });
check('Finance sees every NCR change only after the nightly refresh', () => {
  const bad = g.events.filter(e => e.object.startsWith('NCR')).filter(e => HM.propagate(g, e).fin.t < HM.NEXT_DAY);
  return { ok: !bad.length, note: bad.map(e => e.id).join(', ') };
});
check('A PO change made during the ERP outage waits for the reconcile', () => {
  const p = HM.propagate(g, g.events.find(e => e.id === 'ev4')), erp = g.systems.find(s => s.id === 'erp');
  return { ok: p.e_po.t >= erp.reconcileAt, note: 'Purchase order at ' + HM.clock(p.e_po.t) };
});
check('Freshness: ERP live, then down, then live after reconcile; PLM nightly batch', () => {
  const erp = g.systems.find(s => s.id === 'erp'), plm = g.systems.find(s => s.id === 'plm'), seq = [650, 700, 735, 745].map(t => HM.freshness(erp, t));
  return { ok: seq.join() === 'LIVE,UNAVAILABLE,UNAVAILABLE,LIVE' && HM.freshness(plm, 700) === 'AWAITING TRANSFER', note: seq.join(' > ') };
});
check('A page edit reaches its mirror and chunks in 3 minutes and raises a doubt on the knowledge resting on it', () => {
  const p = HM.propagate(g, g.events.find(e => e.id === 'ev9'));
  return { ok: p.mr_c_dispo.t === 893 && p.kn_hip && p.kn_hip.t === 893 && p.kn_hip.type === 'supports', note: 'mirror ' + HM.clock(p.mr_c_dispo.t) + ', knowledge ' + (p.kn_hip ? HM.clock(p.kn_hip.t) : 'missed') };
});
check('"NCR-0417 status" is waiting at 15:00 and has every NCR change by 15:30', () => {
  const s1 = HM.stateAt(g, 900, null).kn_ncrstat, s2 = HM.stateAt(g, 940, null).kn_ncrstat;
  return { ok: s1.pending.length > 0 && !s2.pending.filter(p => p.at > 940).length, note: s1.pending.length + ' waiting at 15:00' };
});
check('A claim nobody re-verifies stays out of date (supplier key after the definition change)', () => {
  const p = HM.propagate(g, g.events.find(e => e.id === 'ev6')); return { ok: p.kn_conf.t === Infinity, note: String(p.kn_conf.t) };
});

// Permissions
check('The permission walk matches the oracle for every person, group, thing, time and place, with valid paths', () => walkMatches(HM.check));
check('Nesting counts: an MRB board member reads the Disposition guide through Engineering; Supply chain does not', () => {
  const a = HM.check(g, 'g:mrb', 'c_dispo', 900), b = HM.check(g, 'g:sc', 'c_dispo', 900);
  return { ok: a.ok && a.clauses[0].path.join('>') === 'mrb>eng' && !b.ok, note: HM.pathText(g, 'g:mrb', a.clauses[0].path) };
});
check('Every rule must hold: Quality can\'t read the MRB minutes (restricted to MRB) though it is in Engineering', () => {
  const r = HM.check(g, 'g:qe', 'c_minutes', 900); return { ok: !r.ok && r.clauses[0].ok && !r.clauses[1].ok, note: r.clauses.map(c => c.rel + ' ' + c.ok).join(', ') };
});
check('Mirrors and chunks carry their page\'s rules; knowledge carries every rule of every live page it rests on, and its class', () => {
  const bad = [];
  for (const viewer of VIEWERS) for (const t of TIMES) {
    const vis = HM.visibleSet(g, viewer, t), kst = HM.knowledgeAt(g, t);
    for (const n of g.nodes) {
      if ((n.kind === 'mirror' || n.kind === 'chunk') && vis.has(n.id) !== vis.has(n.doc)) bad.push(viewer + ' ' + n.id + ' @' + t);
      if (n.kind === 'knowledge' && vis.has(n.id) && !(kst[n.id].live.every(d => vis.has(d)) && oracleCeilingOk(viewer, n, t))) bad.push(viewer + ' ' + n.id + ' @' + t);
    }
  }
  return { ok: !bad.length, note: bad.slice(0, 4).join(', ') };
});
check('Zero disclosure: no hidden node, label, count, system or path reaches any viewer\'s page', () => zeroLeak(HM.viewModel));
check('Vector search scores only chunks the person can read', () => scoredReadable(HM.retrieve));
check('No page text is stored in the context repo or returned in any payload', () => noBodyText(HM.viewModel));
check('The map lags the source by at most its sync window, and Claude\'s reads go to the source (Riley gets a 403 at 14:55)', () => auditDenied('source'));
check('Ask payloads hold only what that person can read, and Claude reads as that person', () => {
  const bad = [];
  for (const a of g.asks) {
    const d = HM.askView(g, a.id);
    for (const p of d.payload.pointers) if (!oracleCanRead(d.viewer, g.byId[p.chunk], d.t)) bad.push(a.id + ' pointer ' + p.chunk);
    for (const f of d.payload.facts) if (!oracleCanRead(d.viewer, g.byId[f.id], d.t)) bad.push(a.id + ' fact ' + f.id);
    for (const r of d.reads) if (r.check.viewer !== d.viewer || r.ok !== oracleCanRead(d.viewer, g.byId[r.doc], d.t, 'source')) bad.push(a.id + ' read ' + r.doc);
  }
  return { ok: !bad.length, note: bad.join(', ') };
});
check('Every read goes Claude, Bifrost, then the MCP for that page\'s own system', () => {
  const MCP = { conf: 'mcp_conf', jira: 'mcp_jira', git: 'mcp_git', sp: 'mcp_sp' }, bad = [];
  const route = new Set(g.edges.filter(e => e.type === 'route').map(e => e.a + '>' + e.b));
  for (const a of g.asks) for (const s of HM.askView(g, a.id).steps) {
    if (s.kind === 'read' && s.hops.join('>') !== ['claude', 'bifrost', MCP[g.byId[s.doc].sys], s.doc].join('>')) bad.push(a.id + ' ' + s.hops.join('>'));
    if (s.kind === 'route' && !s.hops.every((h, i) => i === 0 || route.has(s.hops[i - 1] + '>' + h))) bad.push(a.id + ' ' + s.hops.join('>'));
    if (s.kind === 'query' && s.hops.slice(0, 3).join('>') !== 'claude>bifrost>mcp_bq') bad.push(a.id + ' query');
  }
  return { ok: !bad.length, note: bad.join(', ') };
});

// ---------- The knowledge ladder (shared proposal, Dec 4) ----------
// Each rule check takes a copy of the model, so the known-bad controls below can run the same checks against a copy
// with one guard removed, the way the ladder's own controls edit a copy of its schema.
// The test world adds made-up versions for rules the day doesn't exercise. Approver bindings there are test fixtures.
const TEST_ITEMS = [
  { id: 'kn_t_sole', item: 't-sole', version: 'v1', kind: 'procedure', label: 'Test: rests only on Morgan\'s page', space: 'qe', cls: 'cui', basis: ['c_dispo'], corroborating: [], about: ['e_ncr'], claims: [], tags: ['zz'], init: null },
  { id: 'kn_t_own', item: 'supq-mart-owner', version: 'v2', kind: 'fact', ownedBy: 'dp', label: 'Test: mart ownership v2', space: 'dp', cls: 'general', basis: ['s_onb'], corroborating: [], about: ['s_supq'], claims: [], tags: ['zz'], init: null },
  { id: 'kn_t_hipmrb', item: 'hip-disposition', version: 'v1-mrb', kind: 'procedure', label: 'Test: HIP, MRB copy', space: 'mrb', cls: 'cui', basis: ['j_qe212'], corroborating: [], about: ['e_ncr'], claims: [], tags: ['zz'], init: null },
  { id: 'kn_t_hipeng', item: 'hip-disposition', version: 'v1-eng', kind: 'procedure', label: 'Test: HIP, Engineering copy', space: 'eng', cls: 'cui', basis: ['j_qe212'], corroborating: [], about: ['e_ncr'], claims: [], tags: ['zz'], init: null },
  { id: 'kn_t_legacy', item: 't-legacy', version: 'v1', kind: 'procedure', label: 'Test: older Engineering standard with no Cyber approval', space: 'eng', cls: 'cui', basis: ['c_dispo'], corroborating: [], about: ['e_ncr'], claims: [], tags: ['zz'], init: { standing: 'standard', at: 600 - 10 * HM.NEXT_DAY, by: 'taylor', proposer: 'extractor' } },
  { id: 'kn_t_hip2', item: 'hip-disposition', version: 'v2', kind: 'procedure', label: 'Test: HIP v2', space: 'qe', cls: 'cui', basis: ['c_dispo'], corroborating: ['j_qe212'], about: ['e_ncr'], claims: [], tags: ['zz'], init: null }
];
const TEST_EVENTS = [
  ...['kn_t_sole', 'kn_t_own', 'kn_t_hipmrb'].flatMap(kn => [{ t: 1000, kind: 'propose', kn, by: 'extractor' }, { t: 1001, kind: 'screen', kn, by: 'screen', result: 'pass' }]),
  { t: 1000, kind: 'propose', kn: 'kn_t_hipeng', by: 'drew' }, { t: 1001, kind: 'screen', kn: 'kn_t_hipeng', by: 'screen', result: 'pass' },
  { t: 1002, kind: 'approve', kn: 'kn_t_sole', by: 'morgan' }, { t: 1003, kind: 'approve', kn: 'kn_t_sole', by: 'quinn' },
  { t: 1004, kind: 'approve', kn: 'kn_t_own', by: 'robin' }, { t: 1004.5, kind: 'approve', kn: 'kn_t_own', by: 'rowan', role: 'subject_confirmer' },
  { t: 1005, kind: 'approve', kn: 'kn_t_own', by: 'noor', role: 'subject_confirmer' },
  { t: 1006, kind: 'approve', kn: 'kn_t_hipmrb', by: 'avery' },
  { t: 1007, kind: 'approve', kn: 'kn_t_hipeng', by: 'taylor' }, { t: 1008, kind: 'approve', kn: 'kn_t_hipeng', by: 'blake' },
  { t: 1009, kind: 'approve', kn: 'kn_t_hipeng', by: 'casey', role: 'cyber' },
  { t: 1020, kind: 'propose', kn: 'kn_t_hip2', by: 'extractor' }, { t: 1021, kind: 'screen', kn: 'kn_t_hip2', by: 'screen', result: 'pass' },
  { t: 1022, kind: 'approve', kn: 'kn_t_hip2', by: 'quinn' }
];
function testWorld(H, o) {
  o = o || {};
  const gg = H.build({ factsMayInstruct: o.facts, knowledge: ks => ks.concat(TEST_ITEMS.map(x => Object.assign({}, x))) });
  gg.personas.push({ id: 'mo', name: 'Mo', role: 'Quality and MRB engineer', groups: ['qe', 'mrb'], ceiling: 'itar' },
    { id: 'dana', name: 'Dana', role: 'Data engineer', groups: ['dp'], ceiling: 'cui' }, { id: 'pat', name: 'Pat', role: 'Test engineer', groups: ['prop', 'pm'], ceiling: 'itar' });
  gg.kevents.push(...TEST_EVENTS);
  if (o.required) gg.spaces.eng.required = true;
  if (o.noServe) gg.spaces[o.noServe].serve = false;
  // A wrong binding: the account is made an approver, and a machine account is given read access too, so only the machine guard can stop it.
  if (o.bind) for (const [sp, who] of o.bind) { gg.spaces[sp].approvers.push(who); if (!H.person(gg, who)) gg.actors.push({ id: who, name: who, role: 'service account', groups: ['qe', 'eng'] }); }
  return gg;
}
const at = (H, gg, t, extra) => H.knowledgeAt(gg, t, extra ? { kevents: gg.kevents.concat(extra) } : undefined);
const rungs = (H, gg, id, ts, extra) => ts.map(t => { const k = at(H, gg, t, extra)[id]; return k.exists ? (k.rung == null ? 'H:' + k.standing : k.rung) : '-'; }).join(',');
const RULES = [];
const rule = (name, fn) => RULES.push([name, fn]);
rule('"Liner porosity: HIP before X-ray" climbs the rungs: proposed 10:05, screened 10:18, standard and verified 11:40', H => {
  const s = rungs(H, H.build(), 'kn_hip', [604, 606, 619, 699, 700]); return { ok: s === '-,1,2,2,4', note: s };
});
rule('A machine never approves or clears a doubt, even when it is wrongly bound as an approver (the extractor at 10:20)', H => {
  const gg = testWorld(H, { bind: [['qe', 'extractor'], ['qe', 'freshness']] });
  const k = at(H, gg, 650, [{ t: 640, kind: 'approve', kn: 'kn_hip', by: 'freshness' }]).kn_hip;
  const k2 = at(H, gg, 901, [{ t: 900, kind: 'reverify', kn: 'kn_hip', by: 'freshness' }]).kn_hip;
  const mach = ks => ks.refused.filter(r => /^machines/.test(r.why));
  return { ok: k.rung === 2 && mach(k).length === 2 && k2.rung === 3 && mach(k2).some(r => r.by === 'freshness' && r.t === 900), note: mach(k).concat(mach(k2).filter(r => r.t === 900)).map(r => r.by + ': ' + r.why).join('; ') };
});
rule('The proposer never approves (Sam on the CT-scan rule stays screened)', H => {
  const k = at(H, H.build(), HM.DAY_END).kn_castct; return { ok: k.rung === 2 && k.refused.some(r => r.by === 'sam'), note: k.refused.map(r => r.why).join('; ') };
});
rule('The sole author of every live source never approves; another approver can', H => {
  const k = at(H, testWorld(H), 1003).kn_t_sole; return { ok: k.rung === 4 && k.refused.some(r => r.by === 'morgan' && /sole author/.test(r.why)), note: k.refused.map(r => r.why).join('; ') };
});
rule('An approver who can\'t read every live source is refused', H => {
  const gg = testWorld(H, { bind: [['sc', 'harper']] }), k = at(H, gg, 1001, [{ t: 1000, kind: 'approve', kn: 'kn_castct', by: 'harper' }]).kn_castct;
  return { ok: k.rung === 2 && k.refused.some(r => r.by === 'harper' && /read every live source/.test(r.why)), note: k.refused.map(r => r.why).join('; ') };
});
rule('Class above the space\'s ceiling: approval refused', H => {
  const k = at(H, H.build(), 805, [{ t: 803, kind: 'class', doc: 's_audit', to: 'itar' }, { t: 804, kind: 'approve', kn: 'kn_castct', by: 'lee' }]).kn_castct;
  return { ok: k.rung === 2 && k.cls === 'itar' && k.refused.some(r => /ceiling/.test(r.why)), note: k.refused.map(r => r.why).join('; ') };
});
rule('A domain space needs two approvers and Cyber for a procedure (hot-fire abort hold points)', H => {
  const gg = H.build(), a = at(H, gg, 721).kn_abort, b = at(H, gg, 746).kn_abort, c = at(H, gg, 815).kn_abort;
  return { ok: a.rung === 2 && a.waiting.space === 1 && a.waiting.cyber === 1 && b.rung === 2 && b.waiting.space === 0 && b.waiting.cyber === 1 && c.rung === 4 && c.cyberOk,
    note: [a, b, c].map(k => k.rung).join(' > ') };
});
rule('An owned_by fact needs an owner of the named team to confirm; someone else\'s confirm is refused', H => {
  const gg = testWorld(H), a = at(H, gg, 1004.6).kn_t_own, b = at(H, gg, 1005).kn_t_own;
  return { ok: a.rung === 2 && a.waiting.confirm === 1 && a.refused.some(r => r.by === 'rowan') && b.rung === 4, note: a.rung + ' > ' + b.rung };
});
rule('A new standard supersedes the old version in that space; one standard per item per space', H => {
  const gg = testWorld(H), k = at(H, gg, 1030), own = at(H, gg, 1006);
  const std = (st, item, space) => gg.knowledge.filter(x => x.item === item && x.space === space && st[x.id].standing === 'standard').length;
  return { ok: k.kn_hip.standing === 'superseded' && k.kn_hip.rung == null && k.kn_t_hip2.rung === 4 && own.kn_owner.standing === 'superseded'
    && std(k, 'hip-disposition', 'qe') === 1 && std(own, 'supq-mart-owner', 'dp') === 1, note: k.kn_hip.standing };
});
rule('A basis page edit raises a doubt at 14:53; the editor\'s own re-verify is refused; another approver\'s at 16:10 clears it', H => {
  const gg = H.build(), a = at(H, gg, 892).kn_hip, b = at(H, gg, 893).kn_hip, c = at(H, gg, 960).kn_hip, d = at(H, gg, 970).kn_hip;
  return { ok: a.rung === 4 && b.rung === 3 && b.openDoubts.some(x => x.kind === 'basis_changed' && x.by === 'morgan') && c.rung === 3 && c.refused.some(r => r.by === 'morgan') && d.rung === 4,
    note: [a, b, c, d].map(k => k.rung).join(' > ') };
});
rule('A corroborating page edit only tombstones its link (SUP-140 at 15:43): Jordan\'s spend fact stays verified', H => {
  const k = at(H, H.build(), 1000); return { ok: k.kn_spend.rung === 4 && k.kn_spend.tomb.j_sup140 === 943 && !k.kn_spend.live.includes('j_sup140') && k.kn_castct.tomb.j_sup140 === 943,
    note: 'tombstoned at ' + HM.clock(k.kn_spend.tomb.j_sup140) };
});
rule('A basis edit sends a screened candidate back to proposed', H => {
  const k = at(H, H.build(), 1001, [{ t: 1000, kind: 'edit', doc: 's_audit', by: 'lee' }]).kn_castct; return { ok: k.rung === 1 && k.screen === 'pending', note: 'rung ' + k.rung };
});
rule('A deleted basis swaps in a live corroborating source and stays verified; the last one gone leaves basis_gone, and nobody can re-verify', H => {
  const ex = [{ t: 1000, kind: 'delete', doc: 'c_dispo' }, { t: 1001, kind: 'delete', doc: 'j_qe212' }, { t: 1002, kind: 'reverify', kn: 'kn_hip', by: 'quinn' }];
  const gg = H.build(), a = at(H, gg, 1000, ex).kn_hip, b = at(H, gg, 1003, ex).kn_hip;
  return { ok: a.rung === 4 && a.basis.join() === 'j_qe212' && b.rung === 3 && b.openDoubts.some(d => d.kind === 'basis_gone') && b.refused.some(r => /no live basis/.test(r.why)), note: a.rung + ' > ' + b.rung };
});
rule('A record a claim is about changes: entity_changed until an approver re-verifies (hot-fire 10:37 to 11:22, NCR status 08:12 to 15:30, supplier key from 14:20)', H => {
  const gg = H.build(), r = (id, t) => at(H, gg, t)[id];
  const ok = r('kn_hotfire', 636).rung === 4 && r('kn_hotfire', 637).openDoubts[0].kind === 'entity_changed' && r('kn_hotfire', 682).rung === 4
    && r('kn_ncrstat', 491).rung === 4 && r('kn_ncrstat', 492).rung === 3 && r('kn_ncrstat', 929).rung === 3 && r('kn_ncrstat', 930).rung === 4
    && r('kn_conf', 859).rung === 4 && r('kn_conf', 860).openDoubts[0].kind === 'entity_changed' && r('kn_conf', HM.DAY_END).rung === 3
    && r('kn_castct', 1000).rung === 2;
  return { ok, note: 'NCR status unverified ' + HM.clock(r('kn_ncrstat', 929).unverifiedSince) + ' to 15:30' };
});
rule('The re-verify date passing unverifies a standard and opens a doubt; it never lapses it (mart ownership at 13:00)', H => {
  const gg = H.build(), a = at(H, gg, 779).kn_owner, b = at(H, gg, 781).kn_owner;
  return { ok: a.rung === 4 && b.standing === 'standard' && b.rung === 3 && b.openDoubts.some(d => d.kind === 'reverify_overdue'), note: a.rung + ' > ' + b.rung };
});
rule('Dead links, team changes, contradictions, class raises and approver flags raise doubts; lower authorities and readers only open tasks', H => {
  const ex = [{ id: 'x1', t: 1000, kind: 'link', doc: 'c_hotfire', status: 404 }, { id: 'x2', t: 1000, kind: 'team', team: 'prop', change: 'merged' },
    { id: 'x3', t: 1000, kind: 'contradict', kn: 'kn_spend', authority: 'higher' }, { id: 'x4', t: 1000, kind: 'contradict', kn: 'kn_ncrstat', authority: 'lower' },
    { id: 'x5', t: 1000, kind: 'class', doc: 'c_conf', to: 'itar' }, { id: 'x6', t: 1000, kind: 'flag', kn: 'kn_hip', by: 'quinn' },
    { id: 'x7', t: 1000, kind: 'flag', kn: 'kn_abort', by: 'riley' }, { id: 'x8', t: 1001, kind: 'reverify', kn: 'kn_hip', by: 'quinn' }];
  const k = at(H, H.build(), 1000.5, ex), k2 = at(H, H.build(), 1001, ex), has = (id, kind) => k[id].openDoubts.some(d => d.kind === kind);
  const ok = has('kn_hotfire', 'link_broken') && has('kn_abort', 'link_broken') && has('kn_hotfire', 'owner_changed') && !has('kn_abort', 'owner_changed')
    && has('kn_spend', 'contradicted') && k.kn_spend.tasks.some(x => x.code === 'conflict') && k.kn_ncrstat.rung === 4 && !has('kn_ncrstat', 'contradicted') && k.kn_ncrstat.tasks.some(x => x.code === 'lower_authority_disagrees')
    && has('kn_conf', 'class_raised') && k.kn_conf.cls === 'itar' && has('kn_hip', 'manual') && k2.kn_hip.rung === 4 && !has('kn_abort', 'manual') && k.kn_abort.tasks.some(x => x.code === 'reader_flag');
  return { ok, note: Object.keys(k).filter(id => k[id].openDoubts.length).map(id => id + ':' + k[id].openDoubts.map(d => d.kind).join('+')).join(' ') };
});
rule('A class raise hides the version from anyone whose ceiling is below it (Sam, CUI, loses the supplier key rule)', H => {
  const gg = H.build(); gg.kevents.push({ id: 'x9', t: 1000, kind: 'class', doc: 'c_conf', to: 'itar' });
  return { ok: H.visibleSet(H.build(), 'sam', 1001).has('kn_conf') && !H.visibleSet(gg, 'sam', 1001).has('kn_conf') && H.visibleSet(gg, 'riley', 1001).has('kn_conf'), note: '' };
});
rule('Undecided proposals lapse after 30 days; the screen blocks and the statement never loads', H => {
  const gg = H.build(), a = at(H, gg, 760 + HM.NEXT_DAY * 30 - 1).kn_castct, b = at(H, gg, 760 + HM.NEXT_DAY * 30).kn_castct, s = at(H, gg, HM.DAY_END).kn_svc;
  return { ok: a.rung === 2 && b.standing === 'lapsed' && b.rung == null && s.rung === 0 && !gg.asks.some(x => H.askView(gg, x.id).facts.some(f => f.id === 'kn_svc')), note: s.reason };
});
rule('Five rungs, rising with trust, and history on the shelf below them with no rung', H => {
  const h = H.RUNG_H, k = at(H, H.build(), HM.DAY_END).kn_ms;
  return { ok: h.length === 5 && h.every((x, i) => i === 0 || x > h[i - 1]) && H.SHELF_H < h[0] && k.rung == null && k.history && H.heightOf(k) === HM.FLOOR_Y[1] + H.SHELF_H, note: h.join('<') };
});
rule('Claude is never handed a proposed, blocked or retired version', H => {
  const gg = testWorld(H), bad = [], tags = [...new Set(gg.knowledge.flatMap(k => k.tags))];
  for (const pid of ['riley', 'sam', 'jordan', 'pat', 'dana', 'mo']) for (const t of [606, 751, 753, 761, 800, 1000, 1030, 1100]) {
    gg.asks.push({ id: 'n' + pid + t, persona: pid, t, q: 'test', tags, bq: { node: 'e_test', ask: '', result: '' } });
    const kst = at(H, gg, t);
    for (const f of H.askView(gg, 'n' + pid + t).facts) if (!['standard', 'screened'].includes(kst[f.id].standing)) bad.push(pid + ' ' + f.id + ' @' + t);
  }
  return { ok: !bad.length, note: bad.slice(0, 3).join(', ') };
});

// Load: the ladder's section 6, checked against its own oracle. ladderExpected is a line-for-line port of
// expected_load() in knowledge-ladder/checks.py (written from the proposal's words, not from this model).
// The state it reads (positions, standing, doubts) comes from the engine, as the ladder's oracle reads it from Postgres.
const CLASS = ['general', 'cui', 'itar'], TIER = ['team', 'domain', 'company'];
function ladderState(gg, H, t) {
  const groupsOf = pid => { const p = gg.personas.find(x => x.id === pid); const s = new Set(pid.startsWith('g:') ? [pid.slice(2)] : p.groups);
    for (let again = true; again;) { again = false; for (const [par, , members] of gg.nested) if (!s.has(par) && members.some(m => s.has(m))) { s.add(par); again = true; } } return s; };
  const callers = gg.personas.map(p => p.id).concat(['g:mrb', 'g:prop', 'g:dp']), reads = new Set(), src = new Set(), principals = {};
  const docRules = d => { let acl = gg.byId[d].acl0; for (const e of gg.kevents) if (e.kind === 'acl' && e.doc === d && e.syncAt <= t) acl = e.to; return acl; };
  for (const c of callers) {
    const s = groupsOf(c); principals[c] = c.startsWith('g:') ? 'itar' : gg.personas.find(p => p.id === c).ceiling;
    for (const sp of Object.keys(gg.spaces).concat([HM.ALL])) if (sp === HM.ALL || s.has(sp)) reads.add(sp + '|' + c);
    for (const d of gg.nodes.filter(n => n.kind === 'doc')) if (docRules(d.id).every(cl => cl.any.includes(HM.ALL) || cl.any.some(x => s.has(x)))) src.add(d.id + '|' + c);
  }
  const kst = H.knowledgeAt(gg, t);
  const positions = gg.knowledge.filter(kn => kst[kn.id].exists).map(kn => { const k = kst[kn.id];
    return { space: kn.space, version: kn.id, item: kn.item, standing: k.standing, kind: kn.kind, fact_type: kn.ownedBy ? 'owned_by' : '*', class: k.cls, audience: HM.ALL,
      content: k.contentHash, screened: k.screenedHash, cyber_ok: k.cyberOk, reverify_after: k.reverifyAfter, doubts: k.openDoubts.length, live: k.live.slice() }; });
  const instruct = {}; for (const kind of Object.keys(gg.policy)) instruct[kind + '|*'] = gg.policy[kind].mayInstruct;
  const spaces = {}; for (const [id, s] of Object.entries(gg.spaces)) spaces[id] = { tier: s.tier, serve: s.serve, required: s.required };
  return { callers, principals, reads, src, spaces, instruct, positions, at: t };
}
function ladderExpected(st, caller, pos, cc) {
  const ceiling = Math.min(CLASS.indexOf(st.principals[caller]), CLASS.indexOf(cc));
  if (CLASS.indexOf(pos.class) > ceiling || !st.reads.has(pos.audience + '|' + caller) || pos.live.some(s => !st.src.has(s + '|' + caller))) return ['none', 'not_visible'];
  const sp = st.spaces[pos.space];
  if (pos.standing === 'screened') return sp.serve ? ['quoted_data', 'not_certified'] : ['none', 'candidates_not_served_here'];
  if (pos.standing !== 'standard') return ['none', pos.standing];
  const mi = st.instruct[pos.kind + '|' + pos.fact_type] ?? st.instruct[pos.kind + '|*'];
  if (!mi) return ['quoted_data', 'descriptive_kind'];
  if (!st.reads.has(pos.space + '|' + caller)) return ['quoted_data', 'standard_in_another_space'];
  if (pos.screened !== pos.content) return ['quoted_data', 'screen_stale'];
  const verified = pos.reverify_after != null && pos.reverify_after > st.at && pos.doubts === 0;
  if (!verified) return ['quoted_data', 'unverified'];
  if (TIER.indexOf(sp.tier) > 0 && !pos.cyber_ok) return ['quoted_data', 'no_cyber_approval'];
  const rank = q => { const s = st.spaces[q.space]; return [s.required ? 0 : 1, TIER.indexOf(s.tier)]; };
  const cmp = (a, b) => a[0] - b[0] || a[1] - b[1];
  const rivals = st.positions.filter(q => q.item === pos.item && q.standing === 'standard' && st.reads.has(q.space + '|' + caller));
  const best = rivals.map(rank).sort(cmp)[0];
  if (cmp(rank(pos), best) !== 0) return ['quoted_data', 'shadowed_by_another_standard'];
  if (rivals.filter(q => cmp(rank(q), best) === 0).length > 1) return ['quoted_data', 'tied_standards'];
  return ['instructions', 'verified_standard_in_your_space'];
}
const LOAD_TIMES = [700, 760, 800, 815, 893, 905, 970, 1010, 1030];
let loadCases = [];
const loadDumps = [];   // with LOAD_CASES=<file>, written out for ladder_crosscheck.py, which runs the ladder's own Python oracle over them
function loadMatches(H, loadFn, o) {
  const bad = [], seen = {}, cases = [];
  for (const variant of [{}, { required: true, noServe: 'sc' }]) {
    const gg = testWorld(H, Object.assign({}, o, variant));
    for (const t of LOAD_TIMES) {
      const st = ladderState(gg, H, t), kst = H.knowledgeAt(gg, t), positions = H.positionsAt(gg, t);
      const dump = { variant: variant.required ? 'required' : 'base', t, principals: st.principals, reads: [...st.reads].map(x => x.split('|')), src: [...st.src].map(x => x.split('|')),
        spaces: st.spaces, instruct: Object.entries(st.instruct).map(([k, v]) => k.split('|').concat([v])), positions: st.positions, at: st.at, decisions: [] };
      if (H === HM && !loadFn && !o) loadDumps.push(dump);
      for (const c of st.callers) for (const pos of st.positions) for (const cc of ['itar', 'general']) {
        const want = ladderExpected(st, c, pos, cc), got = (loadFn || H.loadDecision)(gg, c, H.positionOf(gg, kst, pos.version), { t, clientCeiling: cc, positions });
        dump.decisions.push([c, pos.version, cc, got.load, got.code]);
        seen[got.code] = (seen[got.code] || 0) + 1; cases.push({ variant: variant.required ? 'required' : 'base', t, caller: c, version: pos.version, cc, want });
        if (got.load !== want[0] || got.code !== want[1]) bad.push(c + ' ' + pos.version + ' @' + HM.clock(t) + ' ' + cc + ': got ' + got.code + ', oracle ' + want[1]);
      }
    }
  }
  if (H === HM && !loadFn && !o) loadCases = cases;
  const all = ['not_visible', 'not_certified', 'candidates_not_served_here', 'descriptive_kind', 'standard_in_another_space', 'unverified', 'no_cyber_approval', 'shadowed_by_another_standard', 'tied_standards', 'verified_standard_in_your_space'];
  const missing = (o && o.facts) ? [] : all.filter(x => !seen[x]);
  return { ok: !bad.length && !missing.length, note: bad.slice(0, 2).join('; ') || (missing.length ? 'never exercised: ' + missing.join(', ') : cases.length + ' decisions match; ' + all.filter(x => seen[x]).map(x => x + ' ' + seen[x]).join(', ')) };
}
rule('Every load decision matches the ladder\'s oracle: every person, version, time and client ceiling, with and without a required wider space and a space that serves no candidates', H => loadMatches(H));
rule('The same holds with the switch flipped (facts may instruct)', H => loadMatches(H, null, { facts: true }));
rule('Shadowing and ties: the nearer team standard instructs Riley and the Engineering copy is quoted; Mo, in two teams that both hold one, gets both quoted', H => {
  const gg = testWorld(H), kst = H.knowledgeAt(gg, 1010), ps = H.positionsAt(gg, 1010), L = (v, id) => H.loadDecision(gg, v, H.positionOf(gg, kst, id), { t: 1010, positions: ps }).code;
  const gr = testWorld(H, { required: true }), kr = H.knowledgeAt(gr, 1010), pr = H.positionsAt(gr, 1010), Lr = (v, id) => H.loadDecision(gr, v, H.positionOf(gr, kr, id), { t: 1010, positions: pr }).code;
  const got = [L('riley', 'kn_hip'), L('riley', 'kn_t_hipeng'), L('mo', 'kn_hip'), L('mo', 'kn_t_hipmrb'), Lr('riley', 'kn_t_hipeng'), Lr('riley', 'kn_hip')];
  return { ok: got.join() === 'verified_standard_in_your_space,shadowed_by_another_standard,tied_standards,tied_standards,verified_standard_in_your_space,shadowed_by_another_standard', note: got.join(', ') };
});
rule('A screen that passed different content stops instructions', H => {
  const gg = H.build(), kst = H.knowledgeAt(gg, 1000), p = Object.assign(H.positionOf(gg, kst, 'kn_hip'), { screenedHash: 'other' });
  return H.loadDecision(gg, 'riley', p, { t: 1000 }).code === 'screen_stale';
});
rule('The switch decides Jordan\'s spend fact: quoted data while facts may not instruct, instructions when they may', H => {
  const f = o => H.askView(H.build(o), 'a3').facts.find(x => x.id === 'kn_spend');
  const cur = f({}), off = f({ factsMayInstruct: false }), on = f({ factsMayInstruct: true });
  const ok = off.load === 'quoted_data' && off.loadCode === 'descriptive_kind' && on.load === 'instructions' && cur.load === (H.FACTS_MAY_INSTRUCT ? on.load : off.load);
  return { ok, note: 'FACTS_MAY_INSTRUCT = ' + H.FACTS_MAY_INSTRUCT + ', so it loads as ' + cur.load.replace('_', ' ') };
});
for (const [name, fn] of RULES) check(name, () => fn(HM));

// Determinism and the groups matrix
check('Same inputs give the same view, run twice', () => JSON.stringify(g.events.map(e => HM.propagate(g, e))) === JSON.stringify(HM.build().events.map(e => HM.propagate(HM.build(), e))));
check('Replaying the day in order gives the same end state as folding every event at once', () => {
  const acc = {}; for (const ev of g.events) for (const [id, r] of Object.entries(HM.propagate(g, ev))) if (r.t <= HM.DAY_END && (acc[id] == null || r.t > acc[id])) acc[id] = r.t;
  const st = HM.stateAt(g, HM.DAY_END, null), bad = g.nodes.filter(n => (acc[n.id] ?? null) !== st[n.id].last).map(n => n.id);
  return { ok: !bad.length, note: bad.join(', ') };
});
check('Overlap cells are symmetric and only list things both groups use', () => {
  const ov = HM.overlap(g, null), bad = [];
  for (const a of ov.groups) for (const b of ov.groups) {
    if (ov.m[a][b].slice().sort().join() !== ov.m[b][a].slice().sort().join()) bad.push(a + '/' + b);
    for (const x of ov.m[a][b]) if (!HM.usedBy(g, a).includes(x) || !HM.usedBy(g, b).includes(x)) bad.push(a + '/' + b + ':' + x);
  }
  return { ok: !bad.length, note: bad.join(', ') };
});

// ---------- Known-bad controls: each must be caught ----------
const controls = [];
function control(name, fn) { let ok; try { ok = fn(); } catch (e) { ok = false; } controls.push({ name, caught: !ok }); }
const CV = ['g:sc', 'g:fin', 'g:qe', 'riley'], CT = [700, 900, 1000];
control('A working team grants access (groups sharing an entity see each other\'s context)', () => zeroLeak((gg, viewer, t, o) => {
  if (!viewer || !viewer.startsWith('g:')) return HM.viewModel(gg, viewer, t, o);
  const me = viewer.slice(2), mine = new Set(HM.usedBy(gg, me));
  const team = GROUPS.filter(x => x !== me && HM.usedBy(gg, x).some(e => mine.has(e)));
  return HM.viewModel(gg, viewer, t, Object.assign({}, o, { visibleSet: (g3, v, tt) => { const s = HM.visibleSet(g3, v, tt); for (const x of team) for (const id of HM.visibleSet(g3, 'g:' + x, tt)) s.add(id); return s; } }));
}, CV, CT).ok);
control('Dim instead of filter under view-as', () => zeroLeak((gg, viewer, t, o) => { const vm = HM.viewModel(gg, null, t, o); vm.viewer = viewer; return vm; }, CV, CT).ok);
control('Rules joined with OR instead of AND', () => zeroLeak((gg, viewer, t, o) => HM.viewModel(gg, viewer, t, Object.assign({}, o, { visibleSet: (g3, v, tt) => {
  const eff = HM.viewerGroups(g3, v), k = HM.knowledgeAt(g3, tt), s = new Set();
  for (const n of g3.nodes) { if (n.kind === 'knowledge' && !k[n.id].exists) continue; const cl = HM.nodeClauses(g3, n, tt, 'context'); if (!eff || cl.some(c => c.any.includes(HM.ALL) || c.any.some(x => eff.has(x)))) s.add(n.id); }
  return s; } })), CV, CT).ok);
control('Nested groups ignored (direct membership only)', () => walkMatches((gg, viewer, id, t, where) => {
  const r = HM.check(gg, viewer, id, t, where), direct = HM.directGroups(gg, viewer) || [];
  const clauses = r.clauses.map(c => (c.any.includes(HM.ALL) || !viewer) ? c : Object.assign({}, c, { ok: c.any.some(x => direct.includes(x)), path: c.any.filter(x => direct.includes(x)).slice(0, 1) }));
  return Object.assign({}, r, { ok: clauses.every(c => c.ok), clauses });
}).ok);
control('Vector search scores everything, then filters the top hits', () => scoredReadable((gg, v, t, tags, o) => HM.retrieve(gg, v, t, tags, Object.assign({}, o, { filterAfter: true }))).ok);
control('A mirror keeps a copy of the page text', () => noBodyText((gg, v, t, o) => { const vm = HM.viewModel(gg, v, t, o); for (const n of vm.nodes) if (n.kind === 'mirror') n.body = gg.sourceText[n.doc]; return vm; }).ok);
control('Claude trusts the map instead of asking the source', () => auditDenied('context').ok);
control('Ripple spreads along join keys', () => fkNeverCarries((gg, ev, vis) => HM.propagate(Object.assign({}, gg, { edges: gg.edges.map(e => e.type === 'fk' ? Object.assign({}, e, { type: 'derives' }) : e) }), ev, vis)).ok);
control('Propagation runs on the full graph under view-as', () => impactMatchesOracle((gg, ev) => HM.propagate(gg, ev, null), 'g:sc').ok);
control('Impact count includes hidden dependents', () => zeroLeak((gg, viewer, t, o) => {
  const vm = HM.viewModel(gg, viewer, t, o);
  if (vm.impact) { const full = HM.viewModel(gg, null, t, o); if (full.impact) vm.impact.summary = vm.impact.summary.replace(/of \d+ dependents/, 'of ' + full.impact.rows.length + ' dependents'); }
  return vm;
}, CV, CT).ok);

// Ladder controls: each one loads a copy of model.js with one guard edited out, as the ladder's controls edit a copy of its schema.
// A control is caught when at least one ladder check above fails against the copy.
const MODEL_SRC = fs.readFileSync(path.join(__dirname, 'model.js'), 'utf8');
function mutant(pairs) {
  let s = MODEL_SRC;
  for (const [find, rep] of pairs) { const n = s.split(find).length - 1; if (n !== 1) throw new Error('control target found ' + n + ' times: ' + find); s = s.replace(find, rep); }
  const m = { exports: {} }; new Function('module', 'exports', 'require', 'window', s)(m, m.exports, require, undefined); return m.exports;
}
function ladderControl(name, pairs) {
  let caught, failed = [];
  try { const H = mutant(pairs); for (const [rn, fn] of RULES) { let ok; try { const r = fn(H); ok = r === true || !!(r && r.ok); } catch (e) { ok = false; } if (!ok) failed.push(rn); } caught = failed.length > 0; }
  catch (e) { caught = false; failed = ['control did not load: ' + e.message]; }
  controls.push({ name, caught, by: failed[0] || '' });
}
const L_ = s => [s, 'false && ' + s];
ladderControl('A machine approves', [["if (MACHINES.has(who)) return 'machines never approve';", '']]);
ladderControl('A machine clears a doubt', [["if (MACHINES.has(who)) return 'machines never re-verify';", '']]);
ladderControl('The proposer approves their own version', [["return 'only Cyber gives the Cyber approval';\n      if (who === k.author) return 'authors never approve their own proposals';", "return 'only Cyber gives the Cyber approval';"]]);
ladderControl('The sole author of every live source approves', [["if (live.length && live.every(d => g.docAuthor[d] === who)) return 'the sole author of every live source never approves';", '']]);
ladderControl('Approvers needn\'t read the sources', [['const p = person(g, who); return !!p && satisfies(', 'const p = person(g, who); return true || satisfies(']]);
ladderControl('Class ceiling ignored at decide', [["if (clsRank(k.cls) > clsRank(sp.ceiling)) return 'its class is above the ' + sname + '\\'s ceiling';\n      if (k.approvals", 'if (k.approvals']]);
ladderControl('One approver is enough in a domain space', [["(sp.tier === 'team' ? 1 : 2)", '1']]);
ladderControl('An owned_by fact needs no named-team confirm', [["confirm: kn.ownedBy && n('subject_confirmer') < 1 ? 1 : 0", 'confirm: 0']]);
ladderControl('Anyone confirms for the named team', [["if (role === 'subject_confirmer' && !(kn.ownedBy && (g.teams[kn.ownedBy] || []).includes(who)))", "if (role === 'subject_confirmer' && !kn.ownedBy)"]]);
ladderControl('No Cyber approval above team tier', [["cyber: sp.tier !== 'team' && pol.mayInstruct && n('cyber') < 1 ? 1 : 0", 'cyber: 0']]);
ladderControl('Two standards of one item in one space (no supersede)', [["st[other.id].standing = 'superseded';", 'void 0;']]);
ladderControl('A basis edit leaves the standard verified', [["if (k.standing === 'standard') doubt(k, 'basis_changed'", "if (false) doubt(k, 'basis_changed'"]]);
ladderControl('The editor clears the doubt their own edit raised', [["return 'the person whose edit raised a doubt", "return null && 'the person whose edit raised a doubt"]]);
ladderControl('Any page edit unverifies (the Nov 19 rule)', [['if (isBasis || opts.anyEditUnverifies)', 'if (true)']]);
ladderControl('A basis edit leaves a screened candidate in place', [["else backToProposed(k, ev.t, label + ' changed');", 'else void 0;']]);
ladderControl('A deleted basis is not replaced from corroborating sources', [['const swap = k.corroborating.find(d => k.tomb[d] == null);', 'const swap = null;']]);
ladderControl('A changed record leaves the standard verified', [["if (k.standing === 'standard') doubt(k, 'entity_changed'", "if (false) doubt(k, 'entity_changed'"]]);
ladderControl('The re-verify date retires a standard instead of unverifying it', [["k.reverifyAfter <= time && !open(k).some(d => d.kind === 'reverify_overdue'))", "k.reverifyAfter <= time && (k.standing = 'lapsed'))"]]);
ladderControl('A lower authority\'s disagreement raises a doubt', [["if (ev.authority === 'lower')", 'if (false)']]);
ladderControl('A reader\'s flag raises a doubt', [["if (g.spaces[kn.space].approvers.includes(ev.by)) doubt(k, 'manual'", "if (true) doubt(k, 'manual'"]]);
ladderControl('Undecided proposals never lapse', [["k.standing = 'lapsed'; say(k, k.proposedAt", 'say(k, k.proposedAt']]);
ladderControl('Load: facts and answers instruct whatever the switch says', [["fact: p(factsMayInstruct), answer: p(factsMayInstruct)", 'fact: p(true), answer: p(true)']]);
ladderControl('Load: the switch is ignored (facts always describe)', [["fact: p(factsMayInstruct), answer: p(factsMayInstruct)", 'fact: p(false), answer: p(false)']]);
ladderControl('Load: a descriptive kind instructs', [L_('!g.policy[p.kind].mayInstruct')]);
ladderControl('Load: a standard in another space instructs', [L_('!inSpace(p.space)) return')]);
ladderControl('Load: a stale screen instructs', [L_('p.screenedHash !== p.contentHash) return')]);
ladderControl('Load: an unverified standard instructs', [L_('!p.verified) return')]);
ladderControl('Load: no Cyber check above team tier', [L_("TIERS.indexOf(sp.tier) > 0 && !p.cyberOk")]);
ladderControl('Load: a shadowed standard instructs', [L_('cmp(rank(p), best) !== 0) return')]);
ladderControl('Load: tied standards instruct', [L_('rivals.filter(q => cmp(rank(q), best) === 0).length > 1) return')]);
ladderControl('Load: source rules ignored', [[" || !p.live.every(d => satisfies(docAcl(g, d, t, 'context'), eff))", '']]);
ladderControl('Load: class ceiling ignored', [['if (clsRank(p.cls) > ceiling ||', 'if (']]);
ladderControl('Load: the client\'s ceiling ignored', [["Math.min(clsRank(viewerCeiling(g, viewer)), clsRank(ctx.clientCeiling || 'itar'))", 'clsRank(viewerCeiling(g, viewer))']]);
ladderControl('Load: retired, blocked or unscreened versions served', [["if (p.standing !== 'standard') return L('none', p.standing", "if (false) return L('none', p.standing"]]);
ladderControl('Load: candidates served where the space says not to', [["sp.serve ? L('quoted_data', 'not_certified'", "true ? L('quoted_data', 'not_certified'"]]);

// ---------- Report ----------
const pass = results.filter(r => r.ok).length, caught = controls.filter(c => c.caught).length;
const lines = ['# Hive mind model checks (v2.1, on the shared knowledge ladder)', '', 'Synthetic data only. Run with `node checks.js`.', '',
  `**${pass} of ${results.length} checks pass. ${caught} of ${controls.length} known-bad controls caught.**`, '',
  '| Check | Result | Note |', '|---|---|---|',
  ...results.map(r => `| ${r.name} | ${r.ok ? 'pass' : 'FAIL'} | ${r.note.replace(/\|/g, '/')} |`), '',
  '## Known-bad controls', '', 'Each one breaks a rule on purpose. A control is caught when at least one check fails against it.', '',
  '| Control | Caught | First check that fails |', '|---|---|---|', ...controls.map(c => `| ${c.name} | ${c.caught ? 'yes' : 'NO'} | ${(c.by || '').replace(/\|/g, '/')} |`), '',
  '## The three questions, step by step', ''];
for (const a of g.asks) {
  const d = HM.askView(g, a.id);
  lines.push(`### ${d.persona.name} (${d.persona.role}) at ${HM.clock(d.t)}: "${a.q}"`, '', '| Step | What happens | Detail |', '|---|---|---|',
    ...d.steps.map((s, i) => `| ${i + 1} | ${s.title}${s.ok === false ? ' (denied)' : ''} | ${s.detail.replace(/\|/g, '/')} |`), '', 'Payload returned by the Context MCP:', '', '```json', JSON.stringify(d.payload, null, 2), '```', '');
}
const RT = [606, 620, 700, 745, 760, 781, 815, 893, 930, 950, 970, 1100];
lines.push('## Knowledge rungs through the day', '', 'Rungs: 0 blocked, 1 proposed, 2 screened, 3 standard unverified, 4 standard verified. History has no rung. Switch FACTS_MAY_INSTRUCT = ' + HM.FACTS_MAY_INSTRUCT + '.', '',
  '| Knowledge | Kind | Space | ' + RT.map(HM.clock).join(' | ') + ' |', '|---|---|---|' + '---|'.repeat(RT.length));
for (const kn of g.knowledge) lines.push(`| ${g.byId[kn.id].label} | ${kn.kind} | ${HM.SPACE[kn.space]} | ` + RT.map(t => { const k = HM.knowledgeAt(g, t)[kn.id]; return !k.exists ? '-' : k.rung == null ? k.standing : String(k.rung); }).join(' | ') + ' |');
lines.push('', '## What happened to each version', '');
for (const kn of g.knowledge) { const k = HM.knowledgeAt(g, HM.DAY_END)[kn.id]; if (!k.log.length) continue;
  lines.push(`### ${g.byId[kn.id].label} (${kn.item} ${kn.version}, ${HM.SPACE[kn.space]})`, '', ...k.log.map(x => `- ${x.t < HM.DAY_START ? 'Earlier' : HM.clock(x.t)}: ${x.text}`), ''); }
lines.push('## Load decisions checked against the ladder\'s oracle', '', loadCases.length + ' decisions (every person and group viewer, version, time and client ceiling, in two worlds). Counts by reason:', '');
{ const by = {}; for (const c of loadCases) by[c.want[1]] = (by[c.want[1]] || 0) + 1; lines.push('| Reason | Load | Decisions |', '|---|---|---|', ...Object.entries(by).sort((x, y) => y[1] - x[1]).map(([k, v]) => `| ${k} | ${loadCases.find(c => c.want[1] === k).want[0]} | ${v} |`)); }
lines.push('', '## Ripple timings for each event (signed-in admin)', '');
for (const ev of g.events) {
  const vm = HM.viewModel(g, null, HM.DAY_END, { eventId: ev.id });
  lines.push(`### ${HM.clock(ev.t)} ${ev.title}`, '', vm.impact.summary, '', '| Hop | Node | Kind | Picked up |', '|---|---|---|---|',
    ...vm.impact.rows.map(r => `| ${r.hop} | ${r.label} | ${r.kind} | ${r.wait} |`), '');
}
fs.mkdirSync(path.join(__dirname, 'results'), { recursive: true });
if (process.env.LOAD_CASES) fs.writeFileSync(process.env.LOAD_CASES, JSON.stringify({ ALL: HM.ALL, worlds: loadDumps }));
fs.writeFileSync(path.join(__dirname, 'results', 'checks-log.md'), lines.join('\n'));
for (const r of results) console.log((r.ok ? 'pass ' : 'FAIL ') + r.name + (r.ok || !r.note ? '' : '  (' + r.note + ')'));
for (const c of controls) console.log((c.caught ? 'caught ' : 'MISSED ') + c.name);
console.log(`\n${pass}/${results.length} checks pass, ${caught}/${controls.length} controls caught`);
process.exit(pass === results.length && caught === controls.length ? 0 : 1);
