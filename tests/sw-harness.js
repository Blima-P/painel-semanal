// Roda o sw.js real num contexto `vm`, com `caches`, `fetch` e `Response` simulados.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const ROOT = path.join(__dirname, '..');
const SW_PATH = path.join(ROOT, 'sw.js');
const LOCK_PATH = path.join(__dirname, 'sw-assets.lock.json');
const SCOPE = 'https://blima-p.github.io/painel-semanal/';

class FakeResponse {
  constructor(body, status = 200) { this.body = body; this.status = status; this.ok = status >= 200 && status < 300; this.type = 'basic'; }
  clone() { return new FakeResponse(this.body, this.status); }
  static error() { const r = new FakeResponse(null, 0); r.type = 'error'; return r; }
}

const href = k => new URL(typeof k === 'string' ? k : k.url, SCOPE).href;

/** Carrega o sw.js. `net(url)` devolve [status, corpo] ou lança (offline); `seed` pré-carrega o cache. */
function loadSW({ net = () => { throw new TypeError('offline'); }, seed = {}, cacheName } = {}) {
  const listeners = {};
  const store = new Map();
  const fetched = [];
  const fetch = async req => {
    const url = href(req);
    fetched.push(url);
    const [status, body] = net(url);
    return new FakeResponse(body, status);
  };
  const bucket = name => { if (!store.has(name)) store.set(name, new Map()); return store.get(name); };
  const caches = {
    open: async name => {
      const m = bucket(name);
      return {
        put: async (k, r) => { m.set(href(k), r); },
        match: async k => m.get(href(k)),
        addAll: async list => {
          const res = await Promise.all(list.map(fetch));
          if (res.some(r => !r.ok)) throw new TypeError('addAll: resposta não ok');
          list.forEach((k, i) => m.set(href(k), res[i]));
        }
      };
    },
    match: async k => { for (const m of store.values()) if (m.has(href(k))) return m.get(href(k)); },
    keys: async () => [...store.keys()],
    delete: async name => store.delete(name)
  };
  const ctx = {
    caches, fetch, Response: FakeResponse, URL, console,
    location: new URL('sw.js', SCOPE),
    addEventListener: (type, fn) => { listeners[type] = fn; },
    skipWaiting: () => {},
    clients: { claim: async () => {} }
  };
  ctx.self = ctx;
  vm.createContext(ctx);
  const consts = vm.runInContext(`${fs.readFileSync(SW_PATH, 'utf8')}\n;({ CACHE, ASSETS, NETWORK_FIRST: typeof NETWORK_FIRST === 'undefined' ? [] : NETWORK_FIRST })`, ctx);
  const name = cacheName || consts.CACHE;
  for (const [k, body] of Object.entries(seed)) bucket(name).set(href(k), new FakeResponse(body));

  const dispatch = async (type, extra) => {
    const waits = [];
    let responded;
    listeners[type]({ ...extra, waitUntil: p => waits.push(p), respondWith: p => { responded = p; } });
    const res = await responded;
    await Promise.all(waits);
    return res;
  };
  return {
    ...consts,
    fetched,
    /** Simula um request do app. Devolve a resposta, ou `undefined` se o SW deixou passar direto. */
    request: (url, { mode = 'no-cors', method = 'GET' } = {}) => dispatch('fetch', { request: { url: href(url), mode, method } }),
    install: () => dispatch('install'),
    activate: () => dispatch('activate'),
    cached: async k => (await (await caches.open(name)).match(k))?.body,
    cacheNames: () => caches.keys(),
    seedCache: (n, k, body) => bucket(n).set(href(k), new FakeResponse(body))
  };
}

/** Arquivos servidos cache-first (só eles exigem trocar o CACHE quando mudam). */
function cacheFirstAssets({ ASSETS, NETWORK_FIRST }) {
  const skip = new Set([href('./'), href('./index.html'), ...NETWORK_FIRST.map(href)]);
  return ASSETS.filter(a => !skip.has(href(a)));
}

/** Hash dos assets cache-first + da própria lista ASSETS. Quebras de linha normalizadas (Windows × CI). */
function assetsHash(consts) {
  const h = crypto.createHash('sha256');
  h.update(JSON.stringify(consts.ASSETS));
  for (const a of cacheFirstAssets(consts)) {
    let buf = fs.readFileSync(path.join(ROOT, a));
    if (/\.(svg|js|json|html|css|txt)$/i.test(a)) buf = Buffer.from(buf.toString('utf8').replace(/\r\n/g, '\n'));
    h.update(a).update('\0').update(buf);
  }
  return h.digest('hex');
}

module.exports = { loadSW, cacheFirstAssets, assetsHash, ROOT, SW_PATH, LOCK_PATH, SCOPE };
