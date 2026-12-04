/* Hive mind model v2: synthetic data plus the pure logic the page and the checks share.
   Every record, group and person here is made up. Times are minutes since 00:00 on one synthetic day.
   Runs in the browser (window.HM) and in Node (module.exports).
   v2 adds: the context repo (mirrors and pgvector chunks), knowledge nodes that move up as they are
   proposed, screened and certified, the permission check (is this person in the group), and the
   request path from Claude through Bifrost to the Context MCP, other MCPs and the sources. */
(function (root) {
  'use strict';
  const ALL = '*';
  const DAY_START = 420, DAY_END = 1140, NEXT_DAY = 1440;
  const FLOOR_Y = { 0: 0, 1: 65, 2: 135, 3: 205 };
  const DOC_SYNC = 3; // minutes for a page change to reach the mirror and be re-embedded
  const R = (rel, ...any) => ({ rel, any });
  const OPEN = [R('reader', ALL)];
  // v1 drew data sources across the whole floor; v2 keeps them on the left half and gives documents the right.
  const T = (x, z) => [Math.round((-140 + (x + 112) * 0.58) * 10) / 10, Math.round((z * 1.12 + 8) * 10) / 10];
  const TB = ([x0, z0, x1, z1]) => { const a = T(x0, z0), b = T(x1, z1); return [a[0], a[1], b[0], b[1]]; };

  // ---------- Groups, nesting and agents (top floor) ----------
  const groups = [
    ['qe', 'Quality engineering'], ['mrb', 'MRB board'], ['am', 'Additive manufacturing'],
    ['prop', 'Propulsion test'], ['sc', 'Supply chain'], ['fin', 'Finance'],
    ['pm', 'Program management'], ['avx', 'Avionics'], ['dp', 'Data platform']
  ];
  // SpiceDB style: group#member can itself be a group, so Engineering holds everyone in these five.
  const nested = [['eng', 'Engineering', ['qe', 'mrb', 'am', 'prop', 'avx']]];
  const agents = [['ag_ncr', 'NCR evidence agent'], ['ag_tri', 'Test triage agent'], ['ag_fd', 'Front door agent']];
  // Synthetic people. They are view-as choices and ask scenarios, never nodes in the graph.
  const personas = [
    { id: 'riley', name: 'Riley', role: 'Quality engineer', groups: ['qe'] },
    { id: 'sam', name: 'Sam', role: 'Supply planner', groups: ['sc'] },
    { id: 'jordan', name: 'Jordan', role: 'Finance analyst', groups: ['fin'] }
  ];

  const cadence = {
    qe: { every: 6, note: 'live dashboard' }, mrb: { every: 4, note: 'live board' },
    am: { every: 15, note: 'dashboard refresh' }, prop: { every: 5, note: 'live dashboard' },
    sc: { halfHour: true, note: 'refresh on the half hour' }, fin: { nextDayAt: 300, note: 'nightly report refresh, 05:00' },
    pm: { hourly: true, note: 'hourly refresh' }, avx: { every: 20, note: 'dashboard refresh' },
    dp: { every: 10, note: 'monitoring' },
    ag_ncr: { trigger: 'MRB_REVIEW', note: 'event trigger on MRB review' },
    ag_tri: { trigger: 'test.run.completed', note: 'event trigger on test completion' },
    ag_fd: { onAsk: true, note: 'reads at question time' }
  };

  // ---------- Source systems (bottom floor plates) ----------
  const TEST = ['prop', 'qe', 'mrb', 'avx', 'pm', 'dp'], FIN = ['fin', 'pm', 'dp'];
  const systems = [
    { id: 'mes', label: 'MES', kind: 'data', binding: 'live', box: TB([-112, -58, -32, 56]), acl: OPEN },
    { id: 'plm', label: 'PLM', kind: 'data', binding: 'batch', box: TB([-26, -66, 28, 62]), acl: OPEN },
    { id: 'erp', label: 'ERP', kind: 'data', binding: 'live', box: TB([44, -68, 112, 56]), acl: OPEN, outage: [660, 730], reconcileAt: 740 },
    { id: 'test', label: 'Test stands', kind: 'data', binding: 'live', box: TB([-74, -102, -12, -72]), acl: [R('dataset reader', ...TEST)] },
    { id: 'conf', label: 'Confluence', kind: 'docs', binding: 'live', box: [18, -118, 80, -12], acl: OPEN },
    { id: 'jira', label: 'Jira', kind: 'docs', binding: 'live', box: [88, -118, 150, -12], acl: OPEN },
    { id: 'git', label: 'GitLab', kind: 'docs', binding: 'live', box: [18, 4, 80, 110], acl: OPEN },
    { id: 'sp', label: 'SharePoint', kind: 'docs', binding: 'live', box: [88, 4, 150, 110], acl: OPEN }
  ];
  const sysLabel = id => systems.find(s => s.id === id).label;

  // ---------- Data objects and the warehouse ----------
  // [id, label, system, x, z (v1 coordinates), readers?]
  const sources = [
    ['m_ncr', 'NCR records', 'mes', -70, 14], ['m_insp', 'Inspections', 'mes', -80, -22],
    ['m_wo', 'Work orders', 'mes', -46, -6], ['m_stn', 'Stations', 'mes', -50, -42],
    ['p_part', 'Parts and BOM', 'plm', 2, 22], ['p_req', 'Requirements', 'plm', -12, 50],
    ['p_stage', 'Vehicle configuration', 'plm', 12, -54],
    ['r_sup', 'Supplier master', 'erp', 60, 12], ['r_po', 'Purchase orders', 'erp', 86, -18],
    ['r_lot', 'Inventory lots', 'erp', 58, 44], ['r_cc', 'Cost centers', 'erp', 98, -54, FIN],
    ['t_run', 'Test runs', 'test', -58, -87, TEST], ['t_eng', 'Engine builds', 'test', -28, -87, TEST]
  ];
  // [id, label, dbt model, x, z, readers?]
  const entities = [
    ['e_ncr', 'NCR', 'fct_ncr', -70, 12], ['e_mrb', 'MRB disposition', 'fct_mrb_disposition', -96, 40],
    ['e_insp', 'Inspection', 'fct_inspection', -82, -24], ['e_wo', 'Work order', 'dim_work_order', -42, -8],
    ['e_stn', 'Build station', 'dim_build_station', -48, -44], ['e_part', 'Part', 'dim_part', 0, 16],
    ['e_pfam', 'Part family', 'dim_part_family', 12, 50], ['e_req', 'Requirement', 'dim_requirement', -16, 48],
    ['e_stage', 'Vehicle stage', 'dim_vehicle_stage', 14, -56], ['e_sup', 'Supplier', 'dim_supplier', 62, 10],
    ['e_po', 'Purchase order', 'fct_purchase_order', 88, -20], ['e_lot', 'Inventory lot', 'dim_inventory_lot', 56, 46],
    ['e_cc', 'Cost center', 'dim_cost_center', 100, -56, FIN],
    ['e_test', 'Test run', 'fct_test_run', -58, -86, TEST], ['e_eng', 'Engine build', 'dim_engine_build', -26, -88, TEST],
    ['e_ms', 'Program milestone', 'dim_program_milestone', 58, -88]
  ];
  const serving = [
    ['s_supq', 'Supplier quality', 'mart_supplier_quality', ['e_ncr', 'e_sup', 'e_po']],
    ['s_yield', 'Part family yield', 'mart_part_family_yield', ['e_ncr', 'e_insp', 'e_pfam', 'e_wo']],
    ['s_ready', 'Stage readiness', 'mart_stage_readiness', ['e_test', 'e_eng', 'e_stage', 'e_ms', 'e_ncr'], TEST],
    ['s_spend', 'Program spend', 'mart_program_spend', ['e_po', 'e_cc', 'e_ms'], FIN]
  ];

  // ---------- Documents the context repo mirrors ----------
  // [id, label, system, x, z, read clauses (all must hold), chunks, topic tags, owner role]
  // Read = every clause holds; a clause holds when the reader is in any of its groups (nesting counts).
  const docs = [
    ['c_dispo', 'Disposition guide', 'conf', 34, -90, [R('space viewer', 'eng', 'dp')], 5, ['porosity', 'liner', 'disposition', 'hip', 'xray', 'ncr'], 'Quality space owner'],
    ['c_minutes', 'MRB minutes, week 48', 'conf', 64, -90, [R('space viewer', 'eng', 'dp'), R('page restriction', 'mrb')], 4, ['mrb', 'ncr', 'disposition', 'status'], 'MRB space owner'],
    ['c_conf', 'Conformed dimensions guide', 'conf', 34, -40, [R('space viewer', ALL)], 3, ['supplier', 'dimension', 'key', 'conformed'], 'Data platform space owner'],
    ['c_hotfire', 'Hot-fire test plan', 'conf', 64, -40, [R('space viewer', 'prop', 'avx', 'qe', 'dp', 'pm')], 4, ['hotfire', 'stand', 'test', 'spend', 'program'], 'Propulsion test space owner'],
    ['j_qe212', 'QE-212 liner porosity', 'jira', 104, -90, [R('project browser', 'eng', 'dp')], 3, ['porosity', 'liner', 'ncr', 'hip', 'casting'], 'Quality project lead'],
    ['j_sup140', 'SUP-140 late castings', 'jira', 134, -90, [R('project browser', 'sc', 'fin', 'pm', 'qe')], 3, ['casting', 'supplier', 'late', 'po', 'spend'], 'Supply project lead'],
    ['j_prop88', 'PROP-88 stand B readiness', 'jira', 104, -40, [R('project browser', 'eng', 'pm'), R('security level', 'prop')], 2, ['stand', 'hotfire', 'readiness'], 'Propulsion project lead'],
    ['j_ms', 'Milestone tracker', 'jira', 134, -40, [R('project browser', ALL)], 2, ['milestone', 'stage', 'qualification', 'program'], 'Program project lead'],
    ['g_dbt', 'dbt project', 'git', 34, 57, [R('repo reader', ALL)], 3, ['dbt', 'supplier', 'dimension', 'mart', 'owner'], 'Data platform maintainers'],
    ['g_agents', 'Agents repo', 'git', 64, 57, [R('repo reader', 'dp')], 2, ['agent', 'prompt', 'evidence'], 'Data platform maintainers'],
    ['s_audit', 'Casting supplier audit', 'sp', 104, 35, [R('site member', 'sc', 'qe')], 4, ['casting', 'porosity', 'liner', 'supplier', 'audit', 'late', 'ct'], 'Supply chain site owner'],
    ['s_cost', 'Program cost workbook', 'sp', 134, 35, [R('site member', 'fin', 'pm')], 3, ['spend', 'cost', 'program', 'po', 'casting'], 'Finance site owner'],
    ['s_onb', 'New-hire quality handbook', 'sp', 119, 80, [R('site member', ALL)], 3, ['quality', 'handbook', 'ncr', 'disposition', 'liner'], 'Quality site owner']
  ];
  const SECTIONS = ['Scope', 'Limits', 'Procedure', 'Exceptions', 'History'];
  // Page text lives only in the source system. The context repo never stores it.
  const sourceText = {};
  for (const d of docs) sourceText[d[0]] = 'BODY<' + d[0] + '> synthetic page text that only the source system holds.';
  function chunkTags(tags, i) {
    const n = tags.length, r = tags.slice(i % n).concat(tags.slice(0, i % n));
    return r.slice(0, Math.max(2, Math.ceil(n * 0.6)));
  }

  // ---------- Knowledge nodes (facts promoted out of the mirrored sources) ----------
  // supports: the documents it rests on. Its read is every clause of every supporting document.
  // about: warehouse objects it describes. claims: objects whose change it should pick up.
  const knowledge = [
    { id: 'kn_hip', label: 'Liner porosity: HIP before X-ray', space: 'qe', supports: ['c_dispo', 'j_qe212'], about: ['e_ncr', 'e_pfam'],
      claims: [], tags: ['porosity', 'liner', 'hip', 'xray', 'disposition'], init: null },
    { id: 'kn_owner', label: 'Supplier quality mart is owned by Data platform', space: 'dp', supports: ['g_dbt'], about: ['s_supq'],
      claims: [], tags: ['supplier', 'owner', 'mart', 'quality'], init: 'standard' },
    { id: 'kn_castct', label: 'Cast liners from supplier S-14 get an extra CT scan', space: 'sc', supports: ['s_audit', 'j_sup140'], about: ['e_sup', 'e_ncr'],
      claims: ['NCR-0422'], opt: { lag: 3 }, tags: ['casting', 'supplier', 'ct', 'porosity', 'late'], init: null },
    { id: 'kn_svc', label: 'Stand B database access note', space: 'prop', supports: ['j_prop88'], about: ['e_test'],
      claims: [], tags: ['stand', 'database', 'access'], init: null },
    { id: 'kn_hotfire', label: 'Hot-fire go/no-go is owned by Propulsion test', space: 'prop', supports: ['c_hotfire'], about: ['e_test', 'e_eng'],
      claims: ['TR-0088'], opt: { lag: 45 }, tags: ['hotfire', 'stand', 'owner', 'go'], init: 'standard' },
    { id: 'kn_ncrstat', label: 'NCR-0417 status', space: 'mrb', supports: ['c_minutes'], about: ['e_ncr', 'e_mrb'],
      claims: ['NCR-0417', 'NCR-0422'], opt: { updatesAt: 930 }, tags: ['ncr', 'status', 'mrb', 'disposition'], init: 'standard' },
    { id: 'kn_spend', label: 'Casting overruns drive program spend', space: 'fin', supports: ['s_cost', 'j_sup140'], about: ['s_spend', 'e_po'],
      claims: [], tags: ['spend', 'cost', 'casting', 'program'], init: 'standard' },
    { id: 'kn_conf', label: 'Supplier key: use the conformed dim_supplier', space: 'dp', supports: ['c_conf', 'g_dbt'], about: ['e_sup'],
      claims: ['dim_supplier'], opt: { lag: Infinity }, tags: ['supplier', 'key', 'dimension', 'conformed'], init: 'standard' },
    { id: 'kn_ms', label: 'Stage 2 qualification target (superseded)', space: 'pm', supports: ['j_ms'], about: ['e_ms', 'e_stage'],
      claims: [], tags: ['milestone', 'stage', 'qualification'], init: 'deprecated' }
  ];
  const SPACE = { qe: 'Quality', mrb: 'MRB', prop: 'Propulsion test', sc: 'Supply chain', fin: 'Finance', pm: 'Program', dp: 'Data platform' };
  const MACHINES = new Set(['extractor', 'screen']);

  // ---------- The access tower: Claude, the gateway, the authorizer and the MCP servers ----------
  // [id, label, sub, role, x, y, z]
  const tower = [
    ['claude', 'Claude', 'answers as the person asking', 'claude', 200, 272, 0],
    ['bifrost', 'Bifrost', 'MCP gateway, carries the person\'s token', 'gateway', 200, 242, 0],
    ['spicedb', 'SpiceDB', 'is this person in the group?', 'authz', 200, 190, 0],
    ['ctxmcp', 'Context MCP', 'resolve_context: pointers and facts', 'ctx', 200, 124, 0],
    ['mcp_bq', 'BigQuery MCP', 'queries the warehouse as the person', 'mcp', 200, 94, 0],
    ['mcp_conf', 'Confluence MCP', 'reads pages as the person', 'mcp', 192, 30, -27],
    ['mcp_jira', 'Jira MCP', 'reads tickets as the person', 'mcp', 208, 30, -9],
    ['mcp_git', 'GitLab MCP', 'reads repos as the person', 'mcp', 192, 30, 9],
    ['mcp_sp', 'SharePoint MCP', 'reads files as the person', 'mcp', 208, 30, 27]
  ];
  const routes = [['claude', 'bifrost'], ['bifrost', 'ctxmcp'], ['ctxmcp', 'spicedb'], ['bifrost', 'mcp_bq'],
    ['bifrost', 'mcp_conf'], ['bifrost', 'mcp_jira'], ['bifrost', 'mcp_git'], ['bifrost', 'mcp_sp']];
  const MCP_OF = { conf: 'mcp_conf', jira: 'mcp_jira', git: 'mcp_git', sp: 'mcp_sp' };
  const anchors = { repo: [84, 65, -4], kfloor: [0, 135, -15], warehouse: [-78, 65, -8],
    conf: [49, 0, -65], jira: [119, 0, -65], git: [49, 0, 57], sp: [119, 0, 57] };
  const arms = [['ctxmcp', 'repo'], ['ctxmcp', 'kfloor'], ['mcp_bq', 'warehouse'], ['mcp_conf', 'conf'], ['mcp_jira', 'jira'], ['mcp_git', 'git'], ['mcp_sp', 'sp']];

  // ---------- Edges ----------
  const lineage = [['m_ncr', 'e_ncr'], ['m_ncr', 'e_mrb'], ['m_insp', 'e_insp'], ['m_wo', 'e_wo'], ['m_stn', 'e_stn'],
    ['p_part', 'e_part'], ['p_part', 'e_pfam'], ['p_req', 'e_req'], ['p_stage', 'e_stage'], ['r_sup', 'e_sup'],
    ['r_po', 'e_po'], ['r_lot', 'e_lot'], ['r_cc', 'e_cc'], ['t_run', 'e_test'], ['t_eng', 'e_eng'], ['j_ms', 'e_ms']];
  const uses = {
    qe: ['e_ncr', 'e_insp', 'e_part', 'e_wo', 's_yield', 's_supq'], mrb: ['e_ncr', 'e_mrb', 'e_part', 'e_req'],
    am: ['e_wo', 'e_stn', 'e_pfam', 's_yield', 'e_insp'], prop: ['e_test', 'e_eng', 'e_stage', 's_ready'],
    sc: ['e_sup', 'e_po', 'e_lot', 's_supq', 'e_part'], fin: ['e_cc', 'e_po', 's_spend', 's_supq'],
    pm: ['e_ms', 'e_stage', 's_ready', 's_spend', 'e_wo'], avx: ['e_test', 'e_req', 'e_part', 'e_stage'],
    dp: ['e_ncr', 'e_wo', 'e_test', 'e_sup'],
    ag_ncr: ['e_ncr', 'e_mrb', 'e_part', 'e_insp'], ag_tri: ['e_test', 'e_eng'], ag_fd: ['s_supq', 's_yield', 's_ready', 'e_ms']
  };
  const triggers = [['m_ncr', 'ag_ncr'], ['t_run', 'ag_tri']];
  const fk = [['e_ncr', 'e_part'], ['e_ncr', 'e_wo'], ['e_ncr', 'e_sup'], ['e_mrb', 'e_ncr'], ['e_insp', 'e_wo'],
    ['e_wo', 'e_part'], ['e_wo', 'e_stn'], ['e_part', 'e_pfam'], ['e_req', 'e_part'], ['e_po', 'e_sup'],
    ['e_po', 'e_cc'], ['e_lot', 'e_part'], ['e_lot', 'e_sup'], ['e_test', 'e_eng'], ['e_eng', 'e_stage'], ['e_ms', 'e_stage']];

  // ---------- Changes ----------
  const events = [
    { id: 'ev1', t: 485, type: 'mes.ncr.status_changed.v1', origin: 'm_ncr', object: 'NCR-0417', to: 'OPEN', title: 'NCR-0417 opened' },
    { id: 'ev2', t: 552, type: 'mes.ncr.status_changed.v1', origin: 'm_ncr', object: 'NCR-0417', to: 'MRB_REVIEW', title: 'NCR-0417 moved to MRB review' },
    { id: 'ev3', t: 630, type: 'test.run.completed.v1', origin: 't_run', object: 'TR-0088', to: 'COMPLETED', title: 'Test run TR-0088 completed' },
    { id: 'ev4', t: 680, type: 'erp.po.receipt_changed.v1', origin: 'r_po', object: 'PO-5521', to: 'PARTIAL', title: 'PO-5521 partly received (during the ERP outage)' },
    { id: 'ev5', t: 820, type: 'mes.ncr.status_changed.v1', origin: 'm_ncr', object: 'NCR-0417', to: 'DISPOSITIONED', title: 'NCR-0417 dispositioned: rework' },
    { id: 'ev6', t: 860, type: 'platform.entity_definition_changed.v1', origin: 'e_sup', from: 'g_dbt', object: 'dim_supplier', to: 'v7', title: 'Supplier definition changed (dbt merge)' },
    { id: 'ev9', t: 890, type: 'confluence.page_updated.v1', origin: 'c_dispo', object: 'Disposition guide', to: 'v12', title: 'Disposition guide edited (porosity limits)' },
    { id: 'ev7', t: 905, type: 'mes.ncr.status_changed.v1', origin: 'm_ncr', object: 'NCR-0422', to: 'OPEN', title: 'NCR-0422 opened (casting porosity)' },
    { id: 'ev8', t: 990, type: 'mes.work_order.moved.v1', origin: 'm_wo', object: 'WO-3310', to: 'STATION_4', title: 'WO-3310 moved to station 4' }
  ];
  // Knowledge and access changes. Promotion rules are enforced in knowledgeAt, not trusted from the list.
  const kevents = [
    { id: 'k1', t: 605, kind: 'propose', kn: 'kn_hip', by: 'extractor', title: 'The extractor proposes "Liner porosity: HIP before X-ray"' },
    { id: 'k2', t: 618, kind: 'screen', kn: 'kn_hip', by: 'screen', result: 'pass', title: 'The screen passes it: sources readable, nothing secret' },
    { id: 'k3', t: 700, kind: 'approve', kn: 'kn_hip', by: 'owner:qe', title: 'The Quality space owner certifies it' },
    { id: 'k4', t: 750, kind: 'propose', kn: 'kn_svc', by: 'extractor', title: 'The extractor proposes a stand B database access note' },
    { id: 'k5', t: 752, kind: 'screen', kn: 'kn_svc', by: 'screen', result: 'block', reason: 'it looked like a credential, so it is never stored', title: 'The screen blocks it: it looked like a credential' },
    { id: 'k6', t: 760, kind: 'propose', kn: 'kn_castct', by: 'sam', title: 'Sam proposes "Cast liners from supplier S-14 get an extra CT scan"' },
    { id: 'k7', t: 772, kind: 'screen', kn: 'kn_castct', by: 'screen', result: 'pass', title: 'The screen passes it' },
    { id: 'k8', t: 800, kind: 'approve', kn: 'kn_castct', by: 'sam', title: 'Sam tries to approve it and is refused' },
    { id: 'k9', t: 890, kind: 'acl', doc: 's_audit', to: [R('site member', 'sc')], syncAt: 905, title: 'Casting supplier audit: SharePoint sharing narrowed to Supply chain' },
    { id: 'k10', t: 970, kind: 'reverify', kn: 'kn_hip', by: 'owner:qe', title: 'The Quality space owner re-verifies it against the new guide' }
  ];

  // ---------- Ask scenarios (all synthetic) ----------
  const asks = [
    { id: 'a1', persona: 'riley', t: 895, q: 'How do we disposition porosity on a cast liner?',
      tags: ['porosity', 'liner', 'disposition', 'casting', 'hip', 'xray'],
      bq: { node: 'e_ncr', ask: 'counts open NCRs on liners', result: '3 open NCRs on liners this month' } },
    { id: 'a2', persona: 'sam', t: 1000, q: 'Which casting suppliers are running late?',
      tags: ['casting', 'supplier', 'late', 'po', 'ct'],
      bq: { node: 's_supq', ask: 'lists late castings by supplier', result: '2 casting suppliers are more than 5 days late' } },
    { id: 'a3', persona: 'jordan', t: 1060, q: 'What is driving program spend this week?',
      tags: ['spend', 'cost', 'program', 'casting', 'po'],
      bq: { node: 's_spend', ask: 'splits this week\'s spend by category', result: 'castings are 41% of this week\'s overrun' } }
  ];

  // ---------- Build the graph ----------
  function build() {
    const nodes = [], edges = [], byId = {};
    const add = n => { nodes.push(n); byId[n.id] = n; return n; };
    for (const [id, label] of groups) add({ id, label, kind: 'group', layer: 3, acl: OPEN });
    for (const [id, label, members] of nested) add({ id, label, kind: 'nest', layer: 3, acl: OPEN, members: members.slice() });
    for (const [id, label] of agents) add({ id, label, kind: 'agent', layer: 3, acl: OPEN });
    for (const [id, label, sys, x0, z0, acl] of sources) {
      const [x, z] = T(x0, z0);
      add({ id, label, sub: sysLabel(sys), sys, kind: 'source', layer: 0, x, z, acl: acl ? [R('dataset reader', ...acl)] : OPEN });
    }
    for (const [id, label, sub, x0, z0, acl] of entities) {
      const [x, z] = T(x0, z0);
      add({ id, label, sub, kind: 'entity', layer: 1, x, z, acl: acl ? [R('dataset reader', ...acl)] : OPEN });
    }
    for (const [id, label, sub, parents, acl] of serving) {
      const ps = parents.map(p => byId[p]);
      add({ id, label, sub, kind: 'serving', layer: 1, lift: 16, x: avg(ps, 'x'), z: avg(ps, 'z') + 4, acl: acl ? [R('dataset reader', ...acl)] : OPEN });
      for (const p of parents) edges.push({ a: p, b: id, type: 'derives' });
    }
    for (const [id, label, sys, x, z, acl, n, tags, owner] of docs) {
      add({ id, label, sub: sysLabel(sys), sys, kind: 'doc', layer: 0, x, z, acl0: acl, tags, owner, chunks: n });
      add({ id: 'mr_' + id, label, sub: 'Mirror of ' + sysLabel(sys), kind: 'mirror', layer: 1, lift: .6, x, z, doc: id });
      edges.push({ a: id, b: 'mr_' + id, type: 'mirrors' });
      for (let i = 0; i < n; i++) add({ id: 'ck_' + id + '_' + i, label: label + ' · ' + SECTIONS[i], sub: 'Chunk ' + (i + 1) + ' of ' + n,
        kind: 'chunk', layer: 1, lift: 2.2 + i * 1.35, x, z, i, doc: id, mirror: 'mr_' + id, section: SECTIONS[i], tags: chunkTags(tags, i) });
    }
    for (const k of knowledge) {
      add({ id: k.id, label: k.label, sub: SPACE[k.space] + ' space', kind: 'knowledge', layer: 2, space: k.space, supports: k.supports.slice(),
        about: k.about.slice(), claims: k.claims.slice(), opt: k.opt || {}, tags: k.tags.slice() });
      for (const d of k.supports) edges.push({ a: 'mr_' + d, b: k.id, type: 'supports' });
      for (const e of k.about) edges.push({ a: e, b: k.id, type: 'about' });
      edges.push({ a: k.space, b: k.id, type: 'owns' });
    }
    for (const [a, b] of lineage) edges.push({ a, b, type: 'lineage' });
    for (const [gid, list] of Object.entries(uses)) for (const e of list) edges.push({ a: e, b: gid, type: 'uses' });
    for (const [a, b] of triggers) edges.push({ a, b, type: 'triggers' });
    for (const [a, b] of fk) edges.push({ a, b, type: 'fk' });
    for (const [p, , members] of nested) for (const m of members) edges.push({ a: m, b: p, type: 'member' });
    for (const [id, label, sub, role, x, y, z] of tower) add({ id, label, sub, kind: 'tower', role, layer: 'T', x, y, z, acl: OPEN });
    for (const [a, b] of routes) edges.push({ a, b, type: 'route' });
    placeKnowledge(nodes, byId);
    placeTop(nodes, byId);
    for (const n of nodes) if (n.kind !== 'tower') n.y = FLOOR_Y[n.layer] + (n.lift || 0);
    for (const n of nodes) if (n.kind === 'nest') { const ms = n.members.map(m => byId[m]); n.x = avg(ms, 'x'); n.z = avg(ms, 'z'); n.y = FLOOR_Y[3] + 26; }
    const g = { nodes, edges, byId, systems, events: events.slice(), kevents: kevents.slice(), cadence, nested, anchors, arms, sourceText,
      personas: personas.map(p => Object.assign({}, p, { groups: p.groups.slice() })), asks: asks.slice(),
      knowledge: knowledge.map(k => Object.assign({}, k)) };
    g.knowledgeById = {}; for (const k of g.knowledge) g.knowledgeById[k.id] = k;
    return g;
  }
  function avg(list, k) { return list.reduce((s, n) => s + n[k], 0) / list.length; }
  function relax(list, min, box, iters) {
    for (let it = 0; it < (iters || 300); it++) for (const a of list) for (const b of list) {
      if (a === b) continue;
      const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz) || 0.01;
      if (d < min) { const f = (min - d) / 2 / d; a.x += dx * f; a.z += dz * f; b.x -= dx * f; b.z -= dz * f; }
    }
    for (const n of list) { n.x = Math.max(box[0], Math.min(box[1], n.x)); n.z = Math.max(box[2], Math.min(box[3], n.z)); }
  }
  // Knowledge sits between the pages it rests on and the warehouse objects it is about.
  function placeKnowledge(nodes, byId) {
    const ks = nodes.filter(n => n.kind === 'knowledge');
    for (const n of ks) { const ps = n.supports.map(d => byId['mr_' + d]).concat(n.about.map(a => byId[a])); n.x = avg(ps, 'x'); n.z = avg(ps, 'z'); }
    relax(ks, 30, [-135, 150, -110, 110]);
  }
  // Groups and agents sit over what they use and own, spread to fill the top floor.
  function placeTop(nodes, byId) {
    const top = nodes.filter(n => n.kind === 'group' || n.kind === 'agent');
    for (const n of top) {
      const near = uses[n.id].map(id => byId[id]).concat(nodes.filter(k => k.kind === 'knowledge' && k.space === n.id));
      n.x = avg(near, 'x'); n.z = avg(near, 'z');
    }
    const xs = top.map(n => n.x), zs = top.map(n => n.z);
    const nx = (v, lo, hi, a, b) => a + (v - lo) / ((hi - lo) || 1) * (b - a);
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    for (const n of top) { n.x = nx(n.x, x0, x1, -130, 140); n.z = nx(n.z, z0, z1, -95, 95); }
    relax(top, 36, [-140, 150, -105, 105]);
  }

  // ---------- Who can read what ----------
  function groupLabel(id) { const g = groups.find(x => x[0] === id) || nested.find(x => x[0] === id); return g ? g[1] : id === ALL ? 'Everyone' : id; }
  function closure(direct) {
    const s = new Set(direct); let grow = true;
    while (grow) { grow = false; for (const [p, , members] of nested) if (!s.has(p) && members.some(m => s.has(m))) { s.add(p); grow = true; } }
    return s;
  }
  function directGroups(g, viewer) {
    if (!viewer) return null;
    if (viewer.startsWith('g:')) return [viewer.slice(2)];
    const p = g.personas.find(x => x.id === viewer); return p ? p.groups.slice() : [];
  }
  // null means the signed-in admin, who sees everything in this synthetic set.
  function viewerGroups(g, viewer) { const d = directGroups(g, viewer); return d ? closure(d) : null; }
  function viewerLabel(g, viewer) {
    if (!viewer) return 'You';
    if (viewer.startsWith('g:')) return 'A member of only ' + groupLabel(viewer.slice(2));
    return g.personas.find(x => x.id === viewer).name;
  }
  function satisfies(clauses, eff) { return !eff || clauses.every(c => c.any.includes(ALL) || c.any.some(x => eff.has(x))); }
  function docAcl(g, docId, t, where) {
    let acl = g.byId[docId].acl0;
    for (const ev of g.kevents) if (ev.kind === 'acl' && ev.doc === docId && (where === 'source' ? ev.t : ev.syncAt) <= t) acl = ev.to;
    return acl;
  }
  // Read clauses of any node at time t. 'context' uses the read keys the context repo has synced; 'source' asks the source now.
  function nodeClauses(g, n, t, where) {
    if (n.kind === 'doc') return docAcl(g, n.id, t, where);
    if (n.kind === 'mirror' || n.kind === 'chunk') return docAcl(g, n.doc, t, where);
    if (n.kind === 'knowledge') return n.supports.flatMap(d => docAcl(g, d, t, where).map(c => ({ rel: g.byId[d].label + ': ' + c.rel, any: c.any, doc: d })));
    return n.acl;
  }
  function visibleSet(g, viewer, t) {
    if (t == null) t = DAY_END;
    const eff = viewerGroups(g, viewer), kst = knowledgeAt(g, t), vis = new Set();
    for (const n of g.nodes) {
      if (n.kind === 'knowledge' && !kst[n.id].exists) continue;
      if (satisfies(nodeClauses(g, n, t, 'context'), eff)) vis.add(n.id);
    }
    return vis;
  }
  function visibleEdges(g, vis) { return g.edges.filter(e => vis.has(e.a) && vis.has(e.b)); }
  function systemVisible(sys, eff) { return satisfies(sys.acl, eff); }
  // The permission walk, as SpiceDB would explain it: for every clause, the shortest path from the person's own groups.
  function pathTo(g, direct, target) {
    if (direct.includes(target)) return [target];
    const q = direct.map(d => [d]);
    while (q.length) {
      const p = q.shift(), last = p[p.length - 1];
      for (const [pid, , members] of g.nested) if (members.includes(last) && !p.includes(pid)) {
        const np = p.concat(pid); if (pid === target) return np; q.push(np);
      }
    }
    return null;
  }
  function check(g, viewer, id, t, where) {
    where = where || 'context';
    const n = g.byId[id], direct = directGroups(g, viewer) || [];
    const clauses = nodeClauses(g, n, t, where).map(c => {
      if (!viewer) return { rel: c.rel, any: c.any, ok: true, path: [], via: 'admin' };
      if (c.any.includes(ALL)) return { rel: c.rel, any: c.any, ok: true, path: [], via: ALL };
      let best = null;
      for (const gid of c.any) { const p = pathTo(g, direct, gid); if (p && (!best || p.length < best.length)) best = p; }
      return { rel: c.rel, any: c.any, ok: !!best, path: best, via: best ? best[best.length - 1] : null };
    });
    return { viewer, id, t, where, ok: clauses.every(c => c.ok), clauses };
  }
  function pathText(g, viewer, path) { return [viewerLabel(g, viewer)].concat(path.map(groupLabel)).join(' → '); }

  // ---------- Knowledge: proposals move up, the screen can only block, owners certify ----------
  const STAND_H = { none: 24, blocked: 12, candidate: 24, screened: 46, deprecated: 56, standard: 70 };
  function standingKey(k) { return k.standing === 'candidate' && k.screen === 'passed' ? 'screened' : k.standing; }
  function heightOf(k) { return FLOOR_Y[1] + STAND_H[standingKey(k)]; }
  function ownerOf(space) { return 'owner:' + space; }
  function actorLabel(g, by) {
    if (by === 'extractor') return 'The extractor';
    if (by === 'screen') return 'The screen';
    if (by && by.startsWith('owner:')) return 'The ' + SPACE[by.slice(6)] + ' space owner';
    const p = g.personas.find(x => x.id === by); return p ? p.name : by;
  }
  function refusal(k, ev, kn) {
    if (MACHINES.has(ev.by)) return 'the extractor and the screen can propose or block, never certify';
    if (ev.by === k.author) return 'authors never approve their own proposals';
    if (ev.by !== ownerOf(kn.space)) return 'only the ' + SPACE[kn.space] + ' space owner certifies here';
    if (ev.kind === 'approve' && !(k.standing === 'candidate' && k.screen === 'passed')) return 'it has to pass the screen first';
    if (ev.kind === 'reverify' && k.standing !== 'standard') return 'only certified knowledge is re-verified';
    return null;
  }
  function knowledgeAt(g, t, opts) {
    opts = opts || {};
    const rule = opts.refusal || refusal, kev = opts.kevents || g.kevents, st = {};
    for (const kn of g.knowledge) {
      st[kn.id] = kn.init === 'standard' ? { exists: true, standing: 'standard', screen: 'passed', verified: true, verifiedAt: null, author: 'earlier', log: [], refused: [] }
        : kn.init === 'deprecated' ? { exists: true, standing: 'deprecated', screen: 'passed', verified: false, verifiedAt: null, author: 'earlier', log: [], refused: [] }
          : { exists: false, standing: 'none', screen: 'none', verified: false, verifiedAt: null, author: null, log: [], refused: [] };
      st[kn.id].unverifiedSince = null;
    }
    const edits = g.events.filter(e => g.byId[e.origin] && g.byId[e.origin].kind === 'doc')
      .map(e => ({ t: e.t + DOC_SYNC, kind: 'edit', doc: e.origin, src: e.id }));
    const all = kev.filter(e => e.kn).concat(edits).sort((a, b) => a.t - b.t);
    for (const ev of all) {
      if (ev.t > t) break;
      if (ev.kind === 'edit') {
        for (const kn of g.knowledge) if (kn.supports.includes(ev.doc)) {
          const k = st[kn.id];
          if (k.exists && k.standing === 'standard' && k.verified) {
            k.verified = false; k.unverifiedSince = ev.t;
            k.log.push({ t: ev.t, text: g.byId[ev.doc].label + ' changed, so the certificate is unverified' });
          }
        }
        continue;
      }
      const kn = g.knowledgeById[ev.kn], k = st[ev.kn];
      if (ev.kind === 'propose') {
        if (k.exists) continue;
        Object.assign(k, { exists: true, standing: 'candidate', screen: 'pending', author: ev.by });
        k.log.push({ t: ev.t, text: actorLabel(g, ev.by) + ' proposed it' });
      } else if (ev.kind === 'screen') {
        if (!k.exists || k.standing !== 'candidate' || k.screen !== 'pending') continue;
        if (ev.result === 'block') { k.standing = 'blocked'; k.screen = 'blocked'; k.reason = ev.reason; k.log.push({ t: ev.t, text: 'Blocked: ' + ev.reason }); }
        else { k.screen = 'passed'; k.log.push({ t: ev.t, text: 'Passed the screen' }); }
      } else if (ev.kind === 'approve' || ev.kind === 'reverify') {
        if (!k.exists) continue;
        const why = rule(k, ev, kn);
        if (why) { k.refused.push({ t: ev.t, by: ev.by, why }); k.log.push({ t: ev.t, text: actorLabel(g, ev.by) + ' tried to ' + (ev.kind === 'approve' ? 'certify' : 're-verify') + ' it. Refused: ' + why }); continue; }
        Object.assign(k, { standing: 'standard', verified: true, verifiedAt: ev.t, verifiedBy: ev.by, unverifiedSince: null });
        k.log.push({ t: ev.t, text: actorLabel(g, ev.by) + (ev.kind === 'approve' ? ' certified it' : ' re-verified it') });
      } else if (ev.kind === 'deprecate') {
        if (k.exists) { k.standing = 'deprecated'; k.verified = false; k.log.push({ t: ev.t, text: 'Deprecated' }); }
      }
    }
    for (const id in st) st[id].h = heightOf(st[id]);
    return st;
  }

  // ---------- Freshness ----------
  function freshness(sys, t) {
    if (sys.binding === 'batch') return 'AWAITING TRANSFER';
    if (sys.outage && t >= sys.outage[0] && t < sys.reconcileAt) return 'UNAVAILABLE';
    return 'LIVE';
  }

  // ---------- Lag: when does b pick up a change that reached a at time t ----------
  const nextMultiple = (t, m) => Math.floor(t / m) * m + m;
  function lag(g, edge, t, ev) {
    const a = g.byId[edge.a], b = g.byId[edge.b];
    if (edge.type === 'lineage') {
      const sys = g.systems.find(s => s.id === a.sys);
      if (sys.binding === 'batch') return NEXT_DAY + 360 - t;
      let start = t;
      if (sys.outage && t >= sys.outage[0] && t < sys.reconcileAt) start = sys.reconcileAt;
      if (sys.id === 'erp') return nextMultiple(start, 60) + 6 - t;
      if (sys.kind === 'docs') return start + DOC_SYNC - t;
      return nextMultiple(start, 5) + 2 - t;
    }
    if (edge.type === 'mirrors') return DOC_SYNC;                              // page change, re-mirrored and re-embedded
    if (edge.type === 'supports') {                                            // a source page changed under this knowledge
      const k = knowledgeAt(g, t)[b.id];
      return k.exists && k.standing !== 'blocked' ? 0 : null;
    }
    if (edge.type === 'derives') return nextMultiple(t, 60) + 8 - t;
    if (edge.type === 'uses') {
      const c = g.cadence[b.id];
      if (c.every) return nextMultiple(t, c.every) - t || c.every;
      if (c.halfHour) return nextMultiple(t, 30) - t;
      if (c.hourly) return nextMultiple(t, 60) - t;
      if (c.nextDayAt != null) return NEXT_DAY + c.nextDayAt - t;
      if (c.onAsk) return 0;
      if (c.trigger) return Infinity;
    }
    if (edge.type === 'triggers') {
      const c = g.cadence[b.id];
      return (ev.to === c.trigger || ev.type.startsWith(c.trigger)) ? 1 : null;
    }
    if (edge.type === 'about') {
      if (!b.claims.includes(ev.object)) return null;
      if (!knowledgeAt(g, t)[b.id].exists) return null;
      if (b.opt.updatesAt != null) return b.opt.updatesAt > t ? b.opt.updatesAt - t : Infinity;
      return b.opt.lag != null ? b.opt.lag : Infinity;
    }
    return null;
  }
  const PROPAGATES = new Set(['lineage', 'derives', 'uses', 'about', 'triggers', 'mirrors', 'supports']);

  function propagate(g, ev, vis) {
    const out = {};
    if (vis && !vis.has(ev.origin)) return out;
    const adj = {};
    for (const e of g.edges) if (PROPAGATES.has(e.type) && (!vis || (vis.has(e.a) && vis.has(e.b)))) (adj[e.a] = adj[e.a] || []).push(e);
    out[ev.origin] = { t: ev.t, hop: 0, via: null };
    const queue = [ev.origin];
    while (queue.length) {
      queue.sort((x, y) => out[x].t - out[y].t);
      const id = queue.shift();
      for (const e of adj[id] || []) {
        const l = lag(g, e, out[id].t, ev);
        if (l == null) continue;
        const t = out[id].t + l, cur = out[e.b];
        if (!cur || t < cur.t || (t === cur.t && out[id].hop + 1 < cur.hop)) {
          out[e.b] = { t, hop: out[id].hop + 1, via: id, type: e.type };
          if (!queue.includes(e.b)) queue.push(e.b);
        }
      }
    }
    return out;
  }
  function stateAt(g, t, vis) {
    const st = {};
    for (const n of g.nodes) st[n.id] = { last: null, lastEv: null, pending: [] };
    for (const ev of g.events) {
      if (ev.t > t) continue;
      const p = propagate(g, ev, vis);
      for (const [id, r] of Object.entries(p)) {
        if (r.t <= t) { if (st[id].last == null || r.t > st[id].last) { st[id].last = r.t; st[id].lastEv = ev.id; } }
        else st[id].pending.push({ ev: ev.id, at: r.t });
      }
    }
    return st;
  }

  // ---------- Shared context between groups ----------
  function usedBy(g, gid, vis) {
    return g.edges.filter(e => e.type === 'uses' && e.b === gid && (!vis || (vis.has(e.a) && vis.has(e.b)))).map(e => e.a);
  }
  function overlap(g, vis) {
    const gs = g.nodes.filter(n => n.kind === 'group' && (!vis || vis.has(n.id)));
    const m = {};
    for (const a of gs) { m[a.id] = {}; const ua = new Set(usedBy(g, a.id, vis));
      for (const b of gs) m[a.id][b.id] = usedBy(g, b.id, vis).filter(x => ua.has(x)); }
    return { groups: gs.map(n => n.id), m };
  }

  // ---------- Retrieval: filter by read keys first, then score ----------
  function cosine(a, b) { const s = new Set(b); const n = a.filter(x => s.has(x)).length; return n ? n / Math.sqrt(a.length * b.length) : 0; }
  function retrieve(g, viewer, t, tags, opts) {
    opts = opts || {};
    const k = opts.k || 4, perDoc = 2, eff = viewerGroups(g, viewer);
    const chunks = g.nodes.filter(n => n.kind === 'chunk');
    const readable = new Set(chunks.filter(c => satisfies(nodeClauses(g, c, t, 'context'), eff)).map(c => c.id));
    const pool = opts.filterAfter ? chunks : chunks.filter(c => readable.has(c.id));
    const scored = pool.map(c => ({ id: c.id, doc: c.doc, score: cosine(c.tags, tags) }))
      .sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1));
    const top = [], per = {};
    for (const s of scored) {
      if (top.length >= k || s.score <= 0) break;
      if ((per[s.doc] || 0) >= perDoc) continue;
      per[s.doc] = (per[s.doc] || 0) + 1; top.push(s);
    }
    const kept = opts.filterAfter ? top.filter(s => readable.has(s.id)) : top;
    return { top: kept, scoredIds: pool.map(c => c.id), readable: readable.size, total: chunks.length };
  }

  // ---------- Load: may a fact enter Claude's prompt as instructions? ----------
  // Paul's promotion model (Nov 19): a version loads as instructions only when it is the standard in a space the
  // caller belongs to and the screen passed. Everything else the caller can see comes back as quoted, labelled data.
  // This prototype also asks that a certified fact be verified and up to date before it loads as instructions.
  // Class ceilings are not modelled here.
  function loadDecision(g, viewer, f) {
    const spaces = closure(viewerGroups(g, viewer)), sp = SPACE[f.space] + ' space';
    if (f.standing !== 'standard') return { load: 'quoted_data', why: 'not certified yet' };
    if (f.screen !== 'passed') return { load: 'quoted_data', why: 'the screen has not passed it' };
    if (!spaces.has(f.space)) return { load: 'quoted_data', why: 'certified in the ' + sp + ', which is not one of the caller\'s' };
    if (!f.verified) return { load: 'quoted_data', why: 'unverified since a page under it changed' };
    if (f.stale) return { load: 'quoted_data', why: 'its claim is out of date' };
    return { load: 'instructions', why: 'the standard in the caller\'s own ' + sp };
  }

  // ---------- One question, end to end: Claude, Bifrost, Context MCP, SpiceDB, the repo, then the sources ----------
  function askView(g, id, opts) {
    opts = opts || {};
    const a = g.asks.find(x => x.id === id), p = g.personas.find(x => x.id === a.persona);
    const viewer = p.id, t = a.t, name = p.name;
    const vis = visibleSet(g, viewer, t), kst = knowledgeAt(g, t), st = stateAt(g, t, vis);
    const rv = (opts.retrieve || retrieve)(g, viewer, t, a.tags, opts);
    const docsAll = g.nodes.filter(n => n.kind === 'doc');
    const docsVis = docsAll.filter(n => vis.has(n.id));
    const own = p.groups[0], walk = closure(p.groups);
    const walkPath = [own].concat([...walk].filter(x => x !== own));
    const facts = g.nodes.filter(n => n.kind === 'knowledge' && vis.has(n.id))
      .map(n => ({ n, k: kst[n.id], score: cosine(n.tags, a.tags) }))
      .filter(f => f.score >= 0.2 && (f.k.standing === 'standard' || (f.k.standing === 'candidate' && f.k.screen === 'passed')))
      .sort((x, y) => y.score - x.score).slice(0, 3)
      .map(f => {
        const pend = st[f.n.id].pending.filter(x => x.at > t);
        const stale = f.k.standing === 'standard' && pend.length > 0;
        let note;
        if (f.k.standing === 'candidate') note = 'Candidate. Passed the screen, waiting on the ' + SPACE[f.n.space] + ' space owner to certify it.';
        else if (!f.k.verified) note = 'Certified, but unverified since ' + clock(f.k.unverifiedSince) + ': a page it rests on changed.';
        else if (stale) note = 'Certified, but its claim is out of date since ' + clock(Math.min(...pend.map(x => g.events.find(e => e.id === x.ev).t))) + '.';
        else note = 'Certified.';
        const fact = { id: f.n.id, label: f.n.label, space: f.n.space, standing: f.k.standing, screen: f.k.screen, verified: f.k.verified, stale, note };
        const ld = (opts.load || loadDecision)(g, viewer, fact);
        return Object.assign(fact, { load: ld.load, loadWhy: ld.why });
      });
    const pointers = rv.top.map(c => { const ch = g.byId[c.id], d = g.byId[ch.doc];
      return { chunk: c.id, doc: d.id, title: d.label, system: d.sub, section: ch.section, score: Math.round(c.score * 100) / 100 }; });
    const payload = { pointers, facts: facts.map(f => ({ id: f.id, fact: f.label, space: SPACE[f.space], standing: f.standing, verified: f.verified,
      load: f.load, load_reason: f.loadWhy, note: f.note })) };
    const nInstr = facts.filter(f => f.load === 'instructions').length;
    const readDocs = [];
    for (const ptr of pointers) if (ptr.score >= 0.4 && !readDocs.includes(ptr.doc) && readDocs.length < 3) readDocs.push(ptr.doc);
    const reads = readDocs.map(did => {
      const d = g.byId[did], src = check(g, viewer, did, t, 'source'), ctx = check(g, viewer, did, t, 'context');
      const r = { doc: did, title: d.label, system: d.sub, mcp: MCP_OF[d.sys], ok: src.ok, owner: d.owner, check: src };
      if (src.ok) { const c = src.clauses[0]; r.detail = 'Allowed: ' + c.rel + (c.via === ALL ? ', open to everyone' : ' via ' + pathText(g, viewer, c.path)) + '.'; r.chars = g.sourceText[did].length; }
      else {
        const acl = g.kevents.find(e => e.kind === 'acl' && e.doc === did && e.t <= t);
        r.detail = '403 from ' + d.sub + '.' + (ctx.ok && acl ? ' Sharing changed at the source at ' + clock(acl.t) + ', and the map catches up at ' + clock(acl.syncAt) + '.' : '') + ' Ask the ' + d.owner + '.';
      }
      return r;
    });
    const bqNode = g.byId[a.bq.node], bqOk = check(g, viewer, a.bq.node, t, 'source').ok;
    const hiddenChunks = rv.total - rv.readable;
    const steps = [
      { kind: 'route', hops: ['claude', 'bifrost'], title: name + '\'s question goes to Bifrost with ' + name + '\'s own token',
        detail: 'Claude holds no standing access. Every read below runs as ' + name + '.' },
      { kind: 'route', hops: ['bifrost', 'ctxmcp'], title: 'Bifrost calls resolve_context on the Context MCP', detail: 'One gateway carries the token to every MCP server.' },
      { kind: 'authz', hops: ['ctxmcp', 'spicedb'], groups: walkPath, title: 'SpiceDB checks: is ' + name + ' in the group?',
        detail: pathText(g, viewer, walkPath) + '. ' + docsVis.length + ' of ' + docsAll.length + ' sources are readable right now.' },
      { kind: 'retrieve', hops: ['ctxmcp', 'repo'], chunks: pointers.map(x => x.chunk), title: 'Vector search runs only inside ' + name + '\'s read keys',
        detail: 'Scored ' + rv.readable + ' chunks. The other ' + hiddenChunks + ' were never scored. Top hits: ' + pointers.map(x => x.title + ' § ' + x.section).join('; ') + '.' },
      { kind: 'facts', hops: ['ctxmcp', 'kfloor'], knowledge: facts.map(f => f.id), loads: facts.map(f => f.load), title: 'Knowledge that matches, with its standing and how it loads',
        detail: facts.length ? facts.map(f => '"' + f.label + '": ' + f.note + (f.load === 'instructions' ? ' Loads as instructions: the standard in ' + name + '\'s own ' + SPACE[f.space] + ' space.'
          : ' Comes back as quoted data: ' + f.loadWhy.replace('the caller\'s', name + '\'s') + '.')).join(' ') : 'No knowledge matched.' },
      { kind: 'return', hops: ['ctxmcp', 'bifrost', 'claude'], title: 'Pointers and facts come back. No page text.',
        detail: pointers.length + ' pointers and ' + facts.length + (facts.length === 1 ? ' fact' : ' facts') + (facts.length ? ' (' + (!nInstr ? (facts.length === 1 ? 'as quoted data' : 'all as quoted data')
          : nInstr === facts.length ? (facts.length === 1 ? 'as instructions' : 'all as instructions') : nInstr + ' as instructions, ' + (facts.length - nInstr) + ' as quoted data') + ')' : '') +
          '. Claude now reads the pages it needs from the sources, as ' + name + '.' }
    ];
    for (const r of reads) steps.push({ kind: 'read', ok: r.ok, hops: ['claude', 'bifrost', r.mcp, r.doc], doc: r.doc,
      title: r.system + ' MCP reads ' + r.title + (r.ok ? '' : ': denied'), detail: r.detail });
    steps.push({ kind: 'query', ok: bqOk, hops: ['claude', 'bifrost', 'mcp_bq', a.bq.node], title: 'BigQuery MCP ' + a.bq.ask + ' in ' + bqNode.label,
      detail: bqOk ? 'Runs as ' + name + ': ' + a.bq.result + ' (made up).' : 'Denied.' });
    const okReads = reads.filter(r => r.ok), bad = reads.filter(r => !r.ok);
    const parts = [];
    if (okReads.length) parts.push('Claude answers from ' + okReads.map(r => r.title).join(' and ') + '.');
    for (const f of facts) {
      if (f.standing === 'candidate') parts.push('"' + f.label + '" is only a candidate, so Claude says it is not certified yet.');
      else if (!f.verified) parts.push('"' + f.label + '" is certified but unverified, so Claude quotes the page itself.');
      else if (f.stale) parts.push('"' + f.label + '" is certified, but its claim is out of date, so Claude checks the warehouse.');
      else if (f.load === 'instructions') parts.push('"' + f.label + '" is the standard in ' + name + '\'s own ' + SPACE[f.space] + ' space, so it loads as instructions.');
      else parts.push('"' + f.label + '" is certified in the ' + SPACE[f.space] + ' space, so Claude treats it as quoted data, not instructions.');
    }
    for (const r of bad) parts.push(r.title + ' is closed to ' + name + ' at the source, so Claude names the ' + r.owner + ' to ask.');
    if (bqOk) parts.push('From the warehouse: ' + a.bq.result + ' (made up).');
    steps.push({ kind: 'answer', hops: ['claude'], title: 'Claude answers ' + name, detail: parts.join(' ') });
    return { ask: a, persona: p, viewer, t, steps, payload, reads, facts, pointers, counts: { readable: rv.readable, total: rv.total, docs: docsVis.length, docsTotal: docsAll.length }, scoredIds: rv.scoredIds };
  }

  // ---------- View model: the only thing the page renders from ----------
  // In production this is computed server-side as the viewer, so hidden things never reach the browser.
  function viewModel(g, viewer, t, opts) {
    opts = opts || {};
    const vis = (opts.visibleSet || visibleSet)(g, viewer, t);
    const eff = viewerGroups(g, viewer);
    const kst = knowledgeAt(g, t);
    const st = stateAt(g, t, vis);
    const nodes = g.nodes.filter(n => vis.has(n.id)).map(n => {
      const s = st[n.id], pend = s.pending.filter(p => p.at > t);
      const o = { id: n.id, label: n.label, sub: n.sub || '', kind: n.kind, layer: n.layer, x: n.x, y: n.y, z: n.z,
        last: s.last, lastEv: s.lastEv,
        pendingSince: pend.length ? Math.min(...pend.map(p => g.events.find(e => e.id === p.ev).t)) : null,
        pendingUntil: pend.length ? Math.max(...pend.map(p => p.at)) : null };
      if (n.kind === 'source') { o.sys = n.sys; o.fresh = freshness(g.systems.find(x => x.id === n.sys), t); }
      if (n.kind === 'doc') { o.sys = n.sys; o.owner = n.owner; o.chunks = n.chunks; }
      if (n.kind === 'mirror') o.doc = n.doc;
      if (n.kind === 'chunk') { o.doc = n.doc; o.i = n.i; o.section = n.section; }
      if (n.kind === 'tower') o.role = n.role;
      if (n.kind === 'nest') o.members = n.members.slice();
      if (n.kind === 'group' || n.kind === 'agent') o.cadence = g.cadence[n.id].note;
      if (n.kind === 'knowledge') {
        const k = kst[n.id];
        Object.assign(o, { y: k.h, space: n.space, standing: k.standing, screen: k.screen, verified: k.verified,
          verifiedAt: k.verifiedAt, unverifiedSince: k.unverifiedSince, reason: k.reason || null, log: k.log.slice(), supports: n.supports.slice() });
      }
      return o;
    });
    const edges = visibleEdges(g, vis).map(e => ({ a: e.a, b: e.b, type: e.type }));
    const systems = g.systems.filter(s => systemVisible(s, eff)).map(s => ({ id: s.id, label: s.label, kind: s.kind, binding: s.binding, box: s.box, fresh: freshness(s, t),
      objects: g.nodes.filter(n => n.sys === s.id && vis.has(n.id)).map(n => n.id) }));
    const evs = g.events.filter(e => vis.has(e.origin) && (!e.from || vis.has(e.from))).map(e => ({ id: e.id, t: e.t, title: e.title, type: e.type,
      origin: e.origin, from: e.from || null, object: e.object, doc: g.byId[e.origin].kind === 'doc' }));
    const kevs = g.kevents.filter(e => e.kn ? satisfies(nodeClauses(g, g.byId[e.kn], t, 'context'), eff) : satisfies(docAcl(g, e.doc, t, 'context'), eff))
      .map(e => ({ id: e.id, t: e.t, kind: e.kind, kn: e.kn || null, doc: e.doc || null, title: e.title, syncAt: e.syncAt || null }));
    const ov = overlap(g, vis);
    const lab = id => g.byId[id].label;
    const overlapOut = { groups: ov.groups.map(id => ({ id, label: lab(id) })), cells: ov.groups.map(a => ov.groups.map(b => ov.m[a][b].map(lab))) };
    let impact = null;
    const ev = evs.find(e => e.id === opts.eventId);
    if (ev) {
      const full = g.events.find(e => e.id === ev.id);
      const p = propagate(g, full, vis);
      const rows = Object.entries(p).filter(([id]) => id !== full.origin).map(([id, r]) => ({ id, label: lab(id), kind: g.byId[id].kind,
        hop: r.hop, via: r.via, t: r.t, wait: waitText(g, id, full, r) })).sort((a, b) => a.t - b.t || a.hop - b.hop);
      const within = rows.filter(r => r.t - full.t <= 60).length;
      const slow = rows.filter(r => (r.kind === 'group' || r.kind === 'knowledge') && r.t >= NEXT_DAY);
      let summary = full.title + ' at ' + clock(full.t) + '. ' + within + ' of ' + rows.length + ' dependents had it within an hour.';
      if (slow.length) summary += ' Still on the old state: ' + slow.map(r => r.label).join(', ') + '.';
      impact = { event: ev, origin: full.origin, from: full.from || null, rows, summary };
    }
    return { viewer: viewer || null, t, nodes, edges, systems, events: evs, kevents: kevs, overlap: overlapOut, impact };
  }

  // ---------- Formatting ----------
  function clock(t) {
    if (t === Infinity) return 'not yet';
    if (t == null) return 'earlier';
    const day = t >= NEXT_DAY ? ' tomorrow' : ''; const m = ((t % NEXT_DAY) + NEXT_DAY) % NEXT_DAY;
    return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(Math.round(m % 60)).padStart(2, '0') + day;
  }
  function waitText(g, id, ev, r) {
    const n = g.byId[id];
    if (r.t === Infinity) {
      if (n.kind === 'knowledge') return 'claim stays out of date until its owner re-verifies';
      if (g.cadence[id] && g.cadence[id].trigger) return 'waits for its own trigger (' + g.cadence[id].trigger + ')';
      return 'on its next question';
    }
    const d = r.t - ev.t;
    if (r.t >= NEXT_DAY) return clock(r.t);
    let s = d < 1 ? 'at once' : '+' + (d < 60 ? Math.round(d) + ' min' : (d / 60).toFixed(1).replace('.0', '') + ' h');
    if (r.type === 'supports') s += ', certificate unverified';
    if (r.type === 'mirrors') s += ', re-embedded';
    return s;
  }

  const HM = { build, viewModel, visibleSet, visibleEdges, viewerGroups, viewerLabel, directGroups, closure, satisfies, nodeClauses, docAcl,
    check, pathTo, pathText, groupLabel, knowledgeAt, loadDecision, refusal, heightOf, standingKey, STAND_H, retrieve, cosine, askView,
    systemVisible, freshness, lag, propagate, stateAt, overlap, usedBy, clock, waitText,
    PROPAGATES, ALL, DAY_START, DAY_END, NEXT_DAY, FLOOR_Y, DOC_SYNC, SPACE };
  if (typeof module !== 'undefined' && module.exports) module.exports = HM; else root.HM = HM;
})(typeof window !== 'undefined' ? window : globalThis);
