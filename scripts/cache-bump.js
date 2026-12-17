// Aumenta o CACHE do sw.js (painel-vN → painel-vN+1) e grava o hash dos ícones em tests/sw-assets.lock.json.
// Rode depois de trocar um ícone ou a lista ASSETS:  npm run cache:bump
const fs = require('node:fs');
const { loadSW, assetsHash, SW_PATH, LOCK_PATH } = require('../tests/sw-harness');

const src = fs.readFileSync(SW_PATH, 'utf8');
const re = /const CACHE = 'painel-v(\d+)';/;
const m = src.match(re);
if (!m) { console.error("Não achei `const CACHE = 'painel-vN';` no sw.js"); process.exit(1); }
const cache = `painel-v${Number(m[1]) + 1}`;
fs.writeFileSync(SW_PATH, src.replace(re, `const CACHE = '${cache}';`));

const hash = assetsHash(loadSW());
fs.writeFileSync(LOCK_PATH, JSON.stringify({ cache, hash }, null, 2) + '\n');
console.log(`CACHE → ${cache}`);
