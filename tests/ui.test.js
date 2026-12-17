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
    assert.deepEqual([...app.document.querySelectorAll('header.top button:not([hidden])')].map(b => b.id), ['addBtn']);
  });

  test('Progresso alterna entre Gráficos e Histórico pelo segmento', () => {
    open();
    app.tab('progresso');
    assert.equal(app.document.getElementById('pageTitle').textContent, 'Progresso');
    const pressed = () => app.document.querySelector('.seg [aria-pressed="true"]').dataset.v;
    assert.equal(pressed(), 'graficos');
    assert.ok(app.document.querySelector('#app .dbars'));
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

describe('Ajustes (R3)', () => {
  const form = () => app.document.getElementById('itemForm');
  const sheetOpen = () => app.document.getElementById('itemDlg').hasAttribute('open');
  const submit = () => form().requestSubmit(form().querySelector('.bar-ok'));
  const toastTxt = () => app.document.getElementById('toast').textContent;
  const title = () => app.document.getElementById('pageTitle').textContent;
  const ids = key => [...app.document.querySelectorAll(`#app .lr-list[data-key="${key}"] > .lr`)].map(r => r.dataset.id);
  const editOn = () => app.click('#app [data-act="toggle-edit"][aria-expanded="false"]');

  test('raiz lista as páginas; entrar e voltar preserva rolagem e devolve o foco', () => {
    open();
    const w = app.window, calls = [];
    const scrollY = y => Object.defineProperty(w, 'scrollY', { value: y, configurable: true });
    w.scrollTo = (x, y) => { calls.push(y); scrollY(y); };
    app.tab('ajustes');
    const pages = [...app.document.querySelectorAll('#app [data-act="ed-go"]')].map(b => b.dataset.page);
    assert.deepEqual(pages, ['metas', 'habitos', 'fixas', 'demandas', 'eventos', 'pref', 'widget', 'backup', 'perigo']);
    const back = app.document.getElementById('backBtn');
    assert.ok(back.hidden);
    scrollY(420);
    app.click('#app [data-act="ed-go"][data-page="habitos"]');
    assert.equal(title(), 'Hábitos');
    assert.ok(!back.hidden && app.document.body.classList.contains('has-back'));
    assert.equal(calls.at(-1), 0, 'subpágina abre no topo');
    assert.equal(app.document.activeElement, back, 'foco vai para o Voltar');
    back.click();
    assert.equal(title(), 'Ajustes');
    assert.ok(back.hidden && !app.document.body.classList.contains('has-back'));
    assert.equal(calls.at(-1), 420, 'volta para a rolagem da raiz');
    assert.equal(app.document.activeElement?.dataset.page, 'habitos');
    assert.deepEqual(app.errors, []);
  });

  test('tocar de novo em Ajustes numa subpágina volta à raiz; trocar de aba mantém a subpágina', () => {
    open();
    app.view('ajustes/metas');
    app.tab('dia'); app.tab('ajustes');
    assert.equal(title(), 'Metas semanais', 'voltar à aba mantém onde estava');
    app.tab('ajustes');
    assert.equal(title(), 'Ajustes');
    assert.ok(app.document.querySelector('#app [data-act="ed-go"]'));
  });

  test('editar meta pela folha: título obrigatório, área e Salvo', () => {
    open();
    app.view('ajustes/metas');
    app.click('#app [data-act="ed-item"][data-id="g-aws-d3"]');
    assert.ok(sheetOpen());
    assert.equal(app.document.getElementById('itTitle').textContent, 'Editar meta');
    assert.equal(form().querySelector('input[name=icon]'), null, 'meta não tem ícone');
    form().elements.text.value = '   ';
    submit();
    assert.ok(sheetOpen(), 'vazio não salva');
    assert.match(toastTxt(), /Escreva um título/);
    form().elements.text.value = 'Revisar Domínio 3';
    form().elements.area.value = 'saude';
    submit();
    assert.ok(!sheetOpen());
    const g = app.saved().goals.find(x => x.id === 'g-aws-d3');
    assert.deepEqual([g.text, g.area], ['Revisar Domínio 3', 'saude']);
    assert.match(toastTxt(), /Salvo/);
    assert.match(app.document.querySelector('#app [data-act="ed-item"][data-id="g-aws-d3"]').textContent, /Revisar Domínio 3\s*Saúde/);
  });

  test('novo hábito pela folha nasce ativo, com ícone padrão e marcável em Hoje', () => {
    open();
    app.view('ajustes/habitos');
    app.click('#app [data-act="ed-new"][data-key="habits"]');
    assert.equal(app.document.getElementById('itTitle').textContent, 'Novo hábito');
    assert.ok(form().elements.enabled.checked);
    form().elements.text.value = 'Meditar';
    form().elements.when.value = 'training';
    submit();
    const h = app.saved().habits.at(-1);
    assert.deepEqual({ ...h, id: 0 }, { id: 0, type: 'check', custom: true, label: 'Meditar', icon: '⭐', when: 'training', enabled: true });
    assert.match(toastTxt(), /Adicionado/);
    app.tab('dia');
    assert.ok(app.document.querySelector(`#app button.check[data-act="toggle-habit"][data-id="${h.id}"]`));
  });

  test('editar hábito: ícone, quando e a chave Ativo; a chave da lista também liga/desliga', () => {
    open();
    app.view('ajustes/habitos');
    app.click('#app [data-act="ed-item"][data-id="h-sono"]');
    form().elements.icon.value = '🛌';
    form().elements.enabled.checked = false;
    submit();
    let h = app.saved().habits.find(x => x.id === 'h-sono');
    assert.deepEqual([h.icon, h.enabled, h.label], ['🛌', false, 'Dormir 7 a 8 horas']);
    const sw = '#app .switch[data-act="toggle-enabled"][data-id="h-sono"]';
    assert.equal(app.document.querySelector(sw).getAttribute('aria-pressed'), 'false');
    app.document.querySelector(sw).focus();
    app.click(sw);
    assert.equal(app.saved().habits.find(x => x.id === 'h-sono').enabled, true);
    assert.equal(app.document.activeElement?.dataset.fk, 'sw-h-sono', 'foco fica na chave');
  });

  test('apagar pelo modo Editar e pela folha oferece Desfazer', () => {
    open();
    app.view('ajustes/fixas');
    editOn();
    assert.ok(app.document.querySelector('#app .lr-del'));
    app.click('#app .lr-del[data-key="fixed:0"][data-id="fx-academia"]');
    assert.deepEqual(app.saved().fixed[0].map(x => x.id), ['fx-muay']);
    app.click('#toast .toast-act');
    assert.deepEqual(app.saved().fixed[0].map(x => x.id), ['fx-muay', 'fx-academia']);
    app.click('#app [data-act="ed-item"][data-key="fixed:1"][data-id="fx-correr"]');
    app.click('#itemForm [data-sheet-del]');
    assert.ok(!sheetOpen());
    assert.deepEqual(app.saved().fixed[1].map(x => x.id), ['fx-academia']);
    assert.equal(app.document.querySelector('#toast .toast-act')?.textContent, 'Desfazer');
  });

  test('reordenar pelo teclado (setas na alça) e anunciar a posição', () => {
    open();
    app.view('ajustes/metas');
    assert.equal(app.document.querySelector('#app .lr-grip'), null, 'alça só no modo Editar');
    editOn();
    const before = ids('goals');
    const grip = () => app.document.querySelector('#app .lr-grip[data-id="g-trab-demandas"]');
    grip().focus();
    grip().dispatchEvent(new app.window.KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    assert.deepEqual(app.saved().goals.slice(0, 2).map(g => g.id), ['g-trab-demandas', 'g-trab-horario']);
    assert.match(toastTxt(), new RegExp(`Posição 1 de ${before.length}$`));
    assert.equal(app.document.activeElement, grip(), 'foco continua na alça');
    grip().dispatchEvent(new app.window.KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    assert.deepEqual(ids('goals'), ['g-trab-demandas', 'g-trab-horario', ...before.slice(2)], 'no topo não sai do lugar');
  });

  test('reordenar arrastando a alça (pointer)', () => {
    open();
    app.view('ajustes/habitos');
    editOn();
    const w = app.window;
    w.Element.prototype.getBoundingClientRect = function () {
      const rows = this.parentElement ? [...this.parentElement.children].filter(e => e.classList.contains('lr')) : [];
      const i = Math.max(0, rows.indexOf(this));
      return { top: i * 50, height: 50, bottom: i * 50 + 50, left: 0, right: 300, width: 300 };
    };
    const ev = (type, el, y) => el.dispatchEvent(new w.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, clientY: y, button: 0 }));
    const grip = app.document.querySelector('#app .lr-grip[data-id="h-agua"]');
    ev('pointerdown', grip, 25);
    assert.ok(grip.closest('.lr').classList.contains('lift'));
    ev('pointermove', grip, 25 + 110);
    const rows = [...app.document.querySelectorAll('#app .lr-list[data-key="habits"] > .lr')];
    assert.equal(rows[1].style.transform, 'translateY(-50px)', 'as de baixo sobem para abrir espaço');
    ev('pointerup', grip, 25 + 110);
    assert.deepEqual(app.saved().habits.slice(0, 3).map(h => h.id), ['h-sono', 'h-exercicio', 'h-agua']);
    assert.equal(app.document.querySelector('#app .lr.lift'), null);
    assert.deepEqual(app.errors, []);
  });

  test('card Saúde no modo Editar cria override só daquele dia', () => {
    open();
    app.click('#app [data-act="toggle-edit"][data-key="health:2026-10-28"]');
    app.click('#app [data-act="ed-new"][data-key="override:2026-10-28"]');
    assert.equal(app.document.getElementById('itTitle').textContent, 'Nova atividade');
    assert.match(form().textContent, /Vale só para quarta-feira 28\/10/);
    form().elements.icon.value = '🧘';
    form().elements.text.value = 'Yoga';
    submit();
    const s = app.saved();
    assert.deepEqual(s.week.days['2026-10-28'].fixedOverride.map(x => x.text), ['Muay thai', 'Academia', 'Yoga']);
    assert.deepEqual(s.fixed[2].map(x => x.text), ['Muay thai', 'Academia'], 'o padrão não muda');
  });

  test('demandas e compromissos das páginas abrem a folha de tarefa/compromisso', () => {
    open();
    app.view('ajustes/eventos');
    app.click('#app [data-act="ed-new"][data-key="events:2026-10-30"]');
    assert.equal(form().dataset.kind, 'event');
    assert.equal(form().elements.date.value, '2026-10-30');
    form().elements.text.value = 'Dentista';
    submit();
    assert.equal(app.saved().week.days['2026-10-30'].events.at(-1).text, 'Dentista');
    assert.equal(title(), 'Compromissos');
  });
  // rubber duck R3 (MAI): um render no meio do arraste deixava o gesto antigo reordenar a lista no pointerup
  test('render durante o arraste cancela a reordenação', () => {
    open();
    app.view('ajustes/habitos');
    editOn();
    const w = app.window;
    w.Element.prototype.getBoundingClientRect = function () {
      const rows = this.parentElement ? [...this.parentElement.children].filter(e => e.classList.contains('lr')) : [];
      const i = Math.max(0, rows.indexOf(this));
      return { top: i * 50, height: 50, bottom: i * 50 + 50, left: 0, right: 300, width: 300 };
    };
    const ev = (type, el, y) => el.dispatchEvent(new w.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, clientY: y, button: 0 }));
    const before = app.saved()?.habits?.map(h => h.id) ?? app.json('state.habits.map(h => h.id)');
    const grip = app.document.querySelector('#app .lr-grip[data-id="h-agua"]');
    ev('pointerdown', grip, 25);
    ev('pointermove', grip, 135);
    app.run('render()');
    ev('pointerup', app.document.getElementById('app'), 135);
    assert.deepEqual(app.json('state.habits.map(h => h.id)'), before);
  });

  // rubber duck R3 (MAI): salvar/apagar pela folha recriava a lista e o foco caía no vazio
  test('ao fechar a folha, o foco volta para o item salvo (ou para "Novo" se apagado)', () => {
    open();
    app.view('ajustes/metas');
    const row = () => app.document.querySelector('#app [data-act="ed-item"][data-id="g-aws-d3"]');
    row().focus();
    row().dispatchEvent(new app.window.MouseEvent('click', { bubbles: true }));
    form().elements.text.value = 'Outro texto';
    submit();
    assert.equal(app.document.activeElement, row());
    app.click('#app [data-act="ed-new"][data-key="goals"]');
    form().elements.text.value = 'Meta nova';
    submit();
    const novo = app.saved().goals.at(-1).id;
    assert.equal(app.document.activeElement?.dataset.id, novo, 'foco no item criado');
    app.document.activeElement.dispatchEvent(new app.window.MouseEvent('click', { bubbles: true }));
    app.click('#itemForm [data-sheet-del]');
    assert.equal(app.document.activeElement?.dataset.fk, 'new-goals');
  });

  // rubber duck R3 (MAI): reset/importação mantinham listas no modo Editar
  test('apagar todos os dados sai do modo Editar', () => {
    open();
    app.view('ajustes/metas');
    editOn();
    app.view('ajustes/perigo');
    app.click('#app [data-act="reset-all"]');
    app.view('ajustes/metas');
    assert.equal(app.document.querySelector('#app [data-act="toggle-edit"]').getAttribute('aria-expanded'), 'false');
    assert.equal(app.document.querySelector('#app .lr-grip'), null);
  });
});

describe('Progresso (R4)', () => {
  const $$ = sel => [...app.document.querySelectorAll(sel)];
  const withHistory = () => app.run(`startNewWeek({ demands: [], goals: [] }); startNewWeek({ demands: [], goals: [] }); render();`);

  test('Gráficos: resumo em cartões e áreas uma vez só (sem donuts)', () => {
    open();
    app.click('button.check[data-act="toggle-habit"][data-id="h-sono"]');
    app.view('graficos');
    assert.deepEqual($$('#app .stat-k').map(e => e.textContent), ['Média da semana', 'Melhor dia', 'Sequência', 'Metas']);
    assert.equal($$('#app .stat-v')[1].textContent, 'Qua', 'melhor dia é o único com algo feito');
    assert.equal(app.document.querySelector('#app .donut, #app .donut-grid'), null);
    const areaCard = $$('#app section.card').find(s => /Por área/.test(s.textContent));
    assert.equal(areaCard.querySelectorAll('.prog').length, 4);
    assert.equal($$('#app [role="progressbar"][aria-label="Trabalho"]').length, 1, 'cada área aparece uma vez');
    assert.deepEqual(app.errors, []);
  });

  test('tocar numa barra mostra o detalhe do dia; "Abrir" leva ao dia', () => {
    open();
    app.view('graficos');
    const bars = $$('#app .dbars button.dbar');
    assert.equal(bars.length, 7);
    assert.equal(app.document.querySelector('#app .dbar[aria-pressed="true"]').dataset.date, '2026-10-28', 'começa em hoje');
    assert.match(bars[0].getAttribute('aria-label'), /^Segunda-feira 26\/10: \d+%$/i);
    bars[0].focus();
    bars[0].dispatchEvent(new app.window.MouseEvent('click', { bubbles: true }));
    assert.equal(app.document.querySelector('#app .dbar[aria-pressed="true"]').dataset.date, '2026-10-26');
    assert.equal(app.document.activeElement?.dataset.date, '2026-10-26', 'foco fica na barra escolhida');
    assert.match(app.document.querySelector('#app .dday-h').textContent, /Segunda-feira, 26 de outubro/i);
    assert.ok(app.document.querySelector('#app .dday .prog'));
    app.click('#app .dbar[data-date="2026-10-31"]');
    assert.match(app.document.querySelector('#app .dday').textContent, /ainda não chegou/);
    app.click('#app .dday [data-act="open-day"]');
    assert.equal(app.run('ui.tab'), 'dia');
    assert.equal(app.run('ui.day'), '2026-10-31');
  });

  test('evolução semanal só aparece com 2 ou mais pontos', () => {
    open();
    app.view('graficos');
    const evo = () => $$('#app section.card').find(s => /Evolução semanal/.test(s.textContent));
    assert.equal(evo().querySelector('svg'), null);
    assert.match(evo().textContent, /quando houver 2 semanas/);
    withHistory();
    assert.ok(evo().querySelector('svg.chart'));
  });

  test('Histórico: lista com mini-barras, detalhe ao tocar e remoção preservada', () => {
    open();
    withHistory();
    app.view('historico');
    const rows = () => $$('#app .hist-row');
    assert.equal(rows().length, 2);
    assert.equal(rows()[0].querySelectorAll('.dbars.mini .dbar').length, 7);
    assert.equal(app.document.querySelector('#app .hist-detail'), null, 'fechado por padrão');
    const start = app.saved().history[Number(rows()[0].dataset.idx)].start;
    rows()[0].focus();
    rows()[0].dispatchEvent(new app.window.MouseEvent('click', { bubbles: true }));
    assert.equal(rows()[0].getAttribute('aria-expanded'), 'true');
    assert.equal(app.document.activeElement, rows()[0]);
    assert.equal(app.document.querySelectorAll('#app .hist-detail .dbars[role="group"] .dbar[role="img"]').length, 7);
    app.click('#app .hist-detail [data-act="del-history"]');
    assert.equal(app.saved().history.length, 1);
    assert.ok(!app.saved().history.some(w => w.start === start));
    assert.equal(rows().length, 1);
    assert.equal(rows()[0].getAttribute('aria-expanded'), 'false');
    assert.deepEqual(app.errors, []);
  });

  // rubber duck R4 (MAI): remover a semana jogava o foco no <body>
  test('remover uma semana leva o foco à semana vizinha e, sem semanas, ao segmento', () => {
    open();
    app.run(`for (let i = 0; i < 3; i++) startNewWeek({ demands: [], goals: [] }); render();`);
    app.view('historico');
    const starts = app.saved().history.map(w => w.start);
    const del = idx => {
      app.click(`#app [data-act="hist-open"][data-idx="${idx}"]`);
      const b = app.document.querySelector('#app .hist-detail [data-act="del-history"]');
      b.focus();
      b.dispatchEvent(new app.window.MouseEvent('click', { bubbles: true }));
    };
    del(1);
    assert.equal(app.document.activeElement?.dataset.idx, '0', 'vai para a semana de baixo (mais antiga)');
    assert.equal(app.saved().history[0].start, starts[0]);
    del(0);
    assert.equal(app.document.activeElement?.dataset.idx, '0', 'era a última: vai para a de cima');
    assert.equal(app.saved().history[0].start, starts[2]);
    del(0);
    assert.equal(app.document.activeElement?.dataset.v, 'historico');
  });

  // rubber duck R4 (GPT-5.3 Codex + MAI): as semanas abertas sobreviviam a apagar tudo / importar
  test('apagar todos os dados não deixa semanas novas abertas por engano', () => {
    open();
    withHistory();
    app.view('historico');
    app.click('#app [data-act="hist-open"][data-idx="0"]');
    assert.equal(app.document.querySelector('#app .hist-row[data-idx="0"]').getAttribute('aria-expanded'), 'true');
    app.view('ajustes/perigo');
    app.click('#app [data-act="reset-all"]');
    app.run(`startNewWeek({ demands: [], goals: [] }); render();`);
    app.view('historico');
    assert.equal(app.document.querySelector('#app .hist-row').getAttribute('aria-expanded'), 'false');
  });
});
