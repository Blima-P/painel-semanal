const { test, describe, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, STORAGE_KEY } = require('./helpers');

let app;
const open = opts => (app = loadApp(opts));
afterEach(() => { app?.close(); app = null; });

const XSS = '<img src=x onerror="window.__pwned=1">';
const ATTR = 'x" onmouseover="window.__pwned=1" data-x="';
const ED_SUB = ['metas', 'habitos', 'fixas', 'demandas', 'eventos', 'pref', 'widget', 'backup', 'perigo'].map(p => 'ajustes/' + p);
const TABS = ['dia', 'semana', 'graficos', 'historico', 'ajustes', ...ED_SUB];

/** Estado válido (do próprio app) com uma semana no histórico, para servir de base. */
function baseState() {
  const a = loadApp();
  a.run(`
    state.week.days['2026-10-27'].habits['h-sono'] = true;
    state.week.days['2026-10-27'].study.aws = 1.5;
    state.week.days['2026-10-26'].demands.push({ id: 'd1', text: 'demanda', done: true });
    startNewWeek({ demands: [{ text: 'levada' }], goals: [{ area: 'saude', text: 'meta levada' }] });`);
  const s = a.json('state');
  a.close();
  return s;
}

/** Passa por todas as abas e páginas de Ajustes (com os <details> abertos e o modo Editar ligado) e roda `check` em cada uma. */
function eachTab(check = () => {}) {
  for (const tab of TABS) {
    app.view(tab);
    app.document.querySelectorAll('#app details').forEach(d => { d.open = true; });
    for (let b; (b = app.document.querySelector('#app [data-act="hist-open"][aria-expanded="false"]'));) b.dispatchEvent(new app.window.MouseEvent('click', { bubbles: true }));
    check(tab);
    const ed = app.document.querySelector('#app [data-act="toggle-edit"][aria-expanded="false"]');
    if (ed) { ed.dispatchEvent(new app.window.MouseEvent('click', { bubbles: true })); check(tab + ' (editar)'); }
  }
}

/** Abre o app com o estado salvo e renderiza todas as abas. */
function renderAll(stored, check) {
  open({ date: '2026-11-04', storage: { [STORAGE_KEY]: stored } });
  eachTab(check);
}

function assertNoInjection(tab = '') {
  const doc = app.document;
  assert.equal(doc.querySelectorAll('#app img, #app script, #app iframe, #itemForm img, #itemForm script').length, 0, `elemento injetado no DOM (aba ${tab})`);
  const withHandler = [...doc.querySelectorAll('#app *, #itemForm *')].filter(el => [...el.attributes].some(a => /^on/i.test(a.name)));
  assert.deepEqual(withHandler.map(el => el.outerHTML.slice(0, 120)), [], `atributo on* injetado (aba ${tab})`);
  assert.equal(app.window.__pwned, undefined);
}

async function importFile(text) {
  const w = app.window, input = app.document.getElementById('importFile');
  Object.defineProperty(input, 'files', { configurable: true, value: [new w.File([text], 'backup.json', { type: 'application/json' })] });
  const before = app.document.getElementById('toast').textContent;
  input.dispatchEvent(new w.Event('change'));
  for (let i = 0; i < 100 && app.document.getElementById('toast').textContent === before; i++) await new Promise(r => setTimeout(r, 10));
  return app.document.getElementById('toast').textContent;
}

describe('XSS via dados salvos/importados', () => {
  test('ícone, id e textos maliciosos não viram HTML em nenhuma aba', () => {
    const s = baseState();
    s.habits[0].icon = XSS;
    s.habits[1].id = ATTR;
    s.fixed[2][0].icon = XSS;
    s.settings.studySplit[0].id = ATTR;
    s.goals[0].id = ATTR;
    s.week.days['2026-11-04'].habits['h-agua'] = XSS;
    s.history[0].habits[0].icon = XSS;
    s.history[0].summary.goals.done = XSS;
    s.history[0].goals[0].done = XSS;
    renderAll(s, assertNoInjection);
    // a folha de edição também monta HTML com os dados: abre cada item malicioso nela
    app.view('ajustes/habitos');
    for (const id of [s.habits[0].id, ATTR]) {
      app.click(`#app [data-act="ed-item"][data-id="${app.window.CSS.escape(id)}"]`);
      assertNoInjection('folha ' + id);
      assert.equal(app.document.querySelector('#itemForm input[name=icon]').value, id === ATTR ? s.habits[1].icon : XSS);
      app.click('#itemForm .bar-x');
    }
    app.view('ajustes/metas');
    app.click(`#app [data-act="ed-item"][data-id="${app.window.CSS.escape(ATTR)}"]`);
    assertNoInjection('folha meta');
    assert.deepEqual(app.errors, []);
  });

  test('ícone malicioso aparece como texto (escapado), não some', () => {
    const s = baseState();
    s.habits.find(h => h.id === 'h-sono').icon = '<b>';
    renderAll(s);
    app.tab('dia');
    const btn = app.document.querySelector('button[data-act="toggle-habit"][data-id="h-sono"]');
    assert.match(btn.textContent, /<b>/);
    assert.equal(btn.querySelector('b'), null);
  });

  test('id com aspas continua funcionando ao marcar (data-* devolve o valor original)', () => {
    const s = baseState();
    s.habits.find(h => h.id === 'h-sono').id = 'a"b';
    open({ date: '2026-11-04', storage: { [STORAGE_KEY]: s } });
    app.click('button[data-act="toggle-habit"][data-id="a\\"b"]');
    assert.equal(app.saved().week.days['2026-11-04'].habits['a"b'], true);
  });
});

describe('sanitizeState', () => {
  test('backup válido volta idêntico (ida e volta)', () => {
    const s = baseState();
    open({ date: '2026-11-04', storage: { [STORAGE_KEY]: s } });
    assert.deepEqual(app.json('sanitizeState(JSON.parse(JSON.stringify(state)))'), app.json('state'));
    assert.deepEqual(app.json('state'), s);
  });

  test('tipos errados são corrigidos e o app não quebra', () => {
    const s = baseState();
    const day = s.week.days['2026-11-04'];
    Object.assign(day, { demands: 'oops', events: [null, 3, { text: 'sem id' }], habits: 5, study: { aws: 'abc', ingles: '1.5' }, gamePlayed: -50, fixedDone: [] });
    s.settings.studySplit = 'quebrado';
    s.settings.workDays = [0, 1, 9, 'x', 2.5];
    s.settings.waterGoalLiters = 'NaN';
    s.goals.push('lixo', { id: 'gx', area: 'inexistente', text: 42 });
    s.history.push({ start: 'ontem' }, { start: '2026-10-19', end: '2026-10-25', summary: null, days: 'x' });
    renderAll(s);
    assert.deepEqual(app.errors, []);
    const st = app.json('state');
    const d = st.week.days['2026-11-04'];
    assert.deepEqual([d.demands, d.events, d.habits, d.study, d.gamePlayed], [[], [], {}, { ingles: 1.5 }, 0]);
    assert.deepEqual(st.settings.workDays, [0, 1]);
    assert.equal(st.settings.waterGoalLiters, 6);
    assert.ok(st.settings.studySplit.length > 0, 'studySplit inválido volta ao padrão');
    assert.deepEqual(st.goals.find(g => g.id === 'gx'), { id: 'gx', area: 'trabalho', text: '42' });
    assert.equal(st.history.length, 2);
  });

  test('ids repetidos numa lista ficam só uma vez', () => {
    const s = baseState();
    s.goals.push({ ...s.goals[0], text: 'cópia' });
    open({ date: '2026-11-04', storage: { [STORAGE_KEY]: s } });
    assert.equal(app.run(`state.goals.filter(g => g.id === ${JSON.stringify(s.goals[0].id)}).length`), 1);
  });

  test('irrecuperável (schema/semana inválidos) devolve null', () => {
    open();
    assert.equal(app.run(`sanitizeState({ schema: 2, week: { start: '2026-10-26' } })`), null);
    assert.equal(app.run(`sanitizeState({ schema: 1, week: { start: '26/10/2026' } })`), null);
    assert.equal(app.run(`sanitizeState('texto')`), null);
  });

  test('backup antigo sem examDate pega a data do CONFIG', () => {
    const s = baseState();
    delete s.settings.examDate;
    open({ date: '2026-11-04', storage: { [STORAGE_KEY]: s } });
    assert.equal(app.run('state.settings.examDate'), app.run('CONFIG.settings.examDate'));
  });

  test('base malformado com CONFIG mais novo não deixa a tela em branco', () => {
    const s = baseState();
    s.configVersion = 0;
    s.base = { habits: 42, goals: [null, 'x'], fixed: 'quebrado', settings: 7, demands: { '2026-11-04': {} } };
    renderAll(s);
    assert.deepEqual(app.errors, []);
    assert.ok(app.document.querySelectorAll('#app *').length > 0);
    assert.equal(app.run('state.configVersion'), app.run('CONFIG.configVersion'));
  });

  test('textos longos e listas grandes voltam sem corte', () => {
    const s = baseState();
    const long = 'x'.repeat(5000);
    s.goals[0].text = long;
    s.habits[0].icon = '👨‍👩‍👧‍👦🏳️‍🌈';
    for (let i = 0; i < 1200; i++) s.goals.push({ id: `g${i}`, area: 'saude', text: `meta ${i}` });
    open({ date: '2026-11-04', storage: { [STORAGE_KEY]: s } });
    const st = app.json('state');
    assert.equal(st.goals[0].text, long);
    assert.equal(st.habits[0].icon, s.habits[0].icon);
    assert.equal(st.goals.length, s.goals.length);
  });

  test('ids reservados (__proto__, constructor) são descartados e não travam marcações', () => {
    const s = baseState();
    s.habits.push({ ...s.habits[0], id: '__proto__' }, { ...s.habits[0], id: 'constructor' });
    s.goals.push({ id: 'toString', area: 'saude', text: 'x' });
    s.week.days['2026-11-04'].habits = JSON.parse('{"__proto__": true, "h-sono": true}');
    s.history[0].habits.push({ id: 'constructor', label: 'x', icon: 'y' });
    renderAll(s);
    assert.deepEqual(app.errors, []);
    const st = app.json('state');
    for (const list of [st.habits, st.goals, st.history[0].habits]) {
      assert.deepEqual(list.filter(x => x.id in Object.prototype), []);
    }
    assert.deepEqual(st.week.days['2026-11-04'].habits, { 'h-sono': true });
    assert.equal(app.run(`Object.getPrototypeOf(state.week.days['2026-11-04'].habits) === Object.prototype`), true);
  });
});

describe('importar backup (Ajustes → Backup)', () => {
  test('backup malicioso é importado já limpo', async () => {
    const s = baseState();
    s.habits[0].icon = XSS;
    s.history[0].summary.goals.done = XSS;
    open({ date: '2026-11-04' });
    const msg = await importFile(JSON.stringify({ app: 'painel-semanal', state: s }));
    assert.match(msg, /importado/);
    eachTab(assertNoInjection);
    assert.equal(app.run('state.history.length'), 1);
  });

  test('arquivo inválido é recusado e mantém os dados atuais', async () => {
    open();
    app.click('button.check[data-act="toggle-habit"][data-id="h-sono"]');
    const msg = await importFile(JSON.stringify({ app: 'painel-semanal', state: { schema: 1, week: {} } }));
    assert.match(msg, /inválido/);
    assert.equal(app.run(`state.week.days['2026-10-28'].habits['h-sono']`), true);
  });
});
