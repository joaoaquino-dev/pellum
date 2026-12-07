import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const guideSource = readFileSync(new URL('../standalone/src/runtime-guide.js', import.meta.url), 'utf8');

function createHarness({ patients = [], records = [], products = [], appointments = [], stored = null, hash = '#inicio' } = {}) {
 const storage = new Map();
 if (stored) storage.set('pellum-start-clinic-1', JSON.stringify(stored));
 let appHtml = '';
 let navHtml = '';
 let breadcrumb = '';
 let dismissHandler = null;
 let reopenHandler = null;
 let currentHash = hash;
 const listeners = new Map();

 const elements = {
  '#app': {
   get innerHTML() { return appHtml; },
   set innerHTML(v) { appHtml = v; },
   insertAdjacentHTML(pos, html) { appHtml = pos === 'afterbegin' ? html + appHtml : appHtml + html; }
  },
  '#nav': {
   get innerHTML() { return navHtml; },
   set innerHTML(v) { navHtml = v; }
  },
  '#breadcrumb': {
   get textContent() { return breadcrumb; },
   set textContent(v) { breadcrumb = v; }
  },
  '#dismissStart': {
   set onclick(fn) { dismissHandler = fn; },
   get onclick() { return dismissHandler; }
  },
  '#reopenStart': {
   set onclick(fn) { reopenHandler = fn; },
   get onclick() { return reopenHandler; }
  }
 };

 const sandbox = {
  console,
  JSON,
  Number,
  Math,
  localStorage: {
   getItem: k => (storage.has(k) ? storage.get(k) : null),
   setItem: (k, v) => storage.set(k, String(v))
  },
  location: {
   get hash() { return currentHash; },
   set hash(v) { currentHash = v.startsWith('#') ? v : '#' + v; }
  },
  document: {
   querySelector(sel) {
    if (sel === '#app .guide') {
     return appHtml.includes('class="hint guide"') ? { remove() { appHtml = appHtml.replace(/<div class="hint guide">[\s\S]*?<\/div><\/div>/, ''); } } : null;
    }
    return null;
   },
   querySelectorAll() { return []; }
  },
  $: sel => {
   if (sel === '#dismissStart') return appHtml.includes('id="dismissStart"') ? elements['#dismissStart'] : null;
   if (sel === '#reopenStart') return appHtml.includes('id="reopenStart"') ? elements['#reopenStart'] : null;
   return elements[sel] || null;
  },
  esc: s => String(s),
  uiIcon: name => `[${name}]`,
  head: (t, s) => `<header><h1>${t}</h1><p>${s}</p></header>`,
  persist: () => true,
  pages: [['inicio', '[home]', 'Visão geral']],
  page: 'inicio',
  state: {
   names: ['Profissional 1'],
   patients,
   records,
   products,
   appointments
  },
  dashboard() {
   appHtml = '<section class="heading">Resumo</section>';
  },
  route() {
   sandbox.page = (currentHash.slice(1) || 'inicio');
   if (sandbox.page === 'inicio') sandbox.dashboard();
  },
  window: {
   AURA_CONNECT: () => {},
   AURA_TEAM_MODEL: { activeProfessionalIds: () => [0] },
   addEventListener(ev, fn) { listeners.set(ev, fn); },
   removeEventListener(ev) { listeners.delete(ev); }
  }
 };

 vm.createContext(sandbox);
 vm.runInContext(guideSource, sandbox);
 sandbox.window.AURA_CONNECT({ cloud: { clinic: { id: 'clinic-1' } } });

 return {
  sandbox,
  storage,
  getAppHtml: () => appHtml,
  getHash: () => currentHash,
  triggerDismiss: () => dismissHandler && dismissHandler(),
  navigate(nextHash) {
   currentHash = nextHash;
   sandbox.route();
  }
 };
}

// 1. Fresh clinic: redirects to #comecar initially, and if user opens #inicio without dismissing, shows "Por onde começar?" once with dismiss button
const fresh = createHarness();
assert.equal(fresh.getHash(), '#comecar');
fresh.navigate('#inicio');
assert.match(fresh.getAppHtml(), /Por onde começar\?/);
assert.match(fresh.getAppHtml(), /Ocultar da tela inicial/);
// Re-rendering dashboard directly must not duplicate the guide card
fresh.sandbox.dashboard();
assert.equal((fresh.getAppHtml().match(/class="hint guide"/g) || []).length, 1);

// 2. Dismissing removes guide immediately and persists seen=true
fresh.triggerDismiss();
assert.doesNotMatch(fresh.getAppHtml(), /Por onde começar\?/);
assert.equal(JSON.parse(fresh.storage.get('pellum-start-clinic-1')).seen, true);
fresh.navigate('#inicio');
assert.doesNotMatch(fresh.getAppHtml(), /Por onde começar\?/);

// 3. Existing clinic with activity on a new device (empty localStorage) must NOT show the dashboard guide or redirect to #comecar
const active = createHarness({ patients: [{ id: 'p1', name: 'Marina', deleted: false }] });
assert.equal(active.getHash(), '#inicio');
assert.doesNotMatch(active.getAppHtml(), /Por onde começar\?/);

// 4. Help / FAQ screen (#ajuda) contains quick start, steps and FAQ details
active.navigate('#ajuda');
assert.match(active.getAppHtml(), /Como usar a Pellum\./);
assert.match(active.getAppHtml(), /Por onde começar\?/);
assert.match(active.getAppHtml(), /Dúvidas frequentes \(FAQ\)/);
assert.match(active.getAppHtml(), /Como simular sublocação de clínica ou sala por hora\?/);
assert.ok((active.getAppHtml().match(/class="faq-item"/g) || []).length >= 6, 'FAQ should list at least 6 items');

console.log('PASS: runtime-guide first-access banner, dismiss persistence, active-clinic suppression and FAQ help view.');
