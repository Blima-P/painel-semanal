const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadSW, cacheFirstAssets, assetsHash, ROOT, LOCK_PATH } = require('./sw-harness');

const online = (map = {}) => url => {
  for (const [suffix, res] of Object.entries(map)) if (url.endsWith(suffix)) return res;
  return [200, `rede:${url.split('/').pop() || 'raiz'}`];
};
const offline = () => { throw new TypeError('offline'); };

describe('navegação (index.html)', () => {
  test('com rede: devolve a página nova e atualiza a cópia offline', async () => {
    const sw = loadSW({ net: online({ '/painel-semanal/': [200, 'nova'] }), seed: { './index.html': 'velha' } });
    const res = await sw.request('./', { mode: 'navigate' });
    assert.equal(res.body, 'nova');
    assert.equal(await sw.cached('./index.html'), 'nova');
  });

  test('404/500 do servidor não substitui a cópia boa e o app abre a versão guardada', async () => {
    for (const status of [404, 500]) {
      const sw = loadSW({ net: () => [status, 'erro'], seed: { './index.html': 'boa' } });
      const res = await sw.request('./', { mode: 'navigate' });
      assert.equal(res.body, 'boa');
      assert.equal(await sw.cached('./index.html'), 'boa');
    }
  });

  test('404 sem cópia guardada devolve o próprio 404 e não grava nada', async () => {
    const sw = loadSW({ net: () => [404, 'não achei'] });
    const res = await sw.request('./', { mode: 'navigate' });
    assert.equal(res.status, 404);
    assert.equal(await sw.cached('./index.html'), undefined);
  });

  test('offline: cai no index.html guardado, ou em ./ se só ele existir', async () => {
    let sw = loadSW({ net: offline, seed: { './index.html': 'guardada' } });
    assert.equal((await sw.request('./', { mode: 'navigate' })).body, 'guardada');
    sw = loadSW({ net: offline, seed: { './': 'raiz' } });
    assert.equal((await sw.request('./', { mode: 'navigate' })).body, 'raiz');
  });

  test('offline sem nada guardado devolve erro de rede (não undefined)', async () => {
    const sw = loadSW({ net: offline });
    assert.equal((await sw.request('./', { mode: 'navigate' })).type, 'error');
  });
});

describe('widget.js e manifest.json (rede primeiro)', () => {
  for (const file of ['widget.js', 'manifest.json']) {
    test(`${file}: com rede vem a versão nova, mesmo com cópia velha no cache`, async () => {
      const sw = loadSW({ net: online(), seed: { [`./${file}`]: 'velho' } });
      assert.equal((await sw.request(file)).body, `rede:${file}`);
      assert.equal(await sw.cached(file), `rede:${file}`);
    });

    test(`${file}: offline ou com erro do servidor usa a cópia guardada`, async () => {
      for (const net of [offline, () => [500, 'erro']]) {
        const sw = loadSW({ net, seed: { [`./${file}`]: 'guardado' } });
        assert.equal((await sw.request(file)).body, 'guardado');
        assert.equal(await sw.cached(file), 'guardado');
      }
    });
  }
});

describe('ícones (cache primeiro)', () => {
  test('usa o cache sem ir à rede', async () => {
    const sw = loadSW({ net: online(), seed: { './icon-192.png': 'png' } });
    assert.equal((await sw.request('icon-192.png')).body, 'png');
    assert.deepEqual(sw.fetched, []);
  });

  test('sem cache: busca na rede; 404 não entra no cache', async () => {
    const sw = loadSW({ net: online({ 'icon-512.png': [404, 'x'] }) });
    assert.equal((await sw.request('icon-192.png')).body, 'rede:icon-192.png');
    assert.equal(await sw.cached('icon-192.png'), 'rede:icon-192.png');
    assert.equal((await sw.request('icon-512.png')).status, 404);
    assert.equal(await sw.cached('icon-512.png'), undefined);
  });

  test('offline e sem cache: erro de rede explícito (sem rejeição solta)', async () => {
    const sw = loadSW({ net: offline });
    assert.equal((await sw.request('icon-192.png')).type, 'error');
  });

  test('ignora POST e outros domínios (api.github.com passa direto)', async () => {
    const sw = loadSW({ net: online() });
    assert.equal(await sw.request('https://api.github.com/gists/1'), undefined);
    assert.equal(await sw.request('./', { method: 'POST' }), undefined);
  });
});

describe('instalação, versão e assets', () => {
  test('instala todos os ASSETS e, ao ativar, apaga caches antigos', async () => {
    const sw = loadSW({ net: online() });
    sw.seedCache('painel-v1', './index.html', 'antiga');
    await sw.install();
    for (const a of sw.ASSETS) assert.ok(await sw.cached(a), `não instalou ${a}`);
    await sw.activate();
    assert.deepEqual(await sw.cacheNames(), [sw.CACHE]);
  });

  test('todo arquivo de ASSETS existe no repositório', () => {
    const { ASSETS } = loadSW();
    for (const a of ASSETS.filter(a => a !== './')) assert.ok(fs.existsSync(path.join(ROOT, a)), `${a} não existe`);
  });

  test('ícones mudaram → CACHE precisa mudar (rode `npm run cache:bump`)', () => {
    const consts = loadSW();
    const lock = JSON.parse(fs.readFileSync(LOCK_PATH, 'utf8'));
    const hint = 'Rode `npm run cache:bump` e commite o sw.js e o tests/sw-assets.lock.json.';
    assert.equal(assetsHash(consts), lock.hash, `Os arquivos cache-first (${cacheFirstAssets(consts).join(', ')}) mudaram. ${hint}`);
    assert.equal(consts.CACHE, lock.cache, `O CACHE do sw.js não bate com o lock. ${hint}`);
  });
});
