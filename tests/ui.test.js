// Testes do redesign iOS (navegação, Hoje, Ajustes e Progresso).
const { test, describe, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers');

let app;
const open = opts => (app = loadApp(opts));
afterEach(() => { app?.close(); app = null; });

describe('navegação (R1)', () => {
  test('tab bar tem 4 abas e o cabeçalho só tem o botão +', () => {
    open();
    const tabs = [...app.document.querySelectorAll('nav.tabs button[data-tab]')].map(b => b.dataset.tab);
    assert.deepEqual(tabs, ['dia', 'semana', 'progresso', 'ajustes']);
    assert.equal(app.document.getElementById('themeBtn'), null);
    assert.deepEqual([...app.document.querySelectorAll('header.top button')].map(b => b.id), ['addBtn']);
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

describe('Hoje (R2)', () => {
  const D = '2026-10-28';
  const setEvents = list => app.run(`state.week.days['${D}'].events = ${JSON.stringify(list)}; commit();`);
  const texts = sel => [...app.document.querySelectorAll(sel)].map(e => e.textContent.trim());
  const sheet = () => app.document.getElementById('itemDlg');
  const form = () => app.document.getElementById('itemForm');
  const submit = () => form().requestSubmit(form().querySelector('.bar-ok'));
  const toastTxt = () => app.document.getElementById('toast').textContent;

  // rubber duck R2 (GPT): sem a preferência salva, o botão saía com aria-pressed="undefined"
  test('"Ocultar concluídos" tem aria-pressed válido mesmo sem a preferência salva', () => {
    open();
    assert.equal(app.run('state.settings.hideDone'), undefined);
    assert.equal(app.document.querySelector('#app [data-act="toggle-hide-done"]').getAttribute('aria-pressed'), 'false');
  });

  // rubber duck R2 (GPT): com animação, o item concluído ficava no DOM depois de "sair"
  test('com animação, o item concluído some ao fim da saída e o foco vai para a linha seguinte', () => {
    open();
    app.window.Element.prototype.animate = () => ({ finished: Promise.resolve(), cancel() {} }); // jsdom não tem Web Animations
    app.run('RM.matches = false; state.settings.hideDone = true; commit();');
    const sel = id => `#app button.check[data-act="toggle-habit"][data-id="${id}"]`;
    const ids = [...app.document.querySelectorAll('#app .area-habitos button.check[data-act="toggle-habit"]')].map(b => b.dataset.id);
    const btn = app.document.querySelector(sel(ids[0]));
    btn.focus();
    btn.dispatchEvent(new app.window.MouseEvent('click', { bubbles: true }));
    const lv = app.document.querySelector(sel(ids[0]));
    assert.ok(lv.classList.contains('leaving'), 'fica um instante para animar');
    const end = new app.window.Event('animationend', { bubbles: true });
    Object.defineProperty(end, 'animationName', { value: 'leave' });
    lv.dispatchEvent(end);
    assert.equal(app.document.querySelector(sel(ids[0])), null);
    assert.match(app.document.querySelector('#app .area-habitos .done-note').textContent, /1 concluído/);
    assert.equal(app.document.activeElement?.dataset.id, ids[1]);
    assert.deepEqual(app.errors, []);
  });

  test('horário de compromisso é validado (no sanitize e, portanto, no backup)', () => {
    open();
    const s = app.json(`(() => { const s = JSON.parse(JSON.stringify(state));
      s.week.days['${D}'].events = [{ id: 'a', text: 'A', time: '25:00' }, { id: 'b', text: 'B', time: '09:30' }, { id: 'c', text: 'C', time: 930 }, { id: 'd', text: 'D', time: '9:60' }];
      return sanitizeState(s).week.days['${D}'].events; })()`);
    assert.deepEqual(s, [{ id: 'a', text: 'A' }, { id: 'b', text: 'B', time: '09:30' }, { id: 'c', text: 'C' }, { id: 'd', text: 'D' }]);
    assert.equal(app.run(`sanitizeState(state).settings.workStartTime`), app.run('state.settings.workStartTime'));
  });

  test('agenda lista compromissos por horário (sem horário no fim) e some quando não há nenhum', () => {
    open();
    assert.equal(app.document.querySelector('#app .agenda'), null);
    setEvents([{ id: 'x', text: 'Sem hora' }, { id: 'b', text: 'Reunião', time: '14:00' }, { id: 'y', text: 'Prazo' }, { id: 'a', text: 'Dentista', time: '08:00' }]);
    assert.deepEqual(texts('#app .agenda .ag-x'), ['Dentista', 'Reunião', 'Sem hora', 'Prazo']);
    assert.deepEqual(texts('#app .agenda .ag-t'), ['08:00', '14:00', '—', '—']);
    assert.ok(!/Compromissos e prazos/.test(app.document.getElementById('app').textContent), 'banner antigo saiu');
    app.tab('semana');
    assert.match(app.document.querySelector(`#app [data-act="open-day"][data-date="${D}"]`).textContent, /4 compromissos/);
    assert.deepEqual(app.errors, []);
  });

  test('ocultar concluídos esconde os itens feitos, conta quantos e fica salvo', () => {
    open();
    const sono = '#app button.check[data-act="toggle-habit"][data-id="h-sono"]';
    app.click(sono);
    app.click('#app [data-act="toggle-hide-done"]');
    assert.equal(app.saved().settings.hideDone, true);
    assert.equal(app.document.querySelector(sono), null);
    assert.match(app.document.querySelector('#app .area-habitos .done-note').textContent, /1 concluído/);
    assert.equal(app.document.querySelector('#app [data-act="toggle-hide-done"]').getAttribute('aria-pressed'), 'true');
    const saved = app.saved(); app.close();
    open({ storage: { 'painelSemanal.v1': saved } });
    assert.equal(app.document.querySelector(sono), null, 'continua oculto depois de reabrir');
    app.click('#app [data-act="toggle-hide-done"]');
    assert.ok(app.document.querySelector(sono));
    assert.equal(app.saved().settings.hideDone, false);
  });

  test('botão + cria tarefa ou compromisso pela folha, no dia escolhido', () => {
    open();
    app.click('#addBtn');
    assert.ok(sheet().hasAttribute('open'));
    assert.equal(form().elements.date.value, D, 'começa no dia aberto');
    assert.equal(form().querySelector('input[name=kind]:checked').value, 'demand');
    form().elements.text.value = '  Enviar relatório  ';
    submit();
    assert.ok(!sheet().hasAttribute('open'));
    assert.deepEqual(app.saved().week.days[D].demands.at(-1).text, 'Enviar relatório');
    assert.match(toastTxt(), /Adicionado em Qua 28\/10/);

    app.click('#addBtn');
    form().querySelector('input[name=kind][value=event]').click();
    assert.equal(form().dataset.kind, 'event');
    form().elements.text.value = 'Dentista';
    form().elements.date.value = '2026-10-30';
    form().elements.time.value = '09:00';
    submit();
    const ev = app.saved().week.days['2026-10-30'].events.at(-1);
    assert.equal(ev.text, 'Dentista'); assert.equal(ev.time, '09:00');

    app.click('#addBtn');
    form().elements.text.value = '   ';
    submit();
    assert.ok(sheet().hasAttribute('open'), 'título só com espaços não salva');
    form().requestSubmit(form().querySelector('.bar-x'));
    assert.ok(!sheet().hasAttribute('open'));
    assert.equal(app.saved().week.days[D].demands.filter(x => !x.text.trim()).length, 0);
    assert.deepEqual(app.errors, []);
  });

  test('tocar num compromisso abre a edição; mudar o dia move o item', () => {
    open();
    setEvents([{ id: 'a', text: 'Dentista', time: '08:00' }]);
    app.click('#app .ag-row[data-id="a"]');
    assert.equal(form().elements.text.value, 'Dentista');
    assert.equal(form().elements.time.value, '08:00');
    assert.equal(form().querySelector('input[name=kind]'), null, 'na edição o tipo não muda');
    form().elements.text.value = 'Dentista (retorno)';
    form().elements.date.value = '2026-10-29';
    form().elements.time.value = '';
    submit();
    const days = app.saved().week.days;
    assert.deepEqual(days[D].events, []);
    assert.deepEqual(days['2026-10-29'].events.at(-1), { id: 'a', text: 'Dentista (retorno)' });
    assert.match(toastTxt(), /Movido para Qui 29\/10/);
  });

  test('apagar oferece Desfazer, que devolve o item na mesma posição', () => {
    open();
    app.run(`state.week.days['${D}'].demands = [{ id: 'd1', text: 'Um', done: false }, { id: 'd2', text: 'Dois', done: true }, { id: 'd3', text: 'Três', done: false }]; commit();`);
    app.click('#app .swipe-del[data-id="d2"]');
    assert.deepEqual(app.saved().week.days[D].demands.map(x => x.id), ['d1', 'd3']);
    const undo = app.document.querySelector('#toast .toast-act');
    assert.equal(undo.textContent, 'Desfazer');
    undo.click();
    assert.deepEqual(app.saved().week.days[D].demands, [{ id: 'd1', text: 'Um', done: false }, { id: 'd2', text: 'Dois', done: true }, { id: 'd3', text: 'Três', done: false }]);
  });

  test('deslizar abre o Apagar sem marcar o item; deslize longo apaga', () => {
    open();
    app.run(`state.week.days['${D}'].demands = [{ id: 'd1', text: 'Um', done: false }, { id: 'd2', text: 'Dois', done: false }]; commit();`);
    const w = app.window;
    const drag = (id, dx) => {
      const row = app.document.querySelector(`#app .swipe[data-id="${id}"]`), btn = row.querySelector('.check');
      Object.defineProperty(row, 'offsetWidth', { value: 375, configurable: true });
      const ev = (type, x) => btn.dispatchEvent(new w.PointerEvent(type, { bubbles: true, pointerId: 1, clientX: x, clientY: 100, button: 0 }));
      ev('pointerdown', 300); ev('pointermove', 290 + dx / 2); ev('pointermove', 300 + dx); ev('pointerup', 300 + dx);
      btn.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
      return row;
    };
    const row = drag('d1', -100);
    assert.ok(row.classList.contains('open'));
    assert.equal(app.saved().week.days[D].demands[0].done, false, 'o clique do arraste não marca');
    drag('d2', 0);
    assert.ok(!row.classList.contains('open'), 'tocar em outra linha fecha a aberta');
    assert.equal(app.saved().week.days[D].demands[1].done, false, '…sem marcar a outra');
    drag('d2', -300);
    assert.deepEqual(app.saved().week.days[D].demands.map(x => x.id), ['d1']);
    assert.deepEqual(app.errors, []);
  });

  // --- rubber duck R2 (MAI) ---
  const noAnim = () => { app.window.Element.prototype.animate = () => ({ finished: Promise.resolve(), cancel() {} }); };
  const dem = list => app.run(`state.week.days['${D}'].demands = ${JSON.stringify(list)}; commit();`);

  test('toque duplo em Adicionar enquanto a folha desce cria um item só', () => {
    open(); noAnim();
    app.run('RM.matches = false');
    app.click('#addBtn');
    form().elements.text.value = 'Uma vez';
    submit(); submit();
    assert.equal(app.saved().week.days[D].demands.filter(x => x.text === 'Uma vez').length, 1);
  });

  test('tarefa tem "Editar" ao deslizar: abre a folha e permite mudar texto e dia', () => {
    open();
    dem([{ id: 'd1', text: 'Relatório', done: true }]);
    app.click('#app .swipe-edit[data-id="d1"]');
    assert.ok(sheet().hasAttribute('open'));
    assert.equal(form().elements.text.value, 'Relatório');
    form().elements.text.value = 'Relatório final';
    form().elements.date.value = '2026-10-30';
    submit();
    const days = app.saved().week.days;
    assert.deepEqual(days[D].demands, []);
    assert.deepEqual(days['2026-10-30'].demands.at(-1), { id: 'd1', text: 'Relatório final', done: true });
  });

  test('ocultar concluídos também esconde água e estudos que bateram a meta', () => {
    open();
    app.run(`const d = state.week.days['${D}']; d.habits['h-agua'] = bottlesGoal(); state.settings.studySplit.forEach(s => d.study[s.id] = s.hours); state.settings.hideDone = true; commit();`);
    assert.equal(app.document.querySelector(`#app [data-fk="w-${D}-row"]`), null, 'água completa some');
    assert.equal(app.document.querySelectorAll('#app .area-estudos .counter-row').length, 0, 'estudos completos somem');
    assert.match(app.document.querySelector('#app .area-estudos .done-note').textContent, /concluído/);
    assert.deepEqual(app.errors, []);
  });

  test('"Apagar" responde ao toque logo depois de deslizar', () => {
    open();
    dem([{ id: 'd1', text: 'Um', done: false }, { id: 'd2', text: 'Dois', done: false }]);
    const row = app.document.querySelector('#app .swipe[data-id="d1"]'), btn = row.querySelector('.check');
    Object.defineProperty(row, 'offsetWidth', { value: 375, configurable: true });
    const ev = (type, x) => btn.dispatchEvent(new app.window.PointerEvent(type, { bubbles: true, pointerId: 1, clientX: x, clientY: 100, button: 0 }));
    ev('pointerdown', 300); ev('pointermove', 250); ev('pointermove', 120); ev('pointerup', 120);
    assert.ok(row.classList.contains('open'));
    app.click('#app .swipe-del[data-id="d1"]');
    assert.deepEqual(app.saved().week.days[D].demands.map(x => x.id), ['d2']);
  });

  test('ao ocultar o último item concluído (sem animação), o foco não cai no vazio', () => {
    open();
    dem([{ id: 'd1', text: 'Única', done: false }]);
    app.run('state.settings.hideDone = true; commit();');
    const b = app.document.querySelector('#app button.check[data-act="toggle-demand"]');
    b.focus(); b.click();
    assert.equal(app.document.querySelector('#app button.check[data-act="toggle-demand"]'), null);
    assert.notEqual(app.document.activeElement, app.document.body);
    assert.ok(app.document.getElementById('app').contains(app.document.activeElement));
  });

  test('"Desfazer" vencido sai do foco (aviso fica inerte ao sumir)', async () => {
    open();
    dem([{ id: 'd1', text: 'Um', done: false }]);
    const st = app.window.setTimeout;
    app.window.setTimeout = (fn, ms, ...a) => st(fn, ms >= 2600 ? 0 : ms, ...a);
    app.click('#app .swipe-del[data-id="d1"]');
    const t = app.document.getElementById('toast');
    assert.ok(!t.hasAttribute('inert'), 'visível, o Desfazer funciona');
    await new Promise(r => setTimeout(r, 20));
    assert.ok(!t.classList.contains('show'));
    assert.ok(t.hasAttribute('inert'));
  });
});
