// Carrega o index.html real num DOM simulado (jsdom), numa data fixa, para testar a lógica do app
// sem precisar quebrar o arquivo em módulos.
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const REAL_HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const STORAGE_KEY = 'painelSemanal.v1';

// Troca o CONFIG do index.html pelo CONFIG congelado de tests/fixtures/config.js,
// para os testes não dependerem das datas e metas que mudam toda segunda.
function withFixtureConfig(html) {
  const fixture = fs.readFileSync(path.join(__dirname, 'fixtures', 'config.js'), 'utf8');
  const start = html.indexOf('const CONFIG = {');
  const end = html.search(/\};\r?\n<\/script>/);
  if (start < 0 || end < start) throw new Error('não achei o bloco CONFIG no index.html');
  return html.slice(0, start) + fixture.slice(fixture.indexOf('const CONFIG = {')).trimEnd() + html.slice(end + 2);
}
const FIXTURE_HTML = withFixtureConfig(REAL_HTML);

/** Opções: date (AAAA-MM-DD ou null = hoje de verdade), storage, realConfig (usa o CONFIG do index.html). */
function loadApp({ date = '2026-10-28', storage = {}, realConfig = false } = {}) {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', e => errors.push(e));
  virtualConsole.on('error', (...a) => errors.push(new Error(a.join(' '))));

  const dom = new JSDOM(realConfig ? REAL_HTML : FIXTURE_HTML, {
    url: date ? `http://localhost/?data=${date}` : 'http://localhost/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole,
    beforeParse(win) {
      for (const [k, v] of Object.entries(storage)) {
        win.localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
      }
      // "Reduzir movimento" ligado: desliga animações (jsdom não tem Element.animate).
      win.matchMedia = q => ({ matches: /reduced-motion/.test(q), media: q, addEventListener() {}, removeEventListener() {} });
      win.CSS ||= {};
      win.CSS.escape ||= s => String(s).replace(/[^\w-]/g, c => '\\' + c);
      win.confirm = () => true;
      win.scrollTo = () => {};
      win.fetch = async () => { throw new TypeError('sem rede nos testes'); };
      // jsdom não implementa <dialog>.showModal/close: versão mínima (abre, fecha com returnValue e dispara "close").
      const D = win.HTMLDialogElement.prototype;
      D.showModal ||= function () { this.setAttribute('open', ''); };
      D.close ||= function (v) {
        if (!this.hasAttribute('open')) return;
        if (v !== undefined) this.returnValue = v;
        this.removeAttribute('open');
        this.dispatchEvent(new win.Event('close'));
      };
    }
  });

  const w = dom.window;
  const app = {
    window: w,
    document: w.document,
    errors,
    /** Executa código no escopo global do app (enxerga `state`, `CONFIG`, funções etc.). */
    run: code => w.eval(code),
    /** Igual ao run, mas devolve um objeto comum do Node (para usar em deepStrictEqual). */
    json: code => JSON.parse(w.eval(`JSON.stringify(${code}) ?? 'null'`)),
    click(selector) {
      const el = w.document.querySelector(selector);
      if (!el) throw new Error(`elemento não encontrado: ${selector}`);
      el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
      return el;
    },
    tab(name) { return app.click(`nav.tabs button[data-tab="${name}"]`); },
    /** Abre uma tela: as abas, 'graficos'/'historico' (segmento de Progresso) e 'ajustes/<página>'. */
    view(name) {
      if (name.startsWith('ajustes/')) {
        app.tab('ajustes');
        if (w.eval('ui.edPage')) app.tab('ajustes'); // tocar de novo na aba volta à raiz
        return app.click(`#app [data-act="ed-go"][data-page="${name.slice(8)}"]`);
      }
      if (name !== 'graficos' && name !== 'historico') return app.tab(name);
      if (w.eval('ui.tab') !== 'progresso') app.tab('progresso');
      return app.click(`#app .seg button[data-act="seg-prog"][data-v="${name}"]`);
    },
    saved: () => JSON.parse(w.localStorage.getItem(STORAGE_KEY)),
    close: () => w.close()
  };
  return app;
}

module.exports = { loadApp, ROOT, STORAGE_KEY };
