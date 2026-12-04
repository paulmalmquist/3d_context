{
'use strict';
/* Hive mind v2 page logic. Panels work without WebGL; the 3D scene is added when three.js loads.
   Everything drawn comes from HM.viewModel / HM.askView / HM.check, computed as the viewer. */
const HM = window.HM;
const g = HM.build();
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const REDUCED = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const HULL = ['#3d8ef0', '#e8742a', '#1fb58a'];
const SHORT = { qe: 'Quality', mrb: 'MRB', am: 'Additive', prop: 'Prop test', sc: 'Supply', fin: 'Finance', pm: 'Program', avx: 'Avionics', dp: 'Data platform', eng: 'Engineering' };
const KIND = { source: 'Source records', doc: 'Page or file', entity: 'Mart entity', serving: 'Serving table', mirror: 'Mirror in the context repo',
  chunk: 'Embedded chunk (pgvector)', knowledge: 'Knowledge', group: 'Group', nest: 'Nested group', agent: 'Agent', tower: 'Access tower' };
// Generic line icons on a 16 x 16 grid. No product logos.
const ICON = {
  source: '<ellipse cx="8" cy="4" rx="5.5" ry="2"/><path d="M2.5 4v8c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2V4"/><path d="M2.5 8c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2"/>',
  doc: '<path d="M4 1.5h5.5l3 3v10h-8.5z"/><path d="M9.5 1.5v3h3"/><path d="M6 8h4.5M6 10.5h4.5"/>',
  entity: '<circle cx="8" cy="8" r="6"/><ellipse cx="8" cy="8" rx="6" ry="2.4"/>',
  serving: '<rect x="2" y="3" width="12" height="10" rx="1"/><path d="M2 6.5h12M6 6.5V13"/>',
  mirror: '<path d="M2 6l6-3 6 3-6 3z"/><path d="M2 9.5l6 3 6-3"/>',
  chunk: '<ellipse cx="8" cy="4" rx="5.5" ry="1.6"/><ellipse cx="8" cy="8" rx="5.5" ry="1.6"/><ellipse cx="8" cy="12" rx="5.5" ry="1.6"/>',
  knowledge: '<path d="M8 1l5 7-5 7-5-7z"/><path d="M3 8h10"/>',
  group: '<circle cx="8" cy="8" r="5.5"/><circle cx="8" cy="8" r="2.2"/>',
  nest: '<circle cx="8" cy="8" r="6.5"/><circle cx="5.8" cy="8" r="2.2"/><circle cx="10.4" cy="8" r="2.2"/>',
  agent: '<path d="M8 1.5l5.6 3.2v6.6L8 14.5l-5.6-3.2V4.7z"/><circle cx="8" cy="8" r="1.7"/>',
  claude: '<circle cx="8" cy="8" r="2.8"/><path d="M8 1v2.4M8 12.6V15M1 8h2.4M12.6 8H15M3.1 3.1l1.7 1.7M11.2 11.2l1.7 1.7M12.9 3.1l-1.7 1.7M4.8 11.2l-1.7 1.7"/>',
  gateway: '<path d="M3 14V7a5 5 0 0 1 10 0v7"/><path d="M1.5 14h13"/>',
  authz: '<rect x="3" y="7" width="10" height="7.5" rx="1.2"/><path d="M5.2 7V5a2.8 2.8 0 0 1 5.6 0v2"/><path d="M8 10v2"/>',
  ctx: '<path d="M8 1.5l5.6 3.2v6.6L8 14.5l-5.6-3.2V4.7z"/><path d="M5.5 8h5M8 5.5v5"/>',
  mcp: '<path d="M6 1.5V5M10 1.5V5"/><path d="M4 5h8v3a4 4 0 0 1-8 0z"/><path d="M8 12v2.5"/>'
};
const ICOL = { source: '#8ea0ff', doc: '#c3cbff', entity: '#4fc1c6', serving: '#9fe8e8', mirror: '#4fc1c6', chunk: '#7fe0d0', knowledge: '#f7e463',
  group: '#dfe6ff', nest: '#dfe6ff', agent: '#a98bff', claude: '#fff4e0', gateway: '#c7d2ff', authz: '#dfe6ff', ctx: '#f7e463', mcp: '#8ea0ff' };
const iconKey = n => n.kind === 'tower' ? n.role : n.kind;
const iconSvg = (k, col, size) => `<svg viewBox="0 0 16 16" width="${size || 14}" height="${size || 14}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="color:${col || ICOL[k]}" aria-hidden="true">${ICON[k]}</svg>`;
// The shared knowledge ladder: five rungs (r0 blocked to r4 standard, verified) and a history shelf with no rung.
function kkey(n) { return n.rung == null ? 'hist' : 'r' + n.rung; }
// [text, panel tag class, colour on the navy scene]
const KTAG = { r4: ['Standard, verified', 'gd', '#f7e463'], r3: ['Standard, unverified', 'li', '#c9b8ff'], r2: ['Screened', 'ok', '#fff1a8'],
  r1: ['Proposed', 'mu', '#dfe6ff'], r0: ['Blocked', 'no', '#ff8a73'] };
function standTag(n) { return KTAG[kkey(n)] || ['History: ' + n.standing, 'mu', '#a3adcf']; }
const KKIND = { fact: 'Fact', answer: 'Answer', procedure: 'Procedure', skill: 'Skill', workflow: 'Workflow' };
const dayOf = t => t < HM.DAY_START ? 'before today' : HM.clock(t);
function sourcesText(n) {
  const nm = d => g.byId[d].label;
  let s = 'Rests on ' + n.basis.map(nm).join(' and ');
  if (n.corroborating.length) s += '; corroborated by ' + n.corroborating.map(d => nm(d) + (n.tomb[d] != null ? ' (link tombstoned ' + HM.clock(n.tomb[d]) + ')' : '')).join(' and ');
  return s;
}
function waitingText(n) {
  const w = n.waiting; if (!w || n.standing !== 'screened') return '';
  const parts = [w.space ? w.space + ' more ' + HM.SPACE[n.space] + ' approver' + (w.space > 1 ? 's' : '') : null, w.confirm ? 'the named team\'s owner' : null, w.cyber ? 'Cyber' : null].filter(Boolean);
  return parts.length ? 'Waiting on ' + parts.join(' and ') : '';
}
function doubtText(n) {
  if (!n.doubts || !n.doubts.length) return '';
  return 'Unverified since ' + dayOf(n.unverifiedSince) + ': ' + n.doubts.map(d => d.detail).join('; ');
}
const FRESH = { LIVE: ['#4fc1c6', 'live'], UNAVAILABLE: ['#e8452c', 'down'], 'AWAITING TRANSFER': ['#8d98c8', 'nightly batch'] };
const clauseText = c => c.any.includes(HM.ALL) ? 'everyone' : c.any.map(HM.groupLabel).join(' or ');
const personaOf = id => g.personas.find(p => p.id === id);
const midLabel = v => { const s = HM.viewerLabel(g, v); return s.startsWith('A member') ? 'a' + s.slice(1) : s; };
const fmtDur = m => m < 60 ? Math.round(m) + ' min' : Math.floor(m / 60) + ' h ' + String(Math.round(m % 60)).padStart(2, '0');
const ASKV = {};
const askOf = id => ASKV[id] || (ASKV[id] = HM.askView(g, id));
const KEND = HM.knowledgeAt(g, HM.NEXT_DAY);
const REFUSED = new Set();
for (const id in KEND) for (const r of KEND[id].refused) REFUSED.add(id + '@' + r.t);
const ACC_KINDS = new Set(['doc', 'knowledge', 'entity', 'serving']);

// ---------- State ----------
const S = { viewer: null, t: 895, ev: null, groups: [], node: null, fk: false, chunks: true, replay: null, playing: false,
  tab: 'ask', ask: 'a1', askStep: -1, askRun: null, askSet: null,
  acc: { who: 'riley', what: 'c_minutes', where: 'context' }, accSet: null, hover: null };
let vm;
function recompute() { vm = HM.viewModel(g, S.viewer, S.t, { eventId: S.ev }); vm.byId = {}; for (const n of vm.nodes) vm.byId[n.id] = n; }
recompute();

// The scene fills these in; without WebGL they stay as panel-only fallbacks.
const SC = { sync() {}, apply() {}, hulls() {}, fly() {}, stopPulses() {}, drawAsk() {}, access() {},
  replay(id) { S.ev = id; S.node = null; S.groups = []; const ev = g.events.find(e => e.id === id); S.t = Math.min(ev.t + 240, HM.DAY_END); refresh(); },
  ask() { const d = askOf(S.ask); S.askStep = d.steps.length - 1; renderAsk(); syncTime(); veil(); } };

let renderer = null;
try { if (window.THREE && THREE.OrbitControls) renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { renderer = null; }
const NOGL = !renderer;

// ---------- Panels ----------
const viewAs = $('viewAs');
viewAs.innerHTML = '<option value="">You (everything)</option><optgroup label="People">' +
  g.personas.map(p => `<option value="${esc(p.id)}">${esc(p.name + ', ' + p.role)}</option>`).join('') + '</optgroup><optgroup label="A member of only">' +
  g.nodes.filter(n => n.kind === 'group').map(n => `<option value="g:${esc(n.id)}">${esc(n.label)}</option>`).join('') + '</optgroup>';

function renderAsk() {
  $('qs').innerHTML = g.asks.map(a => { const p = personaOf(a.persona);
    return `<button class="q" data-ask="${esc(a.id)}" aria-pressed="${a.id === S.ask}"><b>${esc(a.q)}</b><small>${esc(p.name + ', ' + p.role + ', at ' + HM.clock(a.t))}</small></button>`; }).join('');
  const d = askOf(S.ask), name = d.persona.name;
  $('runAsk').textContent = `Play ${name}'s question`;
  $('askCount').textContent = `${name} can read ${d.counts.docs} of ${d.counts.docsTotal} sources and ${d.counts.readable} of ${d.counts.total} chunks.`;
  $('steps').innerHTML = d.steps.map((s, i) => {
    const no = s.ok === false;
    const nI = s.kind === 'facts' && s.loads ? s.loads.filter(x => x === 'instructions').length : 0;
    const tag = s.ok === true ? '<span class="tag ok">Allowed</span>' : no ? '<span class="tag no">Denied</span>' : s.kind === 'authz' ? '<span class="tag gd">Check</span>'
      : s.kind === 'facts' && s.loads && s.loads.length ? (nI ? `<span class="tag gd">${nI} as instructions</span>` : '<span class="tag mu">Quoted data only</span>') : '';
    return `<li><button data-step="${i}" class="${no ? 'no' : ''}"${i === S.askStep ? ' aria-current="step"' : ''}><span>${esc(s.title)}${tag}</span><small>${esc(s.detail)}</small></button></li>`;
  }).join('');
  $('payload').textContent = JSON.stringify(d.payload, null, 2);
}

const accWho = $('accWho'), accWhat = $('accWhat');
accWho.innerHTML = '<optgroup label="People">' + g.personas.map(p => `<option value="${esc(p.id)}">${esc(p.name + ', ' + p.role)}</option>`).join('') +
  '</optgroup><optgroup label="A member of only">' + g.nodes.filter(n => n.kind === 'group' || n.kind === 'nest').map(n => `<option value="g:${esc(n.id)}">${esc(n.label)}</option>`).join('') + '</optgroup>';
const ACC_TARGETS = [['Pages and files', ['doc']], ['Knowledge', ['knowledge']], ['Data sets', ['entity', 'serving']]];
accWhat.innerHTML = ACC_TARGETS.map(([lab, kinds]) => `<optgroup label="${esc(lab)}">` + g.nodes.filter(n => kinds.includes(n.kind))
  .map(n => `<option value="${esc(n.id)}">${esc(n.label + (n.kind === 'doc' ? ' (' + n.sub + ')' : ''))}</option>`).join('') + '</optgroup>').join('');

function renderAccess() {
  const A = S.acc, n = g.byId[A.what], who = HM.viewerLabel(g, A.who), when = HM.clock(S.t);
  accWho.value = A.who; accWhat.value = A.what;
  $('whereCtx').setAttribute('aria-pressed', String(A.where === 'context')); $('whereSrc').setAttribute('aria-pressed', String(A.where === 'source'));
  const r = HM.check(g, A.who, A.what, S.t, A.where);
  const k = n.kind === 'knowledge' ? HM.knowledgeAt(g, S.t)[n.id] : null;
  let verdict, cls;
  if (k && !k.exists) { verdict = `${n.label} hasn't been proposed yet at ${when}`; cls = ''; }
  else if (k && k.standing === 'blocked') { verdict = `Nobody reads ${n.label}: the screen blocked it`; cls = 'no'; }
  else if (k && HM.CLASSES.indexOf(k.cls) > HM.CLASSES.indexOf(HM.viewerCeiling(g, A.who))) {
    verdict = `${who} can't see ${n.label}: it is ${k.cls.toUpperCase()}, above their ${HM.viewerCeiling(g, A.who).toUpperCase()} clearance`; cls = 'no'; }
  else { verdict = `${who} ${r.ok ? 'can' : "can't"} read ${n.label} ${A.where === 'context' ? 'in the map' : 'at the source'} at ${when}`; cls = r.ok ? 'ok' : 'no'; }
  const h = `<p class="verdict ${cls}">${esc(verdict)}</p><ul class="clauses">` + r.clauses.map(c => {
    const path = c.ok ? (c.via === HM.ALL ? 'Open to everyone' : HM.pathText(g, A.who, c.path) + ' ✓') : who + ' is in none of these ✕';
    return `<li class="${c.ok ? '' : 'no'}"><b>${esc(c.rel)}</b>Needs ${esc(clauseText(c))}<br><span class="path">${esc(path)}</span></li>`;
  }).join('') + '</ul>';
  const notes = [];
  if (k && k.exists) notes.push(`<b>Knowledge takes every rule of every live page it rests on</b> (${esc(k.live.map(d => g.byId[d].label).join(' and '))}). A tombstoned link no longer counts. <b>It also has a class:</b> ` +
    (k.cls === 'general' ? 'general, so the read rules alone decide.' : `${esc(k.cls.toUpperCase())}, so only people cleared to ${esc(k.cls.toUpperCase())} or higher see it.`));
  const other = HM.check(g, A.who, A.what, S.t, A.where === 'context' ? 'source' : 'context');
  if (other.ok !== r.ok) {
    const docsOf = n.kind === 'knowledge' ? (k && k.exists ? k.live : []) : [n.id];
    const kev = g.kevents.find(e => e.kind === 'acl' && docsOf.includes(e.doc) && e.t <= S.t);
    if (kev) notes.push(`<b>The map and the source disagree right now.</b> Sharing changed at the source at ${HM.clock(kev.t)}, and the map catches up at ${HM.clock(kev.syncAt)}. Claude reads pages through the source, so the source wins.`);
  }
  if (n.kind === 'doc') notes.push(`Its mirror and its ${n.chunks} chunks carry the same rules, so vector search never scores them for anyone who fails one.`);
  if (n.kind === 'entity' || n.kind === 'serving') notes.push('BigQuery checks the same groups when the BigQuery MCP queries it as the person.');
  $('accOut').innerHTML = h + notes.map(x => `<p class="note">${x}</p>`).join('');
}

const LADDER = [['r4', 'Standard, verified', 'approved by people, no open doubt, re-verify date ahead'], ['r3', 'Standard, unverified', 'a doubt is open or its re-verify date passed'],
  ['r2', 'Screened', 'passed the screen, waiting on approvers'], ['r1', 'Proposed', 'not screened yet'], ['r0', 'Blocked', 'stopped by the screen, never stored'],
  ['hist', 'History', 'superseded, deprecated, rejected or lapsed: no rung, never served']];
const KSW = { r4: '#f7e463', r3: '#c9b8ff', r2: '#fff1a8', r1: '#dfe6ff', r0: '#ff8a73', hist: '#a3adcf' };
function kSwatch(key) {
  const c = KSW[key], d = 'M8 1.5 12.5 8 8 14.5 3.5 8Z';
  const body = key === 'r4' ? `<path d="${d}" fill="${c}" stroke="${c}"/>`
    : key === 'r2' ? `<path d="${d}" fill="${c}" fill-opacity=".45" stroke="${c}"/>`
      : key === 'hist' ? `<path d="${d}" fill="${c}" fill-opacity=".6"/>`
        : key === 'r0' ? `<path d="${d}" fill="${c}" fill-opacity=".45"/><path d="M5 5l6 6M11 5l-6 6" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/>`
          : `<path d="${d}" fill="none" stroke="${c}"${key === 'r3' ? ' stroke-dasharray="2 1.5"' : ''}/>`;
  return `<svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true" style="background:#0b1433;border-radius:4px">${body}</svg>`;
}
function renderKnowledge() {
  const ks = vm.nodes.filter(n => n.kind === 'knowledge').sort((a, b) => b.y - a.y || (a.label < b.label ? -1 : 1));
  const cnt = {}; for (const n of ks) cnt[kkey(n)] = (cnt[kkey(n)] || 0) + 1;
  $('ladder').innerHTML = '<div class="ladder">' + LADDER.map(([k, lab, d]) => `${kSwatch(k)}<span><b>${esc(lab)}</b><span style="color:var(--muted)">, ${esc(d)}</span></span><b>${cnt[k] || 0}</b>`).join('') + '</div>' +
    `<p class="note">Only a verified procedure, skill or workflow that is the standard in one of the asker's own spaces loads as instructions. ` +
    (g.policy.fact.mayInstruct ? 'Facts and answers may too: the switch for the ladder\'s open question 1 is on.' : 'Facts and answers always come back as quoted data: the switch for the ladder\'s open question 1 is off.') + '</p>';
  $('kn').innerHTML = ks.length ? ks.map(n => {
    const [tx, cls] = standTag(n);
    const log = n.log.slice(-3).map(l => `<li>${dayOf(l.t)} ${esc(l.text)}</li>`).join('');
    return `<li><button data-kn="${esc(n.id)}" aria-pressed="${S.node === n.id}">${kSwatch(kkey(n))}<b>${esc(n.label)}<span class="tag ${cls}">${esc(tx)}</span></b>` +
      `<small>${esc([KKIND[n.kkind] + ' in the ' + HM.SPACE[n.space] + ' space, ' + n.cls.toUpperCase() + '. ' + sourcesText(n) + '.', waitingText(n), doubtText(n)].filter(Boolean).join(' '))}</small>${log ? `<ol>${log}</ol>` : ''}</button></li>`;
  }).join('') : `<li><p class="note" style="padding:8px 10px;margin:0">No knowledge is readable${S.viewer ? ' for ' + esc(midLabel(S.viewer)) : ''} at ${HM.clock(S.t)}.</p></li>`;
}

function renderEvents() {
  $('evs').innerHTML = vm.events.map(e => `<li><button data-ev="${esc(e.id)}" aria-pressed="${e.id === S.ev}">
    <time>${HM.clock(e.t)}</time><span>${esc(e.title)}</span><span class="go">Replay</span></button></li>`).join('');
  const im = vm.impact;
  if (!im) { $('impact').innerHTML = '<p>Pick a change to see who picks it up, in what order, and who is still on the old state.</p>'; return; }
  $('impact').innerHTML = `<p>${esc(im.summary)}</p><table><thead><tr><th class="n">Hop</th><th>Picks it up</th><th class="n">When</th></tr></thead><tbody>` +
    im.rows.map(r => `<tr class="${r.t >= HM.NEXT_DAY || r.t === Infinity ? 'late' : ''}"><td class="n">${r.hop}</td><td>${esc(r.label)}<br><small>${esc(KIND[r.kind])}</small></td>
    <td class="n">${esc(r.wait)}</td></tr>`).join('') + '</tbody></table>';
}

function renderMatrix() {
  const ov = vm.overlap;
  if (!ov.groups.length) { $('mx').innerHTML = '<p class="note">No groups are visible to this viewer.</p>'; $('pair').innerHTML = ''; return; }
  const max = Math.max(1, ...ov.cells.flatMap((row, i) => row.filter((_, j) => j !== i).map(c => c.length)));
  const sel = S.groups.slice().sort().join();
  let h = '<table><thead><tr><th class="r"></th>' + ov.groups.map(x => `<th scope="col">${esc(SHORT[x.id] || x.label)}</th>`).join('') + '</tr></thead><tbody>';
  ov.groups.forEach((a, i) => {
    h += `<tr><th class="r" scope="row">${esc(SHORT[a.id] || a.label)}</th>`;
    ov.groups.forEach((b, j) => {
      const n = ov.cells[i][j].length, diag = i === j, alpha = diag ? .08 : .12 + .7 * n / max;
      const pair = (diag ? [a.id] : [a.id, b.id]).sort().join();
      h += `<td><button data-pair="${esc(diag ? a.id : a.id + ',' + b.id)}" aria-pressed="${pair === sel}" title="${esc(a.label + (diag ? ' uses ' : ' and ' + b.label + ' share ') + n)}"
        style="background:color-mix(in srgb,#4fc1c6 ${Math.round(alpha * 100)}%,transparent);color:${!diag && n / max > .55 ? '#04201f' : 'inherit'}">${diag ? '·' : n}</button></td>`;
    });
    h += '</tr>';
  });
  $('mx').innerHTML = h + '</tbody></table>';
  const ids = S.groups.filter(id => ov.groups.some(x => x.id === id));
  if (!ids.length) { $('pair').innerHTML = ''; return; }
  const sets = ids.map(id => new Set(vm.edges.filter(e => e.type === 'uses' && e.b === id).map(e => e.a)));
  const shared = [...sets[0]].filter(x => sets.every(s => s.has(x)));
  const name = id => vm.byId[id].label;
  $('pair').innerHTML = '<div class="chips">' + ids.map((id, i) => `<span class="chip"><i style="background:${HULL[i]}"></i>${esc(name(id))}</span>`).join('') + '</div>' +
    `<p>${ids.length > 1 ? 'Shared by all ' + ids.length + ': ' : 'Uses: '}${shared.length ? esc(shared.map(name).join(', ')) : 'nothing in common'}.</p>`;
}

function renderLegend() {
  const isw = k => `<span class="sw">${iconSvg(k, null, 18)}</span>`;
  const sw = svg => `<span class="sw"><svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">${svg}</svg></span>`;
  const sec = (title, rows) => `<h3>${esc(title)}</h3>` + rows.map(([s, t]) => s + `<span>${esc(t)}</span>`).join('');
  $('legend').innerHTML =
    sec('Floors', [
      [isw('source'), 'Source records on their system plate: MES, PLM, ERP, test stands'],
      [isw('doc'), 'A page, ticket or file in Confluence, Jira, GitLab or SharePoint'],
      [isw('entity'), 'Mart entity declared in the warehouse. Bigger when more groups use it'],
      [isw('serving'), 'Serving table built from the star'],
      [isw('mirror'), 'Mirror in the context repo: a pointer and read rules, no page text'],
      [isw('chunk'), 'Embedded chunk in Postgres pgvector, one per section'],
      [isw('knowledge'), 'Knowledge crystal on the ladder: five rungs, from blocked up to a verified standard. History sits on the shelf below'],
      [isw('group'), 'Group ring. The wide ring is a nested group'],
      [isw('agent'), 'Agent']]) +
    sec('The tower', [
      [isw('claude'), 'Claude, answering as the person who asked'],
      [isw('gateway'), 'Bifrost, the MCP gateway that carries their token'],
      [isw('authz'), 'SpiceDB lock: is this person in the group?'],
      [isw('ctx'), 'Context MCP: returns pointers and facts, never page text'],
      [isw('mcp'), 'MCP servers for BigQuery and each source system']]) +
    sec('Signals', [
      [sw('<circle cx="11" cy="11" r="9" fill="url(#lgGlow)"/><defs><radialGradient id="lgGlow"><stop offset="0" stop-color="#ff9fc6"/><stop offset="1" stop-color="#ff9fc6" stop-opacity="0"/></radialGradient></defs>'), 'Picked up a change recently. Fades over about an hour'],
      [sw('<circle cx="11" cy="11" r="7" fill="none" stroke="#c9b8ff" stroke-width="2" stroke-dasharray="3 2.4"/>'), 'Waiting on a change upstream, or a standard with an open doubt'],
      [sw('<path d="M5 5l12 12M17 5 5 17" stroke="#e8452c" stroke-width="2.6" stroke-linecap="round"/>'), 'Blocked by the screen, or denied at the source'],
      [sw('<path d="M3 17C8 17 9 5 19 5" fill="none" stroke="#fff4e0" stroke-width="2.4"/>'), 'A question\'s path. Gold through the person\'s groups, red where it is denied'],
      [sw('<rect x="2" y="7" width="18" height="8" fill="#141d4d" stroke="#4fc1c6" stroke-width="2"/>'), 'Source live. Red: down. Grey: nightly batch only'],
      [sw('<path d="M3 11h16" stroke="#ff9fc6" stroke-width="2" stroke-dasharray="3 2"/>'), 'Event trigger, straight from the source to an agent'],
      [sw(`<rect x="2" y="5" width="6" height="12" fill="${HULL[0]}"/><rect x="8" y="5" width="6" height="12" fill="${HULL[1]}"/><rect x="14" y="5" width="6" height="12" fill="${HULL[2]}"/>`), 'Territories of up to three groups you pick']]);
}

function renderTicks() {
  const pct = t => ((t - HM.DAY_START) / (HM.DAY_END - HM.DAY_START) * 100).toFixed(2) + '%';
  let h = vm.events.map(e => `<span style="left:${pct(e.t)}" title="${esc(HM.clock(e.t) + ' ' + e.title)}"></span>`).join('');
  h += vm.kevents.map(e => {
    const ge = g.kevents.find(x => x.id === e.id), bad = ge.result === 'block' || REFUSED.has(e.kn + '@' + e.t);
    return `<span class="${e.kind === 'acl' ? 'a' : 'k' + (bad ? ' kb' : '')}" style="left:${pct(e.t)}" title="${esc(HM.clock(e.t) + ' ' + e.title)}"></span>`;
  }).join('');
  h += g.asks.map(a => `<span class="q" style="left:${pct(a.t)}" title="${esc(HM.clock(a.t) + ' ' + personaOf(a.persona).name + ' asks: ' + a.q)}"></span>`).join('');
  const erp = g.systems.find(s => s.id === 'erp');
  if (vm.systems.some(s => s.id === 'erp')) h += `<em style="left:${pct(erp.outage[0])};width:calc(${pct(erp.reconcileAt)} - ${pct(erp.outage[0])})" title="ERP down"></em>`;
  for (let hr = 8; hr <= 18; hr += 2) h += `<u style="left:${pct(hr * 60)}">${hr}:00</u>`;
  $('ticks').innerHTML = h;
}

const findable = () => vm.nodes.filter(n => n.kind !== 'chunk' && n.kind !== 'mirror');
function renderFind() { $('findList').innerHTML = findable().map(n => `<option value="${esc(n.label)}">`).join(''); }
const RENDER = { ask: renderAsk, access: renderAccess, know: renderKnowledge, changes: renderEvents, groups: renderMatrix };
function renderPanels() { RENDER[S.tab](); renderTicks(); renderFind(); }
let rpTimer = 0, rpLast = -1e9;
function renderPanelsSoon() {
  const now = performance.now();
  if (now - rpLast > 350) { rpLast = now; renderPanels(); }
  else if (!rpTimer) rpTimer = setTimeout(() => { rpTimer = 0; rpLast = performance.now(); renderPanels(); }, 350);
}

function syncTime() {
  $('time').value = Math.round(S.t); $('now').textContent = HM.clock(S.t);
  const ev = S.ev && vm.events.find(e => e.id === S.ev);
  let sub = '';
  if (S.tab === 'ask' && S.askStep >= 0) sub = askOf(S.ask).persona.name + ' asks';
  else if (ev && S.t >= ev.t) sub = '+' + fmtDur(S.t - ev.t) + ' after ' + ev.object;
  $('clock').innerHTML = HM.clock(S.t) + (sub ? `<span>${esc(sub)}</span>` : '');
}

function veil() {
  if (NOGL) { $('veil').textContent = 'This view needs WebGL and the 3D library, which did not load here. The panels on the right still work.'; return; }
  const bits = [];
  if (S.tab === 'access') {
    bits.push(`Checking whether ${midLabel(S.acc.who)} can read ${g.byId[S.acc.what].label}. Warm lines run from the lock through the groups that let them in; red ones end at a rule they fail. Click a group ring to change who, or a page, crystal or table to change what.`);
  } else if (S.tab === 'ask' && S.askStep >= 0) {
    const d = askOf(S.ask);
    bits.push(`Showing only what ${d.persona.name} can read at ${HM.clock(d.t)}. Step ${S.askStep + 1} of ${d.steps.length}: ${d.steps[S.askStep].title}.`);
  } else {
    if (S.viewer) bits.push(`Showing what ${midLabel(S.viewer)} can read. Everything else is left out, not dimmed, and not counted.`);
    if (S.node && vm.byId[S.node]) bits.push(`${vm.byId[S.node].label}: what feeds it and what depends on it. Click empty space to clear.`);
    else if (S.groups.length) bits.push('Territories drawn on the warehouse floor. Click a ring again to remove it.');
    if (!bits.length) bits.push('Drag to turn. Play a question on the right to follow it down the tower, or replay a change.');
  }
  $('veil').textContent = bits.join(' ');
}

function clearAsk() { S.askStep = -1; S.askRun = null; S.askSet = null; SC.drawAsk(-1); }
function refresh() { recompute(); SC.sync(); SC.hulls(); SC.apply(); renderPanels(); syncTime(); veil(); }
function stopMotion() { S.playing = false; $('play').textContent = 'Play day'; S.replay = null; SC.stopPulses(); }

// ---------- Tabs ----------
const TABS = ['ask', 'access', 'know', 'changes', 'groups'];
function setTab(name, focus) {
  const prev = S.tab; S.tab = name;
  for (const t of TABS) { const b = $('tab-' + t), on = t === name; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; $('p-' + t).hidden = !on; }
  if (focus) $('tab-' + name).focus();
  if (prev === 'ask' && name !== 'ask') clearAsk();
  if (name === 'access' && prev !== 'access') { S.viewer = null; viewAs.value = ''; S.node = null; S.ev = null; S.groups = []; stopMotion(); }
  if (name !== 'access') S.accSet = null;
  refresh(); SC.access();
}
for (const t of TABS) $('tab-' + t).addEventListener('click', () => setTab(t));
for (const t of TABS) $('tab-' + t).addEventListener('keydown', e => {
  const i = TABS.indexOf(S.tab); let j = null;
  if (e.key === 'ArrowRight') j = (i + 1) % TABS.length; else if (e.key === 'ArrowLeft') j = (i + TABS.length - 1) % TABS.length;
  else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = TABS.length - 1;
  if (j != null) { if (e.preventDefault) e.preventDefault(); setTab(TABS[j], true); }
});

// ---------- Controls ----------
function applyAskContext() {
  const d = askOf(S.ask);
  stopMotion(); S.viewer = d.viewer; viewAs.value = d.viewer; S.t = d.t; S.ev = null; S.node = null; S.groups = [];
}
$('qs').addEventListener('click', e => { const b = e.target.closest('button[data-ask]'); if (!b) return; S.ask = b.dataset.ask; clearAsk(); renderAsk(); SC.apply(); syncTime(); veil(); });
$('runAsk').addEventListener('click', () => { applyAskContext(); clearAsk(); refresh(); SC.ask(); });
$('steps').addEventListener('click', e => {
  const b = e.target.closest('button[data-step]'); if (!b) return;
  const i = Number(b.dataset.step); applyAskContext(); S.askRun = null; refresh();
  S.askStep = i; SC.drawAsk(i); SC.apply(); renderAsk(); syncTime(); veil();
});
accWho.addEventListener('change', () => { S.acc.who = accWho.value; renderAccess(); SC.apply(); veil(); });
accWhat.addEventListener('change', () => { S.acc.what = accWhat.value; renderAccess(); SC.apply(); veil(); });
$('whereCtx').addEventListener('click', () => { S.acc.where = 'context'; renderAccess(); SC.apply(); });
$('whereSrc').addEventListener('click', () => { S.acc.where = 'source'; renderAccess(); SC.apply(); });
$('kn').addEventListener('click', e => {
  const b = e.target.closest('button[data-kn]'); if (!b) return;
  const id = b.dataset.kn; S.node = S.node === id ? null : id; S.groups = []; S.ev = null; stopMotion();
  SC.hulls(); SC.apply(); renderKnowledge(); veil(); if (S.node) SC.fly(id);
});
$('evs').addEventListener('click', e => { const b = e.target.closest('button[data-ev]'); if (!b) return; stopMotion(); SC.replay(b.dataset.ev); veil(); });
$('mx').addEventListener('click', e => {
  const b = e.target.closest('button[data-pair]'); if (!b) return;
  S.groups = b.dataset.pair.split(','); S.node = null; S.ev = null; stopMotion(); refresh();
});
viewAs.addEventListener('change', () => {
  S.viewer = viewAs.value || null; stopMotion(); S.node = null; if (S.askStep >= 0) clearAsk();
  recompute(); if (S.ev && !vm.events.some(e => e.id === S.ev)) S.ev = null;
  S.groups = S.groups.filter(id => vm.byId[id]); refresh();
});
$('time').addEventListener('input', () => { S.t = Number($('time').value); stopMotion(); if (S.askStep >= 0) clearAsk(); refresh(); });
let lastPlay = 0;
$('play').addEventListener('click', () => {
  const go = !S.playing; stopMotion(); if (S.askStep >= 0) clearAsk();
  S.playing = go; $('play').textContent = go ? 'Pause' : 'Play day';
  if (go && S.t >= HM.DAY_END) S.t = HM.DAY_START; lastPlay = performance.now();
});
$('showChunks').addEventListener('change', e => { S.chunks = e.target.checked; SC.apply(); });
$('showFk').addEventListener('change', e => { S.fk = e.target.checked; SC.apply(); });
$('find').addEventListener('change', e => {
  const q = String(e.target.value).trim().toLowerCase(), n = findable().find(x => x.label.toLowerCase() === q); if (!n) return;
  if (S.tab === 'access' && ACC_KINDS.has(n.kind)) { S.acc.what = n.id; renderAccess(); SC.apply(); SC.fly(n.id); veil(); return; }
  if (n.kind === 'group') { S.groups = [n.id]; S.node = null; } else { S.node = n.id; S.groups = []; }
  S.ev = null; stopMotion(); if (S.askStep >= 0) clearAsk(); refresh(); SC.fly(n.id);
});
function tickPlay(now) {
  if (!S.playing) return;
  S.t = Math.min(HM.DAY_END, S.t + (now - lastPlay) / 40); lastPlay = now;
  recompute(); SC.sync(); SC.apply(); syncTime(); renderPanelsSoon();
  if (S.t >= HM.DAY_END) { S.playing = false; $('play').textContent = 'Play day'; renderPanels(); }
}

renderLegend(); renderPanels(); syncTime(); veil();

// ---------- Scene ----------
const view = $('view');
if (NOGL) {
  const idle = now => { tickPlay(now); requestAnimationFrame(idle); };
  if (window.requestAnimationFrame) requestAnimationFrame(idle);
} else {
  if (renderer.setClearColor) renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 1, 4000);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  view.insertBefore(renderer.domElement, view.firstChild);
  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.minDistance = 60; controls.maxDistance = 1100;
  const PRESET = { camOrbit: [[400, 300, 440], [30, 118, 0]], camTower: [[360, 215, 170], [175, 140, 0]], camSide: [[30, 145, 600], [30, 130, 0]], camTop: [[25, 640, 2], [25, 100, 0]] };
  camera.position.set(...PRESET.camOrbit[0]); controls.target.set(...PRESET.camOrbit[1]);
  scene.add(new THREE.HemisphereLight(0xc9d4ff, 0x1a2350, .78));
  const keyL = new THREE.DirectionalLight(0xffe2c4, .95); keyL.position.set(260, 420, 300); scene.add(keyL);
  const rimL = new THREE.DirectionalLight(0x7b8cff, .7); rimL.position.set(-320, 180, -340); scene.add(rimL);
  const lamp = new THREE.PointLight(0xffe6c4, .9, 230); lamp.position.set(200, 270, 0); scene.add(lamp);
  const V = a => new THREE.Vector3(a[0], a[1], a[2]);

  const tex = (draw, size) => { const c = document.createElement('canvas'); c.width = c.height = size || 128; draw(c.getContext('2d'), size || 128); return new THREE.CanvasTexture(c); };
  const glowTex = tex(x => { const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); });
  const dashTex = tex(x => { x.strokeStyle = '#fff'; x.lineWidth = 9; if (x.setLineDash) x.setLineDash([16, 11]); x.beginPath(); x.arc(64, 64, 55, 0, Math.PI * 2); x.stroke(); });
  const xTex = tex(x => { x.strokeStyle = '#e8452c'; x.lineWidth = 15; x.lineCap = 'round'; x.beginPath(); x.moveTo(30, 30); x.lineTo(98, 98); x.moveTo(98, 30); x.lineTo(30, 98); x.stroke(); });
  const SHARED = new Set([glowTex, dashTex, xTex]);
  function dispose(obj) { obj.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map && !SHARED.has(m.map)) m.map.dispose(); m.dispose(); }); }); }
  function clearGroup(grp) { while (grp.children.length) { const c = grp.children[grp.children.length - 1]; grp.remove(c); dispose(c); } }
  function sprite(map, color, additive) {
    return new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
  }
  function spriteAt(map, color, pos, scale, op, additive) { const s = sprite(map, color, additive); s.position.copy(pos); s.scale.setScalar(scale); s.material.opacity = op; return s; }

  // Night sky
  { const n = 900, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, r = 1300 + Math.random() * 600, s = Math.sqrt(1 - u * u);
      p[i * 3] = r * s * Math.cos(th); p[i * 3 + 1] = r * u * .7 + 200; p[i * 3 + 2] = r * s * Math.sin(th); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xc9d4ff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: .7, depthWrite: false }))); }

  const labelsEl = $('labels'), labels = [];
  function addLabel(html, pos, pri, kind, id, fixed) {
    const el = document.createElement('div'); el.className = 'lab k-' + kind; el.innerHTML = html; labelsEl.appendChild(el);
    const L = { el, pos, pri, kind, id, fixed: !!fixed, w: 0, h: 0, show: false, boost: 0 }; labels.push(L); return L;
  }

  // Floors, regions and the tower lattice: built once
  const FLOORS = [[0, '#3b4fd8', 'Sources', 'Data systems on the left, pages and files on the right'],
    [65, '#4fc1c6', 'Warehouse and context repo', 'Mart entities, mirrors and pgvector chunks'],
    [135, '#f7e463', 'Knowledge', 'On the ladder: the higher, the more trusted'], [205, '#dfe6ff', 'Groups and agents', 'Who uses what']];
  for (const [y, col, name, sub] of FLOORS) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(316, 246), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .05, side: THREE.DoubleSide, depthWrite: false }));
    plane.rotation.x = -Math.PI / 2; plane.position.set(2, y - .7, -3); scene.add(plane);
    const grid = new THREE.GridHelper(316, 24, col, col); grid.scale.z = 246 / 316; grid.position.set(2, y - .6, -3);
    [].concat(grid.material).forEach(m => { m.transparent = true; m.opacity = .07; m.depthWrite = false; }); scene.add(grid);
    const pts = [[-156, -126], [160, -126], [160, 120], [-156, 120]].map(([x, z]) => new THREE.Vector3(x, y - .5, z));
    scene.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: .45 })));
    addLabel(`<b>${esc(name)}</b><i>${esc(sub)}</i>`, new THREE.Vector3(-156, y + 1, 122), 9, 'floor', null, true);
  }
  function region(cx, cz, w, d, col, dashed) {
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .06, depthWrite: false, side: THREE.DoubleSide }));
    pl.rotation.x = -Math.PI / 2; pl.position.set(cx, 64.4, cz); scene.add(pl);
    const pts = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2], [-w / 2, -d / 2]].map(([x, z]) => new THREE.Vector3(cx + x, 64.5, cz + z));
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), dashed ? new THREE.LineDashedMaterial({ color: col, dashSize: 3, gapSize: 2.5, transparent: true, opacity: .6 })
      : new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: .6 }));
    if (dashed) line.computeLineDistances(); scene.add(line);
  }
  region(-76, -14, 146, 214, 0x4fc1c6, false); region(85, -4, 140, 236, 0x9fe8e8, true);
  addLabel('<b>Warehouse</b><i style="padding-left:0">BigQuery marts</i>', new THREE.Vector3(-147, 66, 91), 8.5, 'system', null, true);
  addLabel('<b>Context repo</b><i style="padding-left:0">Postgres with pgvector</i>', new THREE.Vector3(17, 66, 112), 8.5, 'system', null, true);
  { const P = [], H = 286, C = [[189, -11], [211, -11], [211, 11], [189, 11]];
    for (const [x, z] of C) P.push(x, 0, z, x, H, z);
    for (let y = 0; y <= H; y += 22) for (let i = 0; i < 4; i++) {
      const [x1, z1] = C[i], [x2, z2] = C[(i + 1) % 4]; P.push(x1, y, z1, x2, y, z2);
      if (y + 22 <= H) P.push(x1, y, z1, x2, y + 22, z2, x2, y, z2, x1, y + 22, z1);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    scene.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x8ea0ff, transparent: true, opacity: .28, depthWrite: false })));
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(24, 26, 1.4, 6), new THREE.MeshStandardMaterial({ color: 0x1a2350, roughness: .8, metalness: .2 }));
    pad.position.set(200, -.8, 0); scene.add(pad); }
  const beacon = sprite(glowTex, 0xff9fc6, true); beacon.position.set(200, 292, 0); beacon.scale.setScalar(16); scene.add(beacon);
  addLabel('<b>Access tower</b><i style="padding-left:0">Every question climbs down it</i>', new THREE.Vector3(186, 2, 40), 8.5, 'system', null, true);

  let world = new THREE.Group(); scene.add(world);
  const hullGroup = new THREE.Group(), pulseGroup = new THREE.Group(), askGroup = new THREE.Group(), accGroup = new THREE.Group();
  scene.add(hullGroup, pulseGroup, askGroup, accGroup);
  const packet = sprite(glowTex, 0xfff4e0, true); packet.scale.setScalar(9); packet.visible = false; scene.add(packet);
  let M = {}, edgeObjs = [], kEdges = [], plateObjs = {}, kHolders = [], curSig = '', buildN = 0;
  const lastKY = {};

  // ---------- One shape per kind ----------
  function mat(color, o) {
    o = o || {}; const op = o.op == null ? 1 : o.op;
    const m = new THREE.MeshStandardMaterial({ color, roughness: o.ro == null ? .55 : o.ro, metalness: o.me == null ? .1 : o.me, transparent: true, opacity: op,
      emissive: o.em == null ? 0x000000 : o.em, emissiveIntensity: o.ei || 0, flatShading: !!o.flat, depthWrite: op >= 1 });
    m.userData = { op, em: new THREE.Color(o.em == null ? 0x000000 : o.em), ei: o.ei || 0 }; return m;
  }
  function shape(n, users) {
    const grp = new THREE.Group(), mats = [], parts = [];
    const put = (geo, m, f) => { const me = new THREE.Mesh(geo, m); if (f) f(me); me.userData.id = n.id; grp.add(me); mats.push(m); parts.push(me); return me; };
    const k = iconKey(n); let r = 3, spin = null, solid = null, wire = null;
    if (n.kind === 'source') { put(new THREE.CylinderGeometry(2.4, 2.4, 3.4, 20), mat(0x8ea0ff, { ro: .45, me: .2 })); put(new THREE.CylinderGeometry(2.55, 2.55, .5, 20), mat(0x3b4fd8, { ro: .4 }), m => { m.position.y = .7; }); r = 3; }
    else if (n.kind === 'doc') { put(new THREE.BoxGeometry(4.2, 5.4, .5), mat(0xc3cbff, { ro: .6 })); put(new THREE.BoxGeometry(4.25, 1.1, .56), mat(0x3b4fd8, { ro: .4 }), m => { m.position.y = 2.15; }); grp.rotation.y = -.55; r = 3.5; }
    else if (n.kind === 'entity') { r = 2.4 + .45 * (users[n.id] || 0); put(new THREE.SphereGeometry(r, 28, 18), mat(0x4fc1c6, { ro: .32, me: .15 }));
      put(new THREE.TorusGeometry(r * 1.05, .14, 6, 40), mat(0x9fe8e8, { ro: .3, em: 0x4fc1c6, ei: .3 }), m => { m.rotation.x = Math.PI / 2; }); }
    else if (n.kind === 'serving') { put(new THREE.BoxGeometry(7.4, 3, 7.4), mat(0x9fe8e8, { ro: .4, me: .1 })); r = 4.6; }
    else if (n.kind === 'mirror') { put(new THREE.BoxGeometry(5.6, .8, 4.2), mat(0x4fc1c6, { op: .5, ro: .15, me: .3 })); grp.rotation.y = -.55; r = 3.2; }
    else if (n.kind === 'chunk') { put(new THREE.CylinderGeometry(2.1, 2.1, .55, 24), mat(0x7fe0d0, { ro: .35, em: 0x4fc1c6, ei: .15 })); r = 2.2; }
    else if (n.kind === 'knowledge') {
      spin = new THREE.Group(); grp.add(spin); const geo = new THREE.OctahedronGeometry(3.4);
      solid = new THREE.Mesh(geo, mat(0xf7e463, { ro: .2, me: .35, flat: true })); solid.scale.y = 1.75; solid.userData.id = n.id; spin.add(solid); mats.push(solid.material); parts.push(solid);
      const wm = new THREE.MeshBasicMaterial({ color: 0xf7e463, wireframe: true, transparent: true, opacity: 1 }); wm.userData = { op: 1, em: new THREE.Color(0), ei: 0 };
      wire = new THREE.Mesh(geo.clone(), wm); wire.scale.set(1.12, 1.75 * 1.12, 1.12); wire.userData.id = n.id; spin.add(wire); mats.push(wm); parts.push(wire); r = 4.2;
    }
    else if (n.kind === 'group') { put(new THREE.TorusGeometry(5.4, .9, 14, 48), mat(0xdfe6ff, { ro: .35, me: .25 }), m => { m.rotation.x = Math.PI / 2; }); put(new THREE.SphereGeometry(1.3, 12, 8), mat(0xdfe6ff, { ro: .4, em: 0xdfe6ff, ei: .2 })); r = 6; }
    else if (n.kind === 'nest') { put(new THREE.TorusGeometry(12, .6, 12, 72), mat(0xdfe6ff, { op: .85, ro: .35, me: .25 }), m => { m.rotation.x = Math.PI / 2; }); r = 12; }
    else if (n.kind === 'agent') { put(new THREE.IcosahedronGeometry(4.2, 0), mat(0xa98bff, { ro: .4, me: .1, flat: true })); r = 4.5; }
    else if (k === 'claude') { put(new THREE.SphereGeometry(6.5, 32, 20), mat(0xfff4e0, { ro: .3, em: 0xfff4e0, ei: .85 })); r = 7; }
    else if (k === 'gateway') { put(new THREE.TorusGeometry(6, 1.2, 12, 40, Math.PI), mat(0xc7d2ff, { ro: .3, me: .45 }), m => { m.rotation.y = Math.PI / 2; m.position.y = -2.5; }); r = 6; }
    else if (k === 'authz') {
      grp.rotation.y = .7;
      put(new THREE.BoxGeometry(8, 6.5, 4), mat(0xdfe6ff, { ro: .28, me: .55 }));
      put(new THREE.TorusGeometry(2.6, .7, 10, 24, Math.PI), mat(0xc7d2ff, { ro: .25, me: .65 }), m => { m.position.y = 3.25; });
      put(new THREE.CylinderGeometry(.8, .8, .3, 14), mat(0x0b1433, { ro: .6 }), m => { m.rotation.x = Math.PI / 2; m.position.set(0, .5, 2.05); });
      r = 5.5;
    }
    else if (k === 'ctx') { put(new THREE.CylinderGeometry(6, 6, 2.4, 6), mat(0xf7e463, { ro: .3, me: .35, em: 0xf7e463, ei: .25 })); r = 6.5; }
    else { put(new THREE.CylinderGeometry(4.2, 4.2, 1.8, 6), mat(n.id === 'mcp_bq' ? 0x4fc1c6 : 0x8ea0ff, { ro: .35, me: .3 })); r = 4.6; }
    return { grp, mats, parts, r, spin, solid, wire };
  }
  function labelHtml(n) {
    let h = iconSvg(iconKey(n)) + `<b>${esc(n.label)}</b>`;
    if (n.kind === 'knowledge') { const [tx, , col] = standTag(n); h += `<span class="tg" style="color:${col}">${esc(tx)}</span>`; }
    const sub = n.kind === 'group' || n.kind === 'agent' || n.kind === 'nest' || n.kind === 'mirror' ? '' : n.sub;
    return h + (sub ? `<i>${esc(sub)}</i>` : '');
  }
  const PRI = { tower: 8, nest: 6.6, group: 6.5, knowledge: 6, agent: 6, entity: 5, serving: 4.5, doc: 3, source: 2, mirror: 1, chunk: 0 };
  const EDGE = { lineage: [0x8ea0ff, .4], derives: [0x9fe8e8, .45], uses: [0xdfe6ff, .16], triggers: [0xff9fc6, .8, true], fk: [0x4fc1c6, .4, true],
    mirrors: [0x4fc1c6, .45, true], supports: [0xf7e463, .5], about: [0xf7e463, .18], owns: [0xf7e463, .14], member: [0xdfe6ff, .35, true], route: [0xffe6c4, .5, 'tube'] };
  const nodePos = n => new THREE.Vector3(n.x, n.y + (n.kind === 'doc' ? 3 : 0), n.z);
  function posOf(id) { if (M[id]) return M[id].holder.position; if (g.anchors[id]) return V(g.anchors[id]); return null; }
  function tubeMesh(pts, col, rad, op) {
    const p = []; for (const v of pts) if (v && (!p.length || p[p.length - 1].distanceTo(v) > .01)) p.push(v.clone());
    if (p.length < 2) return new THREE.Group();
    const path = new THREE.CurvePath(); for (let i = 0; i < p.length - 1; i++) path.add(new THREE.LineCurve3(p[i], p[i + 1]));
    const geo = new THREE.TubeGeometry(path, Math.max(4, (p.length - 1) * 12), rad, 8, false);
    return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false }));
  }
  function along(pts, f) {
    const L = []; let tot = 0; for (let i = 0; i < pts.length - 1; i++) { const d = pts[i].distanceTo(pts[i + 1]); L.push(d); tot += d; }
    let rem = Math.max(0, Math.min(1, f)) * tot;
    for (let i = 0; i < L.length; i++) { if (rem <= L[i] || i === L.length - 1) return pts[i].clone().lerp(pts[i + 1], L[i] ? Math.min(1, rem / L[i]) : 1); rem -= L[i]; }
    return pts[pts.length - 1].clone();
  }

  function sig() { return vm.nodes.map(n => n.id).join() + '|' + vm.systems.map(s => s.id).join(); }
  function build() {
    scene.remove(world); dispose(world); world = new THREE.Group(); scene.add(world);
    for (let i = labels.length - 1; i >= 0; i--) if (!labels[i].fixed) { labels[i].el.remove(); labels.splice(i, 1); }
    M = {}; edgeObjs = []; kEdges = []; plateObjs = {}; kHolders = [];
    for (const s of vm.systems) {
      const [x0, z0, x1, z1] = s.box, geo = new THREE.BoxGeometry(x1 - x0, 1.2, z1 - z0);
      const plate = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: s.kind === 'docs' ? 0x1b2766 : 0x141d4d, roughness: .85, metalness: .1, transparent: true, opacity: .92 }));
      plate.position.set((x0 + x1) / 2, -1.2, (z0 + z1) / 2); world.add(plate);
      const edge = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0x4fc1c6 })); edge.position.copy(plate.position); world.add(edge);
      const lab = addLabel(`<b>${esc(s.label)}</b><span class="st"></span>`, new THREE.Vector3(x0 + 2, 1, z1 - 2), 7, 'system', s.id);
      plateObjs[s.id] = { plate, edge, lab };
    }
    const users = {}; for (const e of vm.edges) if (e.type === 'uses') users[e.a] = (users[e.a] || 0) + 1;
    for (const n of vm.nodes) {
      const sh = shape(n, users), holder = new THREE.Group(); holder.add(sh.grp); holder.position.copy(nodePos(n));
      if (n.kind === 'knowledge') holder.position.y = lastKY[n.id] != null ? lastKY[n.id] : HM.FLOOR_Y[1];
      const glow = sprite(glowTex, 0xff9fc6, true); glow.material.opacity = 0; glow.visible = false; holder.add(glow);
      const ring = sprite(dashTex, 0xc9b8ff); ring.scale.setScalar(sh.r * 2.9); ring.visible = false; holder.add(ring);
      const xs = sprite(xTex, 0xffffff); xs.scale.setScalar(sh.r * 2.2); xs.visible = false; holder.add(xs);
      if (n.id === 'claude' || n.id === 'ctxmcp') { const halo = sprite(glowTex, n.id === 'claude' ? 0xffe6c4 : 0xf7e463, true); halo.scale.setScalar(n.id === 'claude' ? 34 : 22); halo.material.opacity = n.id === 'claude' ? .55 : .35; holder.add(halo); }
      world.add(holder);
      const lab = addLabel(labelHtml(n), holder.position, PRI[n.kind], n.kind, n.id);
      M[n.id] = Object.assign({ n, holder, glow, ring, x: xs, lab, ty: n.y, kkey: null }, sh);
      if (n.kind === 'knowledge') kHolders.push(M[n.id]);
    }
    for (const e of vm.edges) {
      const st = EDGE[e.type]; if (!st) continue;
      const [col, op, dash] = st, a = posOf(e.a), b = posOf(e.b); if (!a || !b) continue;
      let obj;
      if (dash === 'tube') obj = tubeMesh([a, b], col, .55, op);
      else {
        const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
        const m = dash ? new THREE.LineDashedMaterial({ color: col, transparent: true, opacity: op, dashSize: 2.2, gapSize: 2, depthWrite: false })
          : new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false });
        obj = new THREE.Line(geo, m); if (dash) obj.computeLineDistances();
      }
      world.add(obj); const x = { e, obj, base: op }; edgeObjs.push(x);
      if (!dash && (M[e.a] && M[e.a].n.kind === 'knowledge' || M[e.b] && M[e.b].n.kind === 'knowledge')) kEdges.push(x);
    }
    for (const [a, anc] of g.arms) {
      if (!M[a]) continue; const col = a === 'ctxmcp' ? 0xf7e463 : a === 'mcp_bq' ? 0x4fc1c6 : 0x8ea0ff;
      world.add(tubeMesh([posOf(a), V(g.anchors[anc])], col, .35, .32));
      const dot = new THREE.Mesh(new THREE.SphereGeometry(1.3, 12, 8), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .8 })); dot.position.copy(V(g.anchors[anc])); world.add(dot);
    }
    buildHulls(); accKey = ''; drawAsk(S.askStep); apply();
  }

  // ---------- Territories: Bubble Sets style isocontours on the warehouse floor ----------
  function buildHulls() {
    clearGroup(hullGroup);
    const ids = S.groups.filter(id => M[id]);
    ids.forEach((gid, i) => {
      const members = vm.edges.filter(e => e.type === 'uses' && e.b === gid && M[e.a]).map(e => M[e.a].n);
      if (!members.length) return;
      const others = vm.nodes.filter(n => (n.kind === 'entity' || n.kind === 'serving') && !members.includes(n));
      const X0 = -150, Z0 = -125, W = 150, D = 222, cell = 1, RW = W / cell, RD = D / cell;
      const tree = [], inT = [members[0]];
      while (inT.length < members.length) {
        let best = null;
        for (const a of inT) for (const b of members) if (!inT.includes(b)) { const d = Math.hypot(a.x - b.x, a.z - b.z); if (!best || d < best[2]) best = [a, b, d]; }
        tree.push(best); inT.push(best[1]);
      }
      const f = new Float32Array(RW * RD);
      for (let r = 0; r < RD; r++) for (let c = 0; c < RW; c++) {
        const x = X0 + c * cell, z = Z0 + r * cell; let v = 0;
        for (const m of members) v += Math.exp(-((x - m.x) ** 2 + (z - m.z) ** 2) / (2 * 10 ** 2));
        for (const [a, b] of tree) {
          const dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / L));
          v += .75 * Math.exp(-((x - a.x - t * dx) ** 2 + (z - a.z - t * dz) ** 2) / (2 * 4 ** 2));
        }
        for (const o of others) v -= .8 * Math.exp(-((x - o.x) ** 2 + (z - o.z) ** 2) / (2 * 5.5 ** 2));
        f[r * RW + c] = v;
      }
      const cv = document.createElement('canvas'); cv.width = RW; cv.height = RD; const cx = cv.getContext('2d'), img = cx.createImageData(RW, RD);
      const rgb = [1, 3, 5].map(k => parseInt(HULL[i].slice(k, k + 2), 16)), T = .42;
      for (let r = 0; r < RD; r++) for (let c = 0; c < RW; c++) {
        const v = f[r * RW + c]; if (v < T) continue;
        const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dr, dc]) => { const rr = r + dr, cc = c + dc; return rr < 0 || cc < 0 || rr >= RD || cc >= RW || f[rr * RW + cc] < T; });
        const k = (r * RW + c) * 4; img.data[k] = rgb[0]; img.data[k + 1] = rgb[1]; img.data[k + 2] = rgb[2]; img.data[k + 3] = edge ? 235 : 70;
      }
      cx.putImageData(img, 0, 0);
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      plane.rotation.x = -Math.PI / 2; plane.position.set(X0 + W / 2, 64.9 + i * .25, Z0 + D / 2); hullGroup.add(plane);
    });
  }

  // ---------- Emphasis: what the current focus is about ----------
  const NB = new Set([...HM.PROPAGATES, 'mirrors', 'supports', 'about']);
  function neighborhood(id) {
    const es = vm.edges.filter(e => NB.has(e.type)), up = new Set([id]), down = new Set([id]); let grow = true;
    while (grow) { grow = false; for (const e of es) { if (down.has(e.a) && !down.has(e.b)) { down.add(e.b); grow = true; } if (up.has(e.b) && !up.has(e.a)) { up.add(e.a); grow = true; } } }
    const keep = new Set([...up, ...down]);
    for (const n of vm.nodes) if (n.kind === 'chunk' && keep.has(n.doc)) keep.add(n.id);
    const me = vm.byId[id]; if (me && me.kind === 'knowledge') keep.add(me.space);
    return keep;
  }
  function emphasis() {
    if (S.tab === 'access' && S.accSet) return { set: S.accSet, dim: .1 };
    if (S.tab === 'ask' && S.askSet) return { set: S.askSet, dim: .12 };
    if (S.node && M[S.node]) return { set: neighborhood(S.node), dim: .1 };
    if (S.replay || (vm.impact && S.ev)) {
      const s = new Set(vm.impact ? vm.impact.rows.map(r => r.id) : []);
      if (vm.impact) { s.add(vm.impact.origin); if (vm.impact.from) s.add(vm.impact.from); }
      return { set: s, dim: .16 };
    }
    const ids = S.groups.filter(id => M[id]);
    if (ids.length) { const s = new Set(ids); for (const e of vm.edges) if (e.type === 'uses' && ids.includes(e.b)) s.add(e.a); return { set: s, dim: .22 }; }
    return null;
  }

  // Knowledge styles by standing: colour, solid opacity, glow, wireframe, scale
  const KSTYLE = {
    r4: { col: 0xf7e463, op: .95, ei: .45, wire: true, wcol: 0xfff1a8, sc: 1 },
    r3: { col: 0xc9b8ff, op: .18, ei: .2, wire: true, wcol: 0xc9b8ff, sc: 1 },
    r2: { col: 0xfff1a8, op: .5, ei: .2, wire: true, wcol: 0xfff1a8, sc: .9 },
    r1: { col: 0xdfe6ff, op: 0, ei: 0, wire: true, wcol: 0xdfe6ff, sc: .8 },
    r0: { col: 0xe8452c, op: .7, ei: .3, wire: false, wcol: 0xe8452c, sc: .75 },
    hist: { col: 0xa3adcf, op: .5, ei: 0, wire: false, wcol: 0xa3adcf, sc: .7 }
  };
  function styleKnowledge(o, n) {
    const key = kkey(n); if (o.kkey === key) return; o.kkey = key; const s = KSTYLE[key], sm = o.solid.material;
    sm.color.setHex(s.col); sm.emissive.setHex(s.col); sm.emissiveIntensity = s.ei; sm.userData.ei = s.ei; sm.userData.em = new THREE.Color(s.col); sm.userData.op = s.op;
    o.solid.visible = s.op > 0; o.wire.material.color.setHex(s.wcol); o.wire.material.userData.op = s.wire ? .9 : 0; o.wire.visible = s.wire;
    o.spin.scale.setScalar(s.sc);
    const tg = o.lab.el.querySelector('.tg'); if (tg) { const [tx, , col] = standTag(n); tg.textContent = tx; tg.style.color = col; }
    o.lab.w = 0;
  }

  function apply() {
    drawAccess();
    const em = emphasis(), t = S.t;
    for (const id in M) {
      const o = M[id], n = vm.byId[id]; if (!n) continue; o.n = n;
      const inSet = !!(em && em.set.has(id)), on = !em || inSet;
      const hide = n.kind === 'chunk' && !S.chunks && !inSet;
      o.holder.visible = !hide;
      if (n.kind === 'knowledge') { styleKnowledge(o, n); o.ty = n.y; }
      for (const m of o.mats) { m.opacity = m.userData.op * (on ? 1 : em.dim); m.depthWrite = on && m.userData.op >= 1; }
      if (n.kind === 'group' || n.kind === 'nest') {
        const gi = S.groups.indexOf(id);
        for (const m of o.mats) if (m.emissive) { if (gi >= 0) m.emissive.set(HULL[gi]); else m.emissive.copy(m.userData.em); m.emissiveIntensity = gi >= 0 ? .8 : m.userData.ei; }
      }
      const age = n.last != null ? t - n.last : Infinity, a = age >= 0 && age < Infinity ? Math.exp(-age / 40) : 0;
      o.glow.visible = a > .01; o.glow.material.opacity = (on ? 1 : .25) * a * .95; o.glow.scale.setScalar(o.r * (3 + 3 * a));
      const unv = n.kind === 'knowledge' && n.rung === 3;
      o.ring.visible = n.pendingUntil != null || unv; o.ring.material.opacity = on ? .9 : .2;
      o.x.visible = n.kind === 'knowledge' && n.rung === 0; o.x.material.opacity = on ? .95 : .25;
      const base = n.kind === 'tower' || n.kind === 'group' || n.kind === 'nest' || n.kind === 'agent' || n.kind === 'entity' || n.kind === 'serving' || n.kind === 'knowledge';
      o.lab.show = !hide && (S.hover === id || (on && (base || (inSet && n.kind !== 'chunk'))));
      o.lab.boost = S.hover === id ? 5 : inSet ? 3 : 0;
    }
    for (const x of edgeObjs) {
      const { e, obj, base } = x;
      obj.visible = e.type !== 'fk' || S.fk;
      const both = em && em.set.has(e.a) && em.set.has(e.b);
      obj.material.opacity = !em ? base : both ? Math.min(1, base * 1.8) : base * .1;
    }
    for (const id in plateObjs) {
      const p = plateObjs[id], s = vm.systems.find(x => x.id === id); if (!s) continue;
      const [col, word] = FRESH[s.fresh], st = p.lab.el.querySelector('.st');
      p.edge.material.color.set(col); if (st.textContent !== word) { st.textContent = word; st.style.color = col; p.lab.w = 0; }
    }
  }

  // ---------- A question's path, step by step ----------
  const MCPSYS = { mcp_conf: 'conf', mcp_jira: 'jira', mcp_git: 'git', mcp_sp: 'sp' };
  function expandHops(hops) {
    const out = [];
    hops.forEach((h, i) => {
      const prev = hops[i - 1], gn = g.byId[h];
      if (prev && MCPSYS[prev] && gn && gn.kind === 'doc') out.push(V(g.anchors[gn.sys]));
      if (prev === 'mcp_bq' && gn && (gn.kind === 'entity' || gn.kind === 'serving')) out.push(V(g.anchors.warehouse));
      const p = posOf(h); if (p) out.push(p.clone());
    });
    return out;
  }
  function drawAsk(i) {
    clearGroup(askGroup); packet.visible = false;
    if (i < 0) { S.askSet = null; return; }
    const d = askOf(S.ask), set = new Set(['claude']);
    for (let k = 0; k <= i && k < d.steps.length; k++) {
      const s = d.steps[k], cur = k === i, col = cur ? 0xfff4e0 : 0xb8c2f0, rad = cur ? .9 : .5, op = cur ? .95 : .45;
      for (const h of s.hops) set.add(h);
      if (s.hops.length > 1) {
        const pts = expandHops(s.hops);
        if (s.ok === false && pts.length > 1) {
          if (pts.length > 2) askGroup.add(tubeMesh(pts.slice(0, -1), col, rad, op));
          askGroup.add(tubeMesh(pts.slice(-2), 0xe8452c, rad, op));
          askGroup.add(spriteAt(xTex, 0xffffff, pts[pts.length - 1], 12, .95));
        } else askGroup.add(tubeMesh(pts, col, rad, op));
      }
      if (s.kind === 'authz') {
        const pts = [posOf('spicedb')].concat(s.groups.map(posOf)).filter(Boolean);
        s.groups.forEach(x => set.add(x)); askGroup.add(tubeMesh(pts, 0xf7e463, cur ? .7 : .4, cur ? .9 : .4));
      }
      if (s.kind === 'retrieve') for (const c of s.chunks) { const p = posOf(c); if (!p) continue; set.add(c); set.add(g.byId[c].mirror);
        askGroup.add(tubeMesh([posOf('ctxmcp'), p], 0x7fe0d0, cur ? .45 : .25, cur ? .85 : .35)); }
      if (s.kind === 'facts') for (const kn of s.knowledge) { const p = posOf(kn); if (!p) continue; set.add(kn);
        askGroup.add(tubeMesh([posOf('ctxmcp'), p], 0xf7e463, cur ? .5 : .28, cur ? .9 : .35)); }
    }
    S.askSet = set;
  }
  function startAsk() {
    const d = askOf(S.ask);
    for (const k of Object.keys(PRESET)) $(k).setAttribute('aria-pressed', String(k === 'camOrbit')); flyTo(...PRESET.camOrbit);
    if (REDUCED) { S.askRun = null; S.askStep = d.steps.length - 1; drawAsk(S.askStep); apply(); renderAsk(); syncTime(); veil(); return; }
    let t = 0;
    const sched = d.steps.map(s => {
      const pts = s.hops.length > 1 ? expandHops(s.hops) : null, segs = pts ? pts.length - 1 : 0;
      const dwell = s.kind === 'answer' ? 2.4 : s.kind === 'authz' || s.kind === 'retrieve' || s.kind === 'facts' ? 1.9 : 1.35;
      const o = { t0: t, t1: t + segs * .45, t2: t + segs * .45 + dwell, pts, s }; t = o.t2; return o;
    });
    S.askRun = { start: performance.now(), sched, k: -1 };
  }
  function tickAsk(now) {
    const R = S.askRun, e = (now - R.start) / 1000, k = R.sched.findIndex(x => e < x.t2);
    if (k < 0) { S.askRun = null; packet.visible = false; return; }
    if (k !== R.k) { R.k = k; S.askStep = k; drawAsk(k); apply(); renderAsk(); syncTime(); veil(); }
    const x = R.sched[k];
    if (!x.pts || x.pts.length < 2) { packet.visible = false; return; }
    const f = Math.min(1, (e - x.t0) / Math.max(.01, x.t1 - x.t0)), denied = x.s.ok === false && f > 1 - 1 / (x.pts.length - 1);
    packet.visible = f < 1 || denied; packet.position.copy(along(x.pts, f));
    packet.material.color.set(denied ? 0xe8452c : 0xfff4e0); packet.scale.setScalar(denied ? 14 : 9);
  }

  // ---------- Is this person in the group? ----------
  let accKey = '';
  function drawAccess() {
    const key = S.tab === 'access' ? JSON.stringify([S.acc.who, S.acc.what, S.acc.where, Math.round(S.t), buildN]) : '';
    if (key === accKey) return; accKey = key; clearGroup(accGroup); S.accSet = null; if (!key) return;
    const A = S.acc, r = HM.check(g, A.who, A.what, S.t, A.where), sp = posOf('spicedb'), tgt = posOf(A.what);
    const set = new Set(['spicedb', A.what]), direct = HM.directGroups(g, A.who) || [];
    for (const d of direct) { set.add(d); const p = posOf(d); if (p) accGroup.add(spriteAt(glowTex, 0xffe6c4, p, 30, .8, true)); }
    let fail = false;
    for (const c of r.clauses) {
      if (c.ok && c.path && c.path.length) { c.path.forEach(x => set.add(x)); accGroup.add(tubeMesh([sp].concat(c.path.map(posOf), [tgt]), 0xffe6c4, .7, .85)); }
      else if (c.ok) { if (tgt) accGroup.add(tubeMesh([sp, tgt], 0xffe6c4, .45, .6)); }
      else { fail = true; for (const gid of c.any) { if (gid === HM.ALL) continue; const p = posOf(gid); if (!p) continue; set.add(gid); accGroup.add(tubeMesh([sp, p], 0xe8452c, .45, .55)); } }
    }
    if (tgt) {
      if (fail) { accGroup.add(tubeMesh([sp, tgt], 0xe8452c, .5, .55)); accGroup.add(spriteAt(xTex, 0xffffff, tgt, 12, .95)); }
      else accGroup.add(spriteAt(glowTex, 0x6fdadd, tgt, 26, .8, true));
    }
    const n = g.byId[A.what];
    if (n.kind === 'knowledge') { const k = HM.knowledgeAt(g, S.t)[n.id]; for (const d of k.exists ? k.live : []) { set.add(d); set.add('mr_' + d); } }
    if (n.kind === 'doc') { set.add('mr_' + n.id); for (const m of vm.nodes) if (m.kind === 'chunk' && m.doc === n.id) set.add(m.id); }
    S.accSet = set;
  }

  // ---------- Labels: screen-aligned, greedy collision culling ----------
  const v3 = new THREE.Vector3();
  function placeLabels() {
    const W = view.clientWidth, H = view.clientHeight, placed = [], shown = new Set();
    const items = labels.filter(L => L.fixed || L.kind === 'system' || L.show).map(L => { v3.copy(L.pos).project(camera); return { L, x: (v3.x + 1) / 2 * W, y: (1 - v3.y) / 2 * H, z: v3.z }; })
      .sort((a, b) => (b.L.pri + b.L.boost) - (a.L.pri + a.L.boost) || a.z - b.z);
    for (const it of items) {
      const L = it.L; if (it.z > 1 || it.x < -50 || it.x > W + 50 || it.y < -20 || it.y > H + 20) continue;
      if (!L.w) { L.el.style.display = 'block'; L.w = L.el.offsetWidth; L.h = L.el.offsetHeight; }
      const off = L.fixed || L.kind === 'system' ? 0 : 10, r = { x: it.x + off, y: it.y - L.h / 2, w: L.w, h: L.h };
      if (placed.some(p => r.x < p.x + p.w + 4 && p.x < r.x + r.w + 4 && r.y < p.y + p.h + 2 && p.y < r.y + r.h + 2)) continue;
      placed.push(r); shown.add(L); L.el.style.transform = `translate(${r.x.toFixed(1)}px,${r.y.toFixed(1)}px)`;
    }
    for (const L of labels) L.el.style.display = shown.has(L) ? 'block' : 'none';
  }

  // ---------- Hover and click ----------
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), tip = $('tip');
  function pick(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    ptr.set((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ptr, camera);
    const objs = []; for (const id in M) { const o = M[id]; if (!o.holder.visible) continue; for (const p of o.parts) if (p.visible) objs.push(p); }
    const hits = ray.intersectObjects(objs, false);
    return hits.length ? hits[0].object.userData.id : null;
  }
  function tipHtml(n) {
    const gn = g.byId[n.id], L = [`<b>${esc(n.label)}</b>`, `<span class="m">${esc(KIND[n.kind] + (n.sub ? ' · ' + n.sub : ''))}</span>`];
    if (n.kind === 'source') { const s = vm.systems.find(x => x.id === n.sys); if (s) L.push(`Source ${esc(FRESH[s.fresh][1])} at ${HM.clock(S.t)}`); }
    if (n.kind === 'doc' || n.kind === 'mirror' || n.kind === 'chunk' || n.kind === 'knowledge')
      L.push('Read needs ' + esc([...new Set(HM.nodeClauses(g, gn, S.t, 'context').map(clauseText))].join(', and ')));
    if (n.kind === 'doc') L.push(`Owner: ${esc(n.owner)}. ${n.chunks} chunks in pgvector`);
    if (n.kind === 'mirror') L.push('A pointer, read rules and embeddings. The page text stays in ' + esc(g.byId[n.doc].sub) + '.');
    if (n.kind === 'chunk') L.push('Same read rules as its page.');
    if (n.kind === 'knowledge') {
      const [tx, cls] = standTag(n); L.push(`<span class="${cls === 'no' ? 'r' : cls === 'li' ? 'w' : 'gd'}">${esc(tx)}</span> · ${esc(KKIND[n.kkind] + ' · ' + HM.SPACE[n.space] + ' space · ' + n.cls.toUpperCase())}`);
      L.push(esc(n.item + ' ' + n.version + '. ' + sourcesText(n)));
      if (n.approvals.length) L.push('Approved by ' + esc(n.approvals.map(a => a.by + (a.role === 'cyber' ? ' (Cyber)' : a.role === 'subject_confirmer' ? ' (named team)' : '')).join(', ')));
      const w = waitingText(n); if (w) L.push(`<span class="w">${esc(w)}</span>`);
      const dt = doubtText(n); if (dt) L.push(`<span class="w">${esc(dt)}</span>`);
      if (n.standing === 'standard' && n.reverifyAfter != null) L.push(n.reverifyAfter > S.t ? 'Re-verify due in ' + Math.max(1, Math.round((n.reverifyAfter - S.t) / 1440)) + ' days' : `<span class="w">Re-verify date passed</span>`);
      if (n.reason) L.push(`<span class="r">${esc('Blocked: ' + n.reason)}</span>`);
    }
    if (n.kind === 'nest') L.push('Holds everyone in ' + esc(n.members.map(m => SHORT[m] || HM.groupLabel(m)).join(', ')));
    if (n.cadence) L.push('Looks at data: ' + esc(n.cadence));
    if (n.last != null) { const e = vm.events.find(x => x.id === n.lastEv); L.push(`Last picked up ${HM.clock(n.last)}${e ? ': ' + esc(e.title) : ''}`); }
    if (n.pendingUntil != null) L.push(`<span class="w">Waiting on a change from ${HM.clock(n.pendingSince)}, picks it up ${n.pendingUntil === Infinity ? (n.kind === 'knowledge' ? 'when an approver re-verifies it' : 'on its own trigger or next question') : HM.clock(n.pendingUntil)}</span>`);
    if (S.tab === 'access') {
      if (n.kind === 'group' || n.kind === 'nest') L.push('<span class="m">Click to check a member of only this group</span>');
      else if (ACC_KINDS.has(n.kind) || n.kind === 'mirror' || n.kind === 'chunk') L.push('<span class="m">Click to check who can read this</span>');
    } else if (n.kind === 'group') L.push('<span class="m">Click to draw its territory</span>');
    return L.join('<br>');
  }
  renderer.domElement.addEventListener('pointermove', ev => {
    const id = pick(ev), prev = S.hover; S.hover = id;
    if (id) {
      tip.innerHTML = tipHtml(M[id].n); tip.style.display = 'block';
      const r = view.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
      tip.style.left = Math.max(4, Math.min(x + 14, r.width - 304)) + 'px'; tip.style.top = Math.max(4, Math.min(y + 14, r.height - tip.offsetHeight - 8)) + 'px';
      renderer.domElement.style.cursor = 'pointer';
    } else { tip.style.display = 'none'; renderer.domElement.style.cursor = ''; }
    if (prev !== id) apply();
  });
  renderer.domElement.addEventListener('pointerleave', () => { tip.style.display = 'none'; if (S.hover) { S.hover = null; apply(); } });
  let down = null;
  renderer.domElement.addEventListener('pointerdown', ev => { down = [ev.clientX, ev.clientY]; });
  renderer.domElement.addEventListener('pointerup', ev => {
    if (!down || Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) > 5) return;
    const id = pick(ev);
    if (S.tab === 'access') {
      if (!id) return; const n = M[id].n;
      if (n.kind === 'group' || n.kind === 'nest') S.acc.who = 'g:' + id;
      else if (ACC_KINDS.has(n.kind)) S.acc.what = id;
      else if (n.kind === 'mirror' || n.kind === 'chunk') S.acc.what = n.doc;
      else return;
      renderAccess(); apply(); veil(); return;
    }
    if (S.askStep >= 0) clearAsk();
    if (!id) { S.node = null; S.groups = []; }
    else if (M[id].n.kind === 'group') { S.node = null; const i = S.groups.indexOf(id); if (i >= 0) S.groups.splice(i, 1); else { S.groups.push(id); if (S.groups.length > 3) S.groups.shift(); } }
    else { S.node = S.node === id ? null : id; S.groups = []; }
    if (!S.replay && (S.node || S.groups.length)) S.ev = null;
    recompute(); buildHulls(); apply(); renderPanels(); veil();
  });

  // ---------- Camera ----------
  let fly = null;
  function flyTo(pos, target) {
    if (REDUCED) { camera.position.set(...pos); controls.target.set(...target); return; }
    fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1: V(pos), t1: V(target), s: performance.now() };
  }
  for (const id of Object.keys(PRESET)) $(id).addEventListener('click', () => {
    for (const k of Object.keys(PRESET)) $(k).setAttribute('aria-pressed', String(k === id)); flyTo(...PRESET[id]);
  });

  // ---------- Ripple replay on a log clock ----------
  const K = Math.log(241) / 8; // 8 seconds cover 4 hours: minute one at about 1 s, hour one at about 6 s
  const simOf = r => Math.exp(K * r) - 1, realOf = m => Math.log(m + 1) / K;
  function startReplay(evId) {
    S.ev = evId; S.node = null; S.groups = []; if (S.askStep >= 0) clearAsk();
    const ev = g.events.find(e => e.id === evId); S.t = ev.t; recompute(); SC.sync(); buildHulls(); apply(); renderPanels(); syncTime();
    clearGroup(pulseGroup);
    if (REDUCED) { S.t = Math.min(ev.t + 240, HM.DAY_END); refresh(); return; }
    const im = vm.impact, pulses = [], at = id => id === im.origin ? { t: ev.t } : im.rows.find(r => r.id === id);
    if (im.from && posOf(im.from)) pulses.push({ a: posOf(im.from), b: posOf(im.origin), r0: 0, r1: .6, park: false });
    for (const r of im.rows) {
      if (!r.via || !posOf(r.via) || !posOf(r.id)) continue;
      const r0 = realOf(Math.max(0, at(r.via).t - ev.t)), late = r.t - ev.t > 240;
      pulses.push({ a: posOf(r.via), b: posOf(r.id), r0, r1: late ? r0 + 1.4 : Math.max(r0 + .45, realOf(r.t - ev.t)), park: late });
    }
    for (const p of pulses) { p.s = sprite(glowTex, 0xff9fc6, true); p.s.scale.setScalar(6); p.s.visible = false; pulseGroup.add(p.s); }
    S.replay = { ev, start: performance.now(), pulses };
  }
  function tickReplay(now) {
    const R = S.replay, rr = (now - R.start) / 1000;
    S.t = Math.min(R.ev.t + simOf(Math.min(rr, 8)), HM.DAY_END);
    for (const p of R.pulses) {
      if (rr < p.r0) { p.s.visible = false; continue; }
      let f = Math.min(1, (rr - p.r0) / (p.r1 - p.r0));
      if (p.park) { f = Math.min(f, .78); p.s.material.color.set(f >= .78 ? 0xc9b8ff : 0xff9fc6); }
      const fade = !p.park && f >= 1 ? Math.max(0, 1 - (rr - p.r1) / .5) : 1;
      p.s.visible = fade > 0; p.s.material.opacity = fade; p.s.position.lerpVectors(p.a, p.b, f);
    }
    recompute(); SC.sync(); apply(); syncTime(); renderPanelsSoon();
    if (rr > 9.5 || S.t >= HM.DAY_END) { S.replay = null; for (const p of R.pulses) if (!p.park) p.s.visible = false; renderPanels(); }
  }

  SC.sync = () => { const s = sig(); if (s !== curSig) { curSig = s; buildN++; build(); } };
  SC.apply = apply; SC.hulls = buildHulls; SC.drawAsk = drawAsk; SC.access = apply; SC.ask = startAsk; SC.replay = startReplay;
  SC.stopPulses = () => clearGroup(pulseGroup);
  SC.fly = id => { const o = M[id]; if (!o) return; const p = o.holder.position, off = camera.position.clone().sub(controls.target).setLength(190); flyTo([p.x + off.x, p.y + off.y, p.z + off.z], [p.x, p.y, p.z]); };

  // ---------- Loop ----------
  const resize = () => { const w = view.clientWidth || 1, h = view.clientHeight || 1; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = camera.aspect < .9 ? 52 : 36; camera.updateProjectionMatrix(); };
  if (window.ResizeObserver) new ResizeObserver(resize).observe(view); else resize();
  function loop(now) {
    if (fly) { const k = Math.min(1, (now - fly.s) / 700), e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      camera.position.lerpVectors(fly.p0, fly.p1, e); controls.target.lerpVectors(fly.t0, fly.t1, e); if (k >= 1) fly = null; }
    if (S.askRun) tickAsk(now); else if (S.replay) tickReplay(now); else tickPlay(now);
    let moved = false;
    for (const o of kHolders) {
      const dy = o.ty - o.holder.position.y;
      if (Math.abs(dy) > .04) { o.holder.position.y += REDUCED ? dy : dy * .08; moved = true; }
      lastKY[o.n.id] = o.holder.position.y; if (!REDUCED) o.spin.rotation.y += .006;
    }
    if (moved) for (const x of kEdges) {
      if (!x.obj.isLine) continue; const a = posOf(x.e.a), b = posOf(x.e.b), pa = x.obj.geometry.attributes.position;
      pa.setXYZ(0, a.x, a.y, a.z); pa.setXYZ(1, b.x, b.y, b.z); pa.needsUpdate = true; x.obj.geometry.computeBoundingSphere();
    }
    if (!REDUCED) beacon.material.opacity = .55 + .3 * Math.sin(now / 600);
    controls.update(); placeLabels(); renderer.render(scene, camera); requestAnimationFrame(loop);
  }
  SC.sync(); syncTime(); veil(); requestAnimationFrame(loop);
}
}
