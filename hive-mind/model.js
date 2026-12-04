/* Hive mind model v2: synthetic data plus the pure logic the page and the checks share.
   Every record, group and person here is made up. Times are minutes since 00:00 on one synthetic day.
   Runs in the browser (window.HM) and in Node (module.exports).
   v2 adds: the context repo (mirrors and pgvector chunks), knowledge nodes, the permission check (is this
   person in the group), and the request path from Claude through Bifrost to the Context MCP, other MCPs
   and the sources. Knowledge follows the shared knowledge ladder (proposal of Dec 4): five rungs, standing
   per space, derived verification and a derived load decision per caller. */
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
  // ceiling: the export class each may see (general < cui < itar), synced from the authority in production.
  const personas = [
    { id: 'riley', name: 'Riley', role: 'Quality engineer', groups: ['qe'], ceiling: 'itar' },
    { id: 'sam', name: 'Sam', role: 'Supply planner', groups: ['sc'], ceiling: 'cui' },
    { id: 'jordan', name: 'Jordan', role: 'Finance analyst', groups: ['fin'], ceiling: 'general' }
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

  // ---------- Knowledge: items, versions and the shared knowledge ladder (proposal, Dec 4) ----------
  // Each knowledge node is one immutable version of an item. Its standing is held per space, in a position.
  // basis: the pages it rests on; an edit to one raises a doubt. corroborating: pages that back it up; an edit
  // only tombstones the link. about: warehouse objects it describes. claims: records or definitions whose change
  // raises an entity_changed doubt. kind: fact or answer (they describe), procedure, skill or workflow (normative).
  // ownedBy: the named team of an owned_by fact, whose owner must confirm it. cls: export class of the version.
  // init: approved before the day starts (at, by), or retired earlier.
  const DAYS = n => n * NEXT_DAY;
  const knowledge = [
    { id: 'kn_hip', item: 'hip-disposition', version: 'v1', kind: 'procedure', label: 'Liner porosity: HIP before X-ray', space: 'qe', cls: 'cui',
      basis: ['c_dispo'], corroborating: ['j_qe212'], about: ['e_ncr', 'e_pfam'], claims: [], tags: ['porosity', 'liner', 'hip', 'xray', 'disposition'], init: null },
    { id: 'kn_owner', item: 'supq-mart-owner', version: 'v1', kind: 'fact', ownedBy: 'dp', label: 'Supplier quality mart is owned by Data platform', space: 'dp', cls: 'general',
      basis: ['g_dbt'], corroborating: [], about: ['s_supq'], claims: [], tags: ['supplier', 'owner', 'mart', 'quality'],
      init: { standing: 'standard', at: 780 - DAYS(90), by: 'robin', confirmedBy: 'noor', proposer: 'extractor' } },
    { id: 'kn_castct', item: 's14-extra-ct', version: 'v1', kind: 'procedure', label: 'Cast liners from supplier S-14 get an extra CT scan', space: 'sc', cls: 'cui',
      basis: ['s_audit'], corroborating: ['j_sup140'], about: ['e_sup', 'e_ncr'], claims: ['NCR-0422'], opt: { lag: 3 }, tags: ['casting', 'supplier', 'ct', 'porosity', 'late'], init: null },
    { id: 'kn_svc', item: 'stand-b-access', version: 'v1', kind: 'answer', label: 'Stand B database access note', space: 'prop', cls: 'cui',
      basis: ['j_prop88'], corroborating: [], about: ['e_test'], claims: [], tags: ['stand', 'database', 'access'], init: null },
    { id: 'kn_hotfire', item: 'hotfire-go-owner', version: 'v2', kind: 'fact', ownedBy: 'prop', label: 'Hot-fire go/no-go is owned by Propulsion test', space: 'prop', cls: 'itar',
      basis: ['c_hotfire'], corroborating: [], about: ['e_test', 'e_eng'], claims: ['TR-0088'], tags: ['hotfire', 'stand', 'owner', 'go'],
      init: { standing: 'standard', at: 540 - DAYS(30), by: 'taylor', confirmedBy: 'rowan', proposer: 'extractor' } },
    { id: 'kn_ncrstat', item: 'ncr-0417-status', version: 'v1', kind: 'fact', label: 'NCR-0417 status', space: 'mrb', cls: 'cui',
      basis: ['c_minutes'], corroborating: [], about: ['e_ncr', 'e_mrb'], claims: ['NCR-0417', 'NCR-0422'], tags: ['ncr', 'status', 'mrb', 'disposition'],
      init: { standing: 'standard', at: 600 - DAYS(10), by: 'avery', proposer: 'extractor' } },
    { id: 'kn_spend', item: 'casting-overrun-spend', version: 'v1', kind: 'fact', label: 'Casting overruns drive program spend', space: 'fin', cls: 'general',
      basis: ['s_cost'], corroborating: ['j_sup140'], about: ['s_spend', 'e_po'], claims: [], tags: ['spend', 'cost', 'casting', 'program'],
      init: { standing: 'standard', at: 600 - DAYS(20), by: 'harper', proposer: 'jordan' } },
    { id: 'kn_conf', item: 'conformed-supplier-key', version: 'v1', kind: 'procedure', label: 'Supplier key: use the conformed dim_supplier', space: 'dp', cls: 'general',
      basis: ['c_conf'], corroborating: ['g_dbt'], about: ['e_sup'], claims: ['dim_supplier'], tags: ['supplier', 'key', 'dimension', 'conformed'],
      init: { standing: 'standard', at: 600 - DAYS(45), by: 'robin', proposer: 'extractor' } },
    { id: 'kn_ms', item: 'stage2-target', version: 'v1', kind: 'fact', label: 'Stage 2 qualification target (superseded)', space: 'pm', cls: 'general',
      basis: ['j_ms'], corroborating: [], about: ['e_ms', 'e_stage'], claims: [], tags: ['milestone', 'stage', 'qualification'], init: { standing: 'deprecated' } },
    { id: 'kn_abort', item: 'hotfire-abort-holds', version: 'v1', kind: 'procedure', label: 'Hot-fire abort hold points', space: 'eng', cls: 'itar',
      basis: ['c_hotfire'], corroborating: [], about: ['e_test', 'e_eng'], claims: [], tags: ['hotfire', 'abort', 'stand', 'test', 'hold'], init: null }
  ];
  const SPACE = { qe: 'Quality', mrb: 'MRB', prop: 'Propulsion test', sc: 'Supply chain', fin: 'Finance', pm: 'Program', dp: 'Data platform', eng: 'Engineering' };
  // Spaces: tier (team needs one approver, domain and company two), class ceiling, whether screened candidates are
  // served as quoted data, whether its standards are required (they then beat nearer spaces), and who approves.
  const SPACES = {
    qe: { tier: 'team', ceiling: 'itar', serve: true, required: false, approvers: ['quinn', 'morgan'] },
    mrb: { tier: 'team', ceiling: 'itar', serve: true, required: false, approvers: ['avery'] },
    prop: { tier: 'team', ceiling: 'itar', serve: true, required: false, approvers: ['taylor'] },
    sc: { tier: 'team', ceiling: 'cui', serve: true, required: false, approvers: ['sam', 'lee'] },
    fin: { tier: 'team', ceiling: 'general', serve: true, required: false, approvers: ['harper'] },
    pm: { tier: 'team', ceiling: 'cui', serve: true, required: false, approvers: ['kim'] },
    dp: { tier: 'team', ceiling: 'cui', serve: true, required: false, approvers: ['robin'] },
    eng: { tier: 'domain', ceiling: 'itar', serve: true, required: false, approvers: ['taylor', 'blake', 'quinn'] }
  };
  // Named teams for owned_by facts, and their owners.
  const TEAMS = { dp: ['noor'], prop: ['rowan'] };
  // People who propose, approve or edit but are not view-as choices. All made up.
  const actors = [
    { id: 'quinn', name: 'Quinn', role: 'Quality approver', groups: ['qe'], ceiling: 'itar' },
    { id: 'morgan', name: 'Morgan', role: 'Quality approver, edits the Disposition guide', groups: ['qe'], ceiling: 'itar' },
    { id: 'avery', name: 'Avery', role: 'MRB approver', groups: ['mrb'], ceiling: 'itar' },
    { id: 'taylor', name: 'Taylor', role: 'Propulsion test approver', groups: ['prop'], ceiling: 'itar' },
    { id: 'blake', name: 'Blake', role: 'Engineering approver', groups: ['avx'], ceiling: 'itar' },
    { id: 'drew', name: 'Drew', role: 'Propulsion test engineer', groups: ['prop'], ceiling: 'itar' },
    { id: 'rowan', name: 'Rowan', role: 'Propulsion test team owner', groups: ['prop'], ceiling: 'itar' },
    { id: 'lee', name: 'Lee', role: 'Supply chain approver', groups: ['sc'], ceiling: 'cui' },
    { id: 'harper', name: 'Harper', role: 'Finance approver', groups: ['fin'], ceiling: 'general' },
    { id: 'kim', name: 'Kim', role: 'Program approver', groups: ['pm'], ceiling: 'cui' },
    { id: 'robin', name: 'Robin', role: 'Data platform approver', groups: ['dp'], ceiling: 'cui' },
    { id: 'noor', name: 'Noor', role: 'Data platform team owner', groups: ['dp'], ceiling: 'cui' },
    { id: 'casey', name: 'Casey', role: 'Cyber', groups: ['dp'], ceiling: 'itar', cyber: true }
  ];
  // Who wrote each page, for the rule that the sole author of every live source never approves.
  const DOC_AUTHOR = { c_dispo: 'morgan', c_minutes: 'avery', c_conf: 'robin', c_hotfire: 'drew', j_qe212: 'riley', j_sup140: 'sam',
    j_prop88: 'drew', j_ms: 'kim', g_dbt: 'robin', g_agents: 'robin', s_audit: 'lee', s_cost: 'harper', s_onb: 'quinn' };
  const MACHINES = new Set(['extractor', 'screen', 'freshness']);
  const CLASSES = ['general', 'cui', 'itar'], TIERS = ['team', 'domain', 'company'];

  // ===================== THE SWITCH: ladder open question 1, Paul's call =====================
  // false (set now): facts and answers never load as instructions. A verified fact in your own space comes back as
  //   quoted data, reason "descriptive kind". Only verified procedures, skills and workflows instruct. The ladder's draft rule.
  // true: a verified fact or answer that is the standard in your own space loads as instructions, as in the Nov 19 model.
  const FACTS_MAY_INSTRUCT = false;
  // ===========================================================================================
  // The ladder's policy table. Numbers are the ladder's placeholders (its open question 3).
  function makePolicy(factsMayInstruct) {
    const p = (mayInstruct) => ({ mayInstruct, reverifyDays: 180, ownedByDays: 90, lapseDays: 30 });
    return { fact: p(factsMayInstruct), answer: p(factsMayInstruct), procedure: p(true), skill: p(true), workflow: p(true) };
  }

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
  // editor: who changed a page. It matters because the person whose edit raised a doubt can't clear it.
  const events = [
    { id: 'ev1', t: 485, type: 'mes.ncr.status_changed.v1', origin: 'm_ncr', object: 'NCR-0417', to: 'OPEN', title: 'NCR-0417 opened' },
    { id: 'ev2', t: 552, type: 'mes.ncr.status_changed.v1', origin: 'm_ncr', object: 'NCR-0417', to: 'MRB_REVIEW', title: 'NCR-0417 moved to MRB review' },
    { id: 'ev3', t: 630, type: 'test.run.completed.v1', origin: 't_run', object: 'TR-0088', to: 'COMPLETED', title: 'Test run TR-0088 completed' },
    { id: 'ev4', t: 680, type: 'erp.po.receipt_changed.v1', origin: 'r_po', object: 'PO-5521', to: 'PARTIAL', title: 'PO-5521 partly received (during the ERP outage)' },
    { id: 'ev5', t: 820, type: 'mes.ncr.status_changed.v1', origin: 'm_ncr', object: 'NCR-0417', to: 'DISPOSITIONED', title: 'NCR-0417 dispositioned: rework' },
    { id: 'ev6', t: 860, type: 'platform.entity_definition_changed.v1', origin: 'e_sup', from: 'g_dbt', object: 'dim_supplier', to: 'v7', title: 'Supplier definition changed (dbt merge)' },
    { id: 'ev9', t: 890, type: 'confluence.page_updated.v1', origin: 'c_dispo', object: 'Disposition guide', to: 'v12', editor: 'morgan', title: 'Morgan edits the Disposition guide (porosity limits)' },
    { id: 'ev7', t: 905, type: 'mes.ncr.status_changed.v1', origin: 'm_ncr', object: 'NCR-0422', to: 'OPEN', title: 'NCR-0422 opened (casting porosity)' },
    { id: 'ev10', t: 940, type: 'jira.issue_updated.v1', origin: 'j_sup140', object: 'SUP-140', to: 'new ship date', editor: 'sam', title: 'SUP-140 late castings updated (new ship date)' },
    { id: 'ev8', t: 990, type: 'mes.work_order.moved.v1', origin: 'm_wo', object: 'WO-3310', to: 'STATION_4', title: 'WO-3310 moved to station 4' }
  ];
  // Knowledge and access changes. Every rule is enforced in knowledgeAt, the way the ladder's functions enforce it,
  // not trusted from this list: refused steps stay in the list and show as refused.
  const kevents = [
    { id: 'k1', t: 605, kind: 'propose', kn: 'kn_hip', by: 'extractor', title: 'The extractor proposes "Liner porosity: HIP before X-ray"' },
    { id: 'k2', t: 618, kind: 'screen', kn: 'kn_hip', by: 'screen', result: 'pass', title: 'The screen passes it: sources readable, nothing secret' },
    { id: 'k2b', t: 620, kind: 'approve', kn: 'kn_hip', by: 'extractor', title: 'The extractor tries to approve it and is refused' },
    { id: 'ka1', t: 640, kind: 'propose', kn: 'kn_abort', by: 'drew', title: 'Drew proposes "Hot-fire abort hold points" in the Engineering space' },
    { id: 'ka2', t: 652, kind: 'screen', kn: 'kn_abort', by: 'screen', result: 'pass', title: 'The screen passes it' },
    { id: 'k12', t: 682, kind: 'reverify', kn: 'kn_hotfire', by: 'taylor', title: 'Taylor re-verifies "Hot-fire go/no-go is owned by Propulsion test" after TR-0088' },
    { id: 'k3', t: 700, kind: 'approve', kn: 'kn_hip', by: 'quinn', title: 'Quinn, a Quality approver, approves it. A team space needs one approver' },
    { id: 'ka3', t: 720, kind: 'approve', kn: 'kn_abort', by: 'taylor', title: 'Taylor approves it. A domain space needs a second approver and Cyber' },
    { id: 'ka4', t: 745, kind: 'approve', kn: 'kn_abort', by: 'blake', title: 'Blake approves it. Still waiting on Cyber' },
    { id: 'k4', t: 750, kind: 'propose', kn: 'kn_svc', by: 'extractor', title: 'The extractor proposes a stand B database access note' },
    { id: 'k5', t: 752, kind: 'screen', kn: 'kn_svc', by: 'screen', result: 'block', reason: 'it looked like a credential, so it is never stored', title: 'The screen blocks it: it looked like a credential' },
    { id: 'k6', t: 760, kind: 'propose', kn: 'kn_castct', by: 'sam', title: 'Sam proposes "Cast liners from supplier S-14 get an extra CT scan"' },
    { id: 'k7', t: 772, kind: 'screen', kn: 'kn_castct', by: 'screen', result: 'pass', title: 'The screen passes it' },
    { id: 'k8', t: 800, kind: 'approve', kn: 'kn_castct', by: 'sam', title: 'Sam tries to approve it and is refused' },
    { id: 'ka5', t: 815, kind: 'approve', kn: 'kn_abort', by: 'casey', role: 'cyber', title: 'Casey gives the Cyber approval, so it becomes the Engineering standard' },
    { id: 'k9', t: 890, kind: 'acl', doc: 's_audit', to: [R('site member', 'sc')], syncAt: 905, title: 'Casting supplier audit: SharePoint sharing narrowed to Supply chain' },
    { id: 'k11', t: 930, kind: 'reverify', kn: 'kn_ncrstat', by: 'avery', title: 'Avery, the MRB approver, re-verifies "NCR-0417 status" against the records' },
    { id: 'k13', t: 950, kind: 'reverify', kn: 'kn_hip', by: 'morgan', title: 'Morgan tries to re-verify it and is refused: Morgan made the edit' },
    { id: 'k10', t: 970, kind: 'reverify', kn: 'kn_hip', by: 'quinn', title: 'Quinn re-verifies it against the new guide' }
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
  function build(opts) {
    opts = opts || {};
    const ks = typeof opts.knowledge === 'function' ? opts.knowledge(knowledge.map(k => Object.assign({}, k))) : knowledge;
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
    for (const k of ks) {
      const supports = k.basis.concat(k.corroborating);
      add({ id: k.id, label: k.label, sub: SPACE[k.space] + ' space · ' + k.kind, kind: 'knowledge', layer: 2, space: k.space, item: k.item, version: k.version,
        kkind: k.kind, cls: k.cls, ownedBy: k.ownedBy || null, basis: k.basis.slice(), corroborating: k.corroborating.slice(), supports,
        about: k.about.slice(), claims: k.claims.slice(), opt: k.opt || {}, tags: k.tags.slice() });
      for (const d of supports) edges.push({ a: 'mr_' + d, b: k.id, type: 'supports', role: k.basis.includes(d) ? 'basis' : 'corroborating' });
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
      knowledge: ks.map(k => Object.assign({}, k)), spaces: JSON.parse(JSON.stringify(SPACES)), teams: JSON.parse(JSON.stringify(TEAMS)),
      actors: actors.map(p => Object.assign({}, p, { groups: p.groups.slice() })), docAuthor: Object.assign({}, DOC_AUTHOR),
      policy: makePolicy(opts.factsMayInstruct != null ? !!opts.factsMayInstruct : FACTS_MAY_INSTRUCT) };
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
    if (n.kind === 'knowledge') {                                                // every rule of every live source
      const k = knowledgeAt(g, t)[n.id], docs = k && k.exists ? k.live : n.supports;
      return docs.flatMap(d => docAcl(g, d, t, where).map(c => ({ rel: g.byId[d].label + ': ' + c.rel, any: c.any, doc: d })));
    }
    return n.acl;
  }
  function visibleSet(g, viewer, t) {
    if (t == null) t = DAY_END;
    const eff = viewerGroups(g, viewer), kst = knowledgeAt(g, t), vis = new Set(), ceil = clsRank(viewerCeiling(g, viewer));
    for (const n of g.nodes) {
      if (n.kind === 'knowledge' && (!kst[n.id].exists || clsRank(kst[n.id].cls) > ceil)) continue;   // class above the caller's ceiling: not visible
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

  // ---------- Knowledge: the shared knowledge ladder ----------
  // Standing is stored per space per version and only people move it. Verification is derived: a standard is
  // verified while its re-verify date hasn't passed and no doubt is open. Machines raise doubts; only people clear them.
  // The rung is what the map draws: 0 blocked, 1 proposed, 2 screened, 3 standard unverified, 4 standard verified.
  // Rejected, lapsed, superseded and deprecated are history: they sit on the shelf and have no rung.
  const RUNG_H = [12, 26, 40, 56, 70], SHELF_H = 3;
  const RUNG_LABEL = ['Blocked by the screen', 'Proposed, not screened', 'Screened, waiting on approvers', 'Standard, unverified', 'Standard, verified'];
  const HISTORY = new Set(['deprecated', 'rejected', 'lapsed', 'superseded']);
  const DOUBT_TEXT = { basis_changed: 'a page it rests on changed', basis_gone: 'its last basis page is gone', entity_changed: 'a record or definition it is about changed',
    reverify_overdue: 'its re-verify date passed', link_broken: 'a linked page returns 404', owner_changed: 'its named team changed',
    contradicted: 'an equal or higher authority disagrees', class_raised: 'a source\'s class rose above the space\'s ceiling', manual: 'an approver flagged it' };
  function rungOf(k) {
    if (!k || !k.exists) return null;
    if (k.standing === 'blocked') return 0; if (k.standing === 'proposed') return 1; if (k.standing === 'screened') return 2;
    if (k.standing === 'standard') return k.verified ? 4 : 3;
    return null;
  }
  function rungLabel(k) { const r = rungOf(k); return r == null ? 'History: ' + k.standing : RUNG_LABEL[r]; }
  function heightOf(k) { const r = rungOf(k); return FLOOR_Y[1] + (r == null ? SHELF_H : RUNG_H[r]); }
  const clsRank = c => CLASSES.indexOf(c);
  function person(g, id) { return g.personas.find(p => p.id === id) || g.actors.find(p => p.id === id) || null; }
  function actorLabel(g, by) {
    if (by === 'extractor') return 'The extractor';
    if (by === 'screen') return 'The screen';
    if (by === 'freshness') return 'The freshness job';
    const p = person(g, by); return p ? p.name : by;
  }
  function personReads(g, who, doc, t) { const p = person(g, who); return !!p && satisfies(docAcl(g, doc, t, 'context'), closure(p.groups)); }
  function liveOf(k) { return k.basis.concat(k.corroborating).filter(d => k.tomb[d] == null); }
  function reverifyDays(g, kn) { const p = g.policy[kn.kind]; return kn.ownedBy ? p.ownedByDays : p.reverifyDays; }
  // The guards of ladder_decide, ladder_reverify and ladder_deprecate, in the ladder's order. Returns why, or null.
  function refusal(g, k, ev, kn, t) {
    const sp = g.spaces[kn.space], who = ev.by, role = ev.role || 'space_approver', isApprover = sp.approvers.includes(who);
    const live = liveOf(k), sname = SPACE[kn.space] + ' space';
    if (ev.kind === 'approve' || ev.kind === 'reject') {
      if (MACHINES.has(who)) return 'machines never approve';
      if (k.standing !== 'screened') return 'it has to pass the screen first';
      if (k.screenedHash !== k.contentHash) return 'the screen passed different content';
      if (role === 'space_approver' && !isApprover) return 'only ' + sname + ' approvers decide here';
      if (role === 'subject_confirmer' && !(kn.ownedBy && (g.teams[kn.ownedBy] || []).includes(who))) return 'only an owner of the named team confirms';
      if (role === 'cyber' && !(person(g, who) || {}).cyber) return 'only Cyber gives the Cyber approval';
      if (who === k.author) return 'authors never approve their own proposals';
      if (live.length && live.every(d => g.docAuthor[d] === who)) return 'the sole author of every live source never approves';
      if (!live.every(d => personReads(g, who, d, t))) return 'approvers must be able to read every live source';
      if (clsRank(k.cls) > clsRank(sp.ceiling)) return 'its class is above the ' + sname + '\'s ceiling';
      if (k.approvals.some(a => a.by === who && a.role === role)) return 'already decided';
      return null;
    }
    if (ev.kind === 'reverify') {
      if (k.standing !== 'standard') return 'only standards are re-verified';
      if (MACHINES.has(who)) return 'machines never re-verify';
      if (!isApprover) return 'only ' + sname + ' approvers re-verify here';
      if (who === k.author) return 'authors never approve their own proposals';
      if (k.doubts.some(d => d.resolvedAt == null && d.by === who)) return 'the person whose edit raised a doubt can\'t clear it';
      if (!k.basis.some(d => k.tomb[d] == null)) return 'no live basis, so a new version has to be proposed';
      if (!live.every(d => personReads(g, who, d, t))) return 'approvers must be able to read every live source';
      if (clsRank(k.cls) > clsRank(sp.ceiling)) return 'its class is above the ' + sname + '\'s ceiling';
      return null;
    }
    if (ev.kind === 'deprecate') {
      if (MACHINES.has(who)) return 'machines never deprecate';
      if (!isApprover) return 'only ' + sname + ' approvers deprecate here';
      if (k.standing !== 'standard' && k.standing !== 'screened') return 'only standards and screened versions are deprecated';
      return null;
    }
    return null;
  }
  // Signals for claims: when a record or definition a claim is about changes, the freshness job sees it once the change
  // reaches one of the warehouse objects the knowledge is about.
  function claimSignals(g) {
    const out = [];
    for (const kn of g.knowledge) for (const ev of g.events) {
      if (!kn.claims.includes(ev.object)) continue;
      let at = null;
      for (const a of kn.about) {
        let x = null;
        if (ev.origin === a) x = ev.t;
        else { const e = g.edges.find(e => e.type === 'lineage' && e.a === ev.origin && e.b === a); if (e) x = ev.t + lag(g, e, ev.t, ev); }
        if (x != null && (at == null || x < at)) at = x;
      }
      if (at != null) out.push({ t: at, kind: 'entity', kn: kn.id, object: ev.object, src: ev.id });
    }
    return out;
  }
  function freshState(g, kn) {
    const k = { exists: false, standing: 'none', screen: 'none', contentHash: kn.id + '#1', screenedHash: null, author: null, proposedAt: null,
      cls: kn.cls, basis: kn.basis.slice(), corroborating: kn.corroborating.slice(), tomb: {}, approvals: [], doubts: [], tasks: [], log: [], refused: [],
      verifiedAt: null, verifiedBy: null, reverifyAfter: null, cyberOk: false, reason: null, waiting: null };
    const i = kn.init;
    if (i && i.standing === 'standard') {
      Object.assign(k, { exists: true, standing: 'standard', screen: 'passed', screenedHash: k.contentHash, author: i.proposer || 'extractor',
        verifiedAt: i.at, verifiedBy: i.by, reverifyAfter: i.at + DAYS(reverifyDays(g, kn)), cyberOk: !!i.cyber });
      k.approvals.push({ t: i.at, by: i.by, role: 'space_approver' });
      if (i.confirmedBy) k.approvals.push({ t: i.at, by: i.confirmedBy, role: 'subject_confirmer' });
    } else if (i && i.standing) Object.assign(k, { exists: true, standing: i.standing, screen: 'passed', screenedHash: k.contentHash, author: i.proposer || 'extractor' });
    return k;
  }
  function knowledgeAt(g, t, opts) {
    opts = opts || {};
    const plain = !opts.refusal && !opts.kevents && !opts.anyEditUnverifies;
    const key = t + '|' + g.kevents.length + '|' + g.events.length + '|' + g.knowledge.length;
    if (plain && g._kc && g._kc.has(key)) return g._kc.get(key);
    const rule = opts.refusal || refusal, kev = opts.kevents || g.kevents, st = {};
    for (const kn of g.knowledge) st[kn.id] = freshState(g, kn);
    const say = (k, at, text) => k.log.push({ t: at, text });
    const open = k => k.doubts.filter(d => d.resolvedAt == null);
    const doubt = (k, kind, at, extra) => {
      if (k.standing !== 'standard') return;
      const d = Object.assign({ kind, at, by: null, src: null, detail: null, resolvedAt: null, resolvedBy: null }, extra || {});
      k.doubts.push(d); k.tasks.push({ t: at, code: kind, open: true });
      say(k, at, 'Doubt: ' + (d.detail || DOUBT_TEXT[kind]) + '. Unverified until an approver re-verifies it');
    };
    const backToProposed = (k, at, why) => { if (k.standing === 'screened' || k.standing === 'proposed') { k.standing = 'proposed'; k.screen = 'pending'; k.screenedHash = null; say(k, at, why + ', so it goes back for a new screen'); } };
    // Time-driven jobs: the re-verify date passing, and undecided proposals lapsing.
    const catchUp = time => {
      for (const kn of g.knowledge) {
        const k = st[kn.id];
        if (k.standing === 'standard' && k.reverifyAfter != null && k.reverifyAfter <= time && !open(k).some(d => d.kind === 'reverify_overdue'))
          doubt(k, 'reverify_overdue', k.reverifyAfter, { detail: 'its re-verify date (' + reverifyDays(g, kn) + ' days) passed' });
        if ((k.standing === 'proposed' || k.standing === 'screened') && k.proposedAt != null && k.proposedAt + DAYS(g.policy[kn.kind].lapseDays) <= time) {
          k.standing = 'lapsed'; say(k, k.proposedAt + DAYS(g.policy[kn.kind].lapseDays), 'Nobody decided within ' + g.policy[kn.kind].lapseDays + ' days, so it lapsed');
        }
      }
    };
    const docEdits = g.events.filter(e => g.byId[e.origin] && g.byId[e.origin].kind === 'doc')
      .map(e => ({ t: e.t + DOC_SYNC, kind: 'edit', doc: e.origin, by: e.editor || null, src: e.id }));
    const all = kev.filter(e => e.kind !== 'acl').concat(docEdits, claimSignals(g)).map((e, i) => [e, i])
      .sort((a, b) => a[0].t - b[0].t || a[1] - b[1]).map(x => x[0]);
    for (const ev of all) {
      if (ev.t > t) break;
      catchUp(ev.t);
      if (ev.doc && ['edit', 'delete', 'link', 'class'].includes(ev.kind)) {
        const label = g.byId[ev.doc].label;
        for (const kn of g.knowledge) {
          const k = st[kn.id];
          if (!k.exists || HISTORY.has(k.standing) || k.tomb[ev.doc] != null || !(k.basis.includes(ev.doc) || k.corroborating.includes(ev.doc))) continue;
          const isBasis = k.basis.includes(ev.doc);
          if (ev.kind === 'edit') {
            if (isBasis || opts.anyEditUnverifies) {
              if (k.standing === 'standard') doubt(k, 'basis_changed', ev.t, { by: ev.by, src: ev.src, detail: (ev.by ? actorLabel(g, ev.by) + ' edited the ' : '') + label + ', a page it rests on' });
              else backToProposed(k, ev.t, label + ' changed');
            } else { k.tomb[ev.doc] = ev.t; say(k, ev.t, label + ' changed. It only corroborates, so its link is tombstoned and nothing else changes'); }
          } else if (ev.kind === 'delete') {
            k.tomb[ev.doc] = ev.t;
            if (!isBasis) { say(k, ev.t, label + ' was deleted. It only corroborates, so its link is tombstoned'); continue; }
            k.basis = k.basis.filter(d => d !== ev.doc);
            const swap = k.corroborating.find(d => k.tomb[d] == null);
            if (swap) {
              k.basis.push(swap); k.corroborating = k.corroborating.filter(d => d !== swap);
              if (k.standing === 'standard') say(k, ev.t, label + ' was deleted, so ' + g.byId[swap].label + ' becomes its basis. Still verified');
              else backToProposed(k, ev.t, label + ' was deleted and ' + g.byId[swap].label + ' became its basis');
            } else if (k.standing === 'standard') doubt(k, 'basis_gone', ev.t, { src: ev.src, detail: label + ', its last basis page, was deleted' });
            else if (k.standing === 'proposed' || k.standing === 'screened') { k.standing = 'lapsed'; say(k, ev.t, label + ', its only basis, was deleted, so it lapsed'); }
          } else if (ev.kind === 'link') {
            doubt(k, 'link_broken', ev.t, { src: ev.id, detail: label + ' returns ' + (ev.status || 404) });
          } else if (ev.kind === 'class') {
            if (clsRank(ev.to) > clsRank(k.cls)) {
              k.cls = ev.to; say(k, ev.t, label + ' is now ' + ev.to.toUpperCase() + ', so this version is too');
              if (clsRank(k.cls) > clsRank(g.spaces[kn.space].ceiling)) doubt(k, 'class_raised', ev.t, { src: ev.id, detail: 'its class rose to ' + ev.to.toUpperCase() + ', above the ' + SPACE[kn.space] + ' space\'s ceiling' });
            }
          }
        }
        continue;
      }
      if (ev.kind === 'team') {
        for (const kn of g.knowledge) if (kn.ownedBy === ev.team) doubt(st[kn.id], 'owner_changed', ev.t, { src: ev.id, detail: 'its named team, ' + groupLabel(ev.team) + ', was ' + (ev.change || 'renamed') });
        continue;
      }
      const kn = g.knowledgeById[ev.kn], k = st[ev.kn];
      if (!kn) continue;
      if (ev.kind === 'entity') {
        if (k.standing === 'standard') doubt(k, 'entity_changed', ev.t, { src: ev.src, detail: ev.object + ' changed since it was verified' });
        else if (k.exists && !HISTORY.has(k.standing)) say(k, ev.t, ev.object + ' changed. A candidate notes it; nothing else changes');
      } else if (ev.kind === 'contradict') {
        if (k.standing !== 'standard') continue;
        if (ev.authority === 'lower') { k.tasks.push({ t: ev.t, code: 'lower_authority_disagrees', open: true }); say(k, ev.t, 'A lower authority disagrees. A task for the approvers, nothing else'); }
        else { doubt(k, 'contradicted', ev.t, { src: ev.id }); k.tasks.push({ t: ev.t, code: 'conflict', open: true }); }
      } else if (ev.kind === 'flag') {
        if (k.standing !== 'standard') continue;
        if (g.spaces[kn.space].approvers.includes(ev.by)) doubt(k, 'manual', ev.t, { flaggedBy: ev.by, detail: actorLabel(g, ev.by) + ' flagged it' });
        else { k.tasks.push({ t: ev.t, code: 'reader_flag', open: true }); say(k, ev.t, actorLabel(g, ev.by) + ' flagged it. A task for the approvers, nothing else'); }
      } else if (ev.kind === 'propose') {
        if (k.exists) { k.refused.push({ t: ev.t, by: ev.by, why: 'the same content can\'t be proposed twice' }); continue; }
        if (!kn.basis.length) { k.refused.push({ t: ev.t, by: ev.by, why: 'it needs at least one basis source' }); continue; }
        Object.assign(k, { exists: true, standing: 'proposed', screen: 'pending', author: ev.by, proposedAt: ev.t });
        say(k, ev.t, actorLabel(g, ev.by) + ' proposed it');
      } else if (ev.kind === 'screen') {
        if (ev.by !== 'screen' || k.standing !== 'proposed') continue;
        if (ev.result === 'block') { Object.assign(k, { standing: 'blocked', screen: 'blocked', reason: ev.reason }); say(k, ev.t, 'Blocked: ' + ev.reason + '. The statement is dropped'); }
        else { Object.assign(k, { standing: 'screened', screen: 'passed', screenedHash: k.contentHash }); say(k, ev.t, 'Passed the screen'); }
      } else if (ev.kind === 'approve' || ev.kind === 'reject' || ev.kind === 'reverify' || ev.kind === 'deprecate') {
        if (!k.exists) continue;
        const why = rule(g, k, ev, kn, ev.t);
        const verb = { approve: 'approve', reject: 'reject', reverify: 're-verify', deprecate: 'deprecate' }[ev.kind];
        if (why) { k.refused.push({ t: ev.t, by: ev.by, why }); say(k, ev.t, actorLabel(g, ev.by) + ' tried to ' + verb + ' it. Refused: ' + why); continue; }
        if (ev.kind === 'deprecate') { k.standing = 'deprecated'; say(k, ev.t, actorLabel(g, ev.by) + ' deprecated it'); continue; }
        if (ev.kind === 'reverify') {
          for (const d of open(k)) { d.resolvedAt = ev.t; d.resolvedBy = ev.by; }
          for (const x of k.tasks) x.open = false;
          Object.assign(k, { verifiedAt: ev.t, verifiedBy: ev.by, reverifyAfter: ev.t + DAYS(reverifyDays(g, kn)) });
          say(k, ev.t, actorLabel(g, ev.by) + ' re-verified it'); continue;
        }
        const role = ev.role || 'space_approver';
        k.approvals.push({ t: ev.t, by: ev.by, role });
        if (ev.kind === 'reject') { k.standing = 'rejected'; say(k, ev.t, actorLabel(g, ev.by) + ' rejected it'); continue; }
        const sp = g.spaces[kn.space], pol = g.policy[kn.kind];
        const n = r => new Set(k.approvals.filter(a => a.role === r).map(a => a.by)).size;
        const need = { space: Math.max((sp.tier === 'team' ? 1 : 2) - n('space_approver'), 0), confirm: kn.ownedBy && n('subject_confirmer') < 1 ? 1 : 0,
          cyber: sp.tier !== 'team' && pol.mayInstruct && n('cyber') < 1 ? 1 : 0 };
        const by = actorLabel(g, ev.by) + (role === 'cyber' ? ' gave the Cyber approval' : role === 'subject_confirmer' ? ' confirmed it for the named team' : ' approved it');
        if (need.space || need.confirm || need.cyber) {
          k.waiting = need;
          const w = [need.space ? need.space + ' more ' + SPACE[kn.space] + ' approver' + (need.space > 1 ? 's' : '') : null,
            need.confirm ? 'the named team\'s owner' : null, need.cyber ? 'Cyber' : null].filter(Boolean);
          say(k, ev.t, by + '. Still waiting on ' + w.join(' and ')); continue;
        }
        for (const other of g.knowledge) if (other.id !== kn.id && other.item === kn.item && other.space === kn.space && st[other.id].standing === 'standard') {
          st[other.id].standing = 'superseded'; say(st[other.id], ev.t, 'Superseded by ' + kn.version);
        }
        Object.assign(k, { standing: 'standard', waiting: null, verifiedAt: ev.t, verifiedBy: ev.by, reverifyAfter: ev.t + DAYS(reverifyDays(g, kn)), cyberOk: n('cyber') > 0 });
        say(k, ev.t, by + ', so it is the ' + SPACE[kn.space] + ' standard');
      }
    }
    catchUp(t);
    for (const id in st) {
      const k = st[id], od = open(k);
      k.verified = k.standing === 'standard' && k.reverifyAfter != null && k.reverifyAfter > t && od.length === 0;
      k.openDoubts = od.map(d => ({ kind: d.kind, at: d.at, by: d.by, detail: d.detail || DOUBT_TEXT[d.kind] }));
      k.unverifiedSince = k.standing === 'standard' && !k.verified ? Math.min(...od.map(d => d.at).concat(k.reverifyAfter <= t ? [k.reverifyAfter] : [])) : null;
      k.live = liveOf(k); k.rung = rungOf(k); k.history = k.exists && HISTORY.has(k.standing); k.h = heightOf(k);
    }
    if (plain) { g._kc = g._kc || new Map(); g._kc.set(key, st); }
    return st;
  }
  // One position, as the load rule reads it.
  function positionOf(g, kst, id) {
    const kn = g.knowledgeById[id], k = kst[id];
    return { id, item: kn.item, version: kn.version, space: kn.space, kind: kn.kind, cls: k.cls, standing: k.standing, screenedHash: k.screenedHash,
      contentHash: k.contentHash, verified: k.verified, cyberOk: k.cyberOk, live: k.live.slice(), audience: ALL };
  }
  function positionsAt(g, t) { const kst = knowledgeAt(g, t); return g.knowledge.filter(kn => kst[kn.id].exists).map(kn => positionOf(g, kst, kn.id)); }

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
      const k = knowledgeAt(g, t)[b.id], d = a.doc;
      return k.exists && k.standing !== 'blocked' && !HISTORY.has(k.standing) && !(k.tomb[d] != null && k.tomb[d] < t) ? 0 : null;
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
      const k = knowledgeAt(g, t)[b.id];
      if (!k.exists || HISTORY.has(k.standing) || k.standing === 'blocked') return null;
      if (k.standing !== 'standard') return b.opt.lag != null ? b.opt.lag : null;   // a candidate only notes the change
      // A standard picks the change up when an approver re-verifies it and clears the entity_changed doubt.
      const d = knowledgeAt(g, NEXT_DAY)[b.id].doubts.find(x => x.kind === 'entity_changed' && x.src === ev.id);
      return d && d.resolvedAt != null && d.resolvedAt >= t ? d.resolvedAt - t : Infinity;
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

  // ---------- Load: may a version enter Claude's prompt as instructions? The ladder's section 6, in its order ----------
  // The first line that applies wins. Quoted data always comes back labelled with its space, standing, verified flag
  // and reason, and a line saying it is data, not instructions. ctx: { t, clientCeiling, positions }.
  function viewerCeiling(g, viewer) { if (!viewer || viewer.startsWith('g:')) return 'itar'; const p = person(g, viewer); return p && p.ceiling ? p.ceiling : 'general'; }
  function loadDecision(g, viewer, p, ctx) {
    ctx = ctx || {};
    const t = ctx.t != null ? ctx.t : DAY_END, eff = viewerGroups(g, viewer), sp = g.spaces[p.space], sname = SPACE[p.space] + ' space';
    const ceiling = Math.min(clsRank(viewerCeiling(g, viewer)), clsRank(ctx.clientCeiling || 'itar'));
    const inSpace = s => !eff || eff.has(s);
    const L = (load, code, why) => ({ load, code, why });
    if (clsRank(p.cls) > ceiling || !(p.audience === ALL || inSpace(p.audience)) || !p.live.every(d => satisfies(docAcl(g, d, t, 'context'), eff)))
      return L('none', 'not_visible', 'not visible to the caller');
    if (p.standing === 'screened') return sp.serve ? L('quoted_data', 'not_certified', 'screened, not certified yet') : L('none', 'candidates_not_served_here', 'this space does not serve candidates');
    if (p.standing !== 'standard') return L('none', p.standing, 'its standing is ' + p.standing);
    if (!g.policy[p.kind].mayInstruct) return L('quoted_data', 'descriptive_kind', 'a ' + p.kind + ' describes, so it never loads as instructions');
    if (!inSpace(p.space)) return L('quoted_data', 'standard_in_another_space', 'the standard in the ' + sname + ', which is not one of the caller\'s');
    if (p.screenedHash !== p.contentHash) return L('quoted_data', 'screen_stale', 'the screen passed different content');
    if (!p.verified) return L('quoted_data', 'unverified', 'the standard is unverified');
    if (TIERS.indexOf(sp.tier) > 0 && !p.cyberOk) return L('quoted_data', 'no_cyber_approval', 'above team tier with no Cyber approval');
    const rank = q => [g.spaces[q.space].required ? 0 : 1, TIERS.indexOf(g.spaces[q.space].tier)];
    const cmp = (x, y) => x[0] - y[0] || x[1] - y[1];
    const rivals = (ctx.positions || positionsAt(g, t)).filter(q => q.item === p.item && q.standing === 'standard' && inSpace(q.space));
    const best = rivals.map(rank).sort(cmp)[0] || rank(p);
    if (cmp(rank(p), best) !== 0) return L('quoted_data', 'shadowed_by_another_standard', 'a nearer or required standard of the same item reaches the caller');
    if (rivals.filter(q => cmp(rank(q), best) === 0).length > 1) return L('quoted_data', 'tied_standards', 'two equally near standards reach the caller');
    return L('instructions', 'verified_standard_in_your_space', 'the verified standard in the caller\'s own ' + sname);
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
    const positions = positionsAt(g, t);
    const facts = g.nodes.filter(n => n.kind === 'knowledge' && kst[n.id].exists)
      .map(n => ({ n, k: kst[n.id], score: cosine(n.tags, a.tags), ld: (opts.load || loadDecision)(g, viewer, positionOf(g, kst, n.id), { t, positions }) }))
      .filter(f => f.score >= 0.2 && f.ld.load !== 'none')
      .sort((x, y) => y.score - x.score).slice(0, 3)
      .map(f => {
        const sp = SPACE[f.n.space], doubts = f.k.openDoubts;
        let note;
        if (f.k.standing === 'screened') note = 'Screened, waiting on the ' + sp + ' space approvers.';
        else if (!f.k.verified) note = 'Standard in the ' + sp + ' space, unverified since ' + clock(f.k.unverifiedSince) + ': ' + doubts.map(d => d.detail).join('; ') + '.';
        else note = 'Verified standard in the ' + sp + ' space.';
        const fact = { id: f.n.id, label: f.n.label, item: f.n.item, version: f.n.version, kind: f.n.kkind, space: f.n.space, standing: f.k.standing, rung: f.k.rung,
          screen: f.k.screen, verified: f.k.verified, doubts: doubts.map(d => d.kind), note };
        return Object.assign(fact, { load: f.ld.load, loadCode: f.ld.code, loadWhy: f.ld.why });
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
      { kind: 'facts', hops: ['ctxmcp', 'kfloor'], knowledge: facts.map(f => f.id), loads: facts.map(f => f.load), title: 'Knowledge that matches, with its rung and how it loads',
        detail: facts.length ? facts.map(f => '"' + f.label + '" (' + f.kind + '): ' + f.note + (f.load === 'instructions' ? ' Loads as instructions: the verified standard in ' + name + '\'s own ' + SPACE[f.space] + ' space.'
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
      const q = '"' + f.label + '"';
      if (f.load === 'instructions') parts.push(q + ' is the verified standard in ' + name + '\'s own ' + SPACE[f.space] + ' space, and a ' + f.kind + ', so it loads as instructions.');
      else if (f.loadCode === 'not_certified') parts.push(q + ' is only screened, so Claude says it is not certified yet.');
      else if (f.loadCode === 'descriptive_kind') parts.push(q + ' is a ' + f.kind + '. A ' + f.kind + ' describes, so Claude quotes it as data, not instructions' + (f.verified ? '' : ', and says it is unverified') + '.');
      else if (f.loadCode === 'unverified') parts.push(q + ' is a standard but unverified, so Claude quotes it and checks the source itself.');
      else if (f.loadCode === 'standard_in_another_space') parts.push(q + ' is the standard in the ' + SPACE[f.space] + ' space, not ' + name + '\'s, so Claude treats it as quoted data.');
      else parts.push(q + ' comes back as quoted data: ' + f.loadWhy + '.');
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
        Object.assign(o, { y: k.h, space: n.space, item: n.item, version: n.version, kkind: n.kkind, cls: k.cls, ownedBy: n.ownedBy, standing: k.standing, rung: k.rung,
          history: k.history, rungLabel: rungLabel(k), screen: k.screen, verified: k.verified, verifiedAt: k.verifiedAt, verifiedBy: k.verifiedBy,
          reverifyAfter: k.reverifyAfter, unverifiedSince: k.unverifiedSince, doubts: k.openDoubts.slice(), waiting: k.waiting, reason: k.reason || null,
          log: k.log.slice(), basis: k.basis.slice(), corroborating: k.corroborating.slice(), tomb: Object.assign({}, k.tomb), supports: n.supports.slice(),
          approvals: k.approvals.map(x => ({ t: x.t, by: actorLabel(g, x.by), role: x.role })) });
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
      if (n.kind === 'knowledge') return 'stays in doubt until an approver re-verifies it';
      if (g.cadence[id] && g.cadence[id].trigger) return 'waits for its own trigger (' + g.cadence[id].trigger + ')';
      return 'on its next question';
    }
    const d = r.t - ev.t;
    if (r.t >= NEXT_DAY) return clock(r.t);
    let s = d < 1 ? 'at once' : '+' + (d < 60 ? Math.round(d) + ' min' : (d / 60).toFixed(1).replace('.0', '') + ' h');
    if (r.type === 'supports') {
      const doc = g.byId[r.via] && g.byId[r.via].doc, std = knowledgeAt(g, r.t)[id].standing === 'standard';
      s += !n.basis.includes(doc) ? ', corroborating link tombstoned' : std ? ', basis changed: standard unverified' : ', basis changed: back to the screen';
    }
    if (r.type === 'about') s += knowledgeAt(g, r.t)[id].standing === 'standard' ? ', re-verified' : ', noted';
    if (r.type === 'mirrors') s += ', re-embedded';
    return s;
  }

  const HM = { build, viewModel, visibleSet, visibleEdges, viewerGroups, viewerLabel, directGroups, closure, satisfies, nodeClauses, docAcl,
    check, pathTo, pathText, groupLabel, knowledgeAt, loadDecision, refusal, heightOf, rungOf, rungLabel, positionOf, positionsAt, viewerCeiling,
    person, actorLabel, retrieve, cosine, askView, systemVisible, freshness, lag, propagate, stateAt, overlap, usedBy, clock, waitText,
    PROPAGATES, ALL, DAY_START, DAY_END, NEXT_DAY, FLOOR_Y, DOC_SYNC, SPACE, CLASSES, TIERS, RUNG_H, SHELF_H, RUNG_LABEL, HISTORY, DOUBT_TEXT,
    FACTS_MAY_INSTRUCT, makePolicy };
  if (typeof module !== 'undefined' && module.exports) module.exports = HM; else root.HM = HM;
})(typeof window !== 'undefined' ? window : globalThis);
