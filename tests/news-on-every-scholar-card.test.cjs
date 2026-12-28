/* Every scholar named in a shared news story must get that story in the
 * "In the news" tab of their own card, not only the first scholar named.
 * Runs the real js/country-news.js (shared by every country dashboard). */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '..');

const items = [
  { id: 'N1', sid: 'X-S0001', sids: ['X-S0001', 'X-S0002', 'X-S0003'], type: 'News', cat: 'News', head: 'Three people', url: 'https://e.org/1', date: '2026-12-11', name: 'A, B and C' },
  { id: 'N2', sid: 'X-S0002', sids: ['X-S0002'], type: 'News', cat: 'News', head: 'One person', url: 'https://e.org/2', date: '2026-12-10', name: 'B' },
  { id: 'N3', sid: 'X-S0001', sids: ['X-S0001', 'x-s0004', 'X-S0001'], type: 'News', cat: 'News', head: 'Mixed case and repeat', url: 'https://e.org/3', date: '2026-12-09', name: 'A and D' },
  { id: 'N4', sid: 'X-S0005', type: 'News', cat: 'News', head: 'Older format', url: 'https://e.org/4', date: '2026-12-08', name: 'E' },
  { id: 'PUB-1', sid: 'X-S0001', sids: ['X-S0001', 'X-S0002'], auto: true, type: 'Publication', cat: 'Publication', head: 'Database paper', url: 'https://e.org/5', date: '2026-12-31', name: 'A' }
];
const want = { 'X-S0001': ['Three people', 'Mixed case and repeat'], 'X-S0002': ['Three people', 'One person'], 'X-S0003': ['Three people'], 'X-S0004': ['Mixed case and repeat'], 'X-S0005': ['Older format'], 'X-S0006': [] };

function node() { return { addEventListener() {}, setAttribute() {}, querySelectorAll: () => [], querySelector: () => node(), hidden: true }; }
const cards = Object.keys(want).map(sid => ({
  dataset: { scholarId: sid }, attrs: {}, html: '',
  hasAttribute(k) { return k in this.attrs; }, setAttribute(k, v) { this.attrs[k] = v; },
  querySelector: () => null, appendChild(w) { this.html += w.innerHTML; }
}));
const document = {
  readyState: 'complete', body: {}, currentScript: { dataset: { src: 'data/x-master-news.json' } },
  addEventListener() {}, createElement: node,
  querySelector: s => (s === '.db-scholar-card' ? cards[0] : null),
  querySelectorAll: s => (s.startsWith('.db-scholar-card') ? cards.filter(c => !c.hasAttribute('data-cnews')) : [])
};
const window = { dbGate: { fetchJson: async f => (/news/.test(f) ? { items: JSON.parse(JSON.stringify(items)) } : []) } };
const ctx = { window, document, location: { pathname: '/x' }, localStorage: { getItem: () => null, setItem() {} }, MutationObserver: class { observe() {} }, setTimeout, clearTimeout, setInterval, clearInterval, console };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js/country-news.js'), 'utf8'), ctx);

setTimeout(() => {
  for (const c of cards) {
    const sid = c.dataset.scholarId;
    assert.ok(c.hasAttribute('data-cnews'), sid + ' card was not processed');
    const got = [...c.html.matchAll(/cnews-item__title"[^>]*>([^<]*)</g)].map(m => m[1]);
    assert.deepStrictEqual(got, want[sid], sid + ' card shows the wrong news stories');
  }
  // Every live country dashboard must load this shared script.
  for (const p of ['itaukei', 'tongan', 'samoa', 'solomon-islands', 'vanuatu', 'hawaii', 'cook', 'fsm', 'nz', 'asm', 'png', 'plw']) {
    const h = fs.readFileSync(path.join(root, p + '-research-database-master.html'), 'utf8');
    assert.ok(/<script src="js\/country-news\.js\?v=[^>]*data-src="data\/[a-z]+-master-news\.json"/.test(h), p + ' dashboard does not load the news script');
  }
  console.log('Every named scholar gets each news story on their card.');
}, 200);
