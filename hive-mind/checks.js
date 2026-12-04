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
  if (n.kind === 'knowledge') return [].concat(...n.supports.map(docRules));
  return n.acl;
}
function oracleCanRead(viewer, n, t, where) {
  const eff = oracleGroups(viewer); if (!eff) return true;
  return oracleClauses(n, t, where || 'context').every(c => c.any.includes(HM.ALL) || c.any.some(x => eff.has(x)));
}
function oracleVisible(viewer, t) {
  const k = HM.knowledgeAt(g, t), s = new Set();
  for (const n of g.nodes) { if (n.kind === 'knowledge' && !k[n.id].exists) continue; if (oracleCanRead(viewer, n, t)) s.add(n.id); }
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
      if (e.type === 'supports') ok = k[b.id].exists && k[b.id].standing !== 'blocked';
      if (e.type === 'about') ok = b.claims.includes(ev.object) && k[b.id].exists;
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
    const allowed = new Set(g.nodes.filter(n => oracleCanRead(viewer, n, t)).map(n => n.id)), exists = oracleVisible(viewer, t);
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
check('A page edit reaches its mirror and chunks in 3 minutes and unverifies the knowledge on it', () => {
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
check('Mirrors and chunks carry their page\'s rules; knowledge carries every rule of every page it rests on', () => {
  const bad = [];
  for (const viewer of VIEWERS) for (const t of TIMES) {
    const vis = HM.visibleSet(g, viewer, t);
    for (const n of g.nodes) {
      if ((n.kind === 'mirror' || n.kind === 'chunk') && vis.has(n.id) !== vis.has(n.doc)) bad.push(viewer + ' ' + n.id + ' @' + t);
      if (n.kind === 'knowledge' && vis.has(n.id) && !n.supports.every(d => vis.has(d))) bad.push(viewer + ' ' + n.id + ' @' + t);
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

// Knowledge
const kAt = t => HM.knowledgeAt(g, t);
check('"Liner porosity: HIP before X-ray" moves up: candidate, screened, certified', () => {
  const s = [610, 620, 700].map(t => HM.standingKey(kAt(t).kn_hip)); return { ok: s.join() === 'candidate,screened,standard', note: s.join(' > ') };
});
check('A page edit unverifies it at 14:53, and the space owner\'s re-verify restores it at 16:10', () => {
  const a = kAt(892).kn_hip, b = kAt(893).kn_hip, c = kAt(970).kn_hip;
  return { ok: a.verified && !b.verified && b.standing === 'standard' && c.verified, note: [a, b, c].map(k => k.verified).join(' > ') };
});
check('The author can\'t certify their own proposal (Sam on the CT-scan rule)', () => {
  const k = kAt(HM.DAY_END).kn_castct; return { ok: k.standing === 'candidate' && k.refused.some(r => r.by === 'sam'), note: k.refused.map(r => r.why).join('; ') };
});
check('The screen can only block: the credential-looking note is blocked and never stored or served', () => {
  const k = kAt(HM.DAY_END).kn_svc; return { ok: k.standing === 'blocked' && !g.asks.some(a => HM.askView(g, a.id).facts.some(f => f.id === 'kn_svc')), note: k.reason };
});
check('Promotion rules hold under injected events (machine, author, wrong owner, unscreened, blocked)', () => {
  const extra = [
    { t: 1001, kind: 'approve', kn: 'kn_castct', by: 'extractor' }, { t: 1002, kind: 'approve', kn: 'kn_castct', by: 'screen' },
    { t: 1003, kind: 'approve', kn: 'kn_castct', by: 'owner:fin' }, { t: 1004, kind: 'propose', kn: 'kn_spend', by: 'jordan' },
    { t: 1005, kind: 'approve', kn: 'kn_svc', by: 'owner:prop' }
  ];
  const k = HM.knowledgeAt(g, HM.DAY_END, { kevents: g.kevents.concat(extra) });
  const ok = k.kn_castct.standing === 'candidate' && k.kn_castct.refused.length === 4 && k.kn_svc.standing === 'blocked' && k.kn_svc.refused.length === 1;
  return { ok, note: k.kn_castct.refused.map(r => r.by).join(', ') };
});
check('Height rises with trust: blocked < candidate < screened < deprecated < certified', () => {
  const h = HM.STAND_H; return h.blocked < h.candidate && h.candidate < h.screened && h.screened < h.deprecated && h.deprecated < h.standard;
});
check('Claude is never handed an unscreened, blocked or deprecated fact', () => {
  const g2 = HM.build();
  g2.personas.push({ id: 'pat', name: 'Pat', role: 'Test engineer', groups: ['prop', 'pm'] });
  const bad = [];
  for (const t of [751, 753, 760, 771, 800, 1100]) {
    g2.asks.push({ id: 'x' + t, persona: 'pat', t, q: 'test', tags: ['stand', 'database', 'access', 'casting', 'supplier', 'ct', 'milestone', 'stage', 'qualification'], bq: { node: 'e_test', ask: '', result: '' } });
    const kst = HM.knowledgeAt(g2, t);
    for (const f of HM.askView(g2, 'x' + t).facts) { const k = kst[f.id]; if (!(k.standing === 'standard' || (k.standing === 'candidate' && k.screen === 'passed'))) bad.push(f.id + ' @' + t); }
  }
  return { ok: !bad.length, note: bad.join(', ') };
});

// Load: only a fact that is the standard in one of the caller's own spaces loads as instructions (Paul's Nov 19 promotion model).
function loadMatches(loadFn) {
  const g2 = HM.build();
  g2.personas.push({ id: 'pat', name: 'Pat', role: 'Test engineer', groups: ['prop', 'pm'] },
    { id: 'dana', name: 'Dana', role: 'Data engineer', groups: ['dp'] }, { id: 'mo', name: 'Mo', role: 'MRB chair', groups: ['mrb'] });
  const groupsOf = pid => { const s = new Set(g2.personas.find(p => p.id === pid).groups);
    for (let again = true; again;) { again = false; for (const [par, , members] of g2.nested) if (!s.has(par) && members.some(m => s.has(m))) { s.add(par); again = true; } } return s; };
  const bad = [], seen = { instructions: 0, quoted_data: 0 };
  for (const pid of ['riley', 'sam', 'jordan', 'pat', 'dana', 'mo']) for (const t of [700, 760, 893, 905, 970, 1100]) for (const kn of g2.knowledge) {
    const id = 'L' + pid + t + kn.id;
    g2.asks.push({ id, persona: pid, t, q: 'load test', tags: g2.byId[kn.id].tags.slice(), bq: { node: 'e_test', ask: '', result: '' } });
    const d = HM.askView(g2, id, loadFn ? { load: loadFn } : {}), mine = groupsOf(pid);
    for (const f of d.payload.facts) {
      const k = HM.knowledgeAt(g2, t)[f.id], fact = d.facts.find(x => x.id === f.id);
      const want = k.standing === 'standard' && k.screen === 'passed' && k.verified && !fact.stale && mine.has(g2.byId[f.id].space) ? 'instructions' : 'quoted_data';
      if (f.load !== want) bad.push(pid + ' ' + f.id + ' @' + HM.clock(t) + ' got ' + f.load);
      if (seen[f.load] != null) seen[f.load]++; else bad.push('unknown load ' + f.load);
    }
  }
  return { ok: !bad.length && seen.instructions > 0 && seen.quoted_data > 0, note: bad.slice(0, 3).join('; ') || seen.instructions + ' as instructions, ' + seen.quoted_data + ' as quoted data' };
}
check('Only a certified, verified, up-to-date fact in one of the caller\'s own spaces loads as instructions; everything else comes back as quoted data', () => loadMatches(null));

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
control('The author is allowed to certify', () => {
  const k = HM.knowledgeAt(g, HM.DAY_END, { refusal: (kk, ev, kn) => ev.by === kk.author ? null : HM.refusal(kk, ev, kn) }).kn_castct;
  return k.standing === 'candidate';
});
control('The screen is allowed to certify', () => {
  const k = HM.knowledgeAt(g, HM.DAY_END, { kevents: g.kevents.concat([{ t: 1001, kind: 'approve', kn: 'kn_castct', by: 'screen' }]),
    refusal: (kk, ev, kn) => ev.by === 'screen' ? null : HM.refusal(kk, ev, kn) }).kn_castct;
  return k.standing === 'candidate';
});
control('Any certified fact the caller can see loads as instructions, whatever its space', () => loadMatches((gg, v, f) => ({ load: f.standing === 'standard' ? 'instructions' : 'quoted_data', why: 'control' })).ok);
control('Ripple spreads along join keys', () => fkNeverCarries((gg, ev, vis) => HM.propagate(Object.assign({}, gg, { edges: gg.edges.map(e => e.type === 'fk' ? Object.assign({}, e, { type: 'derives' }) : e) }), ev, vis)).ok);
control('Propagation runs on the full graph under view-as', () => impactMatchesOracle((gg, ev) => HM.propagate(gg, ev, null), 'g:sc').ok);
control('Impact count includes hidden dependents', () => zeroLeak((gg, viewer, t, o) => {
  const vm = HM.viewModel(gg, viewer, t, o);
  if (vm.impact) { const full = HM.viewModel(gg, null, t, o); if (full.impact) vm.impact.summary = vm.impact.summary.replace(/of \d+ dependents/, 'of ' + full.impact.rows.length + ' dependents'); }
  return vm;
}, CV, CT).ok);

// ---------- Report ----------
const pass = results.filter(r => r.ok).length, caught = controls.filter(c => c.caught).length;
const lines = ['# Hive mind model checks (v2)', '', 'Synthetic data only. Run with `node checks.js`.', '',
  `**${pass} of ${results.length} checks pass. ${caught} of ${controls.length} known-bad controls caught.**`, '',
  '| Check | Result | Note |', '|---|---|---|',
  ...results.map(r => `| ${r.name} | ${r.ok ? 'pass' : 'FAIL'} | ${r.note.replace(/\|/g, '/')} |`), '',
  '## Known-bad controls', '', 'Each one breaks a rule on purpose. A control is caught when at least one check fails against it.', '',
  '| Control | Caught |', '|---|---|', ...controls.map(c => `| ${c.name} | ${c.caught ? 'yes' : 'NO'} |`), '',
  '## The three questions, step by step', ''];
for (const a of g.asks) {
  const d = HM.askView(g, a.id);
  lines.push(`### ${d.persona.name} (${d.persona.role}) at ${HM.clock(d.t)}: "${a.q}"`, '', '| Step | What happens | Detail |', '|---|---|---|',
    ...d.steps.map((s, i) => `| ${i + 1} | ${s.title}${s.ok === false ? ' (denied)' : ''} | ${s.detail.replace(/\|/g, '/')} |`), '', 'Payload returned by the Context MCP:', '', '```json', JSON.stringify(d.payload, null, 2), '```', '');
}
lines.push('## Knowledge standings through the day', '', '| Knowledge | ' + [610, 700, 760, 800, 893, 970, 1100].map(HM.clock).join(' | ') + ' |', '|---|' + '---|'.repeat(7));
for (const kn of g.knowledge) lines.push(`| ${g.byId[kn.id].label} | ` + [610, 700, 760, 800, 893, 970, 1100].map(t => { const k = kAt(t)[kn.id]; return k.exists ? HM.standingKey(k) + (k.standing === 'standard' && !k.verified ? ', unverified' : '') : '-'; }).join(' | ') + ' |');
lines.push('', '## Ripple timings for each event (signed-in admin)', '');
for (const ev of g.events) {
  const vm = HM.viewModel(g, null, HM.DAY_END, { eventId: ev.id });
  lines.push(`### ${HM.clock(ev.t)} ${ev.title}`, '', vm.impact.summary, '', '| Hop | Node | Kind | Picked up |', '|---|---|---|---|',
    ...vm.impact.rows.map(r => `| ${r.hop} | ${r.label} | ${r.kind} | ${r.wait} |`), '');
}
fs.mkdirSync(path.join(__dirname, 'results'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'results', 'checks-log.md'), lines.join('\n'));
for (const r of results) console.log((r.ok ? 'pass ' : 'FAIL ') + r.name + (r.ok || !r.note ? '' : '  (' + r.note + ')'));
for (const c of controls) console.log((c.caught ? 'caught ' : 'MISSED ') + c.name);
console.log(`\n${pass}/${results.length} checks pass, ${caught}/${controls.length} controls caught`);
process.exit(pass === results.length && caught === controls.length ? 0 : 1);
