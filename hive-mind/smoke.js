// Node harness: fake DOM + real Three.js (renderer stubbed) to exercise app.js v2 logic.
// Run: THREE_DIR=<unpacked three@0.147.0 package> node smoke.js   (add NOGL=1 to test the panel-only path)
const fs = require('fs'), vm = require('vm');
const DIR = __dirname + '/';
const V = (process.env.THREE_DIR || __dirname + '/vendor/three') + '/';
const NOGL = !!process.env.NOGL;
function el(tag, id) {
  const e = { tagName: tag, id, children: [], style: {}, dataset: {}, _l: {}, innerHTML: '', textContent: '', value: '', checked: true, hidden: false, tabIndex: 0,
    offsetWidth: 80, offsetHeight: 16, clientWidth: 1000, clientHeight: 640, className: '',
    appendChild(c) { this.children.push(c); c.parent = this; return c; }, insertBefore(c) { this.children.unshift(c); return c; }, focus() {},
    remove() {}, removeEventListener() {}, setPointerCapture() {}, releasePointerCapture() {}, hasPointerCapture() { return false; }, ownerDocument: null,
    setAttribute(k, v) { this[k] = v; }, getAttribute(k) { return this[k]; }, addEventListener(t, f) { (this._l[t] = this._l[t] || []).push(f); },
    querySelector() { return this._q || (this._q = el('span')); }, getBoundingClientRect() { return { left: 0, top: 0, width: 1000, height: 640 }; },
    fire(t, ev) { (this._l[t] || []).forEach(f => f(ev || { target: this })); } };
  if (tag === 'canvas') { e.width = 0; e.height = 0; e.getContext = () => new Proxy({}, { get: (o, k) => k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}, set: () => true }); }
  return e;
}
const ids = {};
const document = { getElementById: id => ids[id] || (ids[id] = el('div', id)), createElement: t => el(t), createElementNS: (ns, t) => el(t), addEventListener() {}, removeEventListener() {} };
const win = { document, devicePixelRatio: 1, matchMedia: () => ({ matches: false }), performance: { now: () => T }, console, setTimeout: (f) => { f(); return 1; },
  ResizeObserver: class { constructor(f) { this.f = f; } observe() { this.f(); } }, requestAnimationFrame: f => { raf = f; },
  addEventListener() {}, removeEventListener() {} };
let T = 0, raf = null; win.window = win; win.self = win;
const ctx = vm.createContext(win);
const files = NOGL ? [DIR + 'model.js'] : [V + 'build/three.min.js', V + 'examples/js/controls/OrbitControls.js', DIR + 'model.js'];
for (const f of files) vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, { filename: f });
if (!NOGL) vm.runInContext(`THREE.WebGLRenderer = class { constructor(){ this.domElement = document.createElement('canvas'); this.domElement.getBoundingClientRect=()=>({left:0,top:0,width:1000,height:640}); } setPixelRatio(){} setSize(){} setClearColor(){} render(s,c){ s.updateMatrixWorld(); c.updateMatrixWorld(); } };`, ctx);
vm.runInContext(fs.readFileSync(DIR + 'app.js', 'utf8'), ctx, { filename: 'app.js' });
const step = ms => { T += ms; const f = raf; raf = null; f && f(T); };
const steps = (n, ms) => { for (let i = 0; i < n; i++) step(ms || 16); };
const txt = s => String(s).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const tgt = dataset => ({ target: { closest: () => ({ dataset }) } });
const ok = (c, m) => { if (!c) { console.log('FAIL:', m); process.exitCode = 1; } };
steps(5);
console.log('mode:', NOGL ? 'no WebGL' : 'WebGL stub', '| veil:', ids.veil.textContent.slice(0, 90));
ok(ids.legend.innerHTML.includes('SpiceDB'), 'legend has tower');
ok(ids.qs.innerHTML.includes('data-ask="a1"'), 'ask list');

// Ask tab: each question, played and stepped
for (const a of ['a1', 'a2', 'a3']) {
  ids.qs.fire('click', tgt({ ask: a })); ids.runAsk.fire('click'); steps(1200);
  const n = (ids.steps.innerHTML.match(/data-step=/g) || []).length;
  console.log(a, '| steps:', n, '| denied:', (ids.steps.innerHTML.match(/tag no/g) || []).length, '|', txt(ids.askCount.textContent));
  ok(n >= 5, a + ' has steps');
  ok(/as instructions|Quoted data only/.test(ids.steps.innerHTML) && /Loads as instructions|Comes back as quoted data/.test(ids.steps.innerHTML), a + ' shows how each fact loads');
  ok(!ids.payload.textContent.includes('BODY<'), a + ' payload holds no page text');
  for (let i = 0; i < n; i++) { ids.steps.fire('click', tgt({ step: String(i) })); step(16); }
  ok(NOGL || ids.veil.textContent.includes('Step ' + n), a + ' veil shows last step');
}
// Access tab
ids['tab-access'].fire('click'); step(16);
ok(ids['p-access'].hidden === false && ids['p-ask'].hidden === true, 'access panel shown');
const who = [...ids.accWho.innerHTML.matchAll(/value="([^"]*)"/g)].map(m => m[1]);
const what = [...ids.accWhat.innerHTML.matchAll(/value="([^"]*)"/g)].map(m => m[1]);
let yes = 0, no = 0;
for (const w of who) for (const x of what) { ids.accWho.value = w; ids.accWho.fire('change'); ids.accWhat.value = x; ids.accWhat.fire('change');
  if (ids.accOut.innerHTML.includes('verdict ok')) yes++; else if (ids.accOut.innerHTML.includes('verdict no')) no++; }
console.log('access grid:', who.length, 'x', what.length, '| can:', yes, '| cannot:', no);
ok(yes > 0 && no > 0, 'access has both answers');
ids.accWho.value = 'riley'; ids.accWho.fire('change'); ids.accWhat.value = 's_audit'; ids.accWhat.fire('change');
ids.time.value = '900'; ids.time.fire('input'); ids.whereSrc.fire('click'); step(16);
console.log('riley audit 900 source:', txt(ids.accOut.innerHTML).slice(0, 160));
ids.whereCtx.fire('click'); step(16);
console.log('riley audit 900 map   :', txt(ids.accOut.innerHTML).slice(0, 160));
// Knowledge tab
ids['tab-know'].fire('click'); step(16);
for (const t of ['893', '970', '1100']) { ids.time.value = t; ids.time.fire('input'); step(16); console.log('ladder @' + t + ':', txt(ids.ladder.innerHTML)); }
const kns = [...ids.kn.innerHTML.matchAll(/data-kn="([^"]+)"/g)].map(m => m[1]);
for (const k of kns) { ids.kn.fire('click', tgt({ kn: k })); steps(3); }
ok(kns.length > 0, 'knowledge list');
// Changes tab: replay each event
ids['tab-changes'].fire('click'); step(16);
const evIds = [...ids.evs.innerHTML.matchAll(/data-ev="([^"]+)"/g)].map(m => m[1]);
for (const ev of evIds) { ids.evs.fire('click', tgt({ ev })); steps(700); console.log(ev, '|', txt(ids.clock.innerHTML), '|', txt(ids.impact.innerHTML).slice(0, 80)); }
// Groups tab
ids['tab-groups'].fire('click'); step(16);
ids.mx.fire('click', tgt({ pair: 'qe,sc' })); step(16); console.log('pair:', txt(ids.pair.innerHTML));
ids.mx.fire('click', tgt({ pair: 'fin' })); step(16);
// keyboard tabs
ids['tab-groups'].fire('keydown', { key: 'ArrowRight' }); ok(ids['tab-ask']['aria-selected'] === 'true', 'arrow wraps to ask');
ids['tab-ask'].fire('keydown', { key: 'End' }); ok(ids['tab-groups']['aria-selected'] === 'true', 'End goes to groups');
// view-as each option
const opts = [...ids.viewAs.innerHTML.matchAll(/value="([^"]*)"/g)].map(m => m[1]);
for (const v of opts) { ids.viewAs.value = v; ids.viewAs.fire('change'); step(16); }
console.log('view-as ok for', opts.length, 'options; veil:', ids.veil.textContent.slice(0, 70));
ids.viewAs.value = ''; ids.viewAs.fire('change');
// play, toggles, find, cameras
ids.time.value = '480'; ids.time.fire('input'); ids.play.fire('click'); steps(2400); console.log('play end:', ids.now.textContent, ids.play.textContent);
ids.showChunks.checked = false; ids.showChunks.fire('change', { target: ids.showChunks }); ids.showFk.checked = true; ids.showFk.fire('change', { target: ids.showFk }); step(16);
ids.find.value = 'Supplier'; ids.find.fire('change', { target: ids.find }); steps(60);
if (!NOGL) for (const c of ['camTower', 'camSide', 'camTop', 'camOrbit']) { ids[c].fire('click'); steps(50); }
console.log('PANELS OK');

if (!NOGL) {
  const cv = ids.view.children[0]; cv.ownerDocument = document;
  const sweep = (tab, maxClicks) => {
    let hit = 0, clicks = 0;
    for (let x = 20; x < 1000; x += 25) for (let y = 20; y < 640; y += 25) {
      cv.fire('pointermove', { clientX: x, clientY: y });
      if (ids.tip.style.display === 'block') { hit++; if (clicks < maxClicks) { cv.fire('pointerdown', { clientX: x, clientY: y }); cv.fire('pointerup', { clientX: x, clientY: y }); clicks++; step(16); } }
    }
    return [hit, clicks];
  };
  ids['tab-ask'].fire('click'); step(16);
  let [h, c] = sweep('ask', 8); console.log('ask tab pointer hits:', h, 'clicks:', c);
  cv.fire('pointerdown', { clientX: 1, clientY: 1 }); cv.fire('pointerup', { clientX: 1, clientY: 1 }); step(16);
  ids['tab-access'].fire('click'); step(16);
  [h, c] = sweep('access', 12); console.log('access tab pointer hits:', h, 'clicks:', c, '|', txt(ids.accOut.innerHTML).slice(0, 100));
  ok(h > 0, 'pointer finds nodes');
  ids['tab-ask'].fire('click'); ids.runAsk.fire('click'); steps(30); ids['tab-know'].fire('click'); steps(30);
  console.log('POINTER OK');
}
console.log(process.exitCode ? 'SMOKE FAILED' : 'ALL OK');
