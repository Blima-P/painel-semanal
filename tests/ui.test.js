// Testes do redesign iOS (navegação, Hoje, Ajustes e Progresso).
const { test, describe, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers');

let app;
const open = opts => (app = loadApp(opts));
afterEach(() => { app?.close(); app = null; });

describe('navegação (R1)', () => {
  test('tab bar tem 4 abas e não há botão de tema no cabeçalho', () => {
    open();
    const tabs = [...app.document.querySelectorAll('nav.tabs button[data-tab]')].map(b => b.dataset.tab);
    assert.deepEqual(tabs, ['dia', 'semana', 'progresso', 'ajustes']);
    assert.equal(app.document.getElementById('themeBtn'), null);
    assert.equal(app.document.querySelector('header.top button'), null);
  });

  test('Progresso alterna entre Gráficos e Histórico pelo segmento', () => {
    open();
    app.tab('progresso');
    assert.equal(app.document.getElementById('pageTitle').textContent, 'Progresso');
    const pressed = () => app.document.querySelector('.seg [aria-pressed="true"]').dataset.v;
    assert.equal(pressed(), 'graficos');
    assert.ok(app.document.querySelector('#app svg.chart'));
    app.view('historico');
    assert.equal(pressed(), 'historico');
    assert.match(app.document.getElementById('app').textContent, /Ainda não há semanas arquivadas/);
    app.tab('dia'); app.tab('progresso');
    assert.equal(pressed(), 'historico', 'lembra o último segmento');
    assert.deepEqual(app.errors, []);
  });

  test('tema é escolhido em Ajustes, aplica na hora e fica salvo', () => {
    open();
    app.tab('ajustes');
    app.click('#app .seg button[data-act="set-theme"][data-v="dark"]');
    assert.equal(app.document.documentElement.dataset.theme, 'dark');
    assert.equal(app.saved().settings.theme, 'dark');
    assert.equal(app.document.querySelector('.seg[data-seg="set-theme"] [aria-pressed="true"]').dataset.v, 'dark');
    app.click('#app .seg button[data-act="set-theme"][data-v="light"]');
    assert.equal(app.document.documentElement.dataset.theme, 'light');
    assert.equal(app.saved().settings.theme, 'light');
  });

  test('cada aba volta para a rolagem onde estava; tocar na aba ativa sobe ao topo', () => {
    open();
    const w = app.window, calls = [];
    const scrollY = y => Object.defineProperty(w, 'scrollY', { value: y, configurable: true });
    w.scrollTo = (x, y) => { calls.push(y); scrollY(y); };
    const pos = { dia: 640, semana: 120, progresso: 300, ajustes: 910 };
    for (const [tab, y] of Object.entries(pos)) { app.tab(tab); scrollY(y); }
    for (const [tab, y] of Object.entries(pos)) {
      app.tab(tab);
      assert.equal(calls.at(-1), y, `aba ${tab}`);
    }
    app.tab('ajustes');
    assert.equal(calls.at(-1), 0, 'tocar na aba ativa sobe ao topo');
    app.tab('dia'); app.tab('ajustes');
    assert.equal(calls.at(-1), 0, 'o topo também fica lembrado');
  });

  // rubber duck R1 (GPT + MAI): abrir um dia pela lista da Semana perdia a rolagem da Semana
  test('abrir um dia pela Semana vai ao topo de Hoje e, ao voltar, a Semana está onde estava', () => {
    open();
    const w = app.window, calls = [];
    const scrollY = y => Object.defineProperty(w, 'scrollY', { value: y, configurable: true });
    w.scrollTo = (x, y) => { calls.push(y); scrollY(y); };
    app.tab('semana'); scrollY(450);
    app.click('#app [data-act="open-day"][data-date="2026-10-30"]');
    assert.equal(app.run('ui.tab + " " + ui.day'), 'dia 2026-10-30');
    assert.equal(calls.at(-1), 0);
    app.tab('semana');
    assert.equal(calls.at(-1), 450);
  });

  // rubber duck R1 (MAI): o render recriava o segmento e o foco do teclado caía no <body>
  test('escolher um segmento pelo teclado mantém o foco no segmento escolhido', () => {
    open();
    app.tab('progresso');
    const btn = app.document.querySelector('#app [data-act="seg-prog"][data-v="historico"]');
    btn.focus();
    btn.dispatchEvent(new app.window.MouseEvent('click', { bubbles: true }));
    const active = app.document.activeElement;
    assert.equal(active?.dataset.v, 'historico');
    assert.equal(active.getAttribute('aria-pressed'), 'true');
    app.tab('ajustes');
    const dark = app.document.querySelector('#app [data-act="set-theme"][data-v="dark"]');
    dark.focus();
    dark.dispatchEvent(new app.window.MouseEvent('click', { bubbles: true }));
    assert.equal(app.document.activeElement?.dataset.v, 'dark');
  });
});
